import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";
import { openDevDatabase } from "../src/lib/cf/dev-bindings.ts";
import { claimFreeTrial, freeTrialAvailable, releaseFreeTrial } from "../src/lib/a11y/free-trial.ts";
import { processEngineCallback } from "../src/lib/a11y/engine-callback.ts";

// Run the real route handlers in this test process with local storage and no network.
test("A four-page free fix can compile, download verified outputs and rebuild without credits", async (t) => {
  const db = await openDevDatabase(process.cwd(), ":memory:");
  const now = new Date().toISOString();
  await db.prepare(`INSERT INTO "user" (id,email,emailVerified,name,createdAt,updatedAt)
    VALUES ('owner','owner@example.invalid',1,'Owner',?,?), ('other','other@example.invalid',1,'Other',?,?)`)
    .bind(now, now, now, now).run();
  await db.prepare(`INSERT INTO documents
    (id,userId,filename,r2SourceKey,status,pageCount,pageRangeStart,pageRangeEnd,createdAt,updatedAt)
    VALUES ('memo','owner','memo.pdf','docs/memo/source.pdf','review',4,1,4,?,?)`)
    .bind(now, now).run();

  let userId = "owner";
  const jobs: string[] = [];
  const files = new Map<string, string>();
  const bindings = {
    db,
    bucket: {
      put: async (key: string, content: string) => files.set(key, content),
      get: async (key: string) => files.has(key) ? new Response(files.get(key)) : null,
    },
    pdfEngine: {
      async fetch(req: Request) {
        assert.equal(new URL(req.url).pathname, "/jobs/compile");
        const job = await req.json();
        assert.equal(job.page_range_start, 1);
        assert.equal(job.page_range_end, 4);
        assert.equal(new URL(job.source_url).origin, "https://example.invalid");
        jobs.push(job.document_id);
        return Response.json({ accepted: true });
      },
    },
  };

  // tsx loads these handlers as CommonJS. Stub just the two request-scoped providers.
  function provide(path: string, exports: object) {
    const key = require.resolve(path);
    const previous = require.cache[key];
    require.cache[key] = { exports, loaded: true } as NodeModule;
    t.after(() => { if (previous) require.cache[key] = previous; else delete require.cache[key]; });
  }
  provide("../src/lib/accounts/session.ts", { getSession: async () => ({ user: { id: userId } }) });
  provide("../src/lib/cf/bindings.ts", { getBindings: async () => bindings });
  const { POST } = require("../src/app/api/documents/[id]/compile/route.ts");
  const { GET } = require("../src/app/api/documents/[id]/download/route.ts");
  const context = { params: Promise.resolve({ id: "memo" }) };
  const base = "https://example.invalid/api/documents/memo/";
  const compile = () => POST(new NextRequest(base + "compile", {
    method: "POST", body: JSON.stringify({ ast: { title: "Memo" } }),
  }), context);
  const download = (format = "pdf") => GET(new NextRequest(base + "download?format=" + format), context);

  assert.equal((await compile()).status, 402);
  await claimFreeTrial(db, "other", "memo", 4);
  assert.equal((await compile()).status, 402);
  await releaseFreeTrial(db, "other", "memo");
  await claimFreeTrial(db, "owner", "memo", 4);
  userId = "other";
  assert.equal((await compile()).status, 404);
  userId = "owner";
  await db.exec("UPDATE documents SET status='auditing'");
  assert.equal((await compile()).status, 409);
  await db.exec("UPDATE documents SET status='review', pageCount=6, pageRangeEnd=6");
  assert.equal((await compile()).status, 402);
  await db.exec("UPDATE documents SET pageCount=4, pageRangeEnd=4");
  assert.equal(files.size, 0);
  assert.equal((await compile()).status, 202);
  assert.equal((await compile()).status, 409);
  assert.equal((await download()).status, 402);
  assert.deepEqual(jobs, ["memo"]);

  files.set("docs/memo/memo.pdf", "%PDF-test");
  files.set("docs/memo/memo.html", "<h1>Memo</h1>");
  await processEngineCallback(db, {
    document_id: "memo", event: "compile_complete", output_version: 1,
    verapdf_after: { is_compliant: true, failed_checks: 0 },
    output_keys: { pdf: "memo.pdf", html: "memo.html" },
  });
  assert.equal(await freeTrialAvailable(db, "owner"), false);
  assert.equal(await (await download()).text(), "%PDF-test");
  assert.equal(await (await download("html")).text(), "<h1>Memo</h1>");
  userId = "other";
  assert.equal((await download()).status, 404);
  userId = "owner";
  assert.equal((await compile()).status, 202);
  assert.equal(jobs.length, 2);

  // Model lost access and a paid fix against the same output data.
  await db.exec("UPDATE documents SET status='verified'; DELETE FROM free_doc_trials");
  assert.equal((await download()).status, 402);
  await db.exec("UPDATE documents SET creditsCharged=4, creditsRefunded=1");
  assert.equal((await compile()).status, 402);
  assert.equal((await download()).status, 402);
  await db.exec("UPDATE documents SET creditsRefunded=0");
  assert.equal((await download()).status, 200);
  assert.equal((await compile()).status, 202);
});

import assert from "node:assert/strict";
import test from "node:test";
import { NextRequest } from "next/server";

test("Checkout correlates a fix return with a local selection and never sends file details", async t => {
  const requests: { returnUrl: string; cancelUrl: string }[] = [];
  function provide(path: string, exports: object) {
    const key = require.resolve(path);
    const previous = require.cache[key];
    require.cache[key] = { exports, loaded: true } as NodeModule;
    t.after(() => { if (previous) require.cache[key] = previous; else delete require.cache[key]; });
  }
  provide("../src/lib/accounts/session.ts", { getSession: async () => ({ user: { id: "owner" } }) });
  provide("../src/lib/accounts/dodo.ts", {
    dodoConfigured: () => true,
    isDodoCheckoutUrl: () => true,
    createDodoCheckout: async (args: (typeof requests)[number]) => {
      requests.push(args);
      return { checkout_url: "https://checkout.invalid/", session_id: "mock" };
    },
  });
  const { POST } = require("../src/app/api/checkout/route.ts");
  const id = crypto.randomUUID();
  for (const [returnTo, checkoutId] of [["fix", id], ["fix", "memo.pdf"], ["credits", id]]) {
    const response = await POST(new NextRequest("https://example.invalid/api/checkout", {
      method: "POST", body: JSON.stringify({ pack: "pages_60", returnTo, checkoutId }),
    }));
    assert.equal(response.status, 200);
    const req = requests.at(-1)!;
    const url = new URL(req.returnUrl);
    assert.equal(url.pathname, "/" + returnTo);
    assert.equal(url.searchParams.get("paid"), "1");
    assert.equal(url.searchParams.get("resume"), returnTo === "fix" && checkoutId === id ? id : null);
    assert.equal(new URL(req.cancelUrl).search, "");
    assert.doesNotMatch(JSON.stringify(req), /memo\.pdf/);
  }
});

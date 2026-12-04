import { NextRequest } from "next/server";
import { z } from "zod";
import { getBindings, type D1Like } from "@/lib/cf/bindings";
import { sendInvoiceRequestEmail } from "@/lib/accounts/email";
import { SUPPORT_EMAIL } from "@/data/site";

export const dynamic = "force-dynamic";

const Body = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(200),
  organization: z.string().trim().min(1).max(160),
  pages: z.string().trim().regex(/^\d{1,7}$/, "Pages must be a whole number"),
  poNumber: z.string().trim().max(80).default(""),
  notes: z.string().trim().max(2000).default(""),
  vendorForms: z.boolean().default(false),
  /** Left empty by people; bots fill every field. */
  website: z.string().max(200).default(""),
});

/** The owners' sign-in addresses, from OWNER_USER_IDS; the support address when none is found. */
async function ownerEmails(db: D1Like): Promise<string[]> {
  const ids = (process.env.OWNER_USER_IDS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (ids.length > 0) {
    const slots = ids.map(() => "?").join(", ");
    const rows = await db
      .prepare(`SELECT "email" FROM "user" WHERE "id" IN (${slots})`)
      .bind(...ids)
      .all<{ email: string }>();
    const emails = (rows.results ?? []).map((r) => r.email).filter(Boolean);
    if (emails.length > 0) return emails;
  }
  return [SUPPORT_EMAIL];
}

/**
 * POST /api/invoice-request
 * A department asks to pay by invoice or purchase order. No account needed: it emails the owners,
 * who reply with an invoice. Limited per IP (5 a minute); a filled hidden field is dropped quietly.
 */
export async function POST(request: NextRequest) {
  const bindings = await getBindings();
  if (!bindings) return Response.json({ error: "Service unavailable" }, { status: 503 });

  if (bindings.formLimiter) {
    const ip = request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    const { success } = await bindings.formLimiter.limit({ key: `invoice:${ip}` });
    if (!success) {
      return Response.json({ error: "Too many requests. Wait a minute and try again." }, { status: 429 });
    }
  }

  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Fill in your name, a work email, your organization and the pages." }, { status: 400 });
  }
  const req = parsed.data;
  if (req.website) return Response.json({ ok: true });

  const pages = Number(req.pages);
  if (pages < 1) return Response.json({ error: "Pages must be at least 1." }, { status: 400 });

  try {
    await sendInvoiceRequestEmail(await ownerEmails(bindings.db), {
      name: req.name,
      email: req.email,
      organization: req.organization,
      pages: `${pages.toLocaleString("en-US")} pages`,
      poNumber: req.poNumber,
      notes: req.notes,
      vendorForms: req.vendorForms,
    });
  } catch (err) {
    console.error("[invoice-request] email failed:", err);
    return Response.json(
      { error: `The request didn't send. Email ${SUPPORT_EMAIL} instead.` },
      { status: 502 }
    );
  }
  return Response.json({ ok: true });
}

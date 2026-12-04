import { SITE_NAME, absoluteUrl } from "@/data/site";

export const emailConfigured = () =>
  Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

async function sendResendEmail(
  to: string | string[],
  subject: string,
  html: string,
  text: string,
  replyTo?: string
): Promise<void> {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM,
      to,
      subject,
      html,
      text,
      ...(replyTo ? { reply_to: replyTo } : {}),
    }),
  });
  if (!res.ok) {
    throw new Error(`Resend refused email (HTTP ${res.status})`);
  }
}

export async function sendSignInCode(email: string, code: string): Promise<void> {
  if (!emailConfigured()) {
    if (process.env.NODE_ENV === "development") {
      console.log(`\n[${SITE_NAME}] Sign-in code for ${email}: ${code}\n`);
      return;
    }
    throw new Error("Email sign-in is not configured (set RESEND_API_KEY and EMAIL_FROM)");
  }

  const html = `<!doctype html>
<html><body style="margin:0;background:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a">
  <div style="max-width:440px;margin:0 auto;padding:40px 24px">
    <p style="margin:0 0 20px;font-size:16px;font-weight:700">${SITE_NAME}</p>
    <p style="margin:0 0 8px;font-size:15px;color:#475569">Your 6-digit sign-in code:</p>
    <p style="margin:0 0 24px;font-size:34px;font-weight:700;letter-spacing:0.18em;font-family:ui-monospace,SFMono-Regular,Menlo,monospace">${code}</p>
    <p style="margin:0;font-size:13px;color:#64748b">Expires in 10 minutes. Ignore if you did not request this code.</p>
  </div>
</body></html>`;

  await sendResendEmail(
    email,
    `${code} is your ${SITE_NAME} sign-in code`,
    html,
    `Your ${SITE_NAME} sign-in code is ${code}. It expires in 10 minutes.`
  );
}

export async function sendCreditsGrantedEmail(
  email: string,
  planName: string,
  pages: number
): Promise<void> {
  const link = absoluteUrl("/dashboard");
  const text = `Thank you for buying ${planName}. ${pages} pages are in your ${SITE_NAME} account (${email}) and never expire. Open your documents: ${link}`;
  if (!emailConfigured()) {
    if (process.env.NODE_ENV === "development") {
      console.log(`\n[${SITE_NAME}] Receipt notice for ${email}: ${text}\n`);
    }
    return;
  }

  const html = `<!doctype html>
<html><body style="margin:0;background:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a">
  <div style="max-width:480px;margin:0 auto;padding:40px 24px">
    <p style="margin:0 0 20px;font-size:16px;font-weight:700">${SITE_NAME}</p>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.55"><strong>${pages} pages</strong> from <strong>${planName}</strong> are in your account. They never expire.</p>
    <p style="margin:0 0 22px;font-size:14px;color:#475569">Sign in with <strong>${email}</strong> to fix your PDFs. Every fixed PDF goes through the PDF/UA check before you download it.</p>
    <p style="margin:0"><a href="${link}" style="display:inline-block;padding:10px 18px;background:#0f172a;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:600">Open your documents</a></p>
  </div>
</body></html>`;

  await sendResendEmail(email, `${pages} pages added to ${SITE_NAME}`, html, text).catch(
    (err) => console.error("[email] failed to send credit receipt:", err)
  );
}

export interface InvoiceRequest {
  name: string;
  email: string;
  organization: string;
  pages: string;
  poNumber: string;
  notes: string;
  vendorForms: boolean;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** An institution asks for an invoice or a PO; it goes to the owners, and Reply answers the buyer. */
export async function sendInvoiceRequestEmail(to: string[], req: InvoiceRequest): Promise<void> {
  const rows: Array<[string, string]> = [
    ["Name", req.name],
    ["Email", req.email],
    ["Organization", req.organization],
    ["Pages", req.pages],
    ["PO number", req.poNumber || "None given"],
    ["Vendor or tax forms", req.vendorForms ? "Yes, asked for" : "No"],
    ["Notes", req.notes || "None"],
  ];
  const lines = rows.map(([k, v]) => `${k}: ${v}`).join("\n");
  const text = `Invoice request from ${req.organization}\n\n${lines}\n\nReply to this email to answer ${req.email}.`;
  if (!emailConfigured() || to.length === 0) {
    if (process.env.NODE_ENV === "development") {
      console.log(`\n[${SITE_NAME}] ${text}\n`);
      return;
    }
    throw new Error("Email is not configured or no owner address was found");
  }
  const html = `<!doctype html>
<html><body style="margin:0;background:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a">
  <div style="max-width:520px;margin:0 auto;padding:40px 24px">
    <p style="margin:0 0 20px;font-size:16px;font-weight:700">${SITE_NAME}: invoice request</p>
    <table style="border-collapse:collapse;font-size:14px;line-height:1.5">
      ${rows
        .map(
          ([k, v]) =>
            `<tr><td style="padding:4px 16px 4px 0;color:#64748b;vertical-align:top">${k}</td><td style="padding:4px 0;white-space:pre-wrap">${escapeHtml(v)}</td></tr>`
        )
        .join("")}
    </table>
    <p style="margin:22px 0 0;font-size:13px;color:#64748b">Reply to this email to answer ${escapeHtml(req.email)}.</p>
  </div>
</body></html>`;
  await sendResendEmail(to, `Invoice request: ${req.organization}, ${req.pages}`, html, text, req.email);
}

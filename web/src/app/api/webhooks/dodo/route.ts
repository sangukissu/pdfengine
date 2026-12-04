import { NextRequest } from "next/server";
import { getBindings } from "@/lib/cf/bindings";
import { verifyDodoWebhook } from "@/lib/accounts/dodo";
import {
  processDodoWebhookEvent,
  type DodoWebhookEvent,
} from "@/lib/accounts/dodo-webhook";
import { sendCreditsGrantedEmail } from "@/lib/accounts/email";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const valid = await verifyDodoWebhook(rawBody, request.headers);
  if (!valid) {
    return Response.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  const bindings = await getBindings();
  if (!bindings) return Response.json({ error: "DB unavailable" }, { status: 503 });

  let event: DodoWebhookEvent;
  try {
    event = JSON.parse(rawBody) as DodoWebhookEvent;
  } catch {
    return Response.json({ error: "Malformed JSON" }, { status: 400 });
  }

  const result = await processDodoWebhookEvent(bindings.db, event);
  if (result.notifyEmail) {
    await sendCreditsGrantedEmail(
      result.notifyEmail.email,
      result.notifyEmail.planName,
      result.notifyEmail.pages
    );
  }
  return Response.json(result.body, { status: result.status });
}

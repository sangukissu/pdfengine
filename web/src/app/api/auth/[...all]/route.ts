import { getAccounts } from "@/lib/accounts/auth";

export const dynamic = "force-dynamic";

async function handle(request: Request) {
  const accounts = await getAccounts();
  if (!accounts) {
    return Response.json({ message: "Authentication is not configured yet." }, { status: 503 });
  }
  return accounts.auth.handler(request);
}

export { handle as GET, handle as POST };

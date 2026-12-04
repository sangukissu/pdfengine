import { NextRequest } from "next/server";
import { getBindings } from "@/lib/cf/bindings";
import { handleInternalR2 } from "@/lib/a11y/r2-handler";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const bindings = await getBindings();
  return handleInternalR2(request, bindings?.bucket);
}

export async function PUT(request: NextRequest) {
  const bindings = await getBindings();
  return handleInternalR2(request, bindings?.bucket);
}

import { NextResponse } from "next/server";
import {
  ensureSameOrigin,
  handleError,
  readJson,
  requireAdmin,
} from "@/lib/http";
import { addPrize, getAdminState } from "@/lib/game";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    ensureSameOrigin(request);
    await requireAdmin();
    const body = await readJson<{ name?: unknown; total?: unknown }>(request);
    addPrize(body.name, body.total);
    return NextResponse.json(getAdminState(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return handleError(error);
  }
}

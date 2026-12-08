import { NextResponse } from "next/server";
import { handleError, requireAdmin } from "@/lib/http";
import { getAdminState } from "@/lib/game";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdmin();
    return NextResponse.json(getAdminState(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return handleError(error);
  }
}

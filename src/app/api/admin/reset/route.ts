import { NextResponse } from "next/server";
import {
  ApiError,
  ensureSameOrigin,
  handleError,
  readJson,
  requireAdmin,
} from "@/lib/http";
import { getAdminState, resetEvent } from "@/lib/game";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    ensureSameOrigin(request);
    await requireAdmin();
    const body = await readJson<{ mode?: unknown }>(request);
    if (body.mode !== "draws" && body.mode !== "all") {
      throw new ApiError(400, "รูปแบบการรีเซ็ตไม่ถูกต้อง");
    }
    resetEvent(body.mode);
    return NextResponse.json(getAdminState(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return handleError(error);
  }
}

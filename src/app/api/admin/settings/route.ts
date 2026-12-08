import { NextResponse } from "next/server";
import {
  ApiError,
  ensureSameOrigin,
  handleError,
  readJson,
  requireAdmin,
} from "@/lib/http";
import {
  getAdminState,
  setBallCount,
  setDrawOpen,
} from "@/lib/game";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    ensureSameOrigin(request);
    await requireAdmin();
    const body = await readJson<{ drawOpen?: unknown; ballCount?: unknown }>(
      request,
    );

    const wantsDrawOpen = body.drawOpen !== undefined;
    const wantsBallCount = body.ballCount !== undefined;
    if (!wantsDrawOpen && !wantsBallCount) {
      throw new ApiError(400, "ไม่มีข้อมูลที่ต้องการอัปเดต");
    }

    if (wantsDrawOpen) {
      if (typeof body.drawOpen !== "boolean") {
        throw new ApiError(400, "ข้อมูลสถานะไม่ถูกต้อง");
      }
      setDrawOpen(body.drawOpen);
    }

    if (wantsBallCount) {
      const count = Number(body.ballCount);
      if (!Number.isInteger(count)) {
        throw new ApiError(400, "จำนวนลูกบอลต้องเป็นจำนวนเต็ม");
      }
      setBallCount(count);
    }

    return NextResponse.json(getAdminState(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return handleError(error);
  }
}

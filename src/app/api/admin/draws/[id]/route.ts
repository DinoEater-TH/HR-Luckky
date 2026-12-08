import { NextResponse } from "next/server";
import {
  ApiError,
  ensureSameOrigin,
  handleError,
  requireAdmin,
} from "@/lib/http";
import { deleteDraw, getAdminState } from "@/lib/game";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function DELETE(request: Request, context: Context) {
  try {
    ensureSameOrigin(request);
    await requireAdmin();
    const { id } = await context.params;
    const drawId = Number(id);
    if (!Number.isInteger(drawId) || drawId <= 0) {
      throw new ApiError(400, "รหัสรายการไม่ถูกต้อง");
    }
    deleteDraw(drawId);
    return NextResponse.json(getAdminState(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return handleError(error);
  }
}

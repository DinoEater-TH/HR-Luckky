import { NextResponse } from "next/server";
import {
  ApiError,
  ensureSameOrigin,
  handleError,
  readJson,
  requireAdmin,
} from "@/lib/http";
import { deletePrize, getAdminState, updatePrize } from "@/lib/game";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

function parseId(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ApiError(400, "รหัสรางวัลไม่ถูกต้อง");
  }
  return id;
}

export async function PATCH(request: Request, context: Context) {
  try {
    ensureSameOrigin(request);
    await requireAdmin();
    const { id } = await context.params;
    const body = await readJson<{
      name?: unknown;
      total?: unknown;
      remaining?: unknown;
    }>(request);
    updatePrize(parseId(id), body);
    return NextResponse.json(getAdminState(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(request: Request, context: Context) {
  try {
    ensureSameOrigin(request);
    await requireAdmin();
    const { id } = await context.params;
    deletePrize(parseId(id));
    return NextResponse.json(getAdminState(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return handleError(error);
  }
}

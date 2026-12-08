import { NextResponse } from "next/server";
import { clearPlayerSession } from "@/lib/session";
import { ensureSameOrigin, handleError } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    ensureSameOrigin(request);
    await clearPlayerSession();
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleError(error);
  }
}

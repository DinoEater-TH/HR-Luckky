import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { devLoginEnabled } from "@/lib/env";
import { ensureSameOrigin, handleError, ApiError } from "@/lib/http";
import { upsertUser } from "@/lib/game";
import { setPlayerSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    if (!devLoginEnabled()) {
      throw new ApiError(403, "โหมดทดลองถูกปิดใช้งาน");
    }
    ensureSameOrigin(request);

    let body: { name?: unknown; email?: unknown } = {};
    try {
      body = (await request.json()) as typeof body;
    } catch {
      body = {};
    }

    const rawName = typeof body.name === "string" ? body.name.trim() : "";
    const rawEmail =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

    if (rawName.length > 40) {
      throw new ApiError(400, "ชื่อยาวเกิน 40 ตัวอักษร");
    }
    if (rawEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
      throw new ApiError(400, "อีเมลไม่ถูกต้อง");
    }

    const email = rawEmail || `guest-${randomBytes(3).toString("hex")}@demo.local`;
    const name = rawName || rawEmail.split("@")[0] || "ผู้เล่นทดลอง";

    const user = upsertUser({
      sub: `dev:${email.toLowerCase()}`,
      email,
      name,
      picture: null,
    });

    await setPlayerSession(user.id);
    return NextResponse.json({ ok: true, user: { name: user.name } });
  } catch (error) {
    return handleError(error);
  }
}

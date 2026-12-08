import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import {
  ApiError,
  ensureSameOrigin,
  handleError,
  jsonError,
  readJson,
} from "@/lib/http";
import { setAdminSession } from "@/lib/session";

export const dynamic = "force-dynamic";

const MAX_ATTEMPTS = 10;
const WINDOW_MS = 10 * 60 * 1000;

type Attempt = { count: number; resetAt: number };
const globalForAttempts = globalThis as typeof globalThis & {
  __adminAttempts?: Map<string, Attempt>;
};
const attempts = (globalForAttempts.__adminAttempts ??= new Map());

function clientKey(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || "local";
}

function safeEqual(a: string, b: string) {
  const left = createHash("sha256").update(a).digest();
  const right = createHash("sha256").update(b).digest();
  return timingSafeEqual(left, right);
}

export async function POST(request: Request) {
  try {
    ensureSameOrigin(request);

    const key = clientKey(request);
    const now = Date.now();
    const record = attempts.get(key);
    if (record && record.resetAt > now && record.count >= MAX_ATTEMPTS) {
      throw new ApiError(
        429,
        "พยายามเข้าสู่ระบบหลายครั้งเกินไป กรุณารอสักครู่",
      );
    }
    if (record && record.resetAt <= now) attempts.delete(key);

    const body = await readJson<{ password?: unknown }>(request);
    const password = typeof body.password === "string" ? body.password : "";
    if (!password) throw new ApiError(400, "กรุณากรอกรหัสผ่าน");

    const expected = process.env.ADMIN_PASSWORD || "admin1234";
    if (!safeEqual(password, expected)) {
      const current = attempts.get(key) ?? {
        count: 0,
        resetAt: now + WINDOW_MS,
      };
      current.count += 1;
      attempts.set(key, current);
      return jsonError(401, "รหัสผ่านไม่ถูกต้อง");
    }

    attempts.delete(key);
    await setAdminSession();
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleError(error);
  }
}

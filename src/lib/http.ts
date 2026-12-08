import { NextResponse } from "next/server";
import { getCurrentUser, isAdmin } from "./session";
import { isAdminEmail } from "./env";
import type { UserRow } from "./db";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function jsonError(status: number, message: string) {
  return NextResponse.json({ error: message }, { status });
}

export function handleError(error: unknown) {
  if (error instanceof ApiError) {
    return jsonError(error.status, error.message);
  }
  console.error("[api]", error);
  return jsonError(500, "เกิดข้อผิดพลาดในระบบ กรุณาลองใหม่อีกครั้ง");
}

export async function requireUser(): Promise<UserRow> {
  const user = await getCurrentUser();
  if (!user) throw new ApiError(401, "กรุณาเข้าสู่ระบบก่อนทำรายการ");
  return user;
}

export async function requireAdmin(): Promise<void> {
  if (await isAdmin()) return;

  // แอดมินที่ล็อกอินด้วยบัญชี Google ที่กำหนดไว้ก็เข้าได้เช่นกัน
  const user = await getCurrentUser();
  if (user && isAdminEmail(user.email)) return;

  throw new ApiError(401, "กรุณาเข้าสู่ระบบแอดมิน");
}

/** ป้องกัน CSRF เบื้องต้นสำหรับคำขอที่เปลี่ยนข้อมูล */
export function ensureSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return; // คำขอจาก same-origin บางกรณีไม่มี header นี้
  const allowed = new Set<string>();
  const appUrl = process.env.APP_URL;
  if (appUrl) {
    try {
      allowed.add(new URL(appUrl).origin);
    } catch {
      /* ignore invalid env */
    }
  }
  allowed.add(new URL(request.url).origin);

  // รองรับการรันหลัง reverse proxy ที่ URL ภายในไม่ตรงกับ URL สาธารณะ
  const forwardedHost = request.headers.get("x-forwarded-host");
  const host = forwardedHost ?? request.headers.get("host");
  if (host) {
    const forwardedProto = request.headers.get("x-forwarded-proto");
    const proto =
      forwardedProto ?? new URL(request.url).protocol.replace(":", "");
    allowed.add(`${proto}://${host}`);
  }

  if (!allowed.has(origin)) {
    throw new ApiError(403, "คำขอไม่ถูกต้อง");
  }
}

export async function readJson<T = Record<string, unknown>>(
  request: Request,
): Promise<T> {
  try {
    return (await request.json()) as T;
  } catch {
    throw new ApiError(400, "ข้อมูลที่ส่งมาไม่ถูกต้อง");
  }
}

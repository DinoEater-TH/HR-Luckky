import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { db, type UserRow } from "./db";

const PLAYER_COOKIE = "lucky_session";
const ADMIN_COOKIE = "lucky_admin";
const SESSION_TTL = 60 * 60 * 24 * 30; // 30 วัน
const ADMIN_TTL = 60 * 60 * 12; // 12 ชั่วโมง

const SECRET =
  process.env.AUTH_SECRET && process.env.AUTH_SECRET.length > 0
    ? process.env.AUTH_SECRET
    : "lucky-coin-insecure-development-secret";

function isProd() {
  return process.env.NODE_ENV === "production";
}

function sign(value: string) {
  return createHmac("sha256", SECRET).update(value).digest("base64url");
}

function pack(payload: Record<string, unknown>) {
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${body}.${sign(body)}`;
}

function unpack<T extends { exp: number }>(token: string | undefined): T | null {
  if (!token) return null;
  const [body, signature] = token.split(".");
  if (!body || !signature) return null;
  const expected = sign(body);
  const given = Buffer.from(signature);
  const want = Buffer.from(expected);
  if (given.length !== want.length || !timingSafeEqual(given, want)) return null;
  try {
    const payload = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8"),
    ) as T;
    if (typeof payload.exp !== "number" || payload.exp * 1000 < Date.now()) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export type PlayerSession = { uid: number; exp: number };
export type AdminSession = { role: "admin"; exp: number };

export async function getPlayerSession(): Promise<PlayerSession | null> {
  const store = await cookies();
  return unpack<PlayerSession>(store.get(PLAYER_COOKIE)?.value);
}

export async function getCurrentUser(): Promise<UserRow | null> {
  const session = await getPlayerSession();
  if (!session) return null;
  const user = db
    .prepare("SELECT * FROM users WHERE id = ?")
    .get(session.uid) as UserRow | undefined;
  return user ?? null;
}

export async function setPlayerSession(uid: number) {
  const store = await cookies();
  store.set(PLAYER_COOKIE, pack({ uid, exp: Math.floor(Date.now() / 1000) + SESSION_TTL }), {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd(),
    path: "/",
    maxAge: SESSION_TTL,
  });
}

export async function clearPlayerSession() {
  const store = await cookies();
  store.delete(PLAYER_COOKIE);
}

export async function isAdmin(): Promise<boolean> {
  const store = await cookies();
  const session = unpack<AdminSession>(store.get(ADMIN_COOKIE)?.value);
  return session?.role === "admin";
}

export async function setAdminSession() {
  const store = await cookies();
  store.set(
    ADMIN_COOKIE,
    pack({ role: "admin", exp: Math.floor(Date.now() / 1000) + ADMIN_TTL }),
    {
      httpOnly: true,
      sameSite: "lax",
      secure: isProd(),
      path: "/",
      maxAge: ADMIN_TTL,
    },
  );
}

export async function clearAdminSession() {
  const store = await cookies();
  store.delete(ADMIN_COOKIE);
}

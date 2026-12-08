import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { googleConfigured, googleRedirectUri } from "@/lib/env";
import { OAUTH_COOKIE } from "@/lib/oauth";
import { upsertUser } from "@/lib/game";
import { setPlayerSession } from "@/lib/session";

export const dynamic = "force-dynamic";

type OAuthCookie = { state: string; verifier: string; next?: string };

function back(request: Request, code: string) {
  return NextResponse.redirect(new URL(`/?error=${code}`, request.url));
}

export async function GET(request: Request) {
  if (!googleConfigured()) return back(request, "google_not_configured");

  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");

  if (oauthError) return back(request, "google_denied");

  const store = await cookies();
  const rawCookie = store.get(OAUTH_COOKIE)?.value;
  let saved: OAuthCookie | null = null;
  try {
    saved = rawCookie ? (JSON.parse(rawCookie) as OAuthCookie) : null;
  } catch {
    saved = null;
  }

  if (!code || !state || !saved || saved.state !== state) {
    return back(request, "google_state");
  }

  try {
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        code,
        grant_type: "authorization_code",
        redirect_uri: googleRedirectUri(request),
        code_verifier: saved.verifier,
      }),
      cache: "no-store",
    });

    if (!tokenResponse.ok) {
      console.error("google token exchange failed", await tokenResponse.text());
      return back(request, "google_token");
    }

    const tokens = (await tokenResponse.json()) as { access_token?: string };
    if (!tokens.access_token) return back(request, "google_token");

    const profileResponse = await fetch(
      "https://www.googleapis.com/oauth2/v3/userinfo",
      {
        headers: { Authorization: `Bearer ${tokens.access_token}` },
        cache: "no-store",
      },
    );

    if (!profileResponse.ok) {
      console.error("google userinfo failed", await profileResponse.text());
      return back(request, "google_profile");
    }

    const profile = (await profileResponse.json()) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      verified_email?: boolean;
      name?: string;
      picture?: string;
    };

    // ตรวจสอบอีเมล Gmail: ต้องมีอีเมล + ยืนยันแล้ว
    const email = typeof profile.email === "string" ? profile.email.trim() : "";
    const emailVerified =
      profile.email_verified === true || profile.verified_email === true;
    const emailOk = email.includes("@") && email.split("@")[1]?.includes(".");

    if (!profile.sub || !emailOk || !emailVerified) {
      return back(request, "google_email");
    }

    const user = upsertUser({
      sub: profile.sub,
      email,
      name: profile.name?.trim() || email.split("@")[0],
      picture: profile.picture ?? null,
    });

    await setPlayerSession(user.id);

    const next =
      saved.next && saved.next.startsWith("/") && !saved.next.startsWith("//")
        ? saved.next
        : "/";
    const response = NextResponse.redirect(new URL(next, request.url));
    response.cookies.set(OAUTH_COOKIE, "", { path: "/", maxAge: 0 });
    return response;
  } catch (error) {
    console.error("google login error", error);
    return back(request, "google_unknown");
  }
}

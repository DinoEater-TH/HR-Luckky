import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";

export const OAUTH_COOKIE = "lucky_oauth";

export function createPkce() {
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const state = randomBytes(16).toString("base64url");
  return { verifier, challenge, state };
}

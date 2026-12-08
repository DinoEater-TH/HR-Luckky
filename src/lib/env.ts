export function googleConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET,
  );
}

/**
 * บัญชี Google ที่มีสิทธิ์เป็นแอดมิน
 * ตั้งได้ผ่าน ADMIN_EMAILS (คั่นด้วย comma) ค่าเริ่มต้นคือ pongka@kku.ac.th
 */
export function adminEmails(): string[] {
  const raw = process.env.ADMIN_EMAILS?.trim() || "pongka@kku.ac.th";
  return raw
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminEmail(email: string): boolean {
  return adminEmails().includes(email.trim().toLowerCase());
}

export function devLoginEnabled(): boolean {
  const flag = (process.env.ALLOW_DEV_LOGIN ?? "").toLowerCase();
  if (flag === "1" || flag === "true") return true;
  if (flag === "0" || flag === "false") return false;
  return !googleConfigured();
}

export function getAppUrl(request: Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  return new URL(request.url).origin;
}

export function googleRedirectUri(request: Request): string {
  return `${getAppUrl(request)}/api/auth/google/callback`;
}

import { NextResponse } from "next/server";
import { clearAdminSession, clearPlayerSession, getCurrentUser } from "@/lib/session";
import { isAdminEmail } from "@/lib/env";
import { ensureSameOrigin, handleError } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    ensureSameOrigin(request);

    // ถ้าเข้าแผงแอดมินด้วยบัญชี Google ให้ออกจากระบบผู้เล่นด้วย
    const user = await getCurrentUser();
    if (user && isAdminEmail(user.email)) {
      await clearPlayerSession();
    }

    await clearAdminSession();
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleError(error);
  }
}

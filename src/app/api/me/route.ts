import { NextResponse } from "next/server";
import { devLoginEnabled, googleConfigured } from "@/lib/env";
import {
  getBallCount,
  getDrawForUser,
  getPublicPrizes,
  getStats,
  isDrawOpen,
} from "@/lib/game";
import { getCurrentUser } from "@/lib/session";
import { handleError } from "@/lib/http";
import type { MeResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getCurrentUser();
    const stats = getStats();

    const payload: MeResponse = {
      user: user
        ? { name: user.name, email: user.email, picture: user.picture }
        : null,
      draw: user ? (getDrawForUser(user.id) ?? null) : null,
      drawOpen: isDrawOpen(),
      ballCount: getBallCount(),
      prizes: getPublicPrizes(),
      remaining: stats.prizeRemaining,
      total: stats.prizeTotal,
      winners: stats.winners,
      googleEnabled: googleConfigured(),
      devLogin: devLoginEnabled(),
    };

    return NextResponse.json(payload, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return handleError(error);
  }
}

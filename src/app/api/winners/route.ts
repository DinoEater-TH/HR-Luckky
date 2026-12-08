import { NextResponse } from "next/server";
import { getStats, listWinners, maskEmail } from "@/lib/game";
import { handleError } from "@/lib/http";
import type { WinnersResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const winners = listWinners(80).map((winner) => ({
      id: winner.id,
      name: winner.name,
      email: maskEmail(winner.email),
      prize: winner.prize,
      at: winner.at,
    }));

    const payload: WinnersResponse = {
      winners,
      count: getStats().winners,
    };

    return NextResponse.json(payload, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return handleError(error);
  }
}

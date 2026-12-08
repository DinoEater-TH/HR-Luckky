import { NextResponse } from "next/server";
import { ensureSameOrigin, handleError, requireUser } from "@/lib/http";
import { performDraw } from "@/lib/game";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    ensureSameOrigin(request);
    const user = await requireUser();
    const outcome = performDraw(user.id);
    return NextResponse.json(
      { result: outcome.draw, already: outcome.already },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return handleError(error);
  }
}

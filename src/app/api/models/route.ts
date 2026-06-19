import { NextResponse } from "next/server";
import { listModels } from "@/lib/ollama";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/models — modèles installés dans Ollama. */
export async function GET(): Promise<NextResponse> {
  try {
    const models = await listModels();
    return NextResponse.json({ models });
  } catch (err) {
    return NextResponse.json(
      {
        models: [],
        error:
          err instanceof Error
            ? err.message
            : "Ollama est injoignable.",
      },
      { status: 200 },
    );
  }
}

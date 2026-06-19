import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/conversations — liste triée par updatedAt desc. */
export async function GET(): Promise<NextResponse> {
  try {
    const conversations = await prisma.conversation.findMany({
      orderBy: { updatedAt: "desc" },
    });
    return NextResponse.json({ conversations });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Erreur lors du chargement des conversations.",
      },
      { status: 500 },
    );
  }
}

interface CreateBody {
  title?: string;
  model?: string;
}

/** POST /api/conversations — création d'une conversation vide. */
export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const body = (await req.json()) as CreateBody;
    if (!body.model) {
      return NextResponse.json(
        { error: "Le champ 'model' est requis." },
        { status: 400 },
      );
    }
    const conversation = await prisma.conversation.create({
      data: {
        title: body.title?.trim() || "Nouvelle conversation",
        model: body.model,
      },
    });
    return NextResponse.json(conversation, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Erreur lors de la création de la conversation.",
      },
      { status: 500 },
    );
  }
}

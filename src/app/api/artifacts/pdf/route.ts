import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { generatePdf } from "@/lib/pdf";
import type { ArtifactSection } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface PdfBody {
  title: string;
  sections: ArtifactSection[];
}

const ARTIFACTS_DIR = path.join(process.cwd(), "public", "artifacts");

/** POST /api/artifacts/pdf — génère un .pdf et renvoie son URL. */
export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const body = (await req.json()) as PdfBody;
    if (!body.title || !Array.isArray(body.sections)) {
      return NextResponse.json(
        { error: "Champs 'title' et 'sections' requis." },
        { status: 400 },
      );
    }

    await mkdir(ARTIFACTS_DIR, { recursive: true });
    const fileName = `${randomUUID()}.pdf`;
    const buffer = generatePdf(body.title, body.sections);
    await writeFile(path.join(ARTIFACTS_DIR, fileName), buffer);

    return NextResponse.json({ url: `/artifacts/${fileName}` });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Erreur lors de la génération du PDF.",
      },
      { status: 500 },
    );
  }
}

import { NextRequest } from "next/server";
import { randomUUID } from "crypto";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import prisma from "@/lib/prisma";
import { streamChat } from "@/lib/ollama";
import { detectIntent, systemPromptFor } from "@/lib/intent";
import { generateDocx } from "@/lib/docx";
import { generatePdf } from "@/lib/pdf";
import { encodeSSE, SSE_HEADERS } from "@/lib/sse";
import { deriveTitle, parseMarkdownSections } from "@/lib/utils";
import type {
  ArtifactKind,
  IntentType,
  OllamaChatMessage,
} from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

interface ChatRequestBody {
  conversationId: string | null;
  message: string;
  model: string;
}

const ARTIFACTS_DIR = path.join(process.cwd(), "public", "artifacts");

export async function POST(req: NextRequest): Promise<Response> {
  let body: ChatRequestBody;
  try {
    body = (await req.json()) as ChatRequestBody;
  } catch {
    return new Response(
      JSON.stringify({ error: "Corps de requête JSON invalide." }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    );
  }

  const { message, model } = body;
  let conversationId = body.conversationId;

  if (!message || !message.trim()) {
    return new Response(
      JSON.stringify({ error: "Message vide." }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    );
  }
  if (!model) {
    return new Response(
      JSON.stringify({ error: "Modèle manquant." }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    );
  }

  const intent: IntentType = detectIntent(message);

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (chunk: Uint8Array) => controller.enqueue(chunk);

      try {
        // 1-2. Créer la conversation si nécessaire.
        if (!conversationId) {
          const conv = await prisma.conversation.create({
            data: {
              title: deriveTitle(message),
              model,
            },
          });
          conversationId = conv.id;
        } else {
          await prisma.conversation.update({
            where: { id: conversationId },
            data: { updatedAt: new Date() },
          });
        }

        const cid = conversationId;

        // 3. Persister le message utilisateur.
        await prisma.message.create({
          data: {
            conversationId: cid,
            role: "user",
            content: message,
          },
        });

        // 5. Signaler le début d'un artifact si pertinent.
        const artifactType: ArtifactKind | null =
          intent === "chat" ? null : intent;
        if (artifactType) {
          send(
            encodeSSE({
              type: "artifact_start",
              artifactType,
              conversationId: cid,
            }),
          );
        }

        // 6-7. Construire l'historique pour Ollama.
        const history = await prisma.message.findMany({
          where: { conversationId: cid },
          orderBy: { createdAt: "asc" },
        });

        const ollamaMessages: OllamaChatMessage[] = [
          { role: "system", content: systemPromptFor(intent) },
          ...history.map((m) => ({
            role: m.role as "user" | "assistant",
            content: m.content,
          })),
        ];

        // 8-11. Streamer la réponse d'Ollama.
        let fullContent = "";
        for await (const token of streamChat(ollamaMessages, model)) {
          fullContent += token;
          send(
            encodeSSE({
              type: "token",
              content: token,
              conversationId: cid,
            }),
          );
        }

        // 12. Générer le fichier artifact si docx/pdf.
        let artifactUrl: string | null = null;
        if (artifactType === "docx" || artifactType === "pdf") {
          artifactUrl = await buildDocumentArtifact(
            artifactType,
            fullContent,
          );
        }

        // 13. Persister le message assistant.
        await prisma.message.create({
          data: {
            conversationId: cid,
            role: "assistant",
            content: fullContent,
            artifactUrl,
            artifactType: artifactType ?? null,
          },
        });

        await prisma.conversation.update({
          where: { id: cid },
          data: { updatedAt: new Date() },
        });

        // 14. Évènement final.
        send(
          encodeSSE({
            type: "done",
            fullContent,
            artifactUrl,
            artifactType,
            conversationId: cid,
          }),
        );
      } catch (err) {
        const messageText =
          err instanceof Error ? err.message : "Erreur inconnue.";
        send(encodeSSE({ type: "error", message: messageText }));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, { headers: SSE_HEADERS });
}

/**
 * Construit un .docx ou .pdf à partir du Markdown généré et l'écrit
 * dans /public/artifacts. Retourne l'URL publique.
 */
async function buildDocumentArtifact(
  type: "docx" | "pdf",
  markdown: string,
): Promise<string> {
  const { title, sections } = parseMarkdownSections(markdown);
  await mkdir(ARTIFACTS_DIR, { recursive: true });

  const id = randomUUID();
  const fileName = `${id}.${type}`;
  const filePath = path.join(ARTIFACTS_DIR, fileName);

  const buffer =
    type === "docx"
      ? await generateDocx(title, sections)
      : generatePdf(title, sections);

  await writeFile(filePath, buffer);
  return `/artifacts/${fileName}`;
}

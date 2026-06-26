import { NextRequest } from "next/server";
import { randomUUID } from "crypto";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import prisma from "@/lib/prisma";
import { streamChat } from "@/lib/ollama";
import { detectIntent, systemPromptFor } from "@/lib/intent";
import { classifyClarification, clarificationIntro } from "@/lib/clarify";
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
  /** Passe 2 : on saute la classification (les réponses sont déjà fournies). */
  skipClarification?: boolean;
  /** Réponses retenues aux questions de clarification (pour persistance). */
  clarificationAnswers?: Record<string, string>;
  /** Intent forcé (passe 2 : dérivé du message original, pas des réponses). */
  intentHint?: IntentType;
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

  const { message, model, skipClarification, clarificationAnswers, intentHint } =
    body;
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

  // Passe 2 : on force l'intent du message original (les réponses formatées
  // ne contiennent plus le verbe d'action qui permettrait de le détecter).
  const intent: IntentType = intentHint ?? detectIntent(message);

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

        // 4. Passe 1 — Classification de clarification (two-pass prompting).
        //    Seulement pour les intentions actionnables, et jamais en passe 2.
        if (!skipClarification) {
          const clarify = await classifyClarification(message, intent, model);
          if (clarify.needsClarification) {
            const intro = clarificationIntro(intent);

            send(
              encodeSSE({
                type: "clarification",
                intro,
                questions: clarify.questions,
                conversationId: cid,
              }),
            );

            // Persiste le message assistant porteur des questions.
            await prisma.message.create({
              data: {
                conversationId: cid,
                role: "assistant",
                content: intro,
                clarification: JSON.stringify({
                  questions: clarify.questions,
                  answered: false,
                }),
              },
            });

            await prisma.conversation.update({
              where: { id: cid },
              data: { updatedAt: new Date() },
            });

            // On s'arrête ici : aucune génération tant que l'utilisateur
            // n'a pas répondu (il renverra une requête skipClarification).
            send(
              encodeSSE({
                type: "done",
                fullContent: intro,
                artifactUrl: null,
                artifactType: null,
                conversationId: cid,
              }),
            );
            return;
          }
        } else if (clarificationAnswers) {
          // Passe 2 — marque le précédent bloc de clarification comme répondu.
          await markClarificationAnswered(cid, clarificationAnswers);
        }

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
 * Passe 2 : retrouve le dernier message assistant porteur d'un bloc de
 * clarification non répondu dans la conversation et le marque comme répondu,
 * en y stockant les réponses retenues (pour l'affichage figé au reload).
 */
async function markClarificationAnswered(
  conversationId: string,
  answers: Record<string, string>,
): Promise<void> {
  const pending = await prisma.message.findFirst({
    where: {
      conversationId,
      role: "assistant",
      clarification: { not: null },
    },
    orderBy: { createdAt: "desc" },
  });
  if (!pending?.clarification) return;

  try {
    const parsed = JSON.parse(pending.clarification) as {
      answered?: boolean;
    };
    if (parsed.answered) return;
    await prisma.message.update({
      where: { id: pending.id },
      data: {
        clarification: JSON.stringify({ ...parsed, answered: true, answers }),
      },
    });
  } catch {
    /* clarification illisible : on ignore */
  }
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

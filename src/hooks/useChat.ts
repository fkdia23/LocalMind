"use client";

import { useCallback, useRef, useState } from "react";
import { v4 as uuidv4 } from "uuid";
import { useChatStore } from "@/stores/chatStore";
import { detectIntent } from "@/lib/intent";
import { parseSSEBuffer } from "@/lib/sse";
import { extractCodeBlock } from "@/lib/utils";
import type { Artifact, IntentType, Message } from "@/types";

interface UseChatOptions {
  initialMessages?: Message[];
  conversationId?: string | null;
  /** Appelé quand une nouvelle conversation est créée côté serveur. */
  onConversationCreated?: (id: string) => void;
}

interface UseChatReturn {
  messages: Message[];
  isStreaming: boolean;
  currentIntent: IntentType;
  artifact: Artifact | null;
  sendMessage: (text: string) => Promise<void>;
  error: string | null;
}

const MAX_RETRIES = 3;
const BACKOFF_MS = [1000, 2000, 4000];

export function useChat(options: UseChatOptions = {}): UseChatReturn {
  const { initialMessages = [], onConversationCreated } = options;

  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [isStreaming, setIsStreaming] = useState(false);
  const [currentIntent, setCurrentIntent] = useState<IntentType>("chat");
  const [error, setError] = useState<string | null>(null);

  const conversationIdRef = useRef<string | null>(
    options.conversationId ?? null,
  );

  const selectedModel = useChatStore((s) => s.selectedModel);
  const openArtifact = useChatStore((s) => s.openArtifact);
  const currentArtifact = useChatStore((s) => s.currentArtifact);
  const touchConversation = useChatStore((s) => s.touchConversation);

  const streamOnce = useCallback(
    async (text: string, assistantId: string): Promise<void> => {
      const response = await fetch("/api/chat/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: conversationIdRef.current,
          message: text,
          model: selectedModel,
        }),
      });

      if (!response.ok || !response.body) {
        throw new Error(`Le serveur a répondu ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let fullContent = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const { events, rest } = parseSSEBuffer(buffer);
        buffer = rest;

        for (const event of events) {
          switch (event.type) {
            case "token": {
              if (
                event.conversationId &&
                !conversationIdRef.current
              ) {
                conversationIdRef.current = event.conversationId;
                onConversationCreated?.(event.conversationId);
              }
              fullContent += event.content;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, content: fullContent }
                    : m,
                ),
              );
              break;
            }
            case "artifact_start": {
              if (
                event.conversationId &&
                !conversationIdRef.current
              ) {
                conversationIdRef.current = event.conversationId;
                onConversationCreated?.(event.conversationId);
              }
              // L'aperçu se construira à partir du contenu final.
              break;
            }
            case "done": {
              const finalContent = event.fullContent || fullContent;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? {
                        ...m,
                        content: finalContent,
                        artifactUrl: event.artifactUrl,
                        artifactType: event.artifactType,
                      }
                    : m,
                ),
              );

              if (event.conversationId) {
                touchConversation(event.conversationId);
              }

              buildArtifact(
                event.artifactType,
                event.artifactUrl,
                finalContent,
              );
              return;
            }
            case "error": {
              throw new Error(event.message);
            }
          }
        }
      }
    },
    [selectedModel, onConversationCreated, touchConversation],
  );

  const buildArtifact = useCallback(
    (
      artifactType: Artifact["type"] | null,
      artifactUrl: string | null,
      content: string,
    ): void => {
      if (!artifactType) return;

      if (artifactType === "code") {
        const block = extractCodeBlock(content);
        if (block) {
          openArtifact({
            type: "code",
            title: "Code généré",
            code: block.code,
            language: block.language,
          });
        }
        return;
      }

      // docx / pdf
      openArtifact({
        type: artifactType,
        title: extractTitle(content) ?? "Document",
        url: artifactUrl,
        fileName: artifactUrl ? artifactUrl.split("/").pop() : undefined,
        sections: [],
      });
    },
    [openArtifact],
  );

  const sendMessage = useCallback(
    async (text: string): Promise<void> => {
      const trimmed = text.trim();
      if (!trimmed || isStreaming) return;

      setError(null);
      const intent = detectIntent(trimmed);
      setCurrentIntent(intent);

      const userMessage: Message = {
        id: uuidv4(),
        conversationId: conversationIdRef.current ?? "",
        role: "user",
        content: trimmed,
        createdAt: new Date().toISOString(),
      };
      const assistantId = uuidv4();
      const assistantMessage: Message = {
        id: assistantId,
        conversationId: conversationIdRef.current ?? "",
        role: "assistant",
        content: "",
        createdAt: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, userMessage, assistantMessage]);
      setIsStreaming(true);

      let attempt = 0;
      while (attempt < MAX_RETRIES) {
        try {
          await streamOnce(trimmed, assistantId);
          setIsStreaming(false);
          return;
        } catch (err) {
          attempt += 1;
          if (attempt >= MAX_RETRIES) {
            setError(
              err instanceof Error
                ? err.message
                : "Erreur de communication avec le serveur.",
            );
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId && !m.content
                  ? {
                      ...m,
                      content:
                        "_Une erreur est survenue lors de la génération._",
                    }
                  : m,
              ),
            );
            setIsStreaming(false);
            return;
          }
          await new Promise((r) =>
            setTimeout(r, BACKOFF_MS[attempt - 1] ?? 4000),
          );
        }
      }
    },
    [isStreaming, streamOnce],
  );

  return {
    messages,
    isStreaming,
    currentIntent,
    artifact: currentArtifact,
    sendMessage,
    error,
  };
}

function extractTitle(content: string): string | null {
  const match = content.match(/^#\s+(.*)$/m);
  return match ? match[1].trim() : null;
}

import type { SSEEvent } from "@/types";

/**
 * Helpers SSE côté serveur (encodage) et côté client (parsing).
 */

const encoder = new TextEncoder();

/** Encode un évènement au format SSE : `data: {...}\n\n`. */
export function encodeSSE(event: SSEEvent): Uint8Array {
  return encoder.encode(`data: ${JSON.stringify(event)}\n\n`);
}

/**
 * Parse un buffer texte SSE accumulé et renvoie les évènements complets
 * + le reste non terminé (à reconserver pour le prochain chunk).
 */
export function parseSSEBuffer(buffer: string): {
  events: SSEEvent[];
  rest: string;
} {
  const events: SSEEvent[] = [];
  const parts = buffer.split("\n\n");
  // Le dernier élément peut être incomplet : on le garde.
  const rest = parts.pop() ?? "";

  for (const part of parts) {
    const line = part.trim();
    if (!line.startsWith("data:")) continue;
    const json = line.slice(line.indexOf("data:") + 5).trim();
    if (!json) continue;
    try {
      events.push(JSON.parse(json) as SSEEvent);
    } catch {
      /* fragment invalide ignoré */
    }
  }

  return { events, rest };
}

/** En-têtes standard d'une réponse SSE. */
export const SSE_HEADERS: HeadersInit = {
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-cache, no-transform",
  Connection: "keep-alive",
  "X-Accel-Buffering": "no",
};

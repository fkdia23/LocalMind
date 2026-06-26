import type { OllamaChatMessage, OllamaModel } from "@/types";

const OLLAMA_BASE_URL =
  process.env.OLLAMA_BASE_URL ?? "http://ollama:11434";

interface OllamaTagsResponse {
  models?: Array<{
    name: string;
    size: number;
  }>;
}

interface OllamaStreamLine {
  message?: {
    role: string;
    content: string;
  };
  done: boolean;
  error?: string;
}

/**
 * Stream une complétion de chat depuis Ollama.
 * Yield chaque token texte (delta) au fur et à mesure.
 */
export async function* streamChat(
  messages: OllamaChatMessage[],
  model: string,
): AsyncGenerator<string, void, unknown> {
  const response = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      messages,
      stream: true,
    }),
  });

  if (!response.ok || !response.body) {
    const text = await response.text().catch(() => "");
    throw new Error(
      `Ollama a répondu ${response.status} ${response.statusText} ${text}`.trim(),
    );
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });

    // Le stream Ollama est du NDJSON : une ligne JSON par chunk.
    let newlineIndex: number;
    while ((newlineIndex = buffer.indexOf("\n")) !== -1) {
      const line = buffer.slice(0, newlineIndex).trim();
      buffer = buffer.slice(newlineIndex + 1);
      if (!line) continue;

      let parsed: OllamaStreamLine;
      try {
        parsed = JSON.parse(line) as OllamaStreamLine;
      } catch {
        continue;
      }

      if (parsed.error) {
        throw new Error(parsed.error);
      }

      const token = parsed.message?.content;
      if (token) {
        yield token;
      }

      if (parsed.done) {
        return;
      }
    }
  }

  // Flush d'une éventuelle dernière ligne sans saut de ligne final.
  const tail = buffer.trim();
  if (tail) {
    try {
      const parsed = JSON.parse(tail) as OllamaStreamLine;
      const token = parsed.message?.content;
      if (token) yield token;
    } catch {
      /* ignore */
    }
  }
}

interface OllamaChatResponse {
  message?: { role: string; content: string };
  error?: string;
}

/**
 * Appel de chat NON streamé avec décodage JSON forcé (`format: "json"`).
 * Utilisé pour la passe de classification (clarification) : déterministe,
 * plafonné en tokens, et interruptible via `signal`.
 * Retourne le contenu brut (chaîne JSON) renvoyé par le modèle.
 */
export async function chatJSON(
  messages: OllamaChatMessage[],
  model: string,
  signal?: AbortSignal,
): Promise<string> {
  const response = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal,
    body: JSON.stringify({
      model,
      messages,
      stream: false,
      format: "json",
      options: { temperature: 0, num_predict: 400 },
    }),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(
      `Ollama (classify) a répondu ${response.status} ${text}`.trim(),
    );
  }

  const data = (await response.json()) as OllamaChatResponse;
  if (data.error) throw new Error(data.error);
  return data.message?.content ?? "";
}

/** Liste les modèles installés dans Ollama. */
export async function listModels(): Promise<OllamaModel[]> {
  const response = await fetch(`${OLLAMA_BASE_URL}/api/tags`, {
    method: "GET",
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Ollama /api/tags a répondu ${response.status}`);
  }

  const data = (await response.json()) as OllamaTagsResponse;
  return (data.models ?? []).map((m) => ({
    name: m.name,
    size: m.size,
  }));
}

/** Vérifie qu'Ollama est joignable. */
export async function checkHealth(): Promise<boolean> {
  try {
    const response = await fetch(`${OLLAMA_BASE_URL}/api/tags`, {
      method: "GET",
      cache: "no-store",
    });
    return response.ok;
  } catch {
    return false;
  }
}

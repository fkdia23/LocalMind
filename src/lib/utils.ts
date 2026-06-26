import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { ArtifactSection, ClarifyQuestion } from "@/types";

/** Fusion de classes Tailwind (pattern shadcn/ui). */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/** Tronque proprement une chaîne pour servir de titre de conversation. */
export function deriveTitle(message: string, max = 60): string {
  const clean = message.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean || "Nouvelle conversation";
  return `${clean.slice(0, max).trim()}…`;
}

/** Formate une taille en octets vers une unité lisible. */
export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  const value = bytes / Math.pow(1024, i);
  return `${value.toFixed(value >= 10 || i === 0 ? 0 : 1)} ${units[i]}`;
}

/**
 * Découpe un contenu Markdown en sections exploitables pour docx/pdf.
 * - `# Titre`  → titre du document
 * - `## Heading` → début d'une section
 * - le texte qui suit alimente la section courante
 */
export function parseMarkdownSections(markdown: string): {
  title: string;
  sections: ArtifactSection[];
} {
  const lines = markdown.split("\n");
  let title = "";
  const sections: ArtifactSection[] = [];
  let current: ArtifactSection | null = null;

  const pushCurrent = () => {
    if (current) {
      current.content = current.content.trim();
      sections.push(current);
      current = null;
    }
  };

  for (const raw of lines) {
    const line = raw.replace(/\r$/, "");
    const h1 = line.match(/^#\s+(.*)$/);
    const h2 = line.match(/^#{2,3}\s+(.*)$/);

    if (h1 && !title) {
      title = stripInlineMd(h1[1]).trim();
      continue;
    }
    if (h2) {
      pushCurrent();
      current = { heading: stripInlineMd(h2[1]).trim(), content: "" };
      continue;
    }

    if (!current) {
      current = { heading: "", content: "" };
    }
    current.content += `${stripInlineMd(line)}\n`;
  }
  pushCurrent();

  // Aucune section détectée → tout le corps dans une section unique.
  const meaningful = sections.filter(
    (s) => s.heading || s.content.trim().length > 0,
  );

  if (meaningful.length === 0) {
    meaningful.push({ heading: "", content: stripInlineMd(markdown).trim() });
  }

  return {
    title: title || "Document",
    sections: meaningful,
  };
}

/** Retire le balisage Markdown inline pour un rendu document propre. */
function stripInlineMd(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/^\s*[-*+]\s+/, "• ")
    .replace(/^\s*\d+\.\s+/, (m) => m.trim() + " ");
}

/**
 * Passe 2 du two-pass prompting : formate les réponses de l'utilisateur en
 * un message `user` concis, ajouté à l'historique avant la génération réelle.
 */
export function buildEnrichedAnswer(
  questions: ClarifyQuestion[],
  answers: Record<string, string>,
): string {
  const parts = questions
    .map((q) => {
      const value = answers[q.id]?.trim();
      if (!value) return null;
      const label = q.label.replace(/\s*[?:]\s*$/, "");
      return `${label} : ${value}`;
    })
    .filter((p): p is string => p !== null);

  return parts.length ? `${parts.join(". ")}.` : "";
}

/**
 * Extrait le premier bloc de code ```lang\n...``` d'un contenu Markdown.
 */
export function extractCodeBlock(markdown: string): {
  language: string;
  code: string;
} | null {
  const match = markdown.match(/```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```/);
  if (!match) return null;
  return {
    language: match[1] || "text",
    code: match[2].replace(/\n$/, ""),
  };
}

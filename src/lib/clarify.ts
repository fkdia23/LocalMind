import { chatJSON } from "@/lib/ollama";
import type {
  ClarifyQuestion,
  ClarifyResult,
  IntentType,
} from "@/types";

/**
 * Passe 1 du two-pass prompting : on demande à Ollama, avant toute
 * génération, si le message utilisateur est trop vague et, le cas échéant,
 * 2 à 4 questions de clarification.
 *
 * Principes :
 * - fail-open : toute erreur (timeout, JSON cassé, Ollama down) renvoie
 *   `needsClarification: false` → on génère normalement, jamais bloquant ;
 * - le modèle propose, le code garantit : `sanitize()` borne le nombre de
 *   questions/options quoi que renvoie le modèle.
 */

const EMPTY: ClarifyResult = {
  needsClarification: false,
  reason: "",
  questions: [],
};

const CLASSIFY_TIMEOUT_MS = 3500;

/** Map l'intention détectée vers le type d'artefact mentionné au modèle. */
function artifactLabel(intent: IntentType): string {
  switch (intent) {
    case "docx":
      return "un document Word (rapport, lettre, note…)";
    case "pdf":
      return "un document PDF";
    case "code":
      return "du code / un script";
    default:
      return "une réponse";
  }
}

function classifierPrompt(intent: IntentType): string {
  return [
    "Tu es un système de classification. Analyse le message de l'utilisateur,",
    `qui souhaite produire ${artifactLabel(intent)}.`,
    "Réponds UNIQUEMENT en JSON valide, sans aucun texte autour.",
    "",
    "Format EXACT de réponse :",
    '{"needsClarification": true|false, "reason": "string court",',
    '"questions": [{"id":"q1","label":"...","options":["...","...","..."],"allowOther":true}]}',
    "",
    "Règles :",
    "- needsClarification = false si le message précise DÉJÀ au moins le public",
    "  cible, le format, la longueur, le style ou un contexte clair.",
    "- needsClarification = true si le message est un verbe d'action + un",
    "  artefact générique SANS aucun de ces modificateurs.",
    "- Entre 2 et 3 questions maximum, jamais plus.",
    "- Chaque question a exactement 3 options courtes (2 à 4 mots) + allowOther=true.",
    "- Les questions doivent cibler ce qui manque (public, niveau de détail,",
    "  format, ton, angle).",
    "- Si needsClarification = false, renvoie un tableau questions vide.",
    "- Tout en français.",
  ].join("\n");
}

/** Phrase d'intro figée affichée au-dessus des chips. */
export function clarificationIntro(intent: IntentType): string {
  switch (intent) {
    case "code":
      return "Quelques précisions pour générer le bon code :";
    case "pdf":
      return "Quelques précisions pour cibler le PDF :";
    case "docx":
      return "Quelques précisions pour cibler le document :";
    default:
      return "Quelques précisions avant de répondre :";
  }
}

/** Borne et nettoie ce que renvoie le modèle (jamais de confiance aveugle). */
function sanitize(raw: unknown): ClarifyResult {
  if (typeof raw !== "object" || raw === null) return EMPTY;
  const obj = raw as Record<string, unknown>;

  if (obj.needsClarification !== true) return EMPTY;
  if (!Array.isArray(obj.questions)) return EMPTY;

  const questions: ClarifyQuestion[] = [];
  for (const q of obj.questions) {
    if (typeof q !== "object" || q === null) continue;
    const item = q as Record<string, unknown>;
    const label = typeof item.label === "string" ? item.label.trim() : "";
    if (!label) continue;

    const options = Array.isArray(item.options)
      ? item.options
          .filter((o): o is string => typeof o === "string")
          .map((o) => o.trim())
          .filter(Boolean)
          .slice(0, 4)
      : [];
    if (options.length < 2) continue;

    questions.push({
      id: `q${questions.length + 1}`,
      label,
      options,
      allowOther: true,
    });

    if (questions.length >= 3) break;
  }

  if (questions.length < 2) return EMPTY;

  return {
    needsClarification: true,
    reason: typeof obj.reason === "string" ? obj.reason : "",
    questions,
  };
}

export async function classifyClarification(
  message: string,
  intent: IntentType,
  model: string,
): Promise<ClarifyResult> {
  // Le chat simple ne déclenche jamais la clarification.
  if (intent === "chat") return EMPTY;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CLASSIFY_TIMEOUT_MS);

  try {
    const raw = await chatJSON(
      [
        { role: "system", content: classifierPrompt(intent) },
        { role: "user", content: message },
      ],
      model,
      controller.signal,
    );
    return sanitize(JSON.parse(raw));
  } catch {
    return EMPTY;
  } finally {
    clearTimeout(timer);
  }
}

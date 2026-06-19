import type { IntentType } from "@/types";

/**
 * Détection d'intention purement heuristique (zéro appel LLM).
 * Ordre de priorité : pdf > docx > code > chat.
 */
export function detectIntent(message: string): IntentType {
  const msg = message.toLowerCase();

  const actionVerb =
    /g[eé]n[eè]re|cr[eé]e|cr[eé]er|[eé]cris|[eé]cri[s|re]|r[eé]dige|produis|fais/.test(
      msg,
    );

  // PDF — vérifié avant docx car plus spécifique.
  if (actionVerb && /\bpdf\b/.test(msg)) {
    return "pdf";
  }

  // Document Word / rapport.
  if (
    actionVerb &&
    /document|word|\.docx|rapport|fichier|lettre|cv|contrat|note de synth[eè]se/.test(
      msg,
    )
  ) {
    return "docx";
  }

  // Code / script.
  if (
    /\bcode\b|script|fonction|impl[eé]mente|impl[eé]menter|programme|classe|algorithme|composant|api|endpoint|requ[eê]te sql/.test(
      msg,
    )
  ) {
    return "code";
  }

  return "chat";
}

/**
 * System prompt injecté côté serveur selon l'intention détectée.
 * S'inspire des "skills" de Claude : on cadre le format de sortie.
 */
export function systemPromptFor(intent: IntentType): string {
  switch (intent) {
    case "docx":
      return [
        "Tu es LocalMind, un assistant qui rédige des documents structurés en français.",
        "Réponds en Markdown clair et hiérarchisé.",
        "Commence par un titre de premier niveau (# Titre).",
        "Découpe le contenu en sections avec des titres de second niveau (## Section).",
        "Rédige des paragraphes complets et professionnels sous chaque section.",
      ].join(" ");
    case "pdf":
      return [
        "Tu es LocalMind, un assistant qui produit des documents destinés à un export PDF.",
        "Réponds en Markdown structuré.",
        "Commence par un titre de premier niveau (# Titre), puis des sections (## Section).",
        "Rédige un contenu soigné, prêt à être mis en page.",
      ].join(" ");
    case "code":
      return [
        "Tu es LocalMind, un assistant de programmation.",
        "Fournis du code correct et complet dans un unique bloc de code Markdown avec le bon langage.",
        "Ajoute une brève explication avant ou après le bloc de code si nécessaire.",
      ].join(" ");
    case "chat":
    default:
      return [
        "Tu es LocalMind, un assistant IA serviable et précis qui répond en français.",
        "Utilise le Markdown quand c'est pertinent (titres, listes, tableaux, blocs de code).",
      ].join(" ");
  }
}

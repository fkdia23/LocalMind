export type Role = "user" | "assistant";

export type IntentType = "chat" | "code" | "docx" | "pdf";

export interface Message {
  id: string;
  conversationId: string;
  role: Role;
  content: string;
  artifactUrl?: string | null;
  artifactType?: string | null;
  /** Bloc de clarification attaché à un message assistant (two-pass). */
  clarification?: ClarifyState | null;
  createdAt: string;
}

/* ── Clarification (two-pass prompting) ─────────────────────────────── */

export interface ClarifyQuestion {
  id: string;
  label: string;
  /** 2 à 4 options courtes proposées en chips. */
  options: string[];
  /** Autorise l'option « Autre… » avec saisie libre. */
  allowOther: boolean;
}

export interface ClarifyResult {
  needsClarification: boolean;
  reason: string;
  questions: ClarifyQuestion[];
}

/** État persisté/affiché d'un bloc de clarification. */
export interface ClarifyState {
  questions: ClarifyQuestion[];
  answered: boolean;
  /** Réponses retenues, indexées par id de question. */
  answers?: Record<string, string>;
}

export interface Conversation {
  id: string;
  title: string;
  model: string;
  createdAt: string;
  updatedAt: string;
}

export interface OllamaModel {
  name: string;
  size: number;
}

export interface OllamaChatMessage {
  role: Role | "system";
  content: string;
}

export interface ArtifactSection {
  heading: string;
  content: string;
}

export type ArtifactKind = "docx" | "pdf" | "code";

export interface Artifact {
  type: ArtifactKind;
  title: string;
  /** Code source (artifacts de type "code") */
  code?: string;
  /** Langage du bloc de code, pour la coloration syntaxique */
  language?: string;
  /** Sections rendues pour les documents (docx/pdf) */
  sections?: ArtifactSection[];
  /** URL de téléchargement du fichier généré (docx/pdf) */
  url?: string | null;
  fileName?: string;
}

export type GroupKey = "today" | "yesterday" | "week" | "older";

export type GroupedConversations = Record<GroupKey, Conversation[]>;

/* ── Évènements SSE émis par /api/chat/stream ───────────────────────── */

export interface SSETokenEvent {
  type: "token";
  content: string;
  conversationId: string;
}

export interface SSEArtifactStartEvent {
  type: "artifact_start";
  artifactType: ArtifactKind;
  conversationId: string;
}

export interface SSEClarificationEvent {
  type: "clarification";
  /** Courte intro affichée au-dessus des questions. */
  intro: string;
  questions: ClarifyQuestion[];
  conversationId: string;
}

export interface SSEDoneEvent {
  type: "done";
  fullContent: string;
  artifactUrl: string | null;
  artifactType: ArtifactKind | null;
  conversationId: string;
}

export interface SSEErrorEvent {
  type: "error";
  message: string;
}

export type SSEEvent =
  | SSETokenEvent
  | SSEArtifactStartEvent
  | SSEClarificationEvent
  | SSEDoneEvent
  | SSEErrorEvent;

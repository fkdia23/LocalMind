export type Role = "user" | "assistant";

export type IntentType = "chat" | "code" | "docx" | "pdf";

export interface Message {
  id: string;
  conversationId: string;
  role: Role;
  content: string;
  artifactUrl?: string | null;
  artifactType?: string | null;
  createdAt: string;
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
  | SSEDoneEvent
  | SSEErrorEvent;

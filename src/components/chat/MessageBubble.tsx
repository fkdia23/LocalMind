"use client";

import * as React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";
import {
  Check,
  Copy,
  Download,
  FileText,
  RotateCcw,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { StreamingCursor } from "@/components/chat/StreamingCursor";
import { ClarificationCard } from "@/components/chat/ClarificationCard";
import { useChatStore } from "@/stores/chatStore";
import { cn, extractCodeBlock } from "@/lib/utils";
import type { ClarifyQuestion, Message } from "@/types";

interface MessageBubbleProps {
  message: Message;
  isStreaming: boolean;
  isLast?: boolean;
  onSubmitClarification?: (
    messageId: string,
    questions: ClarifyQuestion[],
    answers: Record<string, string>,
  ) => void | Promise<void>;
}

export function MessageBubble({
  message,
  isStreaming,
  isLast,
  onSubmitClarification,
}: MessageBubbleProps) {
  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="ml-auto max-w-[80%] rounded-[18px_18px_4px_18px] bg-muted px-4 py-2.5 text-sm text-foreground">
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <AssistantMessage
      message={message}
      isStreaming={isStreaming}
      isLast={isLast}
      onSubmitClarification={onSubmitClarification}
    />
  );
}

function AssistantMessage({
  message,
  isStreaming,
  isLast,
  onSubmitClarification,
}: MessageBubbleProps) {
  const [copied, setCopied] = React.useState(false);
  const [feedback, setFeedback] = React.useState<"up" | "down" | null>(null);
  const openArtifact = useChatStore((s) => s.openArtifact);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  };

  const handleOpenArtifact = () => {
    if (message.artifactType === "code") {
      const block = extractCodeBlock(message.content);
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
    if (
      message.artifactType === "docx" ||
      message.artifactType === "pdf"
    ) {
      const titleMatch = message.content.match(/^#\s+(.*)$/m);
      openArtifact({
        type: message.artifactType,
        title: titleMatch ? titleMatch[1].trim() : "Document",
        url: message.artifactUrl,
        fileName: message.artifactUrl
          ? message.artifactUrl.split("/").pop()
          : undefined,
      });
    }
  };

  return (
    <div className="group flex w-full flex-col">
      <div className="prose-localmind max-w-none text-foreground">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={{
            code({ className, children, ...props }) {
              const match = /language-(\w+)/.exec(className ?? "");
              const isInline = !match;
              if (isInline) {
                return (
                  <code className={className} {...props}>
                    {children}
                  </code>
                );
              }
              return (
                <SyntaxHighlighter
                  language={match[1]}
                  style={oneDark}
                  PreTag="div"
                  customStyle={{
                    margin: 0,
                    borderRadius: "var(--radius)",
                    fontSize: "0.85rem",
                  }}
                >
                  {String(children).replace(/\n$/, "")}
                </SyntaxHighlighter>
              );
            },
          }}
        >
          {message.content}
        </ReactMarkdown>
        {isStreaming ? <StreamingCursor /> : null}
      </div>

      {/* Bloc de clarification (two-pass prompting). */}
      {message.clarification && onSubmitClarification ? (
        <ClarificationCard
          messageId={message.id}
          state={message.clarification}
          interactive={Boolean(isLast) && !message.clarification.answered}
          onSubmit={onSubmitClarification}
        />
      ) : null}

      {/* Carte artifact (document généré). */}
      {message.artifactType &&
      (message.artifactUrl || message.artifactType === "code") ? (
        <button
          onClick={handleOpenArtifact}
          className="mt-3 flex w-full max-w-sm items-center gap-3 rounded border border-accent/40 bg-muted px-3 py-2.5 text-left transition-colors hover:bg-muted/70"
        >
          <FileText className="h-5 w-5 text-accent" />
          <div className="flex-1 overflow-hidden">
            <p className="truncate text-sm font-medium text-foreground">
              {message.artifactType === "code"
                ? "Code généré"
                : message.artifactUrl?.split("/").pop()}
            </p>
            <p className="text-xs uppercase text-muted-foreground">
              {message.artifactType}
            </p>
          </div>
          {message.artifactUrl ? (
            <Download className="h-4 w-4 text-muted-foreground" />
          ) : null}
        </button>
      ) : null}

      {/* Actions post-génération. */}
      {!isStreaming && message.content.length > 0 ? (
        <div className="mt-2 flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
          <ActionButton
            label="Copier"
            onClick={handleCopy}
            active={copied}
          >
            {copied ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </ActionButton>
          <ActionButton
            label="Régénérer"
            onClick={() => window.location.reload()}
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </ActionButton>
          <ActionButton
            label="J'aime"
            onClick={() => setFeedback("up")}
            active={feedback === "up"}
          >
            <ThumbsUp className="h-3.5 w-3.5" />
          </ActionButton>
          <ActionButton
            label="Je n'aime pas"
            onClick={() => setFeedback("down")}
            active={feedback === "down"}
          >
            <ThumbsDown className="h-3.5 w-3.5" />
          </ActionButton>
        </div>
      ) : null}
    </div>
  );
}

interface ActionButtonProps {
  label: string;
  onClick: () => void;
  active?: boolean;
  children: React.ReactNode;
}

function ActionButton({
  label,
  onClick,
  active,
  children,
}: ActionButtonProps) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        "rounded p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
        active && "text-accent",
      )}
    >
      {children}
    </button>
  );
}

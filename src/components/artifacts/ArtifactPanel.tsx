"use client";

import * as React from "react";
import { Check, Copy, Download, X } from "lucide-react";
import { useChatStore } from "@/stores/chatStore";
import { ArtifactCode } from "@/components/artifacts/ArtifactCode";
import { ArtifactDocument } from "@/components/artifacts/ArtifactDocument";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function ArtifactPanel() {
  const artifactOpen = useChatStore((s) => s.artifactOpen);
  const artifact = useChatStore((s) => s.currentArtifact);
  const closeArtifact = useChatStore((s) => s.closeArtifact);
  const [copied, setCopied] = React.useState(false);

  if (!artifact) return null;

  const isCode = artifact.type === "code";

  const handleCopy = async () => {
    const text = isCode ? (artifact.code ?? "") : artifact.title;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  };

  const handleDownload = () => {
    if (isCode) {
      const blob = new Blob([artifact.code ?? ""], {
        type: "text/plain;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${artifact.title || "code"}.${ext(artifact.language)}`;
      a.click();
      URL.revokeObjectURL(url);
      return;
    }
    if (artifact.url) {
      const a = document.createElement("a");
      a.href = artifact.url;
      a.download = artifact.fileName ?? "";
      a.click();
    }
  };

  return (
    <aside
      className={cn(
        "fixed right-0 top-0 z-40 h-full w-[420px] max-w-full border-l-2 border-accent bg-muted shadow-2xl transition-transform duration-300 ease-out",
        artifactOpen ? "translate-x-0" : "translate-x-full",
      )}
    >
      <div className="flex h-full flex-col">
        <header className="flex items-center justify-between border-b border-border px-4 py-3">
          <div className="flex flex-col overflow-hidden">
            <span className="truncate text-sm font-semibold text-foreground">
              {isCode ? "Code généré" : artifact.title}
            </span>
            <span className="text-[10px] uppercase text-muted-foreground">
              {isCode
                ? (artifact.language ?? "text")
                : (artifact.fileName ?? artifact.type)}
            </span>
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Fermer le panneau"
            onClick={closeArtifact}
          >
            <X className="h-4 w-4" />
          </Button>
        </header>

        <div className="flex-1 overflow-hidden bg-background p-3">
          {isCode ? (
            <ArtifactCode
              code={artifact.code ?? ""}
              language={artifact.language}
            />
          ) : (
            <ArtifactDocument artifact={artifact} />
          )}
        </div>

        <footer className="flex items-center gap-2 border-t border-border px-4 py-3">
          <Button
            onClick={handleDownload}
            disabled={!isCode && !artifact.url}
            className="flex-1 gap-2"
          >
            <Download className="h-4 w-4" />
            Télécharger
          </Button>
          <Button variant="outline" onClick={handleCopy} className="gap-2">
            {copied ? (
              <Check className="h-4 w-4" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
            Copier
          </Button>
        </footer>
      </div>
    </aside>
  );
}

function ext(language?: string): string {
  switch (language) {
    case "typescript":
    case "ts":
      return "ts";
    case "javascript":
    case "js":
      return "js";
    case "python":
    case "py":
      return "py";
    case "json":
      return "json";
    case "bash":
    case "sh":
      return "sh";
    case "html":
      return "html";
    case "css":
      return "css";
    default:
      return "txt";
  }
}

"use client";

import { FileText } from "lucide-react";
import type { Artifact } from "@/types";

interface ArtifactDocumentProps {
  artifact: Artifact;
}

export function ArtifactDocument({ artifact }: ArtifactDocumentProps) {
  const isPdf = artifact.type === "pdf";

  return (
    <div className="flex h-full flex-col overflow-auto">
      {artifact.url ? (
        isPdf ? (
          <iframe
            src={artifact.url}
            title={artifact.title}
            className="h-full w-full rounded border border-border bg-white"
          />
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded border border-border p-6 text-center">
            <FileText className="h-12 w-12 text-accent" />
            <p className="text-sm font-medium text-foreground">
              {artifact.title}
            </p>
            <p className="text-xs text-muted-foreground">
              Document Word généré. Utilisez « Télécharger » pour l&apos;ouvrir
              dans votre traitement de texte.
            </p>
          </div>
        )
      ) : (
        <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
          Génération du document en cours…
        </div>
      )}
    </div>
  );
}

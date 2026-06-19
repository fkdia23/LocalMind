"use client";

import * as React from "react";
import type { IntentType } from "@/types";

const MESSAGES: Record<IntentType, string[]> = {
  chat: [
    "LocalMind réfléchit",
    "Analyse du contexte",
    "Formulation en cours",
  ],
  docx: [
    "Structuration du document",
    "Génération des sections",
    "Mise en forme finale",
  ],
  pdf: [
    "Préparation du PDF",
    "Organisation du contenu",
    "Finalisation",
  ],
  code: [
    "Analyse du besoin",
    "Écriture du code",
    "Vérification de la logique",
  ],
};

interface LoadingMessageProps {
  intent: IntentType;
}

export function LoadingMessage({ intent }: LoadingMessageProps) {
  const list = MESSAGES[intent] ?? MESSAGES.chat;
  const [index, setIndex] = React.useState(0);

  React.useEffect(() => {
    setIndex(0);
    const interval = setInterval(() => {
      setIndex((i) => (i + 1) % list.length);
    }, 1500);
    return () => clearInterval(interval);
  }, [list]);

  return (
    <div className="flex w-full">
      <span className="loading-dots text-sm italic text-muted-foreground">
        {list[index]}
      </span>
    </div>
  );
}

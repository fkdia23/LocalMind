"use client";

import { useCallback, useEffect, useState } from "react";
import { useChatStore } from "@/stores/chatStore";
import type { OllamaModel } from "@/types";

interface UseModelsReturn {
  models: OllamaModel[];
  selectedModel: string;
  setSelectedModel: (model: string) => void;
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

export function useModels(): UseModelsReturn {
  const [models, setModels] = useState<OllamaModel[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const selectedModel = useChatStore((s) => s.selectedModel);
  const setSelectedModel = useChatStore((s) => s.setSelectedModel);

  const refresh = useCallback(async (): Promise<void> => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/models", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { models: OllamaModel[] };
      setModels(data.models);

      // Si le modèle sélectionné n'existe pas/plus, on prend le premier.
      if (
        data.models.length > 0 &&
        !data.models.some((m) => m.name === selectedModel)
      ) {
        setSelectedModel(data.models[0].name);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les modèles Ollama.",
      );
    } finally {
      setIsLoading(false);
    }
    // selectedModel volontairement hors deps : on ne re-fetch pas au changement.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setSelectedModel]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return {
    models,
    selectedModel,
    setSelectedModel,
    isLoading,
    error,
    refresh,
  };
}

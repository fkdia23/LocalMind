"use client";

import { useModels } from "@/hooks/useModels";
import { formatBytes } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function ModelSelector() {
  const { models, selectedModel, setSelectedModel, isLoading } = useModels();

  return (
    <div className="flex flex-col gap-1">
      <span className="px-1 text-[11px] uppercase tracking-wide text-muted-foreground">
        Modèle
      </span>
      <Select
        value={selectedModel}
        onValueChange={setSelectedModel}
        disabled={isLoading || models.length === 0}
      >
        <SelectTrigger>
          <SelectValue
            placeholder={isLoading ? "Chargement…" : "Sélectionner"}
          />
        </SelectTrigger>
        <SelectContent>
          {models.length === 0 ? (
            <SelectItem value={selectedModel} disabled>
              Aucun modèle Ollama
            </SelectItem>
          ) : (
            models.map((model) => (
              <SelectItem key={model.name} value={model.name}>
                <span className="flex w-full items-center justify-between gap-2">
                  <span className="truncate">{model.name}</span>
                  <span className="flex items-center gap-1.5">
                    <span className="text-[10px] text-muted-foreground">
                      {formatBytes(model.size)}
                    </span>
                    <span className="rounded-full bg-accent px-1.5 py-0.5 text-[9px] font-semibold uppercase text-accent-foreground">
                      local
                    </span>
                  </span>
                </span>
              </SelectItem>
            ))
          )}
        </SelectContent>
      </Select>
    </div>
  );
}

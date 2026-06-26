"use client";

import * as React from "react";
import { ArrowUp } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ClarifyQuestion, ClarifyState } from "@/types";

const OTHER = "__other__";

interface ClarificationCardProps {
  messageId: string;
  state: ClarifyState;
  /** Interactif uniquement pour le dernier message non encore répondu. */
  interactive: boolean;
  onSubmit: (
    messageId: string,
    questions: ClarifyQuestion[],
    answers: Record<string, string>,
  ) => void | Promise<void>;
}

export function ClarificationCard({
  messageId,
  state,
  interactive,
  onSubmit,
}: ClarificationCardProps) {
  const { questions } = state;

  // Sélection par question : soit une option, soit OTHER (saisie libre).
  const [selected, setSelected] = React.useState<Record<string, string>>({});
  const [otherText, setOtherText] = React.useState<Record<string, string>>({});
  const [submitting, setSubmitting] = React.useState(false);

  const resolved = React.useMemo(() => {
    const out: Record<string, string> = {};
    for (const q of questions) {
      const sel = selected[q.id];
      if (sel === OTHER) {
        const text = otherText[q.id]?.trim();
        if (text) out[q.id] = text;
      } else if (sel) {
        out[q.id] = sel;
      }
    }
    return out;
  }, [questions, selected, otherText]);

  const answeredCount = questions.filter((q) => resolved[q.id]).length;
  const progress = questions.length ? answeredCount / questions.length : 0;
  const complete = answeredCount === questions.length;
  const locked = !interactive || state.answered || submitting;

  const handleSubmit = async () => {
    if (!complete || locked) return;
    setSubmitting(true);
    try {
      await onSubmit(messageId, questions, resolved);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className={cn(
        "mt-3 w-full max-w-xl rounded-xl border border-border bg-muted/40 p-4",
        locked && "pointer-events-none opacity-60",
      )}
    >
      {/* Barre de progression fine. */}
      <div className="mb-4 h-0.5 w-full overflow-hidden rounded-full bg-border">
        <div
          className="h-full bg-accent transition-all duration-300"
          style={{ width: `${Math.round(progress * 100)}%` }}
        />
      </div>

      <div className="flex flex-col gap-4">
        {questions.map((q) => {
          const sel = locked ? state.answers?.[q.id] : selected[q.id];
          const otherActive = !locked && selected[q.id] === OTHER;
          return (
            <div key={q.id} className="flex flex-col gap-2">
              <p className="text-sm font-medium text-foreground">{q.label}</p>
              <div className="flex flex-wrap gap-2">
                {q.options.map((opt) => {
                  const active = locked
                    ? state.answers?.[q.id] === opt
                    : sel === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={locked}
                      onClick={() =>
                        setSelected((p) => ({ ...p, [q.id]: opt }))
                      }
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-xs transition-colors",
                        active
                          ? "border-accent bg-accent text-accent-foreground"
                          : "border-border bg-background text-foreground hover:border-accent/60",
                      )}
                    >
                      {opt}
                    </button>
                  );
                })}

                {q.allowOther ? (
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() =>
                      setSelected((p) => ({ ...p, [q.id]: OTHER }))
                    }
                    className={cn(
                      "rounded-full border border-dashed px-3 py-1.5 text-xs transition-colors",
                      otherActive ||
                        (locked &&
                          state.answers?.[q.id] &&
                          !q.options.includes(state.answers[q.id]))
                        ? "border-accent text-accent"
                        : "border-border text-muted-foreground hover:border-accent/60",
                    )}
                  >
                    Autre…
                  </button>
                ) : null}
              </div>

              {/* Champ libre, révélé inline sous la question. */}
              {otherActive ? (
                <input
                  type="text"
                  autoFocus
                  value={otherText[q.id] ?? ""}
                  onChange={(e) =>
                    setOtherText((p) => ({ ...p, [q.id]: e.target.value }))
                  }
                  placeholder="Précisez…"
                  className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-accent focus:outline-none"
                />
              ) : null}
            </div>
          );
        })}
      </div>

      {!locked ? (
        <div className="mt-4 flex items-center justify-between">
          <span className="text-xs text-muted-foreground">
            {answeredCount}/{questions.length} répondu
            {answeredCount > 1 ? "es" : "e"}
          </span>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!complete}
            aria-label="Envoyer les précisions"
            className={cn(
              "flex h-8 items-center gap-1.5 rounded-full bg-accent px-3 text-xs font-medium text-accent-foreground transition-opacity",
              !complete && "opacity-40",
            )}
          >
            Continuer
            <ArrowUp className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}
    </div>
  );
}

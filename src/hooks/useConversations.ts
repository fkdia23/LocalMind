"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useChatStore } from "@/stores/chatStore";
import type {
  Conversation,
  GroupedConversations,
  GroupKey,
} from "@/types";

interface UseConversationsReturn {
  conversations: Conversation[];
  groupedConversations: GroupedConversations;
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  createConversation: (
    title: string,
    model: string,
  ) => Promise<Conversation | null>;
  deleteConversation: (id: string) => Promise<void>;
}

export function useConversations(): UseConversationsReturn {
  const conversations = useChatStore((s) => s.conversations);
  const setConversations = useChatStore((s) => s.setConversations);
  const addConversation = useChatStore((s) => s.addConversation);
  const removeConversation = useChatStore((s) => s.removeConversation);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async (): Promise<void> => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/conversations", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { conversations: Conversation[] };
      setConversations(data.conversations);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les conversations.",
      );
    } finally {
      setIsLoading(false);
    }
  }, [setConversations]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const createConversation = useCallback(
    async (title: string, model: string): Promise<Conversation | null> => {
      try {
        const res = await fetch("/api/conversations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title, model }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const conv = (await res.json()) as Conversation;
        addConversation(conv);
        return conv;
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Impossible de créer la conversation.",
        );
        return null;
      }
    },
    [addConversation],
  );

  const deleteConversation = useCallback(
    async (id: string): Promise<void> => {
      // Optimiste : on retire immédiatement.
      removeConversation(id);
      try {
        const res = await fetch(`/api/conversations/${id}`, {
          method: "DELETE",
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Impossible de supprimer la conversation.",
        );
        // En cas d'échec on resynchronise.
        void refresh();
      }
    },
    [removeConversation, refresh],
  );

  const groupedConversations = useMemo(
    () => groupConversations(conversations),
    [conversations],
  );

  return {
    conversations,
    groupedConversations,
    isLoading,
    error,
    refresh,
    createConversation,
    deleteConversation,
  };
}

function startOfDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export function groupConversations(
  conversations: Conversation[],
): GroupedConversations {
  const groups: GroupedConversations = {
    today: [],
    yesterday: [],
    week: [],
    older: [],
  };

  const now = new Date();
  const todayStart = startOfDay(now);
  const yesterdayStart = todayStart - 24 * 60 * 60 * 1000;
  const weekStart = todayStart - 7 * 24 * 60 * 60 * 1000;

  const sorted = [...conversations].sort(
    (a, b) =>
      new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  );

  for (const conv of sorted) {
    const t = new Date(conv.updatedAt).getTime();
    let key: GroupKey;
    if (t >= todayStart) key = "today";
    else if (t >= yesterdayStart) key = "yesterday";
    else if (t >= weekStart) key = "week";
    else key = "older";
    groups[key].push(conv);
  }

  return groups;
}

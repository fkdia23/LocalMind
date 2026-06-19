import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { Artifact, Conversation } from "@/types";

interface ChatStore {
  conversations: Conversation[];
  currentConversationId: string | null;
  selectedModel: string;
  isDarkMode: boolean;
  artifactOpen: boolean;
  currentArtifact: Artifact | null;

  setConversations: (conversations: Conversation[]) => void;
  setCurrentConversation: (id: string | null) => void;
  setSelectedModel: (model: string) => void;
  toggleDarkMode: () => void;
  setDarkMode: (value: boolean) => void;
  openArtifact: (artifact: Artifact) => void;
  closeArtifact: () => void;
  addConversation: (conv: Conversation) => void;
  removeConversation: (id: string) => void;
  updateConversationTitle: (id: string, title: string) => void;
  touchConversation: (id: string) => void;
}

const DEFAULT_MODEL =
  process.env.NEXT_PUBLIC_DEFAULT_MODEL ?? "mistral";

export const useChatStore = create<ChatStore>()(
  persist(
    (set) => ({
      conversations: [],
      currentConversationId: null,
      selectedModel: DEFAULT_MODEL,
      isDarkMode: false,
      artifactOpen: false,
      currentArtifact: null,

      setConversations: (conversations) => set({ conversations }),

      setCurrentConversation: (id) => set({ currentConversationId: id }),

      setSelectedModel: (model) => set({ selectedModel: model }),

      toggleDarkMode: () =>
        set((state) => ({ isDarkMode: !state.isDarkMode })),

      setDarkMode: (value) => set({ isDarkMode: value }),

      openArtifact: (artifact) =>
        set({ artifactOpen: true, currentArtifact: artifact }),

      closeArtifact: () => set({ artifactOpen: false }),

      addConversation: (conv) =>
        set((state) =>
          state.conversations.some((c) => c.id === conv.id)
            ? state
            : { conversations: [conv, ...state.conversations] },
        ),

      removeConversation: (id) =>
        set((state) => ({
          conversations: state.conversations.filter((c) => c.id !== id),
          currentConversationId:
            state.currentConversationId === id
              ? null
              : state.currentConversationId,
        })),

      updateConversationTitle: (id, title) =>
        set((state) => ({
          conversations: state.conversations.map((c) =>
            c.id === id ? { ...c, title } : c,
          ),
        })),

      touchConversation: (id) =>
        set((state) => {
          const now = new Date().toISOString();
          const updated = state.conversations.map((c) =>
            c.id === id ? { ...c, updatedAt: now } : c,
          );
          updated.sort(
            (a, b) =>
              new Date(b.updatedAt).getTime() -
              new Date(a.updatedAt).getTime(),
          );
          return { conversations: updated };
        }),
    }),
    {
      name: "localmind-store",
      storage: createJSONStorage(() => localStorage),
      // On ne persiste QUE le modèle et le thème.
      partialize: (state) => ({
        selectedModel: state.selectedModel,
        isDarkMode: state.isDarkMode,
      }),
    },
  ),
);

"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useChat } from "@/hooks/useChat";
import { useChatStore } from "@/stores/chatStore";
import { MessageList } from "@/components/chat/MessageList";
import { ChatInput } from "@/components/chat/ChatInput";
import { TopBar } from "@/components/layout/TopBar";
import type { Message } from "@/types";

interface ChatContainerProps {
  conversationId: string | null;
  initialMessages: Message[];
}

export function ChatContainer({
  conversationId,
  initialMessages,
}: ChatContainerProps) {
  const router = useRouter();
  const setCurrentConversation = useChatStore(
    (s) => s.setCurrentConversation,
  );

  React.useEffect(() => {
    setCurrentConversation(conversationId);
  }, [conversationId, setCurrentConversation]);

  const handleConversationCreated = React.useCallback(
    (id: string) => {
      setCurrentConversation(id);
      // Met à jour l'URL sans recharger la page (le state est conservé).
      window.history.replaceState(null, "", `/chat/${id}`);
      // Rafraîchit la sidebar côté serveur.
      router.refresh();
    },
    [router, setCurrentConversation],
  );

  const {
    messages,
    isStreaming,
    currentIntent,
    sendMessage,
    submitClarification,
    error,
  } = useChat({
    conversationId,
    initialMessages,
    onConversationCreated: handleConversationCreated,
  });

  const isEmpty = messages.length === 0;

  return (
    <main className="relative flex h-screen flex-1 flex-col overflow-hidden">
      <TopBar />

      {isEmpty ? (
        <div className="flex flex-1 flex-col items-center justify-center px-4">
          <div className="mb-8 text-center">
            <h1 className="mb-2 text-2xl font-bold text-foreground">
              LocalMind
            </h1>
            <p className="text-sm text-muted-foreground">
              Votre assistant IA 100% local. Posez une question, demandez un
              document Word, un PDF ou du code.
            </p>
          </div>
          <div className="w-full max-w-2xl">
            <ChatInput
              onSend={sendMessage}
              isStreaming={isStreaming}
              autoFocus
            />
          </div>
        </div>
      ) : (
        <>
          <MessageList
            messages={messages}
            isStreaming={isStreaming}
            intent={currentIntent}
            onSubmitClarification={submitClarification}
          />
          <div className="border-t border-border bg-background">
            <div className="mx-auto w-full max-w-3xl px-4 py-4">
              {error ? (
                <p className="mb-2 text-xs text-red-500">{error}</p>
              ) : null}
              <ChatInput onSend={sendMessage} isStreaming={isStreaming} />
            </div>
          </div>
        </>
      )}
    </main>
  );
}

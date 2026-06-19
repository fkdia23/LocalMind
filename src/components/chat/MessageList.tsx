"use client";

import * as React from "react";
import { MessageBubble } from "@/components/chat/MessageBubble";
import { LoadingMessage } from "@/components/chat/LoadingMessage";
import type { IntentType, Message } from "@/types";

interface MessageListProps {
  messages: Message[];
  isStreaming: boolean;
  intent: IntentType;
}

export function MessageList({
  messages,
  isStreaming,
  intent,
}: MessageListProps) {
  const bottomRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const lastMessage = messages[messages.length - 1];
  const showLoading =
    isStreaming &&
    lastMessage?.role === "assistant" &&
    lastMessage.content.length === 0;

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8">
        {messages.map((message, index) => {
          const isLast = index === messages.length - 1;
          return (
            <MessageBubble
              key={message.id}
              message={message}
              isStreaming={isStreaming && isLast && message.role === "assistant"}
            />
          );
        })}

        {showLoading ? <LoadingMessage intent={intent} /> : null}

        <div ref={bottomRef} />
      </div>
    </div>
  );
}

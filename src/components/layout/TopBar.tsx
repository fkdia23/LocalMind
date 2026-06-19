"use client";

import { useChatStore } from "@/stores/chatStore";

export function TopBar() {
  const selectedModel = useChatStore((s) => s.selectedModel);

  return (
    <header className="flex h-12 shrink-0 items-center justify-center border-b border-border px-4 md:justify-between">
      <div className="hidden md:block" />
      <div className="flex items-center gap-2">
        <span className="text-sm font-semibold text-foreground">
          LocalMind
        </span>
        <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] uppercase text-muted-foreground">
          {selectedModel}
        </span>
      </div>
      <div className="hidden items-center gap-1 md:flex">
        <span className="h-2 w-2 rounded-full bg-green-500" />
        <span className="text-[10px] text-muted-foreground">local</span>
      </div>
    </header>
  );
}

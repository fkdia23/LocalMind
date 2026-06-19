"use client";

import * as React from "react";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Conversation } from "@/types";

interface SidebarItemProps {
  conversation: Conversation;
  isActive: boolean;
  onDelete: (id: string) => void;
}

export function SidebarItem({
  conversation,
  isActive,
  onDelete,
}: SidebarItemProps) {
  const handleDelete = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onDelete(conversation.id);
  };

  return (
    <Link
      href={`/chat/${conversation.id}`}
      className={cn(
        "group flex items-center gap-2 rounded px-3 py-2 text-sm transition-colors duration-150 hover:bg-muted",
        isActive
          ? "border-l-2 border-accent bg-muted font-medium text-foreground"
          : "border-l-2 border-transparent text-muted-foreground",
      )}
    >
      <span className="flex-1 truncate">{conversation.title}</span>
      <button
        onClick={handleDelete}
        aria-label="Supprimer la conversation"
        className="opacity-0 transition-opacity hover:text-red-500 group-hover:opacity-100"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </Link>
  );
}

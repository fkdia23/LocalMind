"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Menu, Plus, Search } from "lucide-react";
import { SidebarItem } from "@/components/layout/SidebarItem";
import { ModelSelector } from "@/components/models/ModelSelector";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useConversations } from "@/hooks/useConversations";
import type { GroupedConversations, GroupKey } from "@/types";

const GROUP_LABELS: Record<GroupKey, string> = {
  today: "Aujourd'hui",
  yesterday: "Hier",
  week: "7 derniers jours",
  older: "Plus ancien",
};

const GROUP_ORDER: GroupKey[] = ["today", "yesterday", "week", "older"];

function SidebarContent() {
  const params = useParams();
  const activeId = typeof params?.id === "string" ? params.id : null;
  const { groupedConversations, deleteConversation, isLoading } =
    useConversations();
  const [query, setQuery] = React.useState("");

  const filtered = React.useMemo<GroupedConversations>(() => {
    if (!query.trim()) return groupedConversations;
    const q = query.toLowerCase();
    const result = {
      today: [],
      yesterday: [],
      week: [],
      older: [],
    } as GroupedConversations;
    for (const key of GROUP_ORDER) {
      result[key] = groupedConversations[key].filter((c) =>
        c.title.toLowerCase().includes(q),
      );
    }
    return result;
  }, [groupedConversations, query]);

  const hasAny = GROUP_ORDER.some((k) => filtered[k].length > 0);

  return (
    <div className="flex h-full flex-col bg-background">
      <div className="p-3">
        <Button asChild className="w-full justify-start gap-2">
          <Link href="/chat">
            <Plus className="h-4 w-4" />
            Nouvelle conversation
          </Link>
        </Button>
      </div>

      <div className="px-3 pb-2">
        <div className="flex items-center gap-2 rounded border border-border bg-background px-2">
          <Search className="h-3.5 w-3.5 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher..."
            className="w-full bg-transparent py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 pb-4">
        {isLoading ? (
          <p className="px-3 py-2 text-xs text-muted-foreground">
            Chargement…
          </p>
        ) : !hasAny ? (
          <p className="px-3 py-2 text-xs text-muted-foreground">
            Aucune conversation.
          </p>
        ) : (
          GROUP_ORDER.map((key) =>
            filtered[key].length > 0 ? (
              <div key={key} className="mb-3">
                <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {GROUP_LABELS[key]}
                </p>
                <div className="flex flex-col gap-0.5">
                  {filtered[key].map((conv) => (
                    <SidebarItem
                      key={conv.id}
                      conversation={conv}
                      isActive={conv.id === activeId}
                      onDelete={deleteConversation}
                    />
                  ))}
                </div>
              </div>
            ) : null,
          )
        )}
      </nav>

      <div className="border-t border-border p-3">
        <ModelSelector />
        <div className="mt-2">
          <ThemeToggle />
        </div>
      </div>
    </div>
  );
}

export function Sidebar() {
  const [mobileOpen, setMobileOpen] = React.useState(false);

  return (
    <>
      {/* Desktop : colonne fixe 260px. */}
      <aside className="hidden w-[260px] shrink-0 border-r border-border md:block">
        <SidebarContent />
      </aside>

      {/* Mobile : déclencheur + drawer. */}
      <div className="absolute left-3 top-3 z-30 md:hidden">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Ouvrir le menu"
          onClick={() => setMobileOpen(true)}
        >
          <Menu className="h-5 w-5" />
        </Button>
      </div>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-[280px]">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <div onClick={() => setMobileOpen(false)} className="h-full">
            <SidebarContent />
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

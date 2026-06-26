import { notFound } from "next/navigation";
import prisma from "@/lib/prisma";
import { ChatContainer } from "@/components/chat/ChatContainer";
import { Sidebar } from "@/components/layout/Sidebar";
import { ArtifactPanel } from "@/components/artifacts/ArtifactPanel";
import type { ClarifyState, Message } from "@/types";

export const dynamic = "force-dynamic";

interface PageProps {
  params: { id: string };
}

export default async function ExistingChatPage({ params }: PageProps) {
  const conversation = await prisma.conversation.findUnique({
    where: { id: params.id },
    include: { messages: { orderBy: { createdAt: "asc" } } },
  });

  if (!conversation) {
    notFound();
  }

  const initialMessages: Message[] = conversation.messages.map((m) => ({
    id: m.id,
    conversationId: m.conversationId,
    role: m.role,
    content: m.content,
    artifactUrl: m.artifactUrl,
    artifactType: m.artifactType,
    clarification: parseClarification(m.clarification),
    createdAt: m.createdAt.toISOString(),
  }));

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background">
      <Sidebar />
      <ChatContainer
        conversationId={conversation.id}
        initialMessages={initialMessages}
      />
      <ArtifactPanel />
    </div>
  );
}

/** Désérialise le bloc de clarification persisté (JSON en base). */
function parseClarification(raw: string | null): ClarifyState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as ClarifyState;
    if (!Array.isArray(parsed.questions)) return null;
    return { ...parsed, answered: parsed.answered ?? false };
  } catch {
    return null;
  }
}

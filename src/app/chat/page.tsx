import { ChatContainer } from "@/components/chat/ChatContainer";
import { Sidebar } from "@/components/layout/Sidebar";
import { ArtifactPanel } from "@/components/artifacts/ArtifactPanel";

export const dynamic = "force-dynamic";

export default function NewChatPage() {
  return (
    <div className="flex h-screen w-full overflow-hidden bg-background">
      <Sidebar />
      <ChatContainer conversationId={null} initialMessages={[]} />
      <ArtifactPanel />
    </div>
  );
}

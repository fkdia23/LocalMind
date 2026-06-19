import type { Metadata, Viewport } from "next";
import "@/styles/globals.css";
import { Providers } from "@/components/providers";

export const metadata: Metadata = {
  title: "LocalMind",
  description:
    "Assistant IA 100% local — clone de l'expérience Claude.ai propulsé par Ollama.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#faf9f6",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <body className="font-mono">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

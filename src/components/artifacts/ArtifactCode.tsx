"use client";

import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";

interface ArtifactCodeProps {
  code: string;
  language?: string;
}

export function ArtifactCode({ code, language = "text" }: ArtifactCodeProps) {
  return (
    <div className="h-full overflow-auto">
      <SyntaxHighlighter
        language={language}
        style={oneDark}
        showLineNumbers
        customStyle={{
          margin: 0,
          height: "100%",
          fontSize: "0.8rem",
          background: "transparent",
        }}
      >
        {code}
      </SyntaxHighlighter>
    </div>
  );
}

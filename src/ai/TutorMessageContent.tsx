import React from "react";

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  // Parse **bold** and `inline code` safely without dangerouslySetInnerHTML
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((tok, idx) => {
    if (tok.startsWith("**") && tok.endsWith("**") && tok.length > 4) {
      return <strong key={`${keyPrefix}-b-${idx}`}>{tok.slice(2, -2)}</strong>;
    }
    if (tok.startsWith("`") && tok.endsWith("`") && tok.length > 2) {
      return (
        <code
          key={`${keyPrefix}-c-${idx}`}
          style={{
            fontFamily: '"JetBrains Mono", ui-monospace, monospace',
            fontSize: "0.9em",
            background: "rgba(15, 23, 42, 0.08)",
            padding: "1px 4px",
            borderRadius: 4,
          }}
        >
          {tok.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={`${keyPrefix}-t-${idx}`}>{tok}</React.Fragment>;
  });
}

export const TutorMessageContent: React.FC<{ text: string }> = ({ text }) => {
  // Split fenced code blocks first
  const blocks = text.split(/(```[\s\S]*?```)/g);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
      {blocks.map((block, bIdx) => {
        if (block.startsWith("```") && block.endsWith("```")) {
          const inner = block.slice(3, -3).replace(/^[a-zA-Z0-9_-]+\n/, "");
          return (
            <pre
              key={`pre-${bIdx}`}
              style={{
                margin: "2px 0",
                padding: "7px 9px",
                borderRadius: 6,
                background: "#0f172a",
                color: "#e2e8f0",
                fontFamily: '"JetBrains Mono", ui-monospace, monospace',
                fontSize: "11px",
                overflowX: "auto",
                whiteSpace: "pre-wrap",
              }}
            >
              {inner.trim()}
            </pre>
          );
        }

        const lines = block.split(/\r?\n/);
        return (
          <div key={`blk-${bIdx}`} style={{ display: "flex", flexDirection: "column", gap: 3 }}>
            {lines.map((line, lIdx) => {
              const trimmed = line.trim();
              if (!trimmed) return null;
              if (trimmed.startsWith("- ") || trimmed.startsWith("• ") || trimmed.startsWith("* ")) {
                return (
                  <div key={`li-${lIdx}`} style={{ display: "flex", gap: 6, paddingLeft: 2 }}>
                    <span aria-hidden="true">•</span>
                    <span>{renderInline(trimmed.slice(2), `${bIdx}-${lIdx}`)}</span>
                  </div>
                );
              }
              return <div key={`p-${lIdx}`}>{renderInline(line, `${bIdx}-${lIdx}`)}</div>;
            })}
          </div>
        );
      })}
    </div>
  );
};

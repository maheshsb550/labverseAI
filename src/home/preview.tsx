import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { HomePage } from "./HomePage";
import type { LabMode, SubjectId } from "./data/subjects";

function HomeStandalonePreview() {
  const [lastLaunch, setLastLaunch] = useState<{
    subject: SubjectId;
    mode: LabMode;
  } | null>(null);

  return (
    <>
      <HomePage
        onOpenLab={(subject, mode) => setLastLaunch({ subject, mode })}
        progress={{ ddco: 65 }}
      />
      {lastLaunch && (
        <div
          style={{
            position: "fixed",
            bottom: 16,
            right: 16,
            background: "#0f172a",
            color: "#ffffff",
            padding: "10px 14px",
            borderRadius: 8,
            fontSize: 13,
            boxShadow: "0 4px 14px rgba(0,0,0,0.2)",
            zIndex: 60,
          }}
        >
          onOpenLab(&ldquo;{lastLaunch.subject}&rdquo;, &ldquo;{lastLaunch.mode}&rdquo;)
        </div>
      )}
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <HomeStandalonePreview />
  </StrictMode>
);

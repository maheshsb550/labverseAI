import { Suspense, lazy, useCallback, useEffect, useState } from "react";
import { HomePage } from "./home";
import { LabBuddy, ddcoGuidanceSteps } from "./labbuddy";
import { guidanceSteps as iotGuidanceSteps } from "./labs/iot/data/experimentData";
import { guidanceSteps as chemistryGuidanceSteps } from "./labs/chemistry/data/experimentData";
import {
  buildLabHash,
  computeLabProgressPercent,
  loadLabBuddyEnabled,
  loadSubjectProgress,
  parseLabHash,
  saveLabBuddyEnabled,
  saveSubjectProgress,
  type AppRoute,
  type LabMode,
  type SubjectId,
} from "./utils/labRouter";

const DdcoLab = lazy(() =>
  import("./labs/ddco/DdcoLab").then((m) => ({ default: m.DdcoLab }))
);
const IoTLab = lazy(() =>
  import("./labs/iot").then((m) => ({ default: m.IoTLab }))
);
const ChemistryLab = lazy(() =>
  import("./labs/chemistry").then((m) => ({ default: m.ChemistryLab }))
);

const STEP_COUNTS: Record<SubjectId, number> = {
  ddco: ddcoGuidanceSteps.length,
  iot: iotGuidanceSteps.length,
  chemistry: chemistryGuidanceSteps.length,
};

function LabLoadingFallback({ subject }: { subject: SubjectId }) {
  const label =
    subject === "ddco"
      ? "Digital Logic Laboratory"
      : subject === "iot"
      ? "IoT Smart Street Light Laboratory"
      : "Chemistry Titration Laboratory";
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        height: "100vh",
        width: "100%",
        background: "#f8fafc",
        color: "#334155",
        fontFamily: '"Inter", system-ui, sans-serif',
        fontSize: 14,
        fontWeight: 500,
      }}
    >
      Loading {label}...
    </div>
  );
}

export function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== "undefined" ? parseLabHash(window.location.hash) : { view: "home" }
  );
  const [labState, setLabState] = useState<Record<string, unknown>>({});
  const [subjectProgress, setSubjectProgress] = useState<Record<SubjectId, number>>(() =>
    loadSubjectProgress()
  );
  const [labBuddyEnabled, setLabBuddyEnabled] = useState<boolean>(() =>
    loadLabBuddyEnabled()
  );

  const handleToggleLabBuddy = useCallback(() => {
    setLabBuddyEnabled((prev) => {
      const next = !prev;
      saveLabBuddyEnabled(next);
      return next;
    });
  }, []);

  // Sync browser back/forward & manual URL hash navigation
  useEffect(() => {
    const onHashChange = () => {
      const next = parseLabHash(window.location.hash);
      setRoute(next);
      setLabState({});
      if (next.view === "home") {
        setSubjectProgress(loadSubjectProgress());
      }
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const navigate = useCallback((next: AppRoute) => {
    const hash = buildLabHash(next);
    if (typeof window !== "undefined" && window.location.hash !== hash) {
      window.location.hash = hash;
    }
    setRoute(next);
    setLabState({});
    if (next.view === "home") {
      setSubjectProgress(loadSubjectProgress());
    }
  }, []);

  const handleOpenLab = useCallback(
    (subject: SubjectId, mode: LabMode) => {
      navigate({ view: "lab", subject, mode });
    },
    [navigate]
  );

  const handleBackHome = useCallback(() => {
    navigate({ view: "home" });
  }, [navigate]);

  const handleLabStateChange = useCallback(
    (subject: SubjectId, nextState: Record<string, unknown>) => {
      setLabState(nextState);

      // Keep URL mode synced if student switches Guided <-> Practice inside the lab
      if (nextState.mode === "guided" || nextState.mode === "practice") {
        const nextMode = nextState.mode;
        setRoute((prev) => {
          if (prev.view === "lab" && prev.subject === subject && prev.mode !== nextMode) {
            const updated: AppRoute = { view: "lab", subject, mode: nextMode };
            if (typeof window !== "undefined") {
              window.history.replaceState(null, "", buildLabHash(updated));
            }
            return updated;
          }
          return prev;
        });
      }

      // Persist genuine evidence-backed progress for HomePage & Progress modal
      const pct = computeLabProgressPercent(nextState, STEP_COUNTS[subject]);
      if (pct > 0) {
        const updatedProgress = saveSubjectProgress(subject, pct);
        setSubjectProgress(updatedProgress);
      }
    },
    []
  );

  const handleDdcoStateChange = useCallback(
    (s: Record<string, unknown>) => handleLabStateChange("ddco", s),
    [handleLabStateChange]
  );
  const handleIotStateChange = useCallback(
    (s: Record<string, unknown>) => handleLabStateChange("iot", s),
    [handleLabStateChange]
  );
  const handleChemStateChange = useCallback(
    (s: Record<string, unknown>) => handleLabStateChange("chemistry", s),
    [handleLabStateChange]
  );

  if (route.view === "home") {
    return <HomePage onOpenLab={handleOpenLab} progress={subjectProgress} />;
  }

  const activeSteps =
    route.subject === "ddco"
      ? ddcoGuidanceSteps
      : route.subject === "iot"
      ? iotGuidanceSteps
      : chemistryGuidanceSteps;

  return (
    <div className="labverse-active-lab-root">
      <Suspense fallback={<LabLoadingFallback subject={route.subject} />}>
        {route.subject === "ddco" && (
          <DdcoLab
            onBack={handleBackHome}
            mode={route.mode}
            onLabStateChange={handleDdcoStateChange}
            labBuddyEnabled={labBuddyEnabled}
            onToggleLabBuddy={handleToggleLabBuddy}
          />
        )}
        {route.subject === "iot" && (
          <IoTLab
            onBack={handleBackHome}
            mode={route.mode}
            onLabStateChange={handleIotStateChange}
            labBuddyEnabled={labBuddyEnabled}
            onToggleLabBuddy={handleToggleLabBuddy}
          />
        )}
        {route.subject === "chemistry" && (
          <ChemistryLab
            onBack={handleBackHome}
            mode={route.mode}
            onLabStateChange={handleChemStateChange}
            labBuddyEnabled={labBuddyEnabled}
            onToggleLabBuddy={handleToggleLabBuddy}
          />
        )}
      </Suspense>

      <LabBuddy
        key={route.subject}
        subjectId={route.subject}
        mode={route.mode}
        labState={labState}
        steps={activeSteps}
        enabled={labBuddyEnabled}
      />
    </div>
  );
}

export default App;

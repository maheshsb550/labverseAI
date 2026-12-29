import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Clock, ArrowRight } from "lucide-react";
import { SUBJECTS, type LabMode, type SubjectId } from "./data/subjects";
import {
  getHomePreferences,
  getRecentExperiment,
  resolveSubjectProgress,
  saveHomePreferences,
  saveRecentExperiment,
  type HomePreferences,
  type RecentExperiment,
} from "./utils/storage";
import { HomeHeader, type NavSection } from "./components/HomeHeader";
import {
  InteractiveRobot,
  type PointingTarget,
} from "./components/InteractiveRobot";
import { SubjectCards } from "./components/SubjectCards";
import { ExperimentView } from "./components/ExperimentView";
import {
  HomeHelpModal,
  HomeSettingsModal,
  ProgressModal,
} from "./components/HomeModals";
import "./home.css";

export interface HomePageProps {
  onOpenLab: (
    subject: "ddco" | "iot" | "chemistry",
    mode: "guided" | "practice"
  ) => void;
  progress?: Record<string, number>;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function HomePage({ onOpenLab, progress }: HomePageProps) {
  const [selectedSubjectId, setSelectedSubjectId] = useState<SubjectId | null>(null);
  const [activeNav, setActiveNav] = useState<NavSection>("home");
  const [showProgress, setShowProgress] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [recent, setRecent] = useState<RecentExperiment | null>(() =>
    getRecentExperiment()
  );
  const [preferences, setPreferences] = useState<HomePreferences>(() =>
    getHomePreferences()
  );

  // Interactive robot state
  const [hoveredSubject, setHoveredSubject] = useState<SubjectId | null>(null);
  const [pointingTarget, setPointingTarget] = useState<PointingTarget | null>(null);
  const [celebratingSubject, setCelebratingSubject] = useState<SubjectId | null>(null);

  const labsSectionRef = useRef<HTMLElement | null>(null);
  const robotStageRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Partial<Record<SubjectId, HTMLElement | null>>>({});
  const celebrateTimerRef = useRef<number | null>(null);

  const progressMap = useMemo(
    () => resolveSubjectProgress(progress),
    [progress]
  );

  const selectedSubject = useMemo(
    () => SUBJECTS.find((s) => s.id === selectedSubjectId) ?? null,
    [selectedSubjectId]
  );

  const recentSubject = useMemo(
    () => (recent ? SUBJECTS.find((s) => s.id === recent.subject) ?? null : null),
    [recent]
  );

  // Clean up celebration timer on unmount
  useEffect(() => {
    return () => {
      if (celebrateTimerRef.current !== null) {
        window.clearTimeout(celebrateTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (showProgress) setShowProgress(false);
      else if (showSettings) setShowSettings(false);
      else if (showHelp) setShowHelp(false);
      else if (selectedSubjectId) setSelectedSubjectId(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedSubjectId, showHelp, showProgress, showSettings]);

  const computePointingTarget = useCallback(
    (subjectId: SubjectId, cardEl: HTMLElement | null): PointingTarget | null => {
      const stageEl = robotStageRef.current;
      const targetEl = cardEl ?? cardRefs.current[subjectId] ?? null;
      if (!stageEl || !targetEl) return null;

      const stageRect = stageEl.getBoundingClientRect();
      const cardRect = targetEl.getBoundingClientRect();

      const robotCx = stageRect.left + stageRect.width / 2;
      const robotCy = stageRect.top + stageRect.height / 2;
      const cardCx = cardRect.left + cardRect.width / 2;
      const cardCy = cardRect.top + cardRect.height / 2;

      const dx = cardCx - robotCx;
      const dy = cardCy - robotCy;

      const refSpanX = Math.max(stageRect.width * 0.52, 260);
      const refSpanY = Math.max(stageRect.height * 0.85, 220);

      return {
        subject: subjectId,
        nx: clamp(dx / refSpanX, -1.25, 1.25),
        ny: clamp(dy / refSpanY, 0.15, 1.25),
        angle: Math.atan2(dx, dy),
      };
    },
    []
  );

  // Recalculate pointing vector if window resizes while hovering a card
  useEffect(() => {
    if (!hoveredSubject) return;
    const onResize = () => {
      setPointingTarget(computePointingTarget(hoveredSubject, null));
    };
    window.addEventListener("resize", onResize, { passive: true });
    return () => window.removeEventListener("resize", onResize);
  }, [hoveredSubject, computePointingTarget]);

  const registerCardRef = useCallback(
    (subjectId: SubjectId, el: HTMLElement | null) => {
      cardRefs.current[subjectId] = el;
    },
    []
  );

  const handleHoverSubject = useCallback(
    (subjectId: SubjectId | null, el: HTMLElement | null) => {
      setHoveredSubject(subjectId);
      if (!subjectId) {
        setPointingTarget(null);
      } else {
        setPointingTarget(computePointingTarget(subjectId, el));
      }
    },
    [computePointingTarget]
  );

  const handleSelectSubject = useCallback(
    (subjectId: SubjectId) => {
      if (celebrateTimerRef.current !== null) {
        window.clearTimeout(celebrateTimerRef.current);
      }
      if (preferences.reducedMotion) {
        setSelectedSubjectId(subjectId);
        return;
      }
      // Show a brief happy robot reaction before opening the experiment view
      setCelebratingSubject(subjectId);
      celebrateTimerRef.current = window.setTimeout(() => {
        setCelebratingSubject(null);
        setHoveredSubject(null);
        setPointingTarget(null);
        setSelectedSubjectId(subjectId);
      }, 360);
    },
    [preferences.reducedMotion]
  );

  const handleStartExperiment = (subjectId: SubjectId, mode: LabMode) => {
    const saved = saveRecentExperiment(subjectId, mode);
    setRecent(saved);
    onOpenLab(subjectId, mode);
  };

  const handleNavigateHome = () => {
    setSelectedSubjectId(null);
    setActiveNav("home");
    window.scrollTo({
      top: 0,
      behavior: preferences.reducedMotion ? "auto" : "smooth",
    });
  };

  const handleNavigateLabs = () => {
    setSelectedSubjectId(null);
    setActiveNav("labs");
    setTimeout(() => {
      labsSectionRef.current?.scrollIntoView({
        behavior: preferences.reducedMotion ? "auto" : "smooth",
        block: "end",
      });
    }, 20);
  };

  return (
    <div
      className={`labverse-home ${
        preferences.reducedMotion ? "lv-reduced-motion" : ""
      }`}
    >
      {/* Subtle Blue Atmospheric Backdrop */}
      <div className="lv-bg-glow" aria-hidden="true" />

      <HomeHeader
        activeNav={activeNav}
        onNavigateHome={handleNavigateHome}
        onNavigateLabs={handleNavigateLabs}
        onOpenProgress={() => setShowProgress(true)}
        onOpenSettings={() => setShowSettings(true)}
        onOpenHelp={() => setShowHelp(true)}
      />

      <main className={`lv-main ${selectedSubject ? "lv-main-experiment" : "lv-main-hero"}`}>
        {selectedSubject ? (
          <ExperimentView
            subject={selectedSubject}
            progress={progressMap[selectedSubject.id]}
            onBack={() => setSelectedSubjectId(null)}
            onStartExperiment={(mode) =>
              handleStartExperiment(selectedSubject.id, mode)
            }
          />
        ) : (
          <div className="lv-hero-viewport">
            {/* Minimal Centered Heading */}
            <section className="lv-hero-head" aria-label="Platform overview">
              <h1 className="lv-tagline">Your Laboratory. Anywhere.</h1>
              <p className="lv-supporting">
                Interactive virtual labs powered by AI guidance — hover a subject to explore.
              </p>

              {recent && recentSubject && (
                <button
                  type="button"
                  className="lv-recent-pill"
                  onClick={() =>
                    handleStartExperiment(recent.subject, recent.mode)
                  }
                >
                  <Clock size={13} />
                  <span>
                    Resume <strong>{recentSubject.shortName}</strong> ·{" "}
                    {recentSubject.experiment.title}
                  </span>
                  <ArrowRight size={13} />
                </button>
              )}
            </section>

            {/* Large Interactive 3D Robot Centerpiece */}
            <section
              ref={robotStageRef}
              className={`lv-robot-stage ${
                hoveredSubject ? `is-pointing-${hoveredSubject}` : ""
              }`}
              aria-label="Interactive LabVerse AI robot"
            >
              <div className="lv-robot-halo" aria-hidden="true" />
              <InteractiveRobot
                pointingTarget={pointingTarget}
                celebratingSubject={celebratingSubject}
                reducedMotion={preferences.reducedMotion}
              />
            </section>

            {/* Three Subject Cards Visible Above the Fold */}
            <section
              ref={labsSectionRef}
              className="lv-labs-section"
              aria-label="Subject laboratories"
            >
              <SubjectCards
                subjects={SUBJECTS}
                progressMap={progressMap}
                hoveredSubject={hoveredSubject}
                onHoverSubject={handleHoverSubject}
                registerCardRef={registerCardRef}
                onSelectSubject={handleSelectSubject}
              />
            </section>
          </div>
        )}
      </main>

      <ProgressModal
        open={showProgress}
        onClose={() => setShowProgress(false)}
        progressMap={progressMap}
        recent={recent}
      />
      <HomeSettingsModal
        open={showSettings}
        onClose={() => setShowSettings(false)}
        preferences={preferences}
        onUpdatePreferences={(next) => {
          setPreferences(next);
          saveHomePreferences(next);
        }}
      />
      <HomeHelpModal open={showHelp} onClose={() => setShowHelp(false)} />
    </div>
  );
}

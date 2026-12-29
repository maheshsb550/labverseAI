import { useEffect, useMemo, useRef, useState } from "react";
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
import { HeroLabIllustration } from "./components/Illustrations";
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

  const labsSectionRef = useRef<HTMLElement | null>(null);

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

  const handleStartExperiment = (subjectId: SubjectId, mode: LabMode) => {
    const saved = saveRecentExperiment(subjectId, mode);
    setRecent(saved);
    onOpenLab(subjectId, mode);
  };

  const handleNavigateHome = () => {
    setSelectedSubjectId(null);
    setActiveNav("home");
    window.scrollTo({ top: 0, behavior: preferences.reducedMotion ? "auto" : "smooth" });
  };

  const handleNavigateLabs = () => {
    setSelectedSubjectId(null);
    setActiveNav("labs");
    setTimeout(() => {
      labsSectionRef.current?.scrollIntoView({
        behavior: preferences.reducedMotion ? "auto" : "smooth",
        block: "start",
      });
    }, 20);
  };

  return (
    <div
      className={`labverse-home ${
        preferences.reducedMotion ? "lv-reduced-motion" : ""
      }`}
    >
      <HomeHeader
        activeNav={activeNav}
        onNavigateHome={handleNavigateHome}
        onNavigateLabs={handleNavigateLabs}
        onOpenProgress={() => setShowProgress(true)}
        onOpenSettings={() => setShowSettings(true)}
        onOpenHelp={() => setShowHelp(true)}
      />

      <main className="lv-main">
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
          <div className="lv-home-flow">
            {/* Compact Introduction Section */}
            <section className="lv-intro" aria-label="Platform overview">
              <div className="lv-intro-copy">
                <span className="lv-eyebrow">Interactive Virtual Laboratories</span>
                <h1 className="lv-tagline">Your Laboratory. Anywhere.</h1>
                <p className="lv-supporting">
                  Build circuits, explore experiments and learn through interactive
                  virtual laboratories.
                </p>

                {recent && recentSubject && (
                  <button
                    type="button"
                    className="lv-recent-pill"
                    onClick={() =>
                      handleStartExperiment(recent.subject, recent.mode)
                    }
                  >
                    <Clock size={14} />
                    <span>
                      Resume: <strong>{recentSubject.shortName}</strong> —{" "}
                      {recentSubject.experiment.title} ({recent.mode})
                    </span>
                    <ArrowRight size={14} />
                  </button>
                )}
              </div>

              <div className="lv-intro-visual">
                <HeroLabIllustration />
              </div>
            </section>

            {/* Primary Focus: Three Available Laboratories */}
            <section
              ref={labsSectionRef}
              className="lv-labs-section"
              aria-label="Subject laboratories"
            >
              <div className="lv-section-head">
                <h2 className="lv-section-title">Select a Laboratory</h2>
                <span className="lv-section-sub">
                  Choose a subject to inspect its experiment and launch the simulator
                </span>
              </div>

              <SubjectCards
                subjects={SUBJECTS}
                progressMap={progressMap}
                onSelectSubject={(id) => setSelectedSubjectId(id)}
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

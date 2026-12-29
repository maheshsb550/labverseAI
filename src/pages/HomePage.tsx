import { useState, type MouseEvent } from "react";
import {
  Atom,
  Cpu,
  FlaskConical,
  Wifi,
  ArrowRight,
  Sparkles,
  Zap,
  Layers,
  Activity,
  Pause,
  Play,
} from "lucide-react";
import {
  InteractiveBackground,
  type SubjectThemeKey,
} from "../components/InteractiveBackground";

export type SubjectId = "chemistry" | "iot" | "ddco" | "physics";

export interface SubjectConfig {
  id: SubjectId;
  shortName: string;
  fullName: string;
  courseCode: string;
  experimentNumber: string;
  experimentTitle: string;
  description: string;
  badge: string;
  highlights: string[];
  accentVar: string;
}

export const SUBJECTS: SubjectConfig[] = [
  {
    id: "chemistry",
    shortName: "Chemistry",
    fullName: "Applied Chemistry Lab",
    courseCode: "CHEM-101",
    experimentNumber: "Experiment 01",
    experimentTitle: "Acid-Base Titration & pH Curve",
    description:
      "Dispense NaOH from a virtual burette into HCl, observe real-time phenolphthalein color transitions, and locate the equivalence point.",
    badge: "Interactive Lab",
    highlights: ["Live Burette Control", "pH Curve Plotter", "Indicator Shift"],
    accentVar: "chemistry",
  },
  {
    id: "iot",
    shortName: "IoT",
    fullName: "Internet of Things Lab",
    courseCode: "IOT-204",
    experimentNumber: "Experiment 01",
    experimentTitle: "Smart Sensor & Actuator Node",
    description:
      "Configure temperature, light, and soil sensors on a virtual ESP32 node, set automation thresholds, and stream live telemetry packets.",
    badge: "Live Telemetry",
    highlights: ["ESP32 Virtual Node", "Auto Relay Rules", "Serial Monitor"],
    accentVar: "iot",
  },
  {
    id: "ddco",
    shortName: "DDCO",
    fullName: "Digital Design & Computer Org.",
    courseCode: "23ISEN33",
    experimentNumber: "Experiment 01",
    experimentTitle: "Four-Variable Boolean Expression",
    description:
      "Build and verify Y = AB' + CD' on an interactive Digital IC Trainer Kit using 7404, 7408, and 7432 DIP ICs with K-Map & AI Tutor.",
    badge: "Full IC Simulator",
    highlights: ["IC Trainer Board", "16-Row Verifier", "AI Lab Tutor"],
    accentVar: "ddco",
  },
  {
    id: "physics",
    shortName: "Physics",
    fullName: "Engineering Physics Lab",
    courseCode: "PHY-102",
    experimentNumber: "Experiment 01",
    experimentTitle: "Simple Pendulum & Harmonic Motion",
    description:
      "Adjust string length, gravity, and damping in real time to measure oscillation period T, energy exchange, and phase trajectory.",
    badge: "Real-Time Sim",
    highlights: ["60fps Motion Canvas", "Gravity Presets", "Period Analyzer"],
    accentVar: "physics",
  },
];

const SUBJECT_ICONS: Record<SubjectId, typeof Cpu> = {
  chemistry: FlaskConical,
  iot: Wifi,
  ddco: Cpu,
  physics: Atom,
};

interface HomePageProps {
  onSelectSubject: (subject: SubjectId) => void;
}

export function HomePage({ onSelectSubject }: HomePageProps) {
  const [hoveredTheme, setHoveredTheme] = useState<SubjectThemeKey>("default");
  const [bgMotionEnabled, setBgMotionEnabled] = useState(true);

  const handleCardPointerMove = (e: MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    e.currentTarget.style.setProperty("--spot-x", `${x}px`);
    e.currentTarget.style.setProperty("--spot-y", `${y}px`);
  };

  return (
    <div className="hero-page">
      <InteractiveBackground
        activeTheme={hoveredTheme}
        interactiveEnabled={bgMotionEnabled}
      />

      {/* Translucent Hero Top Navbar */}
      <header className="hero-nav">
        <div className="hero-nav-inner">
          <div className="hero-brand">
            <div className="hero-brand-mark">
              <Cpu size={19} />
            </div>
            <div>
              <div className="hero-brand-name">LabVerse AI</div>
              <div className="hero-brand-tag">Virtual Science &amp; Engineering Labs</div>
            </div>
          </div>

          <nav className="hero-quick-links" aria-label="Subjects">
            {SUBJECTS.map((subj) => (
              <button
                key={subj.id}
                type="button"
                className={`hero-nav-pill theme-pill-${subj.id}`}
                onMouseEnter={() => setHoveredTheme(subj.id)}
                onMouseLeave={() => setHoveredTheme("default")}
                onClick={() => onSelectSubject(subj.id)}
              >
                {subj.shortName}
              </button>
            ))}
          </nav>

          <button
            type="button"
            className="hero-motion-btn"
            onClick={() => setBgMotionEnabled((v) => !v)}
            title={
              bgMotionEnabled
                ? "Pause interactive background motion"
                : "Resume interactive background motion"
            }
          >
            {bgMotionEnabled ? <Pause size={14} /> : <Play size={14} />}
            <span>{bgMotionEnabled ? "Live Field" : "Paused"}</span>
          </button>
        </div>
      </header>

      {/* Main Hero Content */}
      <main className="hero-main">
        <section className="hero-intro">
          <div className="hero-eyebrow">
            <Sparkles size={14} />
            <span>Interactive Virtual Laboratory Suite</span>
          </div>

          <h1 className="hero-title">
            Choose Your Lab.{" "}
            <span className={`hero-title-accent accent-${hoveredTheme}`}>
              Run Real Experiments.
            </span>
          </h1>

          <p className="hero-subtitle">
            Explore hands-on virtual benches across Chemistry, IoT, Digital Design (DDCO),
            and Physics. Click any subject below to jump directly into its interactive
            experiment workspace.
          </p>

          <div className="hero-metrics-strip">
            <div className="hero-metric-item">
              <Layers size={15} />
              <span>
                <strong>4</strong> Core Subjects
              </span>
            </div>
            <div className="hero-metric-dot" />
            <div className="hero-metric-item">
              <Activity size={15} />
              <span>
                <strong>Real-Time</strong> Simulation Engine
              </span>
            </div>
            <div className="hero-metric-dot" />
            <div className="hero-metric-item">
              <Zap size={15} />
              <span>Click anywhere on the canvas to ripple the field</span>
            </div>
          </div>
        </section>

        {/* Subject Cards Grid */}
        <section className="hero-subjects-section" aria-label="Available Lab Subjects">
          <div className="hero-subjects-grid">
            {SUBJECTS.map((subject) => {
              const Icon = SUBJECT_ICONS[subject.id];
              return (
                <button
                  key={subject.id}
                  type="button"
                  className={`subject-card subject-card-${subject.id}`}
                  onClick={() => onSelectSubject(subject.id)}
                  onMouseEnter={() => setHoveredTheme(subject.id)}
                  onMouseLeave={() => setHoveredTheme("default")}
                  onFocus={() => setHoveredTheme(subject.id)}
                  onBlur={() => setHoveredTheme("default")}
                  onMouseMove={handleCardPointerMove}
                >
                  <div className="subject-card-spotlight" aria-hidden="true" />
                  <div className="subject-card-top">
                    <div className="subject-icon-wrap">
                      <Icon size={24} />
                    </div>
                    <div className="subject-badges">
                      <span className="subject-code">{subject.courseCode}</span>
                      <span className="subject-pill">{subject.badge}</span>
                    </div>
                  </div>

                  <div className="subject-card-body">
                    <div className="subject-kicker">{subject.fullName}</div>
                    <h2 className="subject-name">{subject.shortName}</h2>
                    <div className="subject-exp-title">
                      {subject.experimentNumber}: {subject.experimentTitle}
                    </div>
                    <p className="subject-desc">{subject.description}</p>
                  </div>

                  <div className="subject-tags">
                    {subject.highlights.map((tag) => (
                      <span key={tag} className="subject-tag">
                        {tag}
                      </span>
                    ))}
                  </div>

                  <div className="subject-card-footer">
                    <span>Launch Experiment</span>
                    <span className="subject-arrow">
                      <ArrowRight size={16} />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}

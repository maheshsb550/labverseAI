import { HelpCircle, Settings, BarChart3, Home, FlaskConical } from "lucide-react";
import { LabVerseLogo } from "./Illustrations";

export type NavSection = "home" | "labs";

interface HomeHeaderProps {
  activeNav: NavSection;
  onNavigateHome: () => void;
  onNavigateLabs: () => void;
  onOpenProgress: () => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
}

export function HomeHeader({
  activeNav,
  onNavigateHome,
  onNavigateLabs,
  onOpenProgress,
  onOpenSettings,
  onOpenHelp,
}: HomeHeaderProps) {
  return (
    <header className="lv-header">
      <div className="lv-header-inner">
        <button
          type="button"
          className="lv-brand-btn"
          onClick={onNavigateHome}
          aria-label="LabVerse AI Home"
        >
          <LabVerseLogo />
          <div className="lv-brand-text">
            <span className="lv-brand-name">LabVerse AI</span>
            <span className="lv-brand-sub">Virtual Laboratories</span>
          </div>
        </button>

        <nav className="lv-nav" aria-label="Primary navigation">
          <button
            type="button"
            className={`lv-nav-link ${activeNav === "home" ? "is-active" : ""}`}
            onClick={onNavigateHome}
          >
            <Home size={15} />
            <span>Home</span>
          </button>
          <button
            type="button"
            className={`lv-nav-link ${activeNav === "labs" ? "is-active" : ""}`}
            onClick={onNavigateLabs}
          >
            <FlaskConical size={15} />
            <span>Laboratories</span>
          </button>
          <button
            type="button"
            className="lv-nav-link"
            onClick={onOpenProgress}
          >
            <BarChart3 size={15} />
            <span>My Progress</span>
          </button>
          <button
            type="button"
            className="lv-nav-link"
            onClick={onOpenSettings}
          >
            <Settings size={15} />
            <span>Settings</span>
          </button>
        </nav>

        <div className="lv-header-actions">
          <button
            type="button"
            className="lv-icon-btn"
            onClick={onOpenHelp}
            title="Help"
            aria-label="Help"
          >
            <HelpCircle size={17} />
          </button>
        </div>
      </div>
    </header>
  );
}

import React from "react";
import {
  Eye,
  EyeOff,
  Lightbulb,
  Minimize2,
  Maximize2,
  Pause,
  Play,
  Repeat2,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";

export interface LabBuddyControlsProps {
  mode: "guided" | "practice";
  subjectId: "ddco" | "iot" | "chemistry";
  isStarted: boolean;
  isPaused: boolean;
  isHidden: boolean;
  isMinimized: boolean;
  voiceEnabled: boolean;
  practiceHintActive: boolean;
  completedCount: number;
  totalSteps: number;
  allStepsComplete: boolean;
  dodgeBottomLeft?: boolean;
  onStartGuide: () => void;
  onPause: () => void;
  onResume: () => void;
  onRestart: () => void;
  onRepeat: () => void;
  onToggleVoice: () => void;
  onToggleMinimize: () => void;
  onToggleHide: () => void;
  onRequestPracticeHint: () => void;
  onDismissPracticeHint: () => void;
}

/**
 * Compact corner control dock for LabBuddy.
 * This is the ONLY element inside `.lab-buddy` with `pointer-events: auto`,
 * keeping the entire laboratory stage 100% unobstructed.
 */
export const LabBuddyControls: React.FC<LabBuddyControlsProps> = ({
  mode,
  subjectId,
  isStarted,
  isPaused,
  isHidden,
  isMinimized,
  voiceEnabled,
  practiceHintActive,
  completedCount,
  totalSteps,
  allStepsComplete,
  dodgeBottomLeft = false,
  onStartGuide,
  onPause,
  onResume,
  onRestart,
  onRepeat,
  onToggleVoice,
  onToggleMinimize,
  onToggleHide,
  onRequestPracticeHint,
  onDismissPracticeHint,
}) => {
  const progressPct =
    totalSteps > 0 ? Math.min(100, Math.round((completedCount / totalSteps) * 100)) : 0;

  // Practice Mode: remain hidden unless student requests a hint!
  if (mode === "practice" && !practiceHintActive) {
    return (
      <div
        className="lab-buddy-controls is-practice-idle"
        role="region"
        aria-label="LabBuddy Practice Hint"
      >
        <button
          type="button"
          className="lab-buddy-ctrl-pill-btn is-accent"
          onClick={onRequestPracticeHint}
          title="Ask LabBuddy to walk over and point out a hint for the next step"
        >
          <Lightbulb size={14} />
          <span>LabBuddy Hint</span>
        </button>
      </div>
    );
  }

  // Minimized pill view
  if (isMinimized) {
    return (
      <div
        className="lab-buddy-controls is-minimized"
        role="region"
        aria-label="LabBuddy Controls (Minimized)"
      >
        <button
          type="button"
          className="lab-buddy-ctrl-pill-btn"
          onClick={onToggleMinimize}
          title="Expand LabBuddy controls"
          aria-label="Expand LabBuddy controls"
        >
          <Sparkles size={13} />
          <span>
            LabBuddy · {completedCount}/{totalSteps}
          </span>
          <Maximize2 size={12} />
        </button>
      </div>
    );
  }

  return (
    <div
      className={`lab-buddy-controls ${dodgeBottomLeft ? "is-dodged-top" : ""}`}
      role="region"
      aria-label={`LabBuddy ${subjectId.toUpperCase()} Instructor Controls`}
    >
      <div className="lab-buddy-ctrl-top">
        <div className="lab-buddy-ctrl-brand">
          <span className="lab-buddy-ctrl-avatar-dot" aria-hidden="true" />
          <span className="lab-buddy-ctrl-title">LabBuddy</span>
          <span className="lab-buddy-ctrl-step">
            {allStepsComplete
              ? "Done!"
              : `${completedCount}/${totalSteps}`}
          </span>
        </div>

        <div className="lab-buddy-ctrl-window-btns">
          <button
            type="button"
            className="lab-buddy-icon-btn"
            onClick={onToggleHide}
            title={isHidden ? "Show LabBuddy character" : "Hide LabBuddy character"}
            aria-label={isHidden ? "Show character" : "Hide character"}
          >
            {isHidden ? <Eye size={13} /> : <EyeOff size={13} />}
          </button>
          <button
            type="button"
            className="lab-buddy-icon-btn"
            onClick={onToggleMinimize}
            title="Minimize LabBuddy controls"
            aria-label="Minimize controls"
          >
            <Minimize2 size={13} />
          </button>
        </div>
      </div>

      {/* Step Progress Bar */}
      <div
        className="lab-buddy-progress-track"
        role="progressbar"
        aria-valuenow={completedCount}
        aria-valuemin={0}
        aria-valuemax={totalSteps}
        aria-label="Experiment step progress"
      >
        <div
          className="lab-buddy-progress-fill"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Action Buttons */}
      <div className="lab-buddy-ctrl-actions">
        {mode === "practice" ? (
          <button
            type="button"
            className="lab-buddy-btn is-primary"
            onClick={onDismissPracticeHint}
            title="Hide hint and continue practicing independently"
          >
            <EyeOff size={12} />
            <span>Hide Hint</span>
          </button>
        ) : !isStarted ? (
          <button
            type="button"
            className="lab-buddy-btn is-primary"
            onClick={onStartGuide}
            title="Start LabBuddy interactive guidance"
          >
            <Play size={12} />
            <span>Start Guide</span>
          </button>
        ) : isPaused ? (
          <button
            type="button"
            className="lab-buddy-btn is-primary"
            onClick={onResume}
            title="Resume LabBuddy guidance"
          >
            <Play size={12} />
            <span>Resume</span>
          </button>
        ) : (
          <button
            type="button"
            className="lab-buddy-btn"
            onClick={onPause}
            title="Pause LabBuddy guidance"
          >
            <Pause size={12} />
            <span>Pause</span>
          </button>
        )}

        <button
          type="button"
          className="lab-buddy-btn"
          onClick={onRepeat}
          disabled={(!isStarted && mode === "guided") || isHidden}
          title="Repeat current instruction"
          aria-label="Repeat instruction"
        >
          <Repeat2 size={12} />
          <span>Repeat</span>
        </button>

        {mode === "guided" && (
          <button
            type="button"
            className="lab-buddy-btn"
            onClick={onRestart}
            title="Restart LabBuddy guidance from current lab state"
            aria-label="Restart guide"
          >
            <RotateCcw size={12} />
            <span>Restart</span>
          </button>
        )}

        <button
          type="button"
          className={`lab-buddy-icon-btn is-voice ${voiceEnabled ? "is-on" : ""}`}
          onClick={onToggleVoice}
          title={voiceEnabled ? "Voice ON (click to mute)" : "Voice OFF (click to enable speech)"}
          aria-label={voiceEnabled ? "Turn voice off" : "Turn voice on"}
          aria-pressed={voiceEnabled}
        >
          {voiceEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
        </button>
      </div>
    </div>
  );
};

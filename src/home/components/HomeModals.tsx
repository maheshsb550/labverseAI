import { X } from "lucide-react";
import { SUBJECTS, type SubjectId } from "../data/subjects";
import type { HomePreferences, RecentExperiment } from "../utils/storage";

interface ModalBaseProps {
  open: boolean;
  onClose: () => void;
}

export function ProgressModal({
  open,
  onClose,
  progressMap,
  recent,
}: ModalBaseProps & {
  progressMap: Partial<Record<SubjectId, number>>;
  recent: RecentExperiment | null;
}) {
  if (!open) return null;

  const recentSubject = recent
    ? SUBJECTS.find((s) => s.id === recent.subject)
    : null;

  return (
    <div className="lv-modal-backdrop" role="dialog" aria-modal="true" aria-label="My Progress">
      <div className="lv-modal-card">
        <div className="lv-modal-header">
          <h3>My Laboratory Progress</h3>
          <button type="button" className="lv-icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="lv-modal-body">
          {recentSubject && recent && (
            <div className="lv-recent-callout">
              <span>Recently Opened:</span>{" "}
              <strong>
                {recentSubject.shortName} — {recentSubject.experiment.title}
              </strong>{" "}
              ({recent.mode === "guided" ? "Guided" : "Practice"} at {recent.openedAt})
            </div>
          )}

          <div className="lv-progress-list">
            {SUBJECTS.map((sub) => {
              const val = progressMap[sub.id];
              return (
                <div key={sub.id} className="lv-progress-item">
                  <div className="lv-progress-item-head">
                    <strong>{sub.title}</strong>
                    <span>{typeof val === "number" ? `${val}%` : "Not started"}</span>
                  </div>
                  <div className="lv-progress-track">
                    <div
                      className="lv-progress-fill"
                      style={{ width: `${typeof val === "number" ? val : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export function HomeSettingsModal({
  open,
  onClose,
  preferences,
  onUpdatePreferences,
}: ModalBaseProps & {
  preferences: HomePreferences;
  onUpdatePreferences: (next: HomePreferences) => void;
}) {
  if (!open) return null;
  return (
    <div className="lv-modal-backdrop" role="dialog" aria-modal="true" aria-label="Settings">
      <div className="lv-modal-card">
        <div className="lv-modal-header">
          <h3>Platform Settings</h3>
          <button type="button" className="lv-icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>
        <div className="lv-modal-body">
          <label className="lv-setting-row">
            <div>
              <strong>Reduce Motion</strong>
              <p className="lv-muted">Disable floating illustration animations</p>
            </div>
            <input
              type="checkbox"
              checked={preferences.reducedMotion}
              onChange={(e) =>
                onUpdatePreferences({
                  ...preferences,
                  reducedMotion: e.target.checked,
                })
              }
            />
          </label>
        </div>
      </div>
    </div>
  );
}

export function HomeHelpModal({ open, onClose }: ModalBaseProps) {
  if (!open) return null;
  return (
    <div className="lv-modal-backdrop" role="dialog" aria-modal="true" aria-label="Help">
      <div className="lv-modal-card">
        <div className="lv-modal-header">
          <h3>Getting Started with LabVerse AI</h3>
          <button type="button" className="lv-icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>
        <div className="lv-modal-body">
          <p>
            <strong>1. Choose a Laboratory:</strong> Select DDCO, IoT, or Engineering
            Chemistry from the main cards.
          </p>
          <p>
            <strong>2. Review the Experiment:</strong> Inspect the aim, required
            components, and choose Guided Mode or Practice Mode.
          </p>
          <p>
            <strong>3. Start Experiment:</strong> Launch the interactive virtual
            laboratory workspace directly.
          </p>
        </div>
      </div>
    </div>
  );
}

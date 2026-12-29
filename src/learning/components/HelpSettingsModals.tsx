import { X, RotateCcw } from "lucide-react";
import { useLabStore } from "../store/useLabStore";

interface ModalProps {
  open: boolean;
  onClose: () => void;
}

export function HelpModal({ open, onClose }: ModalProps) {
  if (!open) return null;
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Help">
      <div className="modal-card">
        <div className="modal-header">
          <h3>LabVerse AI — Quick Help</h3>
          <button type="button" className="icon-btn-xs" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>
        <div className="modal-body-stack">
          <p>
            <strong>Workspace:</strong> The left area hosts the Digital IC Trainer Kit.
            Use the right panel to switch between <em>Guide</em>, <em>AI Tutor</em>,{" "}
            <em>Observations</em>, and <em>Viva</em>.
          </p>
          <p>
            <strong>Guided vs Practice Mode:</strong> Guided Mode walks through all 15
            steps with terminal highlights and K-map solutions. Practice Mode hides
            solutions so you can wire independently.
          </p>
          <p>
            <strong>Voice Commands:</strong> In AI Tutor, click the microphone button to
            speak commands such as <em>&ldquo;Next step&rdquo;</em>,{" "}
            <em>&ldquo;Check my circuit&rdquo;</em>, <em>&ldquo;Show truth table&rdquo;</em>,
            or <em>&ldquo;Start viva&rdquo;</em>.
          </p>
        </div>
      </div>
    </div>
  );
}

export function SettingsModal({ open, onClose }: ModalProps) {
  const { voiceSettings, preferences, updateVoiceSettings, updatePreferences } =
    useLabStore();
  if (!open) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Settings">
      <div className="modal-card">
        <div className="modal-header">
          <h3>Laboratory Settings</h3>
          <button type="button" className="icon-btn-xs" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>
        <div className="modal-body-stack">
          <label className="setting-row">
            <span>Enable Instructor Text-to-Speech</span>
            <input
              type="checkbox"
              checked={voiceSettings.ttsEnabled}
              onChange={(e) => updateVoiceSettings({ ttsEnabled: e.target.checked })}
            />
          </label>
          <label className="setting-row">
            <span>Mute Instructor Voice</span>
            <input
              type="checkbox"
              checked={voiceSettings.muted}
              onChange={(e) => updateVoiceSettings({ muted: e.target.checked })}
            />
          </label>
          <label className="setting-row">
            <span>Speech Rate ({voiceSettings.speechRate.toFixed(1)}x)</span>
            <input
              type="range"
              min="0.8"
              max="1.4"
              step="0.1"
              value={voiceSettings.speechRate}
              onChange={(e) =>
                updateVoiceSettings({ speechRate: Number(e.target.value) })
              }
            />
          </label>
          <label className="setting-row">
            <span>Show Terminal Highlights</span>
            <input
              type="checkbox"
              checked={preferences.showTerminalHints}
              onChange={(e) =>
                updatePreferences({ showTerminalHints: e.target.checked })
              }
            />
          </label>
        </div>
      </div>
    </div>
  );
}

export function ResetConfirmModal({
  open,
  onClose,
  onConfirm,
}: ModalProps & { onConfirm: () => void }) {
  if (!open) return null;
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Reset Lab">
      <div className="modal-card modal-sm">
        <div className="modal-header">
          <h3>Reset Laboratory?</h3>
          <button type="button" className="icon-btn-xs" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>
        <p className="muted-text">
          This will clear the trainer kit board, reset your current procedure step, and
          clear recorded observations.
        </p>
        <div className="modal-footer-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn-danger"
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            <RotateCcw size={14} />
            Reset Workspace
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Browser Speech Synthesis controller for LabBuddy.
 * - Requires zero external API keys and zero microphone permissions.
 * - Strictly prevents overlapping speech by cancelling any in-flight or queued
 *   utterance before speaking a new instruction.
 * - Gracefully degrades when `window.speechSynthesis` is unavailable (e.g. SSR/Vitest).
 */
export class LabBuddySpeechController {
  private currentId = 0;
  private onSpeakingChange?: (speaking: boolean) => void;

  constructor(onSpeakingChange?: (speaking: boolean) => void) {
    this.onSpeakingChange = onSpeakingChange;
  }

  isSupported(): boolean {
    return (
      typeof window !== "undefined" &&
      "speechSynthesis" in window &&
      typeof SpeechSynthesisUtterance !== "undefined"
    );
  }

  stop(): void {
    this.currentId += 1;
    if (this.isSupported()) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser speech synthesis cancellation quirks
      }
    }
    this.onSpeakingChange?.(false);
  }

  speak(text: string): void {
    const cleaned = text.trim();
    if (!cleaned) return;

    // Always cancel previous speech first so utterances never overlap
    this.stop();

    if (!this.isSupported()) {
      return;
    }

    const token = ++this.currentId;
    try {
      const utterance = new SpeechSynthesisUtterance(cleaned);
      utterance.rate = 1.03;
      utterance.pitch = 1.08;
      utterance.volume = 0.95;

      utterance.onstart = () => {
        if (this.currentId === token) {
          this.onSpeakingChange?.(true);
        }
      };
      utterance.onend = () => {
        if (this.currentId === token) {
          this.onSpeakingChange?.(false);
        }
      };
      utterance.onerror = () => {
        if (this.currentId === token) {
          this.onSpeakingChange?.(false);
        }
      };

      window.speechSynthesis.speak(utterance);
    } catch {
      this.onSpeakingChange?.(false);
    }
  }
}

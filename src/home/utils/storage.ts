import type { LabMode, SubjectId } from "../data/subjects";

const RECENT_KEY = "labverse_home_recent_v1";
const PREFS_KEY = "labverse_home_prefs_v1";
const DDCO_STORAGE_KEY = "labverse_ddco_exp1a_v1";

export interface RecentExperiment {
  subject: SubjectId;
  mode: LabMode;
  openedAt: string;
}

export interface HomePreferences {
  reducedMotion: boolean;
}

export function getRecentExperiment(): RecentExperiment | null {
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RecentExperiment>;
    if (
      (parsed.subject === "ddco" ||
        parsed.subject === "iot" ||
        parsed.subject === "chemistry") &&
      (parsed.mode === "guided" || parsed.mode === "practice") &&
      typeof parsed.openedAt === "string"
    ) {
      return parsed as RecentExperiment;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveRecentExperiment(subject: SubjectId, mode: LabMode): RecentExperiment {
  const entry: RecentExperiment = {
    subject,
    mode,
    openedAt: new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    }),
  };
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(entry));
  } catch {
    // Ignore storage quota or private browsing errors
  }
  return entry;
}

export function getHomePreferences(): HomePreferences {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return { reducedMotion: false };
    const parsed = JSON.parse(raw) as Partial<HomePreferences>;
    return {
      reducedMotion: Boolean(parsed.reducedMotion),
    };
  } catch {
    return { reducedMotion: false };
  }
}

export function saveHomePreferences(prefs: HomePreferences): void {
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Reads actual persisted progress from LocalStorage (without inventing fake data)
 * and merges it with any `progress` prop passed by the host application.
 */
export function resolveSubjectProgress(
  externalProgress?: Record<string, number>
): Partial<Record<SubjectId, number>> {
  const resolved: Partial<Record<SubjectId, number>> = {};

  // Check real DDCO persisted state if present
  try {
    const raw = window.localStorage.getItem(DDCO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as {
        currentStep?: number;
        vivaSessions?: unknown[];
        attemptHistory?: { isCorrect?: boolean }[];
      };
      const step = typeof parsed.currentStep === "number" ? parsed.currentStep : 1;
      const hasCorrect = Boolean(
        parsed.attemptHistory?.some((a) => a.isCorrect)
      );
      if (hasCorrect && Array.isArray(parsed.vivaSessions) && parsed.vivaSessions.length > 0) {
        resolved.ddco = 100;
      } else if (step > 1 || (parsed.attemptHistory && parsed.attemptHistory.length > 0)) {
        resolved.ddco = Math.min(95, Math.round(((step - 1) / 15) * 100));
      }
    }
  } catch {
    // Ignore malformed storage
  }

  if (externalProgress) {
    for (const id of ["ddco", "iot", "chemistry"] as SubjectId[]) {
      const val = externalProgress[id];
      if (typeof val === "number" && !Number.isNaN(val)) {
        resolved[id] = Math.max(0, Math.min(100, Math.round(val)));
      }
    }
  }

  return resolved;
}

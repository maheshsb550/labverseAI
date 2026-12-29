export type SubjectId = "ddco" | "iot" | "chemistry";
export type LabMode = "guided" | "practice";

export type AppRoute =
  | { view: "home" }
  | { view: "lab"; subject: SubjectId; mode: LabMode };

const PROGRESS_STORAGE_KEY = "labverse_subject_progress_v2";
const LABBUDDY_ENABLED_KEY = "labverse_labbuddy_enabled_v1";

export function loadLabBuddyEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(LABBUDDY_ENABLED_KEY);
    if (raw === null) return true;
    return raw === "true";
  } catch {
    return true;
  }
}

export function saveLabBuddyEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LABBUDDY_ENABLED_KEY, String(enabled));
  } catch {
    // Ignore storage errors
  }
}

export function parseLabHash(hash: string): AppRoute {
  const cleaned = hash.replace(/^#/, "").trim();
  if (!cleaned || cleaned === "/") {
    return { view: "home" };
  }

  const [rawPath, rawQuery = ""] = cleaned.split("?");
  const segments = rawPath.replace(/^\/+/, "").split("/").filter(Boolean);

  // Supports #/lab/<subject> or #/<subject>
  const maybeSubject = segments[0] === "lab" ? segments[1] : segments[0];
  if (maybeSubject === "ddco" || maybeSubject === "iot" || maybeSubject === "chemistry") {
    const params = new URLSearchParams(rawQuery);
    const mode: LabMode = params.get("mode") === "practice" ? "practice" : "guided";
    return { view: "lab", subject: maybeSubject, mode };
  }

  return { view: "home" };
}

export function buildLabHash(route: AppRoute): string {
  if (route.view === "home") return "#/";
  return `#/lab/${route.subject}?mode=${route.mode}`;
}

export function loadSubjectProgress(): Record<SubjectId, number> {
  const defaults: Record<SubjectId, number> = { ddco: 0, iot: 0, chemistry: 0 };
  if (typeof window === "undefined") return defaults;
  try {
    const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<Record<SubjectId, unknown>>;
    for (const id of ["ddco", "iot", "chemistry"] as SubjectId[]) {
      const val = parsed[id];
      if (typeof val === "number" && Number.isFinite(val)) {
        defaults[id] = Math.max(0, Math.min(100, Math.round(val)));
      }
    }
    return defaults;
  } catch {
    return defaults;
  }
}

export function saveSubjectProgress(
  subject: SubjectId,
  percent: number
): Record<SubjectId, number> {
  const current = loadSubjectProgress();
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  // Keep highest achieved progress unless explicitly reset to 0
  const next: Record<SubjectId, number> = {
    ...current,
    [subject]: clamped,
  };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota / privacy errors
    }
  }
  return next;
}

export function computeLabProgressPercent(
  labState: Record<string, unknown>,
  totalSteps: number
): number {
  if (labState.isComplete === true) return 100;
  const completed = Array.isArray(labState.completedStepIds)
    ? labState.completedStepIds.length
    : 0;
  if (totalSteps <= 0) return 0;
  return Math.min(95, Math.round((completed / totalSteps) * 100));
}

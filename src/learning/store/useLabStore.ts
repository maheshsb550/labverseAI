import { create } from "zustand";
import type { LogicValue } from "../adapter/types";

export type LearningMode = "guided" | "practice";
export type AssistantTab = "guide" | "tutor" | "observations" | "viva";

export interface VivaAttemptRecord {
  id: string;
  timestamp: string;
  score: number;
  total: number;
  answers: {
    questionId: string;
    question: string;
    selectedIndex: number | null;
    shortAnswer?: string;
    correct: boolean;
    explanation: string;
  }[];
}

export interface VoiceSettings {
  ttsEnabled: boolean;
  muted: boolean;
  speechRate: number;
}

export interface StudentPreferences {
  showTerminalHints: boolean;
  autoScrollGuide: boolean;
}

export interface AttemptHistoryEntry {
  id: string;
  timestamp: string;
  mode: LearningMode;
  matchedRows: number;
  isMock: boolean;
  isCorrect: boolean;
}

interface PersistedLabState {
  mode: LearningMode;
  currentStep: number;
  vivaSessions: VivaAttemptRecord[];
  voiceSettings: VoiceSettings;
  preferences: StudentPreferences;
  attemptHistory: AttemptHistoryEntry[];
  hintsUsed: number;
  mistakesEncountered: string[];
  sessionStartedAt: number;
  manualObservations: Record<number, LogicValue>;
}

const STORAGE_KEY = "labverse_ddco_exp1a_v1";

const DEFAULT_PERSISTED: PersistedLabState = {
  mode: "guided",
  currentStep: 1,
  vivaSessions: [],
  voiceSettings: {
    ttsEnabled: true,
    muted: false,
    speechRate: 1.0,
  },
  preferences: {
    showTerminalHints: true,
    autoScrollGuide: true,
  },
  attemptHistory: [],
  hintsUsed: 0,
  mistakesEncountered: [],
  sessionStartedAt: Date.now(),
  manualObservations: {},
};

function loadPersistedState(): PersistedLabState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PERSISTED;
    const parsed = JSON.parse(raw) as Partial<PersistedLabState>;
    return {
      mode: parsed.mode === "practice" ? "practice" : "guided",
      currentStep:
        typeof parsed.currentStep === "number" &&
        parsed.currentStep >= 1 &&
        parsed.currentStep <= 15
          ? parsed.currentStep
          : 1,
      vivaSessions: Array.isArray(parsed.vivaSessions) ? parsed.vivaSessions : [],
      voiceSettings: {
        ttsEnabled: parsed.voiceSettings?.ttsEnabled ?? true,
        muted: parsed.voiceSettings?.muted ?? false,
        speechRate:
          typeof parsed.voiceSettings?.speechRate === "number"
            ? parsed.voiceSettings.speechRate
            : 1.0,
      },
      preferences: {
        showTerminalHints: parsed.preferences?.showTerminalHints ?? true,
        autoScrollGuide: parsed.preferences?.autoScrollGuide ?? true,
      },
      attemptHistory: Array.isArray(parsed.attemptHistory)
        ? parsed.attemptHistory
        : [],
      hintsUsed: typeof parsed.hintsUsed === "number" ? parsed.hintsUsed : 0,
      mistakesEncountered: Array.isArray(parsed.mistakesEncountered)
        ? parsed.mistakesEncountered
        : [],
      sessionStartedAt:
        typeof parsed.sessionStartedAt === "number"
          ? parsed.sessionStartedAt
          : Date.now(),
      manualObservations:
        parsed.manualObservations && typeof parsed.manualObservations === "object"
          ? parsed.manualObservations
          : {},
    };
  } catch {
    return DEFAULT_PERSISTED;
  }
}

function savePersistedState(state: PersistedLabState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

interface LabStore extends PersistedLabState {
  activeTab: AssistantTab;
  panelCollapsed: boolean;
  inputChangedCount: number;
  setMode: (mode: LearningMode) => void;
  setActiveTab: (tab: AssistantTab) => void;
  setPanelCollapsed: (collapsed: boolean) => void;
  setCurrentStep: (step: number) => void;
  nextStep: () => void;
  prevStep: () => void;
  incrementHintsUsed: () => void;
  recordMistake: (codeOrMessage: string) => void;
  recordManualObservation: (rowIndex: number, value: LogicValue) => void;
  clearManualObservations: () => void;
  addVivaSession: (session: VivaAttemptRecord) => void;
  addAttemptHistory: (entry: AttemptHistoryEntry) => void;
  updateVoiceSettings: (patch: Partial<VoiceSettings>) => void;
  updatePreferences: (patch: Partial<StudentPreferences>) => void;
  incrementInputChanged: () => void;
  resetProgress: () => void;
}

const initial = loadPersistedState();

function persistFrom(state: LabStore): PersistedLabState {
  return {
    mode: state.mode,
    currentStep: state.currentStep,
    vivaSessions: state.vivaSessions,
    voiceSettings: state.voiceSettings,
    preferences: state.preferences,
    attemptHistory: state.attemptHistory,
    hintsUsed: state.hintsUsed,
    mistakesEncountered: state.mistakesEncountered,
    sessionStartedAt: state.sessionStartedAt,
    manualObservations: state.manualObservations,
  };
}

export const useLabStore = create<LabStore>((set) => ({
  ...initial,
  activeTab: "guide",
  panelCollapsed: false,
  inputChangedCount: 0,

  setMode: (mode) =>
    set((s) => {
      const next = { ...s, mode };
      savePersistedState(persistFrom(next));
      return next;
    }),

  setActiveTab: (activeTab) => set({ activeTab, panelCollapsed: false }),

  setPanelCollapsed: (panelCollapsed) => set({ panelCollapsed }),

  setCurrentStep: (step) =>
    set((s) => {
      const clamped = Math.max(1, Math.min(15, step));
      const next = { ...s, currentStep: clamped };
      savePersistedState(persistFrom(next));
      return next;
    }),

  nextStep: () =>
    set((s) => {
      const clamped = Math.min(15, s.currentStep + 1);
      const next = { ...s, currentStep: clamped };
      savePersistedState(persistFrom(next));
      return next;
    }),

  prevStep: () =>
    set((s) => {
      const clamped = Math.max(1, s.currentStep - 1);
      const next = { ...s, currentStep: clamped };
      savePersistedState(persistFrom(next));
      return next;
    }),

  incrementHintsUsed: () =>
    set((s) => {
      const next = { ...s, hintsUsed: s.hintsUsed + 1 };
      savePersistedState(persistFrom(next));
      return next;
    }),

  recordMistake: (codeOrMessage) =>
    set((s) => {
      if (s.mistakesEncountered.includes(codeOrMessage)) return s;
      const next = {
        ...s,
        mistakesEncountered: [...s.mistakesEncountered, codeOrMessage],
      };
      savePersistedState(persistFrom(next));
      return next;
    }),

  recordManualObservation: (rowIndex, value) =>
    set((s) => {
      const next = {
        ...s,
        manualObservations: { ...s.manualObservations, [rowIndex]: value },
      };
      savePersistedState(persistFrom(next));
      return next;
    }),

  clearManualObservations: () =>
    set((s) => {
      const next = { ...s, manualObservations: {} };
      savePersistedState(persistFrom(next));
      return next;
    }),

  addVivaSession: (session) =>
    set((s) => {
      const next = {
        ...s,
        vivaSessions: [session, ...s.vivaSessions].slice(0, 10),
      };
      savePersistedState(persistFrom(next));
      return next;
    }),

  addAttemptHistory: (entry) =>
    set((s) => {
      const next = {
        ...s,
        attemptHistory: [entry, ...s.attemptHistory].slice(0, 20),
      };
      savePersistedState(persistFrom(next));
      return next;
    }),

  updateVoiceSettings: (patch) =>
    set((s) => {
      const next = {
        ...s,
        voiceSettings: { ...s.voiceSettings, ...patch },
      };
      savePersistedState(persistFrom(next));
      return next;
    }),

  updatePreferences: (patch) =>
    set((s) => {
      const next = {
        ...s,
        preferences: { ...s.preferences, ...patch },
      };
      savePersistedState(persistFrom(next));
      return next;
    }),

  incrementInputChanged: () =>
    set((s) => ({ inputChangedCount: s.inputChangedCount + 1 })),

  resetProgress: () =>
    set(() => {
      const fresh: PersistedLabState = {
        ...DEFAULT_PERSISTED,
        sessionStartedAt: Date.now(),
      };
      savePersistedState(fresh);
      return {
        ...fresh,
        activeTab: "guide",
        panelCollapsed: false,
        inputChangedCount: 0,
      };
    }),
}));

export type Focus = 'Chest' | 'Shoulder' | 'Back' | 'Arm' | 'Bis' | 'Tris' | 'Leg' | 'HIIT' | 'Crossfit' | 'Freestyle' | 'NoGym';
export const FOCI: Focus[] = ['Chest', 'Shoulder', 'Back', 'Arm', 'Leg', 'HIIT', 'Crossfit', 'Freestyle', 'NoGym'];
/** Default rotation stays the original 5 so optional foci are opt-in. */
export const ROTATION_FOCI: Focus[] = ['Chest', 'Shoulder', 'Back', 'Arm', 'Leg'];
export type SessionType = 'Normal' | 'GVT';
export type ActivityType = 'gym' | 'run' | 'walk' | 'hike' | 'calisthenics' | 'other';

export type SplitType = 'per-muscle' | 'push-pull-legs' | 'upper-lower' | 'mixed' | 'cut';
export type ProgrammeId = 'cut' | 'rotation';
export type CutLetter = 'A' | 'B' | 'C' | 'D';
/** Weekday for each cut session. 0 is Sunday, 1 is Monday. */
export type CutSchedule = Record<CutLetter, number>;
export type Theme = 'green' | 'red' | 'blue' | 'gold' | 'templar' | 'jerusalem' | 'union-jack' | 'confederate';
export type Goal = 'strength' | 'hypertrophy' | 'endurance' | 'mixed';
export type CardioGoal = 'maintenance' | 'calories' | 'pace' | 'distance' | 'time';

export interface DayTemplate {
  id: string;
  name: string;
  movements: string[]; // movement ids
  notes?: string;
}

export interface UserPrefs {
  split: SplitType;
  templates: DayTemplate[];
  onboarded: boolean;
  name?: string;
}

export interface Movement {
  id: string;
  name: string;
  focus: Focus | 'Conditioning';
  sets: number;
  repMin: number | null;
  repMax: number | null;
  target?: string;
  flags: string[];
  notes?: string;
  equipment?: 'barbell' | 'dumbbell' | 'cable' | 'machine' | 'bodyweight';
  /** Retired cards vanish from the picker but stay in the library for history/export. */
  retired?: boolean;
}

/** Per-user override for a movement's set/rep guidance. */
export interface Prescription {
  sets?: number;
  repMin?: number | null;
  repMax?: number | null;
  notes?: string;
}

export type SetKind = 'warmup' | 'working' | 'drop' | 'failure';
export const SET_KINDS: SetKind[] = ['working', 'warmup', 'drop', 'failure'];

export interface SetEntry {
  reps: number | null;
  weight: number | null;
  done: boolean;
  kind?: SetKind;
  /** Drop sets: starting weight of the drop. */
  dropStart?: number | null;
  /** Drop sets: finishing weight of the drop. */
  dropEnd?: number | null;
  /** Reps in reserve, when the set was logged short of failure. */
  rir?: number | null;
}

export interface LoggedMovement {
  movementId: string;
  name: string;
  sets: SetEntry[];
  superset?: string;
  /** Free-text notes for this movement in this session. */
  notes?: string;
  /** Explicitly finished by the user. Collapses the card and moves it down. */
  finished?: boolean;
  /** When the first set of this movement was completed. Used to order the saved log. */
  performedAt?: string;
  /** Cardio: duration in minutes. */
  durationMin?: number;
  /** Cardio: distance in kilometres. */
  distanceKm?: number;
  /** This movement is being run as a GVT block inside a normal session. */
  gvt?: boolean;
}

export interface Session {
  id: string;
  date: string;
  focus: Focus;
  type: SessionType;
  status: 'completed' | 'skipped';
  swap?: boolean;
  movements: LoggedMovement[];
  gvtRepsPerMinute?: number[];
  activity?: ActivityType;
  durationMin?: number;
  distanceKm?: number;
  effort?: number;
  notes?: string;
  /** Cut session letter, when this workout came from the A–D programme. */
  letter?: CutLetter;
  /** Right-elbow pain for this session, 0–10. */
  elbowPain?: number;
  author: 'app' | 'assistant';
  updatedAt: string;
}

export interface RotationState {
  order: Focus[];
  nextIndex: number;
  counters: Record<Focus, number>;
}

export interface Settings {
  restSeconds: number;
  gvt: { sets: number; reps: number; seconds: number };
  sound: boolean;
  vibrate: boolean;
  summaryThreshold: number;
  penalty: { barbellKg: number; dumbbellCableKg: number; elbowReps: number; stack: boolean };
  barKg: number;
  plates: number[];
  muscleTarget: number;
  supersetRest: number;
  notifications: boolean;
  targets: {
    proteinMin: number;
    proteinMax: number;
    kcalMin: number;
    kcalMax: number;
    waterGlasses: number;
    /** Daily protein target in grams. */
    protein: number;
    /** Daily calorie target. */
    kcal: number;
  };
  /** Active programme. `cut` is the fat-loss A–D split. `rotation` is the 5-day focus cycle. */
  programme: ProgrammeId;
  /** Weekdays for sessions A–D. Ignored while `programme` is `rotation`. */
  cutDays: CutSchedule;
  /** YYYY-MM-DD. Week 1 of the cut contains this date. Empty until the cut is selected. */
  cutAnchor: string;
  deload?: boolean;
  frequency: {
    enabled: boolean;
    threshold: number;
    watch: string[];
  };
  theme: Theme;
  /** Local display name. No account required. Preferred name on Others Last. */
  displayName?: string;
  /** Drives the set/rep sub-heading shown on each movement. */
  goal: Goal;
  /** What cardio cards should prioritise. */
  cardioGoal?: CardioGoal;
  /** Per-movement overrides keyed by movement id. */
  prescriptions?: Record<string, Prescription>;
  /** Dismissed 'Last:' note keys (movementId + note text); never resurface. */
  dismissedNotes?: string[];
  /** Session outfit trigger: enabled + optional bridge endpoint. */
  outfitTrigger?: { enabled: boolean; endpoint?: string };
}

export interface BodyEntry {
  id: string;
  date: string;
  weight?: number;
  bodyFat?: number;
  waist?: number;
  energy?: number;
  elbow?: 'ok' | 'sore';
  /** True only when the weigh-in was marked fasted. Missing means unknown, not fasted. */
  fasted?: boolean;
  author: 'app' | 'assistant';
  updatedAt: string;
}

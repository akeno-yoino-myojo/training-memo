export type WeightUnit = 'kg' | 'lbs';

export type ShareMode = 'daily' | 'monthly' | 'weight';

export type ShareTheme = 'light' | 'dark';

export type WeightPeriod = '1m' | '3m' | '1y' | 'all';

export interface BodyPart {
  id: string;
  name: string;
  sortOrder: number;
  isArchived: number; // 0 = active, 1 = archived
}

export interface Exercise {
  id: string;
  bodyPartId: string;
  name: string;
  sortOrder: number;
  isDeleted: number; // 0 = active, 1 = soft-deleted
  createdAt: number;
}

export interface WorkoutSet {
  id: string;
  setNumber: number;
  weight: number;
  reps: number;
  assisted: boolean;
  memo: string;
  isBodyweight?: boolean; // Optional for backward compatibility with existing records
}

export interface WorkoutEntry {
  id: string;
  date: string; // 'YYYY-MM-DD'
  exerciseId: string;
  bodyPartId: string;
  exerciseName: string; // snapshot to protect history
  bodyPartName: string; // snapshot to protect history
  unit: WeightUnit;
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
  sets: WorkoutSet[];
}

export interface BodyWeightRecord {
  date: string; // 'YYYY-MM-DD'
  weightKg: number;
  memo: string;
  updatedAt: number;
}

export interface AppSetting {
  key: string;
  value: string;
}

export interface BackupData {
  version: 1;
  exportedAt: string;
  bodyParts: BodyPart[];
  exercises: Exercise[];
  workoutEntries: WorkoutEntry[];
  bodyWeights: BodyWeightRecord[];
  settings: AppSetting[];
}

export type ActiveTab = 'home' | 'history';

export type SubView =
  | null
  | { type: 'select-exercise'; date: string }
  | { type: 'day-summary'; date: string }
  | { type: 'exercise-log'; date: string; exerciseId: string; entryId?: string }
  | { type: 'rm-calc' }
  | { type: 'settings' };

export type ShareState =
  | null
  | { mode: 'daily'; date: string }
  | { mode: 'monthly'; year: number; month: number }
  | { mode: 'weight'; period: WeightPeriod };

import Dexie, { type Table } from 'dexie';
import type {
  AppSetting,
  BodyPart,
  BodyWeightRecord,
  Exercise,
  WeightUnit,
  WorkoutEntry,
} from '../types/models';
import { DEFAULT_BODY_PARTS, DEFAULT_EXERCISES, DEFAULT_SETTINGS } from './presets';

export class TrainingMemoDB extends Dexie {
  bodyParts!: Table<BodyPart, string>;
  exercises!: Table<Exercise, string>;
  workoutEntries!: Table<WorkoutEntry, string>;
  bodyWeights!: Table<BodyWeightRecord, string>;
  settings!: Table<AppSetting, string>;

  constructor() {
    super('TrainingMemoDB');
    this.version(1).stores({
      bodyParts: 'id, sortOrder, isArchived',
      exercises: 'id, bodyPartId, sortOrder, isDeleted',
      workoutEntries: 'id, date, exerciseId, bodyPartId, createdAt',
      bodyWeights: 'date, updatedAt',
      settings: 'key',
    });
  }
}

export const db = new TrainingMemoDB();

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

let initPromise: Promise<void> | null = null;

export function ensureInitialized(): Promise<void> {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    await db.transaction('rw', [db.bodyParts, db.exercises, db.settings], async () => {
      const bpCount = await db.bodyParts.count();
      if (bpCount === 0) {
        await db.bodyParts.bulkPut(DEFAULT_BODY_PARTS);
      }
      const exCount = await db.exercises.count();
      if (exCount === 0) {
        await db.exercises.bulkPut(DEFAULT_EXERCISES);
      }
      for (const setting of DEFAULT_SETTINGS) {
        const existing = await db.settings.get(setting.key);
        if (!existing) {
          await db.settings.put(setting);
        }
      }
    });
  })();
  return initPromise;
}

/** Restore default body parts & exercises without deleting any workout history. */
export async function resetPresets(): Promise<void> {
  await db.transaction('rw', [db.bodyParts, db.exercises], async () => {
    for (const bp of DEFAULT_BODY_PARTS) {
      await db.bodyParts.put({ ...bp, isArchived: 0 });
    }
    for (const ex of DEFAULT_EXERCISES) {
      await db.exercises.put({ ...ex, isDeleted: 0 });
    }
  });
}

// ---------- Settings ----------
export async function setSetting(key: string, value: string): Promise<void> {
  await db.settings.put({ key, value });
}

export async function getSetting(key: string, fallback = ''): Promise<string> {
  const row = await db.settings.get(key);
  return row ? row.value : fallback;
}

export function parseUnit(value: string | undefined): WeightUnit {
  return value === 'lbs' ? 'lbs' : 'kg';
}

// ---------- Body Parts ----------
export async function addBodyPart(name: string): Promise<BodyPart> {
  const trimmed = name.trim();
  const all = await db.bodyParts.toArray();
  const maxOrder = all.reduce((max, item) => Math.max(max, item.sortOrder), -1);
  const bp: BodyPart = {
    id: createId('bp'),
    name: trimmed,
    sortOrder: maxOrder + 1,
    isArchived: 0,
  };
  await db.bodyParts.put(bp);
  return bp;
}

export async function renameBodyPart(id: string, name: string): Promise<void> {
  const trimmed = name.trim();
  if (!trimmed) return;
  await db.bodyParts.update(id, { name: trimmed });
}

export async function archiveBodyPart(id: string): Promise<void> {
  await db.bodyParts.update(id, { isArchived: 1 });
}

export async function moveBodyPart(id: string, direction: 'up' | 'down'): Promise<void> {
  const active = (await db.bodyParts.orderBy('sortOrder').toArray()).filter(
    (b) => b.isArchived === 0,
  );
  const idx = active.findIndex((b) => b.id === id);
  if (idx === -1) return;
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= active.length) return;
  const swapped = [...active];
  [swapped[idx], swapped[targetIdx]] = [swapped[targetIdx], swapped[idx]];
  await db.transaction('rw', db.bodyParts, async () => {
    for (let i = 0; i < swapped.length; i += 1) {
      await db.bodyParts.update(swapped[i].id, { sortOrder: i });
    }
  });
}

// ---------- Exercises ----------
export async function addExercise(bodyPartId: string, name: string): Promise<Exercise> {
  const trimmed = name.trim();
  const group = await db.exercises.where('bodyPartId').equals(bodyPartId).toArray();
  const maxOrder = group.reduce((max, item) => Math.max(max, item.sortOrder), -1);
  const ex: Exercise = {
    id: createId('ex'),
    bodyPartId,
    name: trimmed,
    sortOrder: maxOrder + 1,
    isDeleted: 0,
    createdAt: Date.now(),
  };
  await db.exercises.put(ex);
  return ex;
}

export async function renameExercise(id: string, name: string): Promise<void> {
  const trimmed = name.trim();
  if (!trimmed) return;
  await db.exercises.update(id, { name: trimmed });
}

/** Soft-delete so past workoutEntries are never lost. */
export async function deleteExercise(id: string): Promise<void> {
  await db.exercises.update(id, { isDeleted: 1 });
}

export async function moveExercise(
  id: string,
  bodyPartId: string,
  direction: 'up' | 'down',
): Promise<void> {
  const active = (await db.exercises.where('bodyPartId').equals(bodyPartId).toArray())
    .filter((e) => e.isDeleted === 0)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const idx = active.findIndex((e) => e.id === id);
  if (idx === -1) return;
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= active.length) return;
  const swapped = [...active];
  [swapped[idx], swapped[targetIdx]] = [swapped[targetIdx], swapped[idx]];
  await db.transaction('rw', db.exercises, async () => {
    for (let i = 0; i < swapped.length; i += 1) {
      await db.exercises.update(swapped[i].id, { sortOrder: i });
    }
  });
}

// ---------- Workout Entries ----------
export async function saveWorkoutEntry(entry: WorkoutEntry): Promise<void> {
  await db.workoutEntries.put({ ...entry, updatedAt: Date.now() });
}

export async function deleteWorkoutEntry(id: string): Promise<void> {
  await db.workoutEntries.delete(id);
}

export async function deleteSetFromEntry(entryId: string, setId: string): Promise<void> {
  const entry = await db.workoutEntries.get(entryId);
  if (!entry) return;
  const remaining = entry.sets
    .filter((s) => s.id !== setId)
    .map((s, idx) => ({ ...s, setNumber: idx + 1 }));
  if (remaining.length === 0) {
    await db.workoutEntries.delete(entryId);
  } else {
    await db.workoutEntries.update(entryId, { sets: remaining, updatedAt: Date.now() });
  }
}

// ---------- Body Weights ----------
export async function saveBodyWeight(date: string, weightKg: number, memo = ''): Promise<void> {
  await db.bodyWeights.put({
    date,
    weightKg: Math.round(weightKg * 100) / 100,
    memo: memo.trim(),
    updatedAt: Date.now(),
  });
}

export async function deleteBodyWeight(date: string): Promise<void> {
  await db.bodyWeights.delete(date);
}

import type { WeightUnit, WorkoutEntry, WorkoutSet } from '../types/models';
import type { AnimalType } from '../components/AnimalIcon';

export const LBS_PER_KG = 2.2046226218;

export function toKg(weight: number, unit: WeightUnit): number {
  if (!Number.isFinite(weight)) return 0;
  return unit === 'lbs' ? weight / LBS_PER_KG : weight;
}

export function fromKg(kg: number, unit: WeightUnit): number {
  if (!Number.isFinite(kg)) return 0;
  const val = unit === 'lbs' ? kg * LBS_PER_KG : kg;
  return Math.round(val * 10) / 10;
}

export function formatWeight(weight: number): string {
  if (!Number.isFinite(weight)) return '0';
  const rounded = Math.round(weight * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : String(Math.round(rounded * 10) / 10);
}

/** Epley formula for estimated 1RM. */
export function calcEstimated1RM(weight: number, reps: number): number {
  if (weight <= 0 || reps <= 0) return 0;
  if (reps === 1) return Math.round(weight * 10) / 10;
  return Math.round(weight * (1 + reps / 30) * 10) / 10;
}

export function calcSetVolume(set: WorkoutSet): number {
  if (set.assisted) return 0;
  const w = Number.isFinite(set.weight) ? Math.max(0, set.weight) : 0;
  const r = Number.isFinite(set.reps) ? Math.max(0, set.reps) : 0;
  return w * r;
}

export function calcEntryVolumeKg(entry: WorkoutEntry): number {
  const raw = entry.sets.reduce((sum, s) => sum + calcSetVolume(s), 0);
  return toKg(raw, entry.unit);
}

export function formatSetWeight(
  set: Pick<WorkoutSet, 'weight' | 'isBodyweight'>,
  unit: WeightUnit,
): string {
  if (set.isBodyweight) {
    return set.weight > 0 ? `自重 +${formatWeight(set.weight)}${unit}` : '自重';
  }
  return `${formatWeight(set.weight)}${unit}`;
}

export function isDefaultBodyweightExercise(
  exerciseId: string,
  exerciseName: string,
  bodyPartId: string,
): boolean {
  const bwIds = new Set([
    'ex-pull-up',
    'ex-dips',
    'ex-crunch',
    'ex-ab-roller',
    'ex-leg-raise',
  ]);
  if (bwIds.has(exerciseId) || bodyPartId === 'bp-abs') return true;
  return /懸垂|チンニング|ディップス|腕立て|プッシュアップ|クランチ|アブローラー|レッグレイズ|プランク|自重/i.test(
    exerciseName,
  );
}

export function calcEntryMax1RM(entry: WorkoutEntry): { value: number; unit: WeightUnit } {
  let max = 0;
  for (const s of entry.sets) {
    if (s.assisted || s.isBodyweight) continue;
    const est = calcEstimated1RM(s.weight, s.reps);
    if (est > max) max = est;
  }
  return { value: max, unit: entry.unit };
}

export function calcEntryMax1RMKg(entry: WorkoutEntry): number {
  const { value, unit } = calcEntryMax1RM(entry);
  return Math.round(toKg(value, unit) * 10) / 10;
}

export function formatVolume(volumeKg: number): string {
  if (!Number.isFinite(volumeKg) || volumeKg <= 0) return '0 kg';
  if (volumeKg >= 1000) {
    return `${(volumeKg / 1000).toFixed(2)} t`;
  }
  return `${Math.round(volumeKg).toLocaleString('ja-JP')} kg`;
}

export function formatVolumeCompact(volumeKg: number): string {
  if (!Number.isFinite(volumeKg) || volumeKg <= 0) return '0kg';
  if (volumeKg >= 10000) {
    return `${(volumeKg / 1000).toFixed(1)}t`;
  }
  if (volumeKg >= 1000) {
    return `${(volumeKg / 1000).toFixed(2)}t`;
  }
  return `${Math.round(volumeKg)}kg`;
}

export interface AnimalEquivalency {
  animal: AnimalType;
  label: string;
  unitKg: number;
  count: number;
  formatted: string;
}

export function getAnimalEquivalency(volumeKg: number): AnimalEquivalency {
  const safe = Math.max(0, Number.isFinite(volumeKg) ? volumeKg : 0);
  if (safe >= 150000) {
    const count = safe / 150000;
    return {
      animal: 'whale',
      label: 'シロナガスクジラ',
      unitKg: 150000,
      count,
      formatted: `シロナガスクジラ × ${count.toFixed(1)}`,
    };
  }
  if (safe >= 6000) {
    const count = safe / 6000;
    return {
      animal: 'elephant',
      label: 'アフリカゾウ',
      unitKg: 6000,
      count,
      formatted: `アフリカゾウ × ${count.toFixed(1)}`,
    };
  }
  if (safe >= 1200) {
    const count = safe / 400;
    return {
      animal: 'bear',
      label: 'ヒグマ',
      unitKg: 400,
      count,
      formatted: `ヒグマ × ${count.toFixed(1)}`,
    };
  }
  const count = safe / 180;
  return {
    animal: 'gorilla',
    label: 'ゴリラ',
    unitKg: 180,
    count,
    formatted: `ゴリラ × ${count.toFixed(1)}`,
  };
}

export function formatElapsedTime(timestampMs: number | null, nowMs = Date.now()): string {
  if (!timestampMs || timestampMs <= 0) return '未記録';
  const diffMs = Math.max(0, nowMs - timestampMs);
  const totalHours = Math.floor(diffMs / (1000 * 60 * 60));
  if (totalHours < 1) return '1時間未満';
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  if (days === 0) return `${hours}時間前`;
  return `${days}日 ${hours}時間前`;
}

export interface RmRow {
  reps: number;
  weight: number;
  percent: number;
}

export function calcRmTable(weight: number, reps: number): RmRow[] {
  const oneRm = calcEstimated1RM(weight, reps);
  const rows: RmRow[] = [];
  for (let r = 1; r <= 12; r += 1) {
    const estWeight = r === 1 ? oneRm : oneRm / (1 + r / 30);
    const percent = oneRm > 0 ? Math.round((estWeight / oneRm) * 100) : 0;
    rows.push({
      reps: r,
      weight: Math.round(estWeight * 10) / 10,
      percent,
    });
  }
  return rows;
}

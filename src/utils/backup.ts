import { db } from '../db/database';
import type { BackupData } from '../types/models';
import { getTodayStr } from './date';

export async function buildBackupData(): Promise<BackupData> {
  const [bodyParts, exercises, workoutEntries, bodyWeights, settings] = await Promise.all([
    db.bodyParts.toArray(),
    db.exercises.toArray(),
    db.workoutEntries.toArray(),
    db.bodyWeights.toArray(),
    db.settings.toArray(),
  ]);

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    bodyParts,
    exercises,
    workoutEntries,
    bodyWeights,
    settings,
  };
}

export async function exportBackupJson(): Promise<'shared' | 'downloaded'> {
  const data = await buildBackupData();
  const json = JSON.stringify(data, null, 2);
  const fileName = `training-memo-backup-${getTodayStr()}.json`;
  const blob = new Blob([json], { type: 'application/json' });
  const file = new File([blob], fileName, { type: 'application/json' });

  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        files: [file],
        title: 'Training MEMO バックアップ',
      });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
      // Fall back to download on unexpected share errors
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}

export interface BackupSummary {
  exportedAt: string;
  bodyPartsCount: number;
  exercisesCount: number;
  workoutEntriesCount: number;
  bodyWeightsCount: number;
  data: BackupData;
}

export function parseBackupJson(text: string): BackupSummary {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('JSONファイルの形式が正しくありません。');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('バックアップデータの形式が無効です。');
  }

  const obj = parsed as Partial<BackupData>;
  if (
    !Array.isArray(obj.bodyParts) ||
    !Array.isArray(obj.exercises) ||
    !Array.isArray(obj.workoutEntries) ||
    !Array.isArray(obj.bodyWeights) ||
    !Array.isArray(obj.settings)
  ) {
    throw new Error('必須のデータ項目（部位・種目・履歴・体重・設定）が不足しています。');
  }

  const data: BackupData = {
    version: 1,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    bodyParts: obj.bodyParts,
    exercises: obj.exercises,
    workoutEntries: obj.workoutEntries,
    bodyWeights: obj.bodyWeights,
    settings: obj.settings,
  };

  return {
    exportedAt: data.exportedAt,
    bodyPartsCount: data.bodyParts.length,
    exercisesCount: data.exercises.length,
    workoutEntriesCount: data.workoutEntries.length,
    bodyWeightsCount: data.bodyWeights.length,
    data,
  };
}

export async function importBackupData(data: BackupData): Promise<void> {
  await db.transaction(
    'rw',
    [db.bodyParts, db.exercises, db.workoutEntries, db.bodyWeights, db.settings],
    async () => {
      await db.bodyParts.clear();
      await db.exercises.clear();
      await db.workoutEntries.clear();
      await db.bodyWeights.clear();
      await db.settings.clear();

      if (data.bodyParts.length > 0) await db.bodyParts.bulkPut(data.bodyParts);
      if (data.exercises.length > 0) await db.exercises.bulkPut(data.exercises);
      if (data.workoutEntries.length > 0) await db.workoutEntries.bulkPut(data.workoutEntries);
      if (data.bodyWeights.length > 0) await db.bodyWeights.bulkPut(data.bodyWeights);
      if (data.settings.length > 0) await db.settings.bulkPut(data.settings);
    },
  );
}

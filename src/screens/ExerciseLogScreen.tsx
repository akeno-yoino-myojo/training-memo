import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  History,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  BodyPart,
  Exercise,
  WeightUnit,
  WorkoutEntry,
  WorkoutSet,
} from '../types/models';
import { createId, deleteWorkoutEntry, saveWorkoutEntry } from '../db/database';
import { IntervalTimer } from '../components/IntervalTimer';
import {
  calcEstimated1RM,
  formatWeight,
  fromKg,
  toKg,
} from '../utils/calculations';
import { formatDateJa } from '../utils/date';

interface ExerciseLogScreenProps {
  date: string;
  exerciseId: string;
  entryId?: string;
  exercises: Exercise[];
  bodyParts: BodyPart[];
  entries: WorkoutEntry[];
  defaultUnit: WeightUnit;
  defaultTimerSeconds: number;
  onSaved: () => void;
}

interface DraftSet {
  id: string;
  weight: string;
  reps: string;
  assisted: boolean;
  memo: string;
}

function makeEmptyDraftSet(): DraftSet {
  return {
    id: createId('set'),
    weight: '',
    reps: '',
    assisted: false,
    memo: '',
  };
}

export const ExerciseLogScreen: React.FC<ExerciseLogScreenProps> = ({
  date,
  exerciseId,
  entryId,
  exercises,
  bodyParts,
  entries,
  defaultUnit,
  defaultTimerSeconds,
  onSaved,
}) => {
  const existingEntry = useMemo(
    () => (entryId ? entries.find((e) => e.id === entryId) : undefined),
    [entries, entryId],
  );

  const exercise = useMemo(
    () => exercises.find((e) => e.id === exerciseId),
    [exercises, exerciseId],
  );

  const bodyPart = useMemo(() => {
    const bpId = exercise?.bodyPartId ?? existingEntry?.bodyPartId;
    return bpId ? bodyParts.find((b) => b.id === bpId) : undefined;
  }, [bodyParts, exercise, existingEntry]);

  const exerciseName = exercise?.name ?? existingEntry?.exerciseName ?? '種目';
  const bodyPartName = bodyPart?.name ?? existingEntry?.bodyPartName ?? 'その他';
  const bodyPartId = exercise?.bodyPartId ?? existingEntry?.bodyPartId ?? 'bp-other';

  // Previous session (excluding the entry currently being edited)
  const previousEntry = useMemo(() => {
    const candidates = entries
      .filter(
        (e) =>
          e.exerciseId === exerciseId &&
          e.id !== entryId &&
          e.sets.length > 0 &&
          e.date <= date,
      )
      .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt - a.updatedAt);
    return candidates[0] ?? null;
  }, [entries, exerciseId, entryId, date]);

  const [unit, setUnit] = useState<WeightUnit>(existingEntry?.unit ?? defaultUnit);
  const [sets, setSets] = useState<DraftSet[]>(() => {
    if (existingEntry && existingEntry.sets.length > 0) {
      return existingEntry.sets.map((s) => ({
        id: s.id,
        weight: s.weight > 0 ? String(s.weight) : s.weight === 0 ? '0' : '',
        reps: s.reps > 0 ? String(s.reps) : '',
        assisted: s.assisted,
        memo: s.memo,
      }));
    }
    return [makeEmptyDraftSet(), makeEmptyDraftSet(), makeEmptyDraftSet()];
  });

  const handleToggleUnit = (nextUnit: WeightUnit) => {
    if (nextUnit === unit) return;
    setSets((prev) =>
      prev.map((s) => {
        const w = parseFloat(s.weight);
        if (!Number.isFinite(w) || w <= 0) return s;
        const converted = fromKg(toKg(w, unit), nextUnit);
        return { ...s, weight: String(converted) };
      }),
    );
    setUnit(nextUnit);
  };

  const handleCopyPreviousAll = () => {
    if (!previousEntry) return;
    const copied: DraftSet[] = previousEntry.sets.map((s) => {
      const convertedWeight =
        previousEntry.unit === unit
          ? s.weight
          : fromKg(toKg(s.weight, previousEntry.unit), unit);
      return {
        id: createId('set'),
        weight: String(convertedWeight),
        reps: String(s.reps),
        assisted: s.assisted,
        memo: s.memo,
      };
    });
    setSets(copied);
  };

  const handleCopyFromAbove = (index: number) => {
    if (index <= 0) return;
    setSets((prev) => {
      const above = prev[index - 1];
      return prev.map((item, idx) =>
        idx === index
          ? {
              ...item,
              weight: above.weight,
              reps: above.reps,
              assisted: above.assisted,
            }
          : item,
      );
    });
  };

  const updateSet = (id: string, patch: Partial<DraftSet>) => {
    setSets((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const removeSet = (id: string) => {
    setSets((prev) => (prev.length <= 1 ? [makeEmptyDraftSet()] : prev.filter((s) => s.id !== id)));
  };

  const handleAddSet = () => {
    setSets((prev) => [...prev, makeEmptyDraftSet()]);
  };

  const handleSave = async () => {
    const validSets: WorkoutSet[] = [];
    for (const s of sets) {
      const w = parseFloat(s.weight);
      const r = parseInt(s.reps, 10);
      if (!Number.isFinite(r) || r <= 0) continue;
      validSets.push({
        id: s.id,
        setNumber: validSets.length + 1,
        weight: Number.isFinite(w) && w >= 0 ? w : 0,
        reps: r,
        assisted: s.assisted,
        memo: s.memo.trim(),
      });
    }

    if (validSets.length === 0) {
      window.alert('回数（reps）を1回以上入力したセットを少なくとも1つ登録してください。');
      return;
    }

    const sameDayCount = entries.filter((e) => e.date === date).length;
    const entry: WorkoutEntry = {
      id: existingEntry?.id ?? createId('we'),
      date,
      exerciseId,
      bodyPartId,
      exerciseName,
      bodyPartName,
      unit,
      sortOrder: existingEntry?.sortOrder ?? sameDayCount,
      createdAt: existingEntry?.createdAt ?? Date.now(),
      updatedAt: Date.now(),
      sets: validSets,
    };

    await saveWorkoutEntry(entry);
    onSaved();
  };

  const handleDeleteEntry = async () => {
    if (!existingEntry) return;
    if (!window.confirm('この種目の記録を削除しますか？')) return;
    await deleteWorkoutEntry(existingEntry.id);
    onSaved();
  };

  return (
    <div className="space-y-3.5 pb-24">
      {/* Exercise Title + Unit Toggle */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <span className="inline-block text-[10px] font-semibold text-[#6B7280] bg-[#F7F8FA] border border-[#E5E7EB] rounded px-1.5 py-0.5 mb-1">
            {bodyPartName}・{formatDateJa(date, false)}
          </span>
          <h2 className="text-[18px] font-bold text-[#111827] leading-tight break-words">
            {exerciseName}
          </h2>
        </div>

        {/* kg / lbs toggle */}
        <div className="flex bg-[#F7F8FA] border border-[#E5E7EB] rounded-lg p-0.5 shrink-0">
          {(['kg', 'lbs'] as WeightUnit[]).map((u) => (
            <button
              key={u}
              type="button"
              onClick={() => handleToggleUnit(u)}
              className={`num px-2.5 py-1 rounded-md text-[12px] font-semibold transition-colors ${
                unit === u ? 'bg-[#111827] text-white' : 'text-[#6B7280]'
              }`}
            >
              {u}
            </button>
          ))}
        </div>
      </div>

      {/* Previous Record Card */}
      <section className="bg-[#F7F8FA] border border-[#E5E7EB] rounded-xl p-3">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <History className="w-4 h-4 text-[#6B7280] shrink-0" />
            <span className="text-[12px] font-semibold text-[#111827] truncate">
              前回の記録
              {previousEntry && (
                <span className="num text-[#6B7280] font-normal ml-1.5">
                  ({formatDateJa(previousEntry.date, false)})
                </span>
              )}
            </span>
          </div>
          {previousEntry && (
            <button
              type="button"
              onClick={handleCopyPreviousAll}
              className="h-7 px-2.5 bg-[#111827] text-white rounded-md text-[11px] font-semibold flex items-center gap-1 shrink-0 active:bg-[#374151]"
            >
              <Copy className="w-3 h-3" />
              全セットコピー
            </button>
          )}
        </div>

        {previousEntry ? (
          <div className="flex flex-wrap gap-1.5">
            {previousEntry.sets.map((s) => (
              <div
                key={s.id}
                className="num bg-white border border-[#E5E7EB] rounded-md px-2 py-1 text-[11px] text-[#111827]"
              >
                <span className="text-[#6B7280] mr-1">#{s.setNumber}</span>
                <span className="font-semibold">
                  {formatWeight(s.weight)}
                  {previousEntry.unit}×{s.reps}
                </span>
                {s.assisted && <span className="text-[#6B7280] ml-1">(補)</span>}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-[12px] text-[#9CA3AF]">前回の記録はまだありません</p>
        )}
      </section>

      {/* Interval Timer */}
      <IntervalTimer defaultSeconds={defaultTimerSeconds} />

      {/* Sets Editor */}
      <section className="space-y-2">
        {sets.map((s, idx) => {
          const w = parseFloat(s.weight);
          const r = parseInt(s.reps, 10);
          const rm =
            !s.assisted && Number.isFinite(w) && w > 0 && Number.isFinite(r) && r > 0
              ? calcEstimated1RM(w, r)
              : 0;

          return (
            <div
              key={s.id}
              className="bg-[#F7F8FA] border border-[#E5E7EB] rounded-xl p-3 space-y-2"
            >
              {/* Row 1: Set number, RM, copy above, delete */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="num w-7 h-7 bg-[#111827] text-white rounded-md text-[12px] font-bold flex items-center justify-center">
                    {idx + 1}
                  </span>
                  <span className="num text-[12px] font-semibold text-[#2563EB]">
                    {rm > 0 ? `推定1RM ${formatWeight(rm)} ${unit}` : '1RM —'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {idx > 0 && (
                    <button
                      type="button"
                      onClick={() => handleCopyFromAbove(idx)}
                      className="h-7 px-2 bg-white border border-[#E5E7EB] rounded-md text-[11px] font-medium text-[#111827] flex items-center gap-1 active:bg-[#E5E7EB]/60"
                    >
                      <Copy className="w-3 h-3" />
                      上からコピー
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => removeSet(s.id)}
                    aria-label="セット削除"
                    className="w-7 h-7 bg-white border border-[#E5E7EB] rounded-md flex items-center justify-center text-[#6B7280]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Row 2: Weight & Reps */}
              <div className="grid grid-cols-2 gap-2">
                <div className="relative">
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.5"
                    min="0"
                    placeholder="0"
                    aria-label={`セット${idx + 1} 重量`}
                    value={s.weight}
                    onChange={(e) => updateSet(s.id, { weight: e.target.value })}
                    className="num w-full h-11 bg-white border border-[#E5E7EB] rounded-lg pl-3 pr-9 text-base font-bold text-[#111827] focus:outline-none focus:border-[#2563EB]"
                  />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[12px] font-medium text-[#6B7280]">
                    {unit}
                  </span>
                </div>
                <div className="relative">
                  <input
                    type="number"
                    inputMode="numeric"
                    step="1"
                    min="0"
                    placeholder="0"
                    aria-label={`セット${idx + 1} 回数`}
                    value={s.reps}
                    onChange={(e) => updateSet(s.id, { reps: e.target.value })}
                    className="num w-full h-11 bg-white border border-[#E5E7EB] rounded-lg pl-3 pr-9 text-base font-bold text-[#111827] focus:outline-none focus:border-[#2563EB]"
                  />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[12px] font-medium text-[#6B7280]">
                    回
                  </span>
                </div>
              </div>

              {/* Row 3: Assisted checkbox & memo */}
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-1.5 h-9 px-2.5 bg-white border border-[#E5E7EB] rounded-lg text-[12px] font-medium text-[#111827] shrink-0 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={s.assisted}
                    onChange={(e) => updateSet(s.id, { assisted: e.target.checked })}
                    className="w-4 h-4 accent-[#111827]"
                  />
                  補助
                </label>
                <input
                  type="text"
                  placeholder="メモ（任意）"
                  value={s.memo}
                  onChange={(e) => updateSet(s.id, { memo: e.target.value })}
                  className="flex-1 min-w-0 h-9 bg-white border border-[#E5E7EB] rounded-lg px-2.5 text-base text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            </div>
          );
        })}

        <button
          type="button"
          onClick={handleAddSet}
          className="w-full h-10 bg-white border border-dashed border-[#D1D5DB] rounded-xl text-[13px] font-semibold text-[#111827] flex items-center justify-center gap-1 active:bg-[#F7F8FA]"
        >
          <Plus className="w-4 h-4" />
          セットを追加
        </button>

        {existingEntry && (
          <button
            type="button"
            onClick={handleDeleteEntry}
            className="w-full h-10 text-[13px] font-medium text-[#6B7280] flex items-center justify-center gap-1"
          >
            <Trash2 className="w-4 h-4" />
            この種目記録を削除
          </button>
        )}
      </section>

      {/* Sticky Save Bar */}
      <div
        className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] bg-white/95 backdrop-blur border-t border-[#E5E7EB] px-4 py-3 z-30"
        style={{ paddingBottom: 'calc(12px + env(safe-area-inset-bottom, 0px))' }}
      >
        <button
          type="button"
          onClick={handleSave}
          className="w-full h-12 bg-[#111827] text-white rounded-xl font-semibold text-[15px] flex items-center justify-center gap-2 active:bg-[#374151]"
        >
          <Check className="w-5 h-5" />
          保存する
        </button>
      </div>
    </div>
  );
};

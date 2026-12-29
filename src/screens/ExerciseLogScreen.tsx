import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  History,
  MessageSquare,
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
import { TimerPanel, TimerPill, useIntervalTimer } from '../components/IntervalTimer';
import {
  calcEstimated1RM,
  formatSetWeight,
  formatWeight,
  fromKg,
  isDefaultBodyweightExercise,
  toKg,
} from '../utils/calculations';
import { formatDateJa } from '../utils/date';

type InputMode = 'kg' | 'lbs' | 'bw';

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
  isBodyweight: boolean;
}

function makeEmptyDraftSet(isBodyweight: boolean): DraftSet {
  return {
    id: createId('set'),
    weight: '',
    reps: '',
    assisted: false,
    memo: '',
    isBodyweight,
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

  const defaultIsBw = useMemo(() => {
    if (existingEntry && existingEntry.sets.length > 0) {
      return existingEntry.sets.every((s) => Boolean(s.isBodyweight));
    }
    return isDefaultBodyweightExercise(exerciseId, exerciseName, bodyPartId);
  }, [existingEntry, exerciseId, exerciseName, bodyPartId]);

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
  const [inputMode, setInputMode] = useState<InputMode>(
    defaultIsBw ? 'bw' : existingEntry?.unit ?? defaultUnit,
  );
  const [timerExpanded, setTimerExpanded] = useState(false);
  const [expandedMetaIds, setExpandedMetaIds] = useState<Set<string>>(() => {
    if (!existingEntry) return new Set();
    return new Set(
      existingEntry.sets
        .filter((s) => s.memo.trim().length > 0 || s.assisted)
        .map((s) => s.id),
    );
  });

  const timer = useIntervalTimer(defaultTimerSeconds);

  const [sets, setSets] = useState<DraftSet[]>(() => {
    if (existingEntry && existingEntry.sets.length > 0) {
      return existingEntry.sets.map((s) => ({
        id: s.id,
        weight:
          s.isBodyweight
            ? s.weight > 0
              ? String(s.weight)
              : ''
            : s.weight > 0
              ? String(s.weight)
              : s.weight === 0
                ? '0'
                : '',
        reps: s.reps > 0 ? String(s.reps) : '',
        assisted: s.assisted,
        memo: s.memo,
        isBodyweight: Boolean(s.isBodyweight),
      }));
    }
    return [
      makeEmptyDraftSet(defaultIsBw),
      makeEmptyDraftSet(defaultIsBw),
      makeEmptyDraftSet(defaultIsBw),
    ];
  });

  const handleSelectMode = (nextMode: InputMode) => {
    if (nextMode === inputMode) return;
    if (nextMode === 'bw') {
      setInputMode('bw');
      setSets((prev) => prev.map((s) => ({ ...s, isBodyweight: true })));
      return;
    }

    // Switching to kg or lbs
    const prevUnit = unit;
    const nextUnit: WeightUnit = nextMode;
    setSets((prev) =>
      prev.map((s) => {
        if (!s.isBodyweight && prevUnit !== nextUnit) {
          const w = parseFloat(s.weight);
          if (Number.isFinite(w) && w > 0) {
            return { ...s, weight: String(fromKg(toKg(w, prevUnit), nextUnit)), isBodyweight: false };
          }
        }
        return { ...s, isBodyweight: false };
      }),
    );
    setUnit(nextUnit);
    setInputMode(nextUnit);
  };

  const handleToggleSetBw = (id: string) => {
    setSets((prev) =>
      prev.map((s) => (s.id === id ? { ...s, isBodyweight: !s.isBodyweight } : s)),
    );
  };

  const toggleMetaRow = (id: string) => {
    setExpandedMetaIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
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
        weight: s.isBodyweight ? (convertedWeight > 0 ? String(convertedWeight) : '') : String(convertedWeight),
        reps: String(s.reps),
        assisted: s.assisted,
        memo: s.memo,
        isBodyweight: Boolean(s.isBodyweight),
      };
    });
    if (copied.length > 0 && copied.every((c) => c.isBodyweight)) {
      setInputMode('bw');
    } else if (inputMode === 'bw') {
      setInputMode(unit);
    }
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
              isBodyweight: above.isBodyweight,
            }
          : item,
      );
    });
  };

  const updateSet = (id: string, patch: Partial<DraftSet>) => {
    setSets((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const removeSet = (id: string) => {
    setSets((prev) =>
      prev.length <= 1 ? [makeEmptyDraftSet(inputMode === 'bw')] : prev.filter((s) => s.id !== id),
    );
  };

  const handleAddSet = () => {
    setSets((prev) => [...prev, makeEmptyDraftSet(inputMode === 'bw')]);
  };

  const handleSave = async () => {
    const validSets: WorkoutSet[] = [];
    for (const s of sets) {
      const w = parseFloat(s.weight);
      const r = parseInt(s.reps, 10);
      if (!Number.isFinite(r) || r <= 0) continue;
      const setData: WorkoutSet = {
        id: s.id,
        setNumber: validSets.length + 1,
        weight: Number.isFinite(w) && w >= 0 ? w : 0,
        reps: r,
        assisted: s.assisted,
        memo: s.memo.trim(),
      };
      if (s.isBodyweight) setData.isBodyweight = true;
      validSets.push(setData);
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
    <div className="space-y-2.5 pb-20">
      {/* Header: Title + Collapsible Timer Pill */}
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 mb-0.5">
              <span className="text-[10px] font-medium text-[#64748B] bg-white border border-[rgba(15,23,42,0.07)] rounded px-1.5 py-0.5">
                {bodyPartName}
              </span>
              <span className="num text-[11px] text-[#64748B]">
                {formatDateJa(date, false)}
              </span>
            </div>
            <h2 className="text-[18px] font-bold tracking-tight text-[#111827] leading-tight break-words">
              {exerciseName}
            </h2>
          </div>

          <TimerPill
            timer={timer}
            expanded={timerExpanded}
            onToggleExpand={() => setTimerExpanded((v) => !v)}
          />
        </div>

        {/* Smooth collapsible timer panel */}
        <TimerPanel timer={timer} expanded={timerExpanded} />
      </div>

      {/* Mode toggle (kg | lbs | 自重) */}
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex bg-[#E8EBEF] rounded-lg p-0.5">
          {(
            [
              { id: 'kg', label: 'kg' },
              { id: 'lbs', label: 'lbs' },
              { id: 'bw', label: '自重' },
            ] as Array<{ id: InputMode; label: string }>
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleSelectMode(opt.id)}
              className={`num px-3 h-7 rounded-md text-[12px] font-semibold transition-all ${
                inputMode === opt.id
                  ? 'bg-white text-[#111827] shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                  : 'text-[#64748B]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {previousEntry && (
          <button
            type="button"
            onClick={handleCopyPreviousAll}
            className="h-7 px-2.5 bg-white border border-[rgba(15,23,42,0.08)] rounded-lg text-[11px] font-semibold text-[#111827] flex items-center gap-1 shadow-[0_1px_2px_rgba(15,23,42,0.04)] active:scale-[0.96] transition-all shrink-0"
          >
            <Copy className="w-3 h-3" strokeWidth={1.75} />
            前回コピー
          </button>
        )}
      </div>

      {/* Compact Previous Record Strip */}
      {previousEntry && (
        <section className="card-surface rounded-xl px-3 py-2 flex items-center gap-2 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-1 text-[10px] font-medium text-[#64748B] shrink-0">
            <History className="w-3 h-3" strokeWidth={1.75} />
            <span className="num">{formatDateJa(previousEntry.date, false)}</span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {previousEntry.sets.map((s) => (
              <span
                key={s.id}
                className="num bg-[#F5F6F8] rounded px-1.5 py-0.5 text-[10px] font-medium text-[#111827]"
              >
                {formatSetWeight(s, previousEntry.unit)}×{s.reps}
                {s.assisted && <span className="text-[#64748B] ml-0.5">補</span>}
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Hevy / Strong Style High-Density Horizontal Set Table */}
      <section className="card-surface rounded-2xl overflow-hidden">
        {/* Column Header */}
        <div className="px-2.5 py-1.5 bg-[#F8F9FB] border-b border-[rgba(15,23,42,0.06)] flex items-center gap-1.5 text-[10px] font-semibold text-[#64748B] tracking-wide">
          <span className="w-7 text-center shrink-0">SET</span>
          <span className="flex-1 min-w-0 pl-1">
            {inputMode === 'bw' ? `重量（+${unit}）` : `重量（${unit}）`}
          </span>
          <span className="w-3 text-center shrink-0" />
          <span className="w-[58px] text-center shrink-0">回数</span>
          <span className="w-[78px] text-right pr-1 shrink-0">操作</span>
        </div>

        <div className="divide-y divide-[rgba(15,23,42,0.06)]">
          {sets.map((s, idx) => {
            const w = parseFloat(s.weight);
            const r = parseInt(s.reps, 10);
            const rm =
              !s.assisted &&
              !s.isBodyweight &&
              Number.isFinite(w) &&
              w > 0 &&
              Number.isFinite(r) &&
              r > 0
                ? calcEstimated1RM(w, r)
                : 0;
            const metaOpen = expandedMetaIds.has(s.id);
            const hasMeta = s.assisted || s.memo.trim().length > 0;

            return (
              <div key={s.id} className="bg-white">
                {/* Main compact 1-line row */}
                <div className="min-h-[48px] px-2.5 py-1.5 flex items-center gap-1.5">
                  {/* Set # + subtle 1RM micro-badge */}
                  <div className="w-7 flex flex-col items-center justify-center shrink-0">
                    <span className="num text-[12px] font-bold text-[#111827] leading-none">
                      {idx + 1}
                    </span>
                    {rm > 0 && (
                      <span className="num text-[9px] font-semibold text-[#2563EB] leading-none mt-0.5">
                        {formatWeight(rm)}
                      </span>
                    )}
                    {s.assisted && rm === 0 && (
                      <span className="text-[8px] font-semibold text-[#64748B] leading-none mt-0.5">
                        補助
                      </span>
                    )}
                  </div>

                  {/* Weight Input / Bodyweight toggle */}
                  <div className="flex-1 min-w-0 flex items-center gap-1">
                    {s.isBodyweight ? (
                      <div className="flex-1 min-w-0 flex items-center gap-1 h-9 bg-[#F5F6F8] rounded-lg px-2">
                        <button
                          type="button"
                          onClick={() => handleToggleSetBw(s.id)}
                          title="クリックで重量入力に切替"
                          className="text-[11px] font-bold text-[#111827] bg-white rounded px-1.5 py-0.5 shadow-[0_1px_1px_rgba(15,23,42,0.06)] shrink-0"
                        >
                          自重
                        </button>
                        <input
                          type="number"
                          inputMode="decimal"
                          step="0.5"
                          min="0"
                          placeholder="+0"
                          aria-label={`セット${idx + 1} 追加荷重`}
                          value={s.weight}
                          onChange={(e) => updateSet(s.id, { weight: e.target.value })}
                          className="num w-full min-w-0 bg-transparent text-base font-semibold tracking-tight text-[#111827] placeholder:text-[#94A3B8] text-right focus:outline-none"
                        />
                        <span className="text-[10px] text-[#64748B] shrink-0">{unit}</span>
                      </div>
                    ) : (
                      <div className="relative flex-1 min-w-0">
                        <input
                          type="number"
                          inputMode="decimal"
                          step="0.5"
                          min="0"
                          placeholder="0"
                          aria-label={`セット${idx + 1} 重量`}
                          value={s.weight}
                          onChange={(e) => updateSet(s.id, { weight: e.target.value })}
                          className="num w-full h-9 bg-[#F5F6F8] rounded-lg pl-2.5 pr-7 text-base font-bold tracking-tight text-[#111827] placeholder:text-[#94A3B8] focus:outline-none focus:bg-white focus:ring-1 focus:ring-[#2563EB] transition-colors"
                        />
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-medium text-[#94A3B8] pointer-events-none">
                          {unit}
                        </span>
                      </div>
                    )}
                  </div>

                  <span className="text-[#94A3B8] text-[12px] w-3 text-center shrink-0">×</span>

                  {/* Reps Input */}
                  <div className="relative w-[58px] shrink-0">
                    <input
                      type="number"
                      inputMode="numeric"
                      step="1"
                      min="0"
                      placeholder="0"
                      aria-label={`セット${idx + 1} 回数`}
                      value={s.reps}
                      onChange={(e) => updateSet(s.id, { reps: e.target.value })}
                      className="num w-full h-9 bg-[#F5F6F8] rounded-lg px-2 text-base font-bold tracking-tight text-[#111827] placeholder:text-[#94A3B8] text-center focus:outline-none focus:bg-white focus:ring-1 focus:ring-[#2563EB] transition-colors"
                    />
                  </div>

                  {/* Compact icon-only actions */}
                  <div className="flex items-center justify-end gap-0.5 w-[78px] shrink-0">
                    {idx > 0 ? (
                      <button
                        type="button"
                        onClick={() => handleCopyFromAbove(idx)}
                        aria-label="上のセットからコピー"
                        title="上のセットからコピー"
                        className="w-[25px] h-7 rounded-md flex items-center justify-center text-[#64748B] hover:bg-[#F5F6F8] active:scale-[0.9] active:text-[#111827] transition-all"
                      >
                        <Copy className="w-[14px] h-[14px]" strokeWidth={1.75} />
                      </button>
                    ) : (
                      <span className="w-[25px] h-7" aria-hidden="true" />
                    )}

                    <button
                      type="button"
                      onClick={() => toggleMetaRow(s.id)}
                      aria-label="メモ・補助"
                      title="メモ・補助"
                      className={`w-[25px] h-7 rounded-md flex items-center justify-center transition-all active:scale-[0.9] ${
                        hasMeta || metaOpen
                          ? 'text-[#2563EB] bg-[#EFF6FF]'
                          : 'text-[#94A3B8] hover:bg-[#F5F6F8]'
                      }`}
                    >
                      <MessageSquare className="w-[14px] h-[14px]" strokeWidth={1.75} />
                    </button>

                    <button
                      type="button"
                      onClick={() => removeSet(s.id)}
                      aria-label="セット削除"
                      title="セット削除"
                      className="w-[25px] h-7 rounded-md flex items-center justify-center text-[#94A3B8] hover:text-[#111827] hover:bg-[#F5F6F8] active:scale-[0.9] transition-all"
                    >
                      <Trash2 className="w-[14px] h-[14px]" strokeWidth={1.75} />
                    </button>
                  </div>
                </div>

                {/* Collapsible Memo & Assisted sub-row */}
                <div
                  className="collapse-grid"
                  style={{
                    gridTemplateRows: metaOpen ? '1fr' : '0fr',
                    opacity: metaOpen ? 1 : 0,
                  }}
                  aria-hidden={!metaOpen}
                >
                  <div>
                    <div className="px-2.5 pb-2.5 pt-0.5 flex items-center gap-2">
                      <label className="flex items-center gap-1 h-8 px-2 bg-[#F5F6F8] rounded-lg text-[11px] font-medium text-[#111827] shrink-0 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          tabIndex={metaOpen ? 0 : -1}
                          checked={s.assisted}
                          onChange={(e) => updateSet(s.id, { assisted: e.target.checked })}
                          className="w-3.5 h-3.5 accent-[#111827]"
                        />
                        補助
                      </label>
                      <input
                        type="text"
                        tabIndex={metaOpen ? 0 : -1}
                        placeholder="セットメモ（任意）"
                        value={s.memo}
                        onChange={(e) => updateSet(s.id, { memo: e.target.value })}
                        className="flex-1 min-w-0 h-8 bg-[#F5F6F8] rounded-lg px-2.5 text-base text-[#111827] placeholder:text-[#94A3B8] focus:outline-none focus:bg-white focus:ring-1 focus:ring-[#2563EB]"
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Add Set footer inside same card */}
        <button
          type="button"
          onClick={handleAddSet}
          className="w-full h-10 border-t border-[rgba(15,23,42,0.06)] text-[12px] font-semibold text-[#111827] flex items-center justify-center gap-1 hover:bg-[#F8F9FB] active:bg-[#F1F5F9] transition-colors"
        >
          <Plus className="w-3.5 h-3.5" strokeWidth={2} />
          セットを追加
        </button>
      </section>

      {existingEntry && (
        <button
          type="button"
          onClick={handleDeleteEntry}
          className="w-full h-9 text-[12px] font-medium text-[#64748B] flex items-center justify-center gap-1"
        >
          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
          この種目記録を削除
        </button>
      )}

      {/* Sticky Save Bar */}
      <div
        className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] bg-[#F5F6F8]/92 backdrop-blur-md border-t border-[rgba(15,23,42,0.07)] px-3.5 py-2.5 z-30"
        style={{ paddingBottom: 'calc(10px + env(safe-area-inset-bottom, 0px))' }}
      >
        <button
          type="button"
          onClick={handleSave}
          className="w-full h-11 bg-[#111827] text-white rounded-xl font-semibold text-[14px] tracking-tight flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.98] active:bg-[#1F2937] transition-all"
        >
          <Check className="w-[18px] h-[18px]" strokeWidth={2} />
          保存する
        </button>
      </div>
    </div>
  );
};

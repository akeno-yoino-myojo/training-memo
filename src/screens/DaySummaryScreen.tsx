import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Pencil,
  Plus,
  Share2,
  Trash2,
} from 'lucide-react';
import type { WorkoutEntry } from '../types/models';
import { deleteSetFromEntry, deleteWorkoutEntry } from '../db/database';
import {
  calcEntryMax1RM,
  calcEntryVolumeKg,
  calcEstimated1RM,
  formatSetWeight,
  formatVolume,
  formatWeight,
} from '../utils/calculations';
import { formatDateJa } from '../utils/date';

interface DaySummaryScreenProps {
  date: string;
  entries: WorkoutEntry[];
  onAddExercise: () => void;
  onEditEntry: (entry: WorkoutEntry) => void;
  onOpenShare: () => void;
}

export const DaySummaryScreen: React.FC<DaySummaryScreenProps> = ({
  date,
  entries,
  onAddExercise,
  onEditEntry,
  onOpenShare,
}) => {
  const dayEntries = useMemo(
    () =>
      entries
        .filter((e) => e.date === date && e.sets.length > 0)
        .sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt - b.createdAt),
    [entries, date],
  );

  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  const toggleCollapse = (id: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const kpis = useMemo(() => {
    let sets = 0;
    let reps = 0;
    let volumeKg = 0;
    for (const entry of dayEntries) {
      sets += entry.sets.length;
      for (const s of entry.sets) {
        reps += s.reps;
      }
      volumeKg += calcEntryVolumeKg(entry);
    }
    return {
      exercises: dayEntries.length,
      sets,
      reps,
      volumeKg,
    };
  }, [dayEntries]);

  const handleDeleteEntry = async (entry: WorkoutEntry) => {
    if (!window.confirm(`「${entry.exerciseName}」の記録を削除しますか？`)) return;
    await deleteWorkoutEntry(entry.id);
  };

  return (
    <div className="space-y-3 pb-24">
      <div className="flex items-center justify-between">
        <p className="text-[12px] font-medium text-[#64748B]">{formatDateJa(date)}</p>
        <button
          type="button"
          disabled={dayEntries.length === 0}
          onClick={onOpenShare}
          className="h-8 px-3 card-surface rounded-lg text-[12px] font-semibold text-[#111827] flex items-center gap-1.5 active:scale-[0.96] disabled:opacity-40 transition-all"
        >
          <Share2 className="w-3.5 h-3.5" strokeWidth={1.75} />
          シェア
        </button>
      </div>

      {/* 4 KPI Grid inside 1 clean Swiss Card */}
      <section className="card-surface rounded-2xl grid grid-cols-2 divide-x divide-y divide-[rgba(15,23,42,0.06)] overflow-hidden">
        <div className="p-3">
          <div className="text-[10px] font-medium text-[#64748B]">合計種目数</div>
          <div className="num text-[20px] font-bold tracking-tight text-[#111827] mt-0.5">
            {kpis.exercises}
            <span className="text-[11px] font-medium text-[#64748B] ml-1">種目</span>
          </div>
        </div>
        <div className="p-3">
          <div className="text-[10px] font-medium text-[#64748B]">合計セット数</div>
          <div className="num text-[20px] font-bold tracking-tight text-[#111827] mt-0.5">
            {kpis.sets}
            <span className="text-[11px] font-medium text-[#64748B] ml-1">set</span>
          </div>
        </div>
        <div className="p-3">
          <div className="text-[10px] font-medium text-[#64748B]">合計レップ数</div>
          <div className="num text-[20px] font-bold tracking-tight text-[#111827] mt-0.5">
            {kpis.reps}
            <span className="text-[11px] font-medium text-[#64748B] ml-1">回</span>
          </div>
        </div>
        <div className="p-3">
          <div className="text-[10px] font-medium text-[#64748B]">合計負荷量</div>
          <div className="num text-[20px] font-bold tracking-tight text-[#2563EB] mt-0.5">
            {formatVolume(kpis.volumeKg)}
          </div>
        </div>
      </section>

      {/* Accordion cards */}
      {dayEntries.length === 0 ? (
        <div className="card-surface rounded-2xl py-10 text-center">
          <p className="text-[12px] text-[#64748B]">この日のトレーニング記録はありません</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {dayEntries.map((entry) => {
            const isOpen = !collapsed.has(entry.id);
            const est = calcEntryMax1RM(entry);
            const vol = calcEntryVolumeKg(entry);

            return (
              <section
                key={entry.id}
                className="card-surface rounded-2xl overflow-hidden"
              >
                <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => toggleCollapse(entry.id)}
                    className="flex-1 text-left min-w-0"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-medium text-[#64748B] bg-[#F5F6F8] rounded px-1.5 py-0.5 shrink-0">
                        {entry.bodyPartName}
                      </span>
                      <h3 className="text-[14px] font-bold tracking-tight text-[#111827] truncate">
                        {entry.exerciseName}
                      </h3>
                    </div>
                    <div className="num text-[11px] text-[#64748B] mt-0.5">
                      {entry.sets.length}セット · {formatVolume(vol)}
                      {est.value > 0 && ` · 1RM ${formatWeight(est.value)}${est.unit}`}
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEditEntry(entry)}
                      aria-label="編集"
                      className="w-7 h-7 bg-[#F5F6F8] rounded-lg flex items-center justify-center text-[#111827] active:scale-[0.94]"
                    >
                      <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteEntry(entry)}
                      aria-label="種目記録を削除"
                      className="w-7 h-7 bg-[#F5F6F8] rounded-lg flex items-center justify-center text-[#64748B] active:scale-[0.94]"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleCollapse(entry.id)}
                      aria-label={isOpen ? '折りたたむ' : '展開'}
                      className="w-7 h-7 flex items-center justify-center text-[#94A3B8]"
                    >
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4" strokeWidth={1.75} />
                      ) : (
                        <ChevronDown className="w-4 h-4" strokeWidth={1.75} />
                      )}
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="border-t border-[rgba(15,23,42,0.06)] divide-y divide-[rgba(15,23,42,0.05)]">
                    {entry.sets.map((s) => {
                      const rm =
                        s.assisted || s.isBodyweight ? 0 : calcEstimated1RM(s.weight, s.reps);
                      return (
                        <div
                          key={s.id}
                          className="px-3.5 py-2 flex items-center justify-between gap-2 text-[12px]"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="num text-[11px] font-medium text-[#94A3B8] w-5">
                                #{s.setNumber}
                              </span>
                              <span className="num font-semibold text-[#111827]">
                                {formatSetWeight(s, entry.unit)} × {s.reps}
                              </span>
                              {s.assisted && (
                                <span className="text-[10px] font-medium text-[#64748B] bg-[#F5F6F8] rounded px-1.5 py-0.5">
                                  補助
                                </span>
                              )}
                              {rm > 0 && (
                                <span className="num text-[10px] font-semibold text-[#2563EB] ml-auto">
                                  1RM {formatWeight(rm)}
                                </span>
                              )}
                            </div>
                            {s.memo && (
                              <p className="text-[11px] text-[#64748B] mt-0.5 pl-7">{s.memo}</p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => deleteSetFromEntry(entry.id, s.id)}
                            aria-label={`セット${s.setNumber}を削除`}
                            className="w-7 h-7 rounded-md flex items-center justify-center text-[#94A3B8] hover:text-[#111827] hover:bg-[#F5F6F8] shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Floating Action Button centered inside 430px column */}
      <div
        className="fixed bottom-6 left-1/2 -translate-x-1/2 w-full max-w-[430px] px-4 flex justify-end pointer-events-none z-30"
        style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <button
          type="button"
          onClick={onAddExercise}
          aria-label="種目を追加"
          className="pointer-events-auto w-13 h-13 bg-[#111827] text-white rounded-full shadow-lg flex items-center justify-center active:scale-[0.94] transition-transform"
        >
          <Plus className="w-6 h-6" strokeWidth={2} />
        </button>
      </div>
    </div>
  );
};

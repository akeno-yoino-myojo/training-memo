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
    <div className="space-y-3.5 pb-24">
      <div className="flex items-center justify-between">
        <p className="text-[13px] font-medium text-[#6B7280]">{formatDateJa(date)}</p>
        <button
          type="button"
          disabled={dayEntries.length === 0}
          onClick={onOpenShare}
          className="h-8 px-3 bg-[#F7F8FA] border border-[#E5E7EB] rounded-lg text-[12px] font-semibold text-[#111827] flex items-center gap-1 disabled:opacity-40"
        >
          <Share2 className="w-3.5 h-3.5" />
          シェア
        </button>
      </div>

      {/* 4 KPI cards */}
      <div className="grid grid-cols-2 gap-2">
        <div className="bg-[#F7F8FA] border border-[#E5E7EB] rounded-xl p-3">
          <div className="text-[11px] font-medium text-[#6B7280]">合計種目数</div>
          <div className="num text-[22px] font-bold text-[#111827] mt-0.5">
            {kpis.exercises}
            <span className="text-[12px] font-medium text-[#6B7280] ml-1">種目</span>
          </div>
        </div>
        <div className="bg-[#F7F8FA] border border-[#E5E7EB] rounded-xl p-3">
          <div className="text-[11px] font-medium text-[#6B7280]">合計セット数</div>
          <div className="num text-[22px] font-bold text-[#111827] mt-0.5">
            {kpis.sets}
            <span className="text-[12px] font-medium text-[#6B7280] ml-1">set</span>
          </div>
        </div>
        <div className="bg-[#F7F8FA] border border-[#E5E7EB] rounded-xl p-3">
          <div className="text-[11px] font-medium text-[#6B7280]">合計レップ数</div>
          <div className="num text-[22px] font-bold text-[#111827] mt-0.5">
            {kpis.reps}
            <span className="text-[12px] font-medium text-[#6B7280] ml-1">回</span>
          </div>
        </div>
        <div className="bg-[#F7F8FA] border border-[#E5E7EB] rounded-xl p-3">
          <div className="text-[11px] font-medium text-[#6B7280]">合計負荷量</div>
          <div className="num text-[20px] font-bold text-[#2563EB] mt-0.5">
            {formatVolume(kpis.volumeKg)}
          </div>
        </div>
      </div>

      {/* Accordion cards */}
      {dayEntries.length === 0 ? (
        <div className="bg-[#F7F8FA] border border-dashed border-[#E5E7EB] rounded-xl py-10 text-center">
          <p className="text-[13px] text-[#6B7280]">この日のトレーニング記録はありません</p>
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
                className="bg-[#F7F8FA] border border-[#E5E7EB] rounded-xl overflow-hidden"
              >
                <div className="px-3.5 py-3 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => toggleCollapse(entry.id)}
                    className="flex-1 text-left min-w-0"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-semibold text-[#6B7280] bg-white border border-[#E5E7EB] rounded px-1.5 py-0.5">
                        {entry.bodyPartName}
                      </span>
                      <h3 className="text-[14px] font-bold text-[#111827] truncate">
                        {entry.exerciseName}
                      </h3>
                    </div>
                    <div className="num text-[11px] text-[#6B7280] mt-1">
                      {entry.sets.length}セット・{formatVolume(vol)}
                      {est.value > 0 && `・推定1RM ${formatWeight(est.value)}${est.unit}`}
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEditEntry(entry)}
                      aria-label="編集"
                      className="w-8 h-8 bg-white border border-[#E5E7EB] rounded-lg flex items-center justify-center text-[#111827]"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteEntry(entry)}
                      aria-label="種目記録を削除"
                      className="w-8 h-8 bg-white border border-[#E5E7EB] rounded-lg flex items-center justify-center text-[#6B7280]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleCollapse(entry.id)}
                      aria-label={isOpen ? '折りたたむ' : '展開'}
                      className="w-8 h-8 flex items-center justify-center text-[#6B7280]"
                    >
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="bg-white border-t border-[#E5E7EB] divide-y divide-[#F3F4F6]">
                    {entry.sets.map((s) => {
                      const rm = s.assisted ? 0 : calcEstimated1RM(s.weight, s.reps);
                      return (
                        <div
                          key={s.id}
                          className="px-3.5 py-2 flex items-center justify-between gap-2 text-[13px]"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="num text-[11px] font-semibold text-[#6B7280] w-6">
                                #{s.setNumber}
                              </span>
                              <span className="num font-semibold text-[#111827]">
                                {formatWeight(s.weight)}
                                {entry.unit} × {s.reps}回
                              </span>
                              {s.assisted && (
                                <span className="text-[10px] font-medium text-[#6B7280] bg-[#F3F4F6] rounded px-1.5 py-0.5">
                                  補助
                                </span>
                              )}
                              {rm > 0 && (
                                <span className="num text-[11px] text-[#2563EB] ml-auto">
                                  1RM {formatWeight(rm)}
                                </span>
                              )}
                            </div>
                            {s.memo && (
                              <p className="text-[11px] text-[#6B7280] mt-0.5 pl-8">{s.memo}</p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => deleteSetFromEntry(entry.id, s.id)}
                            aria-label={`セット${s.setNumber}を削除`}
                            className="w-7 h-7 rounded flex items-center justify-center text-[#9CA3AF] hover:text-[#111827] hover:bg-[#F7F8FA] shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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

      {/* Floating Action Button */}
      <div
        className="fixed bottom-6 left-1/2 -translate-x-1/2 w-full max-w-[430px] px-5 flex justify-end pointer-events-none z-30"
        style={{ marginBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <button
          type="button"
          onClick={onAddExercise}
          aria-label="種目を追加"
          className="pointer-events-auto w-14 h-14 bg-[#111827] text-white rounded-full shadow-lg flex items-center justify-center active:scale-95 transition-transform"
        >
          <Plus className="w-6 h-6" />
        </button>
      </div>
    </div>
  );
};

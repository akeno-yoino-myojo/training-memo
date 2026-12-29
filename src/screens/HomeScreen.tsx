import React, { useMemo } from 'react';
import {
  Calculator,
  CalendarDays,
  ChevronRight,
  Plus,
  Share2,
} from 'lucide-react';
import type { BodyWeightRecord, ShareState, WorkoutEntry } from '../types/models';
import { MonthCalendar } from '../components/MonthCalendar';
import { VolumeSummaryCard } from '../components/VolumeSummaryCard';
import { QuickWeightCard } from '../components/QuickWeightCard';
import {
  calcEntryMax1RM,
  calcEntryVolumeKg,
  formatSetWeight,
  formatVolume,
  formatWeight,
} from '../utils/calculations';
import {
  addDays,
  formatDateJa,
  formatShortDate,
  getLastSixWeeks,
  getMonthKey,
  getTodayStr,
} from '../utils/date';

interface HomeScreenProps {
  year: number;
  month: number;
  onChangeMonth: (delta: number) => void;
  selectedDate: string;
  onSelectDate: (dateStr: string) => void;
  entries: WorkoutEntry[];
  bodyWeights: BodyWeightRecord[];
  onAddWorkout: (dateStr: string) => void;
  onOpenDaySummary: (dateStr: string) => void;
  onEditEntry: (entry: WorkoutEntry) => void;
  onOpenShare: (state: NonNullable<ShareState>) => void;
  onOpenRmCalc: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  year,
  month,
  onChangeMonth,
  selectedDate,
  onSelectDate,
  entries,
  bodyWeights,
  onAddWorkout,
  onOpenDaySummary,
  onEditEntry,
  onOpenShare,
  onOpenRmCalc,
}) => {
  const todayStr = getTodayStr();
  const isToday = selectedDate === todayStr;

  const {
    markedDates,
    monthlyCount,
    totalCount,
    volume7dKg,
    volume28dKg,
    volumeTotalKg,
    weeklyVolumes,
    dayEntries,
    dayVolumeKg,
  } = useMemo(() => {
    const marked = new Set<string>();
    const monthPrefix = getMonthKey(year, month);
    const monthDates = new Set<string>();

    const start7 = addDays(todayStr, -6);
    const start28 = addDays(todayStr, -27);
    let v7 = 0;
    let v28 = 0;
    let vTotal = 0;

    const weeks = getLastSixWeeks(todayStr);
    const weekTotals = weeks.map((w) => ({
      label: w.label,
      startDate: w.startDate,
      endDate: w.endDate,
      isCurrent: w.isCurrent,
      volumeKg: 0,
    }));

    const selectedEntries: WorkoutEntry[] = [];
    let selectedVol = 0;

    for (const entry of entries) {
      if (entry.sets.length === 0) continue;
      marked.add(entry.date);
      if (entry.date.startsWith(monthPrefix)) {
        monthDates.add(entry.date);
      }
      const vol = calcEntryVolumeKg(entry);
      vTotal += vol;
      if (entry.date >= start7 && entry.date <= todayStr) v7 += vol;
      if (entry.date >= start28 && entry.date <= todayStr) v28 += vol;

      for (const wt of weekTotals) {
        if (entry.date >= wt.startDate && entry.date <= wt.endDate) {
          wt.volumeKg += vol;
          break;
        }
      }

      if (entry.date === selectedDate) {
        selectedEntries.push(entry);
        selectedVol += vol;
      }
    }

    selectedEntries.sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt - b.createdAt);

    return {
      markedDates: marked,
      monthlyCount: monthDates.size,
      totalCount: marked.size,
      volume7dKg: v7,
      volume28dKg: v28,
      volumeTotalKg: vTotal,
      weeklyVolumes: weekTotals.map(({ label, volumeKg, isCurrent }) => ({
        label,
        volumeKg,
        isCurrent,
      })),
      dayEntries: selectedEntries,
      dayVolumeKg: selectedVol,
    };
  }, [entries, year, month, selectedDate, todayStr]);

  return (
    <div className="space-y-2.5 pb-4">
      {/* 1. Sliding Month Calendar */}
      <MonthCalendar
        year={year}
        month={month}
        onChangeMonth={onChangeMonth}
        markedDates={markedDates}
        selectedDate={selectedDate}
        onSelectDate={onSelectDate}
        monthlyCount={monthlyCount}
        totalCount={totalCount}
      />

      {/* 2. Primary CTA directly below Calendar (always above the fold on iPhone 8) */}
      <button
        type="button"
        onClick={() => onAddWorkout(selectedDate)}
        className="w-full h-11 bg-[#111827] text-white rounded-xl font-semibold text-[14px] tracking-tight flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.98] active:bg-[#1F2937] transition-all"
      >
        <Plus className="w-[18px] h-[18px]" strokeWidth={2} />
        {isToday ? '今日のトレーニングを追加' : `${formatShortDate(selectedDate)} にトレーニングを追加`}
      </button>

      {/* 3. Selected Day's Workout List */}
      <section className="card-surface rounded-2xl p-3.5">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-baseline gap-2 min-w-0">
            <h2 className="text-[13px] font-bold tracking-tight text-[#111827]">
              {isToday ? '今日の記録' : formatDateJa(selectedDate)}
            </h2>
            {dayEntries.length > 0 && (
              <span className="num text-[11px] text-[#64748B] truncate">
                {dayEntries.length}種目 · {formatVolume(dayVolumeKg)}
              </span>
            )}
          </div>
          {dayEntries.length > 0 && (
            <button
              type="button"
              onClick={() => onOpenDaySummary(selectedDate)}
              className="text-[11px] font-semibold text-[#2563EB] flex items-center gap-0.5 px-1.5 py-0.5 rounded-md active:bg-[#F5F6F8] shrink-0"
            >
              詳細
              <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          )}
        </div>

        {dayEntries.length === 0 ? (
          <div className="bg-[#F5F6F8] rounded-xl py-4 px-3 text-center">
            <p className="text-[12px] text-[#64748B]">まだトレーニング記録がありません</p>
          </div>
        ) : (
          <div className="divide-y divide-[rgba(15,23,42,0.06)]">
            {dayEntries.map((entry) => {
              const est = calcEntryMax1RM(entry);
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => onEditEntry(entry)}
                  className="w-full text-left py-2.5 first:pt-1 last:pb-1 active:opacity-65 transition-opacity"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[10px] font-medium text-[#64748B] bg-[#F5F6F8] rounded px-1.5 py-0.5 shrink-0">
                        {entry.bodyPartName}
                      </span>
                      <span className="text-[13px] font-bold tracking-tight text-[#111827] truncate">
                        {entry.exerciseName}
                      </span>
                    </div>
                    {est.value > 0 && (
                      <span className="num text-[11px] font-semibold text-[#2563EB] shrink-0">
                        1RM {formatWeight(est.value)}
                        {est.unit}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {entry.sets.map((s) => (
                      <span
                        key={s.id}
                        className="num inline-flex items-center gap-1 bg-[#F5F6F8] rounded-md px-2 py-0.5 text-[11px] font-medium text-[#111827]"
                      >
                        <span className="text-[#94A3B8] text-[10px]">#{s.setNumber}</span>
                        {formatSetWeight(s, entry.unit)}×{s.reps}
                        {s.assisted && <span className="text-[9px] text-[#64748B]">補</span>}
                      </span>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Side-by-side compact share buttons */}
        <div className="grid grid-cols-2 gap-2 mt-3 pt-2.5 border-t border-[rgba(15,23,42,0.06)]">
          <button
            type="button"
            disabled={dayEntries.length === 0}
            onClick={() => onOpenShare({ mode: 'daily', date: selectedDate })}
            className="h-9 bg-[#F5F6F8] rounded-lg text-[12px] font-semibold text-[#111827] flex items-center justify-center gap-1.5 active:scale-[0.98] disabled:opacity-40 transition-all"
          >
            <Share2 className="w-3.5 h-3.5" strokeWidth={1.75} />
            当日シェア
          </button>
          <button
            type="button"
            onClick={() => onOpenShare({ mode: 'monthly', year, month })}
            className="h-9 bg-[#F5F6F8] rounded-lg text-[12px] font-semibold text-[#111827] flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all"
          >
            <CalendarDays className="w-3.5 h-3.5" strokeWidth={1.75} />
            月間シェア
          </button>
        </div>
      </section>

      {/* 4. Compact Volume Summary */}
      <VolumeSummaryCard
        volume7dKg={volume7dKg}
        volume28dKg={volume28dKg}
        volumeTotalKg={volumeTotalKg}
        weeklyVolumes={weeklyVolumes}
      />

      {/* 5. Quick Body Weight Card */}
      <QuickWeightCard records={bodyWeights} />

      {/* 6. RM Calculator Shortcut */}
      <button
        type="button"
        onClick={onOpenRmCalc}
        className="card-surface w-full rounded-2xl px-3.5 py-2.5 flex items-center justify-between active:scale-[0.98] transition-all"
      >
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-[#F5F6F8] rounded-lg flex items-center justify-center">
            <Calculator className="w-4 h-4 text-[#111827]" strokeWidth={1.75} />
          </div>
          <div className="text-left">
            <div className="text-[13px] font-bold tracking-tight text-[#111827]">
              RM計算ツール
            </div>
            <div className="text-[10px] text-[#64748B]">推定1RM〜12RMの換算表</div>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-[#94A3B8]" strokeWidth={1.75} />
      </button>
    </div>
  );
};

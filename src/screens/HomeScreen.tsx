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
  formatVolume,
  formatWeight,
} from '../utils/calculations';
import {
  addDays,
  formatDateJa,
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
    <div className="space-y-3.5 pb-6">
      {/* Month Calendar */}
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

      {/* Volume Summary with Animal Equivalency */}
      <VolumeSummaryCard
        volume7dKg={volume7dKg}
        volume28dKg={volume28dKg}
        volumeTotalKg={volumeTotalKg}
        weeklyVolumes={weeklyVolumes}
      />

      {/* Quick Body Weight Card */}
      <QuickWeightCard records={bodyWeights} />

      {/* Main Action CTA */}
      <button
        type="button"
        onClick={() => onAddWorkout(selectedDate)}
        className="w-full h-12 bg-[#111827] text-white rounded-xl font-semibold text-[15px] flex items-center justify-center gap-2 active:bg-[#374151] transition-colors shadow-sm"
      >
        <Plus className="w-5 h-5" />
        {isToday ? '今日のトレーニング追加' : `${formatDateJa(selectedDate, false)} に追加`}
      </button>

      {/* Selected Day Workout List */}
      <section className="bg-[#F7F8FA] border border-[#E5E7EB] rounded-xl p-3.5">
        <div className="flex items-center justify-between mb-2.5">
          <div>
            <h2 className="text-[14px] font-bold text-[#111827]">
              {isToday ? '今日の記録' : formatDateJa(selectedDate)}
            </h2>
            {dayEntries.length > 0 && (
              <p className="num text-[11px] text-[#6B7280] mt-0.5">
                {dayEntries.length}種目・合計 {formatVolume(dayVolumeKg)}
              </p>
            )}
          </div>
          {dayEntries.length > 0 && (
            <button
              type="button"
              onClick={() => onOpenDaySummary(selectedDate)}
              className="text-[12px] font-semibold text-[#2563EB] flex items-center gap-0.5 px-2 py-1 rounded-lg hover:bg-white"
            >
              詳細
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>

        {dayEntries.length === 0 ? (
          <div className="bg-white border border-dashed border-[#E5E7EB] rounded-lg py-7 px-4 text-center">
            <p className="text-[13px] text-[#6B7280]">まだトレーニング記録がありません</p>
            <p className="text-[11px] text-[#9CA3AF] mt-1">
              上のボタンから種目を追加してください
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {dayEntries.map((entry) => {
              const est = calcEntryMax1RM(entry);
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => onEditEntry(entry)}
                  className="w-full text-left bg-white border border-[#E5E7EB] rounded-lg p-3 active:bg-[#F3F4F6] transition-colors"
                >
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <div className="min-w-0">
                      <span className="inline-block text-[10px] font-semibold text-[#6B7280] bg-[#F7F8FA] border border-[#E5E7EB] rounded px-1.5 py-0.5 mr-1.5 align-middle">
                        {entry.bodyPartName}
                      </span>
                      <span className="text-[14px] font-bold text-[#111827] align-middle">
                        {entry.exerciseName}
                      </span>
                    </div>
                    {est.value > 0 && (
                      <div className="text-right shrink-0">
                        <div className="text-[10px] text-[#6B7280] leading-none">推定1RM</div>
                        <div className="num text-[14px] font-bold text-[#2563EB] mt-0.5">
                          {formatWeight(est.value)}
                          <span className="text-[11px] font-medium ml-0.5">{est.unit}</span>
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="space-y-1">
                    {entry.sets.map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between text-[12px] text-[#111827] py-0.5 border-t border-[#F3F4F6] first:border-t-0"
                      >
                        <div className="flex items-center gap-2">
                          <span className="num text-[11px] font-medium text-[#6B7280] w-6">
                            #{s.setNumber}
                          </span>
                          <span className="num font-semibold">
                            {formatWeight(s.weight)}
                            {entry.unit} × {s.reps}回
                          </span>
                          {s.assisted && (
                            <span className="text-[10px] font-medium text-[#6B7280] bg-[#F3F4F6] rounded px-1.5 py-0.5">
                              補助
                            </span>
                          )}
                        </div>
                        {s.memo && (
                          <span className="text-[11px] text-[#6B7280] truncate max-w-[110px]">
                            {s.memo}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Share buttons */}
        <div className="grid grid-cols-1 gap-2 mt-3">
          <button
            type="button"
            disabled={dayEntries.length === 0}
            onClick={() => onOpenShare({ mode: 'daily', date: selectedDate })}
            className="w-full h-10 bg-white border border-[#E5E7EB] rounded-lg text-[13px] font-semibold text-[#111827] flex items-center justify-center gap-1.5 active:bg-[#F3F4F6] disabled:opacity-40 transition-colors"
          >
            <Share2 className="w-4 h-4" />
            シェアする
          </button>
          <button
            type="button"
            onClick={() => onOpenShare({ mode: 'monthly', year, month })}
            className="w-full h-10 bg-white border border-[#E5E7EB] rounded-lg text-[13px] font-semibold text-[#111827] flex items-center justify-center gap-1.5 active:bg-[#F3F4F6] transition-colors"
          >
            <CalendarDays className="w-4 h-4" />
            月間サマリをシェアする
          </button>
        </div>
      </section>

      {/* RM Calculator shortcut */}
      <button
        type="button"
        onClick={onOpenRmCalc}
        className="w-full bg-[#F7F8FA] border border-[#E5E7EB] rounded-xl px-3.5 py-3 flex items-center justify-between active:bg-[#E5E7EB]/60 transition-colors"
      >
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 bg-white border border-[#E5E7EB] rounded-lg flex items-center justify-center">
            <Calculator className="w-4 h-4 text-[#111827]" />
          </div>
          <div className="text-left">
            <div className="text-[13px] font-bold text-[#111827]">RM計算ツール</div>
            <div className="text-[11px] text-[#6B7280]">推定1RM〜12RMの換算表</div>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-[#6B7280]" />
      </button>
    </div>
  );
};

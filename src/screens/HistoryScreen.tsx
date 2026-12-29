import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ChevronRight,
  Pencil,
  Plus,
  Share2,
  Trash2,
} from 'lucide-react';
import type {
  BodyPart,
  BodyWeightRecord,
  Exercise,
  WeightPeriod,
  WorkoutEntry,
} from '../types/models';
import { MonthCalendar } from '../components/MonthCalendar';
import { deleteBodyWeight, saveBodyWeight } from '../db/database';
import {
  calcEntryMax1RMKg,
  calcEntryVolumeKg,
  formatVolume,
  formatWeight,
} from '../utils/calculations';
import {
  formatDateJa,
  formatShortDate,
  getPeriodLabel,
  getPeriodStartDate,
  getTodayStr,
} from '../utils/date';

type HistorySubTab = 'calendar' | 'exercise' | 'weight';

interface HistoryScreenProps {
  year: number;
  month: number;
  onChangeMonth: (delta: number) => void;
  selectedDate: string;
  onSelectDate: (dateStr: string) => void;
  bodyParts: BodyPart[];
  exercises: Exercise[];
  entries: WorkoutEntry[];
  bodyWeights: BodyWeightRecord[];
  onEditEntry: (entry: WorkoutEntry) => void;
  onAddWorkout: (dateStr: string) => void;
  onShareWeight: (period: WeightPeriod) => void;
}

const PERIODS: WeightPeriod[] = ['1m', '3m', '1y', 'all'];

export const HistoryScreen: React.FC<HistoryScreenProps> = ({
  year,
  month,
  onChangeMonth,
  selectedDate,
  onSelectDate,
  bodyParts,
  exercises,
  entries,
  bodyWeights,
  onEditEntry,
  onAddWorkout,
  onShareWeight,
}) => {
  const [subTab, setSubTab] = useState<HistorySubTab>('calendar');
  const [filterBpId, setFilterBpId] = useState<string>('ALL');

  // Exercise chart state
  const [chartBpId, setChartBpId] = useState<string>('ALL');
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>('');
  const [metric, setMetric] = useState<'rm' | 'volume'>('rm');

  // Weight tab state
  const [weightPeriod, setWeightPeriod] = useState<WeightPeriod>('3m');
  const [weightDate, setWeightDate] = useState<string>(getTodayStr());
  const [weightInput, setWeightInput] = useState<string>('');
  const [weightMemo, setWeightMemo] = useState<string>('');

  const activeBodyParts = useMemo(
    () =>
      bodyParts
        .filter((b) => b.isArchived === 0)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [bodyParts],
  );

  // Calendar tab data
  const { filteredMarkedDates, selectedDayEntries } = useMemo(() => {
    const marked = new Set<string>();
    const dayList: WorkoutEntry[] = [];
    for (const e of entries) {
      if (e.sets.length === 0) continue;
      if (filterBpId !== 'ALL' && e.bodyPartId !== filterBpId) continue;
      marked.add(e.date);
      if (e.date === selectedDate) {
        dayList.push(e);
      }
    }
    dayList.sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt - b.createdAt);
    return { filteredMarkedDates: marked, selectedDayEntries: dayList };
  }, [entries, filterBpId, selectedDate]);

  // Exercise options (include exercises with history even if soft-deleted)
  const exerciseOptions = useMemo(() => {
    const map = new Map<string, { id: string; name: string; bodyPartId: string; count: number }>();
    for (const ex of exercises) {
      if (ex.isDeleted === 0) {
        map.set(ex.id, { id: ex.id, name: ex.name, bodyPartId: ex.bodyPartId, count: 0 });
      }
    }
    for (const entry of entries) {
      if (entry.sets.length === 0) continue;
      const existing = map.get(entry.exerciseId);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(entry.exerciseId, {
          id: entry.exerciseId,
          name: `${entry.exerciseName}（削除済）`,
          bodyPartId: entry.bodyPartId,
          count: 1,
        });
      }
    }
    return Array.from(map.values())
      .filter((item) => (chartBpId === 'ALL' ? true : item.bodyPartId === chartBpId))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ja'));
  }, [exercises, entries, chartBpId]);

  const effectiveExerciseId = useMemo(() => {
    if (selectedExerciseId && exerciseOptions.some((o) => o.id === selectedExerciseId)) {
      return selectedExerciseId;
    }
    return exerciseOptions[0]?.id ?? '';
  }, [selectedExerciseId, exerciseOptions]);

  const exerciseChartData = useMemo(() => {
    if (!effectiveExerciseId) return [];
    const byDate = new Map<string, { rm: number; volume: number }>();
    for (const entry of entries) {
      if (entry.exerciseId !== effectiveExerciseId || entry.sets.length === 0) continue;
      const rm = calcEntryMax1RMKg(entry);
      const vol = Math.round(calcEntryVolumeKg(entry));
      const prev = byDate.get(entry.date);
      if (prev) {
        byDate.set(entry.date, {
          rm: Math.max(prev.rm, rm),
          volume: prev.volume + vol,
        });
      } else {
        byDate.set(entry.date, { rm, volume: vol });
      }
    }
    return Array.from(byDate.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([date, val]) => ({
        date,
        label: formatShortDate(date),
        value: metric === 'rm' ? val.rm : val.volume,
        rm: val.rm,
        volume: val.volume,
      }));
  }, [entries, effectiveExerciseId, metric]);

  const exerciseStats = useMemo(() => {
    if (exerciseChartData.length === 0) return null;
    const maxRm = Math.max(...exerciseChartData.map((d) => d.rm));
    const maxVol = Math.max(...exerciseChartData.map((d) => d.volume));
    const latest = exerciseChartData[exerciseChartData.length - 1];
    return { maxRm, maxVol, latest, count: exerciseChartData.length };
  }, [exerciseChartData]);

  // Weight tab data
  const filteredWeights = useMemo(() => {
    const start = getPeriodStartDate(weightPeriod);
    return bodyWeights
      .filter((r) => (start ? r.date >= start : true))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [bodyWeights, weightPeriod]);

  const weightChartData = useMemo(
    () =>
      filteredWeights.map((r) => ({
        date: r.date,
        label: formatShortDate(r.date),
        weight: r.weightKg,
      })),
    [filteredWeights],
  );

  const weightStats = useMemo(() => {
    if (filteredWeights.length === 0) return null;
    const first = filteredWeights[0].weightKg;
    const last = filteredWeights[filteredWeights.length - 1].weightKg;
    const min = Math.min(...filteredWeights.map((w) => w.weightKg));
    const max = Math.max(...filteredWeights.map((w) => w.weightKg));
    return {
      first,
      last,
      delta: last - first,
      min,
      max,
    };
  }, [filteredWeights]);

  const handleSaveWeightForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(weightInput);
    if (!Number.isFinite(num) || num <= 0 || num > 350 || !weightDate) return;
    await saveBodyWeight(weightDate, num, weightMemo);
    setWeightInput('');
    setWeightMemo('');
  };

  const handleEditWeightRow = (rec: BodyWeightRecord) => {
    setWeightDate(rec.date);
    setWeightInput(String(rec.weightKg));
    setWeightMemo(rec.memo);
  };

  const handleDeleteWeightRow = async (date: string) => {
    if (!window.confirm(`${formatDateJa(date, false)} の体重記録を削除しますか？`)) return;
    await deleteBodyWeight(date);
  };

  return (
    <div className="space-y-3.5 pb-6">
      {/* Segment Control */}
      <div className="bg-[#F7F8FA] border border-[#E5E7EB] rounded-xl p-1 grid grid-cols-3 gap-1">
        {(
          [
            { id: 'calendar', label: 'カレンダー' },
            { id: 'exercise', label: '種目グラフ' },
            { id: 'weight', label: '体重' },
          ] as Array<{ id: HistorySubTab; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`h-9 rounded-lg text-[13px] font-semibold transition-colors ${
              subTab === tab.id
                ? 'bg-[#111827] text-white shadow-xs'
                : 'text-[#6B7280] active:bg-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 1. Calendar View */}
      {subTab === 'calendar' && (
        <div className="space-y-3.5">
          {/* Body part filter chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => setFilterBpId('ALL')}
              className={`px-3 py-1.5 rounded-full text-[12px] font-semibold shrink-0 transition-colors ${
                filterBpId === 'ALL'
                  ? 'bg-[#111827] text-white'
                  : 'bg-[#F7F8FA] border border-[#E5E7EB] text-[#6B7280]'
              }`}
            >
              ALL
            </button>
            {activeBodyParts.map((bp) => (
              <button
                key={bp.id}
                type="button"
                onClick={() => setFilterBpId(bp.id)}
                className={`px-3 py-1.5 rounded-full text-[12px] font-semibold shrink-0 transition-colors ${
                  filterBpId === bp.id
                    ? 'bg-[#111827] text-white'
                    : 'bg-[#F7F8FA] border border-[#E5E7EB] text-[#6B7280]'
                }`}
              >
                {bp.name}
              </button>
            ))}
          </div>

          <MonthCalendar
            year={year}
            month={month}
            onChangeMonth={onChangeMonth}
            markedDates={filteredMarkedDates}
            selectedDate={selectedDate}
            onSelectDate={onSelectDate}
          />

          <section className="bg-[#F7F8FA] border border-[#E5E7EB] rounded-xl p-3.5">
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-[14px] font-bold text-[#111827]">
                {formatDateJa(selectedDate)}
              </h3>
              <button
                type="button"
                onClick={() => onAddWorkout(selectedDate)}
                className="text-[12px] font-semibold text-[#2563EB] flex items-center gap-0.5"
              >
                <Plus className="w-3.5 h-3.5" />
                追加
              </button>
            </div>

            {selectedDayEntries.length === 0 ? (
              <div className="bg-white border border-dashed border-[#E5E7EB] rounded-lg py-6 text-center text-[12px] text-[#9CA3AF]">
                該当する記録がありません
              </div>
            ) : (
              <div className="space-y-2">
                {selectedDayEntries.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => onEditEntry(entry)}
                    className="w-full text-left bg-white border border-[#E5E7EB] rounded-lg px-3 py-2.5 flex items-center justify-between gap-2 active:bg-[#F3F4F6]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-semibold text-[#6B7280] bg-[#F7F8FA] border border-[#E5E7EB] rounded px-1.5 py-0.5">
                          {entry.bodyPartName}
                        </span>
                        <span className="text-[13px] font-bold text-[#111827] truncate">
                          {entry.exerciseName}
                        </span>
                      </div>
                      <p className="num text-[11px] text-[#6B7280] mt-1">
                        {entry.sets.length}セット・{formatVolume(calcEntryVolumeKg(entry))}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#9CA3AF] shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* 2. Exercise Graph View */}
      {subTab === 'exercise' && (
        <div className="space-y-3.5">
          <div className="bg-[#F7F8FA] border border-[#E5E7EB] rounded-xl p-3 space-y-2.5">
            <div className="grid grid-cols-1 gap-2">
              <select
                aria-label="部位フィルタ"
                value={chartBpId}
                onChange={(e) => {
                  setChartBpId(e.target.value);
                  setSelectedExerciseId('');
                }}
                className="w-full h-10 bg-white border border-[#E5E7EB] rounded-lg px-3 text-base text-[#111827] focus:outline-none focus:border-[#2563EB]"
              >
                <option value="ALL">すべての部位</option>
                {activeBodyParts.map((bp) => (
                  <option key={bp.id} value={bp.id}>
                    {bp.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="種目選択"
                value={effectiveExerciseId}
                onChange={(e) => setSelectedExerciseId(e.target.value)}
                className="w-full h-10 bg-white border border-[#E5E7EB] rounded-lg px-3 text-base font-medium text-[#111827] focus:outline-none focus:border-[#2563EB]"
              >
                {exerciseOptions.length === 0 ? (
                  <option value="">種目がありません</option>
                ) : (
                  exerciseOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.name} {opt.count > 0 ? `(${opt.count}回)` : ''}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-1 bg-white border border-[#E5E7EB] rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => setMetric('rm')}
                className={`h-8 rounded-md text-[12px] font-semibold transition-colors ${
                  metric === 'rm' ? 'bg-[#2563EB] text-white' : 'text-[#6B7280]'
                }`}
              >
                推定1RM推移
              </button>
              <button
                type="button"
                onClick={() => setMetric('volume')}
                className={`h-8 rounded-md text-[12px] font-semibold transition-colors ${
                  metric === 'volume' ? 'bg-[#2563EB] text-white' : 'text-[#6B7280]'
                }`}
              >
                総負荷量推移
              </button>
            </div>
          </div>

          {exerciseStats && (
            <div className="grid grid-cols-3 gap-2">
              <div className="bg-[#F7F8FA] border border-[#E5E7EB] rounded-xl p-2.5 text-center">
                <div className="text-[10px] font-medium text-[#6B7280]">最高1RM</div>
                <div className="num text-[15px] font-bold text-[#111827] mt-0.5">
                  {formatWeight(exerciseStats.maxRm)}
                  <span className="text-[10px] font-normal text-[#6B7280] ml-0.5">kg</span>
                </div>
              </div>
              <div className="bg-[#F7F8FA] border border-[#E5E7EB] rounded-xl p-2.5 text-center">
                <div className="text-[10px] font-medium text-[#6B7280]">最大負荷量</div>
                <div className="num text-[15px] font-bold text-[#111827] mt-0.5">
                  {exerciseStats.maxVol.toLocaleString('ja-JP')}
                  <span className="text-[10px] font-normal text-[#6B7280] ml-0.5">kg</span>
                </div>
              </div>
              <div className="bg-[#F7F8FA] border border-[#E5E7EB] rounded-xl p-2.5 text-center">
                <div className="text-[10px] font-medium text-[#6B7280]">記録回数</div>
                <div className="num text-[15px] font-bold text-[#111827] mt-0.5">
                  {exerciseStats.count}
                  <span className="text-[10px] font-normal text-[#6B7280] ml-0.5">回</span>
                </div>
              </div>
            </div>
          )}

          {/* Chart */}
          <section className="bg-[#F7F8FA] border border-[#E5E7EB] rounded-xl p-3">
            <div className="text-[11px] font-medium text-[#6B7280] mb-2">
              {metric === 'rm' ? '推定1RM（kg換算）' : '1日の総負荷量（kg換算）'}
            </div>
            {exerciseChartData.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-[12px] text-[#9CA3AF]">
                この種目の記録がまだありません
              </div>
            ) : (
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={exerciseChartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid stroke="#E5E7EB" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: '#6B7280' }}
                      tickLine={false}
                      axisLine={{ stroke: '#E5E7EB' }}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#6B7280' }}
                      tickLine={false}
                      axisLine={false}
                      domain={['auto', 'auto']}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #E5E7EB',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                      formatter={(val: number) => [
                        metric === 'rm'
                          ? `${formatWeight(val)} kg`
                          : `${Math.round(val).toLocaleString('ja-JP')} kg`,
                        metric === 'rm' ? '推定1RM' : '総負荷量',
                      ]}
                      labelFormatter={(label) => `日付: ${label}`}
                    />
                    <Line
                      type="monotone"
                      dataKey="value"
                      stroke="#2563EB"
                      strokeWidth={2.5}
                      dot={{ r: 3.5, fill: '#2563EB', strokeWidth: 0 }}
                      activeDot={{ r: 5, fill: '#111827' }}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          {/* Session log list */}
          {exerciseChartData.length > 0 && (
            <section className="bg-[#F7F8FA] border border-[#E5E7EB] rounded-xl overflow-hidden">
              <div className="px-3.5 py-2 text-[12px] font-semibold text-[#6B7280] border-b border-[#E5E7EB]">
                履歴一覧
              </div>
              <div className="divide-y divide-[#E5E7EB] bg-white">
                {[...exerciseChartData].reverse().map((row) => (
                  <div
                    key={row.date}
                    className="px-3.5 py-2.5 flex items-center justify-between text-[13px]"
                  >
                    <span className="num text-[#6B7280]">{formatDateJa(row.date, false)}</span>
                    <div className="num text-right">
                      <span className="font-bold text-[#111827]">
                        1RM {formatWeight(row.rm)}kg
                      </span>
                      <span className="text-[11px] text-[#6B7280] ml-2">
                        ({row.volume.toLocaleString('ja-JP')}kg)
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* 3. Body Weight View */}
      {subTab === 'weight' && (
        <div className="space-y-3.5">
          {/* Period selector */}
          <div className="grid grid-cols-4 gap-1 bg-[#F7F8FA] border border-[#E5E7EB] rounded-xl p-1">
            {PERIODS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setWeightPeriod(p)}
                className={`h-8 rounded-lg text-[12px] font-semibold transition-colors ${
                  weightPeriod === p ? 'bg-[#111827] text-white' : 'text-[#6B7280]'
                }`}
              >
                {getPeriodLabel(p)}
              </button>
            ))}
          </div>

          {/* Summary KPI strip */}
          {weightStats && (
            <div className="grid grid-cols-3 gap-2">
              <div className="bg-[#F7F8FA] border border-[#E5E7EB] rounded-xl p-2.5 text-center">
                <div className="text-[10px] font-medium text-[#6B7280]">最新体重</div>
                <div className="num text-[16px] font-bold text-[#111827] mt-0.5">
                  {weightStats.last.toFixed(1)}
                  <span className="text-[10px] font-normal text-[#6B7280] ml-0.5">kg</span>
                </div>
              </div>
              <div className="bg-[#F7F8FA] border border-[#E5E7EB] rounded-xl p-2.5 text-center">
                <div className="text-[10px] font-medium text-[#6B7280]">期間変化</div>
                <div
                  className={`num text-[16px] font-bold mt-0.5 ${
                    weightStats.delta < 0 ? 'text-[#2563EB]' : 'text-[#111827]'
                  }`}
                >
                  {weightStats.delta > 0
                    ? `+${weightStats.delta.toFixed(1)}`
                    : weightStats.delta.toFixed(1)}
                  <span className="text-[10px] font-normal text-[#6B7280] ml-0.5">kg</span>
                </div>
              </div>
              <div className="bg-[#F7F8FA] border border-[#E5E7EB] rounded-xl p-2.5 text-center">
                <div className="text-[10px] font-medium text-[#6B7280]">最小 / 最大</div>
                <div className="num text-[12px] font-bold text-[#111827] mt-1.5">
                  {weightStats.min.toFixed(1)} / {weightStats.max.toFixed(1)}
                </div>
              </div>
            </div>
          )}

          {/* Weight Chart */}
          <section className="bg-[#F7F8FA] border border-[#E5E7EB] rounded-xl p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-medium text-[#6B7280]">
                体重推移（{getPeriodLabel(weightPeriod)}）
              </span>
            </div>
            {weightChartData.length === 0 ? (
              <div className="h-44 flex items-center justify-center text-[12px] text-[#9CA3AF]">
                体重記録がありません
              </div>
            ) : (
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={weightChartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid stroke="#E5E7EB" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: '#6B7280' }}
                      tickLine={false}
                      axisLine={{ stroke: '#E5E7EB' }}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#6B7280' }}
                      tickLine={false}
                      axisLine={false}
                      domain={['dataMin - 1', 'dataMax + 1']}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #E5E7EB',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                      formatter={(val: number) => [`${val.toFixed(1)} kg`, '体重']}
                      labelFormatter={(label) => `日付: ${label}`}
                    />
                    <Line
                      type="monotone"
                      dataKey="weight"
                      stroke="#2563EB"
                      strokeWidth={2.5}
                      dot={{ r: 3.5, fill: '#2563EB', strokeWidth: 0 }}
                      activeDot={{ r: 5, fill: '#111827' }}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}

            <button
              type="button"
              disabled={filteredWeights.length === 0}
              onClick={() => onShareWeight(weightPeriod)}
              className="mt-3 w-full h-10 bg-white border border-[#E5E7EB] rounded-lg text-[13px] font-semibold text-[#111827] flex items-center justify-center gap-1.5 disabled:opacity-40 active:bg-[#F3F4F6]"
            >
              <Share2 className="w-4 h-4" />
              体重グラフをシェアする
            </button>
          </section>

          {/* Add / Update Weight Form */}
          <form
            onSubmit={handleSaveWeightForm}
            className="bg-[#F7F8FA] border border-[#E5E7EB] rounded-xl p-3 space-y-2"
          >
            <div className="text-[12px] font-semibold text-[#6B7280]">体重を追加 / 更新</div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                aria-label="日付"
                value={weightDate}
                onChange={(e) => setWeightDate(e.target.value)}
                className="num h-10 bg-white border border-[#E5E7EB] rounded-lg px-2.5 text-base text-[#111827] focus:outline-none focus:border-[#2563EB]"
              />
              <div className="relative">
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  placeholder="65.0"
                  aria-label="体重(kg)"
                  value={weightInput}
                  onChange={(e) => setWeightInput(e.target.value)}
                  className="num w-full h-10 bg-white border border-[#E5E7EB] rounded-lg pl-3 pr-8 text-base font-semibold text-[#111827] focus:outline-none focus:border-[#2563EB]"
                />
                <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[12px] text-[#6B7280]">
                  kg
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="メモ（任意）"
                value={weightMemo}
                onChange={(e) => setWeightMemo(e.target.value)}
                className="flex-1 h-10 bg-white border border-[#E5E7EB] rounded-lg px-3 text-base text-[#111827] focus:outline-none focus:border-[#2563EB]"
              />
              <button
                type="submit"
                className="h-10 px-4 bg-[#111827] text-white rounded-lg text-[13px] font-semibold shrink-0 active:bg-[#374151]"
              >
                保存
              </button>
            </div>
          </form>

          {/* Daily weight history list */}
          <section className="bg-[#F7F8FA] border border-[#E5E7EB] rounded-xl overflow-hidden">
            <div className="px-3.5 py-2 text-[12px] font-semibold text-[#6B7280] border-b border-[#E5E7EB]">
              日別の体重記録
            </div>
            <div className="divide-y divide-[#E5E7EB] bg-white">
              {bodyWeights.length === 0 ? (
                <div className="px-3.5 py-5 text-center text-[12px] text-[#9CA3AF]">
                  まだ記録がありません
                </div>
              ) : (
                [...bodyWeights]
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .map((rec) => (
                    <div
                      key={rec.date}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-2">
                          <span className="num text-[12px] text-[#6B7280]">
                            {formatDateJa(rec.date, false)}
                          </span>
                          <span className="num text-[15px] font-bold text-[#111827]">
                            {rec.weightKg.toFixed(1)} kg
                          </span>
                        </div>
                        {rec.memo && (
                          <p className="text-[11px] text-[#6B7280] truncate">{rec.memo}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleEditWeightRow(rec)}
                          aria-label="体重編集"
                          className="w-8 h-8 bg-[#F7F8FA] border border-[#E5E7EB] rounded-lg flex items-center justify-center text-[#111827]"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteWeightRow(rec.date)}
                          aria-label="体重削除"
                          className="w-8 h-8 bg-[#F7F8FA] border border-[#E5E7EB] rounded-lg flex items-center justify-center text-[#6B7280]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};

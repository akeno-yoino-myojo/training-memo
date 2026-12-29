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

  const [chartBpId, setChartBpId] = useState<string>('ALL');
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>('');
  const [metric, setMetric] = useState<'rm' | 'volume'>('rm');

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
    return { first, last, delta: last - first, min, max };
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
    <div className="space-y-3 pb-4">
      {/* Segment Control */}
      <div className="bg-[#E8EBEF] rounded-xl p-0.5 grid grid-cols-3 gap-0.5">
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
            className={`h-8 rounded-[10px] text-[12px] font-semibold transition-all ${
              subTab === tab.id
                ? 'bg-white text-[#111827] shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                : 'text-[#64748B]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 1. Calendar View */}
      {subTab === 'calendar' && (
        <div className="space-y-2.5">
          {/* Body part filter chips with subtle right fade cue */}
          <div className="relative">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pr-4 pb-0.5">
              <button
                type="button"
                onClick={() => setFilterBpId('ALL')}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold shrink-0 transition-all active:scale-[0.96] ${
                  filterBpId === 'ALL'
                    ? 'bg-[#111827] text-white'
                    : 'card-surface text-[#64748B]'
                }`}
              >
                ALL
              </button>
              {activeBodyParts.map((bp) => (
                <button
                  key={bp.id}
                  type="button"
                  onClick={() => setFilterBpId(bp.id)}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold shrink-0 transition-all active:scale-[0.96] ${
                    filterBpId === bp.id
                      ? 'bg-[#111827] text-white'
                      : 'card-surface text-[#64748B]'
                  }`}
                >
                  {bp.name}
                </button>
              ))}
            </div>
            <div className="pointer-events-none absolute top-0 right-0 bottom-0 w-6 bg-gradient-to-l from-[#F5F6F8] to-transparent" />
          </div>

          <MonthCalendar
            year={year}
            month={month}
            onChangeMonth={onChangeMonth}
            markedDates={filteredMarkedDates}
            selectedDate={selectedDate}
            onSelectDate={onSelectDate}
          />

          <section className="card-surface rounded-2xl p-3.5">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-[13px] font-bold tracking-tight text-[#111827]">
                {formatDateJa(selectedDate)}
              </h3>
              <button
                type="button"
                onClick={() => onAddWorkout(selectedDate)}
                className="text-[11px] font-semibold text-[#2563EB] flex items-center gap-0.5"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={2} />
                追加
              </button>
            </div>

            {selectedDayEntries.length === 0 ? (
              <div className="bg-[#F5F6F8] rounded-xl py-5 text-center text-[12px] text-[#94A3B8]">
                該当する記録がありません
              </div>
            ) : (
              <div className="divide-y divide-[rgba(15,23,42,0.06)]">
                {selectedDayEntries.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => onEditEntry(entry)}
                    className="w-full text-left py-2.5 first:pt-1 last:pb-1 flex items-center justify-between gap-2 active:opacity-65 transition-opacity"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-medium text-[#64748B] bg-[#F5F6F8] rounded px-1.5 py-0.5">
                          {entry.bodyPartName}
                        </span>
                        <span className="text-[13px] font-bold tracking-tight text-[#111827] truncate">
                          {entry.exerciseName}
                        </span>
                      </div>
                      <p className="num text-[11px] text-[#64748B] mt-0.5">
                        {entry.sets.length}セット · {formatVolume(calcEntryVolumeKg(entry))}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#CBD5E1] shrink-0" strokeWidth={1.75} />
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* 2. Exercise Graph View */}
      {subTab === 'exercise' && (
        <div className="space-y-2.5">
          <div className="card-surface rounded-2xl p-3 space-y-2">
            <div className="grid grid-cols-1 gap-2">
              <select
                aria-label="部位フィルタ"
                value={chartBpId}
                onChange={(e) => {
                  setChartBpId(e.target.value);
                  setSelectedExerciseId('');
                }}
                className="w-full h-9 bg-[#F5F6F8] rounded-lg px-3 text-base text-[#111827] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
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
                className="w-full h-9 bg-[#F5F6F8] rounded-lg px-3 text-base font-medium text-[#111827] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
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

            <div className="grid grid-cols-2 gap-0.5 bg-[#E8EBEF] rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => setMetric('rm')}
                className={`h-7 rounded-md text-[11px] font-semibold transition-all ${
                  metric === 'rm'
                    ? 'bg-white text-[#111827] shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                    : 'text-[#64748B]'
                }`}
              >
                推定1RM推移
              </button>
              <button
                type="button"
                onClick={() => setMetric('volume')}
                className={`h-7 rounded-md text-[11px] font-semibold transition-all ${
                  metric === 'volume'
                    ? 'bg-white text-[#111827] shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                    : 'text-[#64748B]'
                }`}
              >
                総負荷量推移
              </button>
            </div>
          </div>

          {exerciseStats && (
            <div className="card-surface rounded-2xl grid grid-cols-3 divide-x divide-[rgba(15,23,42,0.06)]">
              <div className="p-2.5 text-center">
                <div className="text-[10px] font-medium text-[#64748B]">最高1RM</div>
                <div className="num text-[14px] font-bold tracking-tight text-[#111827] mt-0.5">
                  {formatWeight(exerciseStats.maxRm)}
                  <span className="text-[10px] font-normal text-[#64748B] ml-0.5">kg</span>
                </div>
              </div>
              <div className="p-2.5 text-center">
                <div className="text-[10px] font-medium text-[#64748B]">最大負荷量</div>
                <div className="num text-[14px] font-bold tracking-tight text-[#111827] mt-0.5">
                  {exerciseStats.maxVol.toLocaleString('ja-JP')}
                  <span className="text-[10px] font-normal text-[#64748B] ml-0.5">kg</span>
                </div>
              </div>
              <div className="p-2.5 text-center">
                <div className="text-[10px] font-medium text-[#64748B]">記録回数</div>
                <div className="num text-[14px] font-bold tracking-tight text-[#111827] mt-0.5">
                  {exerciseStats.count}
                  <span className="text-[10px] font-normal text-[#64748B] ml-0.5">回</span>
                </div>
              </div>
            </div>
          )}

          <section className="card-surface rounded-2xl p-3">
            <div className="text-[11px] font-medium text-[#64748B] mb-2">
              {metric === 'rm' ? '推定1RM（kg換算）' : '1日の総負荷量（kg換算）'}
            </div>
            {exerciseChartData.length === 0 ? (
              <div className="h-44 flex items-center justify-center text-[12px] text-[#94A3B8]">
                この種目の記録がまだありません
              </div>
            ) : (
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={exerciseChartData}
                    margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid
                      stroke="rgba(15,23,42,0.07)"
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 10, fill: '#64748B' }}
                      tickLine={false}
                      axisLine={{ stroke: 'rgba(15,23,42,0.08)' }}
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: '#64748B' }}
                      tickLine={false}
                      axisLine={false}
                      domain={['auto', 'auto']}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid rgba(15,23,42,0.08)',
                        borderRadius: '10px',
                        boxShadow: '0 4px 12px rgba(15,23,42,0.08)',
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
                      strokeWidth={2.25}
                      dot={{ r: 3.5, fill: '#2563EB', strokeWidth: 0 }}
                      activeDot={{ r: 5, fill: '#111827' }}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          {exerciseChartData.length > 0 && (
            <section className="card-surface rounded-2xl overflow-hidden">
              <div className="px-3.5 py-2 bg-[#F8F9FB] text-[11px] font-semibold text-[#64748B] border-b border-[rgba(15,23,42,0.06)]">
                履歴一覧
              </div>
              <div className="divide-y divide-[rgba(15,23,42,0.05)] bg-white">
                {[...exerciseChartData].reverse().map((row) => (
                  <div
                    key={row.date}
                    className="px-3.5 py-2.5 flex items-center justify-between text-[12px]"
                  >
                    <span className="num text-[#64748B]">{formatDateJa(row.date, false)}</span>
                    <div className="num text-right">
                      <span className="font-bold text-[#111827]">
                        1RM {formatWeight(row.rm)}kg
                      </span>
                      <span className="text-[11px] text-[#64748B] ml-2">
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
        <div className="space-y-2.5">
          <div className="grid grid-cols-4 gap-0.5 bg-[#E8EBEF] rounded-xl p-0.5">
            {PERIODS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setWeightPeriod(p)}
                className={`h-8 rounded-[10px] text-[11px] font-semibold transition-all ${
                  weightPeriod === p
                    ? 'bg-white text-[#111827] shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                    : 'text-[#64748B]'
                }`}
              >
                {getPeriodLabel(p)}
              </button>
            ))}
          </div>

          {weightStats && (
            <div className="card-surface rounded-2xl grid grid-cols-3 divide-x divide-[rgba(15,23,42,0.06)]">
              <div className="p-2.5 text-center">
                <div className="text-[10px] font-medium text-[#64748B]">最新体重</div>
                <div className="num text-[15px] font-bold tracking-tight text-[#111827] mt-0.5">
                  {weightStats.last.toFixed(1)}
                  <span className="text-[10px] font-normal text-[#64748B] ml-0.5">kg</span>
                </div>
              </div>
              <div className="p-2.5 text-center">
                <div className="text-[10px] font-medium text-[#64748B]">期間変化</div>
                <div
                  className={`num text-[15px] font-bold tracking-tight mt-0.5 ${
                    weightStats.delta < 0 ? 'text-[#2563EB]' : 'text-[#111827]'
                  }`}
                >
                  {weightStats.delta > 0
                    ? `+${weightStats.delta.toFixed(1)}`
                    : weightStats.delta.toFixed(1)}
                  <span className="text-[10px] font-normal text-[#64748B] ml-0.5">kg</span>
                </div>
              </div>
              <div className="p-2.5 text-center">
                <div className="text-[10px] font-medium text-[#64748B]">最小 / 最大</div>
                <div className="num text-[12px] font-bold tracking-tight text-[#111827] mt-1">
                  {weightStats.min.toFixed(1)} / {weightStats.max.toFixed(1)}
                </div>
              </div>
            </div>
          )}

          <section className="card-surface rounded-2xl p-3">
            <div className="text-[11px] font-medium text-[#64748B] mb-2">
              体重推移（{getPeriodLabel(weightPeriod)}）
            </div>
            {weightChartData.length === 0 ? (
              <div className="h-44 flex items-center justify-center text-[12px] text-[#94A3B8]">
                体重記録がありません
              </div>
            ) : (
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={weightChartData}
                    margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid
                      stroke="rgba(15,23,42,0.07)"
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 10, fill: '#64748B' }}
                      tickLine={false}
                      axisLine={{ stroke: 'rgba(15,23,42,0.08)' }}
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: '#64748B' }}
                      tickLine={false}
                      axisLine={false}
                      domain={['dataMin - 1', 'dataMax + 1']}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid rgba(15,23,42,0.08)',
                        borderRadius: '10px',
                        boxShadow: '0 4px 12px rgba(15,23,42,0.08)',
                        fontSize: '12px',
                      }}
                      formatter={(val: number) => [`${val.toFixed(1)} kg`, '体重']}
                      labelFormatter={(label) => `日付: ${label}`}
                    />
                    <Line
                      type="monotone"
                      dataKey="weight"
                      stroke="#2563EB"
                      strokeWidth={2.25}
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
              className="mt-2.5 w-full h-9 bg-[#F5F6F8] rounded-lg text-[12px] font-semibold text-[#111827] flex items-center justify-center gap-1.5 disabled:opacity-40 active:scale-[0.98] transition-all"
            >
              <Share2 className="w-3.5 h-3.5" strokeWidth={1.75} />
              体重グラフをシェアする
            </button>
          </section>

          <form
            onSubmit={handleSaveWeightForm}
            className="card-surface rounded-2xl p-3 space-y-2"
          >
            <div className="text-[11px] font-semibold text-[#64748B]">体重を追加 / 更新</div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                aria-label="日付"
                value={weightDate}
                onChange={(e) => setWeightDate(e.target.value)}
                className="num h-9 bg-[#F5F6F8] rounded-lg px-2.5 text-base text-[#111827] focus:outline-none focus:bg-white focus:ring-1 focus:ring-[#2563EB]"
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
                  className="num w-full h-9 bg-[#F5F6F8] rounded-lg pl-3 pr-8 text-base font-semibold text-[#111827] focus:outline-none focus:bg-white focus:ring-1 focus:ring-[#2563EB]"
                />
                <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-[#64748B]">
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
                className="flex-1 h-9 bg-[#F5F6F8] rounded-lg px-3 text-base text-[#111827] focus:outline-none focus:bg-white focus:ring-1 focus:ring-[#2563EB]"
              />
              <button
                type="submit"
                className="h-9 px-4 bg-[#111827] text-white rounded-lg text-[12px] font-semibold shrink-0 active:scale-[0.97]"
              >
                保存
              </button>
            </div>
          </form>

          <section className="card-surface rounded-2xl overflow-hidden">
            <div className="px-3.5 py-2 bg-[#F8F9FB] text-[11px] font-semibold text-[#64748B] border-b border-[rgba(15,23,42,0.06)]">
              日別の体重記録
            </div>
            <div className="divide-y divide-[rgba(15,23,42,0.05)] bg-white">
              {bodyWeights.length === 0 ? (
                <div className="px-3.5 py-5 text-center text-[12px] text-[#94A3B8]">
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
                          <span className="num text-[11px] text-[#64748B]">
                            {formatDateJa(rec.date, false)}
                          </span>
                          <span className="num text-[14px] font-bold tracking-tight text-[#111827]">
                            {rec.weightKg.toFixed(1)} kg
                          </span>
                        </div>
                        {rec.memo && (
                          <p className="text-[11px] text-[#64748B] truncate">{rec.memo}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleEditWeightRow(rec)}
                          aria-label="体重編集"
                          className="w-7 h-7 bg-[#F5F6F8] rounded-lg flex items-center justify-center text-[#111827] active:scale-[0.94]"
                        >
                          <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteWeightRow(rec.date)}
                          aria-label="体重削除"
                          className="w-7 h-7 bg-[#F5F6F8] rounded-lg flex items-center justify-center text-[#64748B] active:scale-[0.94]"
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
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

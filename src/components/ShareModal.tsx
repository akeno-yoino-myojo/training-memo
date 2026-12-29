import React, { useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { Download, Loader2, Moon, Share2, Sun, X } from 'lucide-react';
import type {
  BodyWeightRecord,
  ShareState,
  ShareTheme,
  WorkoutEntry,
} from '../types/models';
import { GorillaIcon } from './GorillaIcon';
import { AnimalIcon } from './AnimalIcon';
import {
  calcEntryMax1RM,
  calcEntryVolumeKg,
  formatSetWeight,
  formatVolume,
  formatWeight,
  getAnimalEquivalency,
} from '../utils/calculations';
import {
  buildMonthGrid,
  formatMonthTitle,
  formatShareDate,
  formatShortDate,
  getMonthKey,
  getPeriodLabel,
  getPeriodStartDate,
} from '../utils/date';

interface ShareModalProps {
  shareState: NonNullable<ShareState>;
  entries: WorkoutEntry[];
  bodyWeights: BodyWeightRecord[];
  onClose: () => void;
}

const EXPORT_WIDTH = 360; // At pixelRatio: 3 => 1080px crisp PNG
const WEEK_LABELS = ['日', '月', '火', '水', '木', '金', '土'];

export const ShareModal: React.FC<ShareModalProps> = ({
  shareState,
  entries,
  bodyWeights,
  onClose,
}) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [theme, setTheme] = useState<ShareTheme>('light');
  const [generating, setGenerating] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const isDark = theme === 'dark';

  const dailyData = useMemo(() => {
    if (shareState.mode !== 'daily') return null;
    const list = entries
      .filter((e) => e.date === shareState.date && e.sets.length > 0)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt - b.createdAt);
    const totalVolumeKg = list.reduce((sum, e) => sum + calcEntryVolumeKg(e), 0);
    const totalSets = list.reduce((sum, e) => sum + e.sets.length, 0);
    return {
      date: shareState.date,
      entries: list,
      totalVolumeKg,
      totalSets,
      eq: getAnimalEquivalency(totalVolumeKg),
    };
  }, [shareState, entries]);

  const monthlyData = useMemo(() => {
    if (shareState.mode !== 'monthly') return null;
    const prefix = getMonthKey(shareState.year, shareState.month);
    const marked = new Set<string>();
    let totalVolumeKg = 0;
    let totalSets = 0;
    for (const e of entries) {
      if (e.sets.length === 0 || !e.date.startsWith(prefix)) continue;
      marked.add(e.date);
      totalVolumeKg += calcEntryVolumeKg(e);
      totalSets += e.sets.length;
    }
    return {
      title: formatMonthTitle(shareState.year, shareState.month),
      cells: buildMonthGrid(shareState.year, shareState.month),
      marked,
      days: marked.size,
      totalSets,
      totalVolumeKg,
      eq: getAnimalEquivalency(totalVolumeKg),
    };
  }, [shareState, entries]);

  const weightData = useMemo(() => {
    if (shareState.mode !== 'weight') return null;
    const start = getPeriodStartDate(shareState.period);
    const list = bodyWeights
      .filter((r) => (start ? r.date >= start : true))
      .sort((a, b) => a.date.localeCompare(b.date));
    const first = list[0]?.weightKg ?? 0;
    const last = list[list.length - 1]?.weightKg ?? 0;
    const min = list.length > 0 ? Math.min(...list.map((r) => r.weightKg)) : 0;
    const max = list.length > 0 ? Math.max(...list.map((r) => r.weightKg)) : 0;
    return {
      periodLabel: getPeriodLabel(shareState.period),
      records: list,
      first,
      last,
      delta: last - first,
      min,
      max,
    };
  }, [shareState, bodyWeights]);

  const handleExportPng = async () => {
    if (!cardRef.current || generating) return;
    setGenerating(true);
    setFeedback(null);
    try {
      const options = {
        pixelRatio: 3,
        cacheBust: true,
        backgroundColor: isDark ? '#0F1115' : '#FFFFFF',
      };
      // Double render on iOS Safari to guarantee webfont/image rasterization
      await toPng(cardRef.current, options);
      const dataUrl = await toPng(cardRef.current, options);

      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const fileName = `training-memo-${shareState.mode}-${Date.now()}.png`;
      const file = new File([blob], fileName, { type: 'image/png' });

      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
      ) {
        try {
          await navigator.share({
            files: [file],
            title: 'Training MEMO',
          });
          setFeedback('シェアシートを開きました');
          return;
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') {
            return;
          }
        }
      }

      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setFeedback('画像を保存しました');
    } catch {
      setFeedback('画像の生成に失敗しました');
    } finally {
      setGenerating(false);
    }
  };

  // Swiss Editorial / Sport Log color tokens
  const bg = isDark ? '#0F1115' : '#FFFFFF';
  const surface = isDark ? '#181C23' : '#F5F6F8';
  const hairline = isDark ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.08)';
  const textMain = isDark ? '#F8FAFC' : '#111827';
  const textSub = isDark ? '#94A3B8' : '#64748B';
  const accent = isDark ? '#60A5FA' : '#2563EB';
  const chipBg = isDark ? 'rgba(255,255,255,0.06)' : '#F5F6F8';

  const renderWeightSvg = () => {
    if (!weightData || weightData.records.length === 0) {
      return (
        <div
          className="h-32 flex items-center justify-center text-[11px]"
          style={{ color: textSub }}
        >
          データなし
        </div>
      );
    }
    const w = 312;
    const h = 152;
    const padX = 14;
    const padY = 18;
    const min = weightData.min;
    const max = weightData.max;
    const span = max - min < 0.5 ? 1 : max - min;
    const count = weightData.records.length;

    const points = weightData.records.map((r, i) => {
      const x = count === 1 ? w / 2 : padX + (i / (count - 1)) * (w - padX * 2);
      const y = h - padY - ((r.weightKg - min) / span) * (h - padY * 2);
      return { x, y, r };
    });

    const linePath = points
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    const areaPath =
      points.length > 1
        ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(h - padY).toFixed(1)} L ${points[0].x.toFixed(1)} ${(h - padY).toFixed(1)} Z`
        : '';

    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto block" xmlns="http://www.w3.org/2000/svg">
        {[0, 0.5, 1].map((t) => {
          const gy = padY + t * (h - padY * 2);
          const val = max - t * span;
          return (
            <g key={t}>
              <line
                x1={padX}
                y1={gy}
                x2={w - padX}
                y2={gy}
                stroke={hairline}
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              <text x={w - padX} y={gy - 4} textAnchor="end" fill={textSub} fontSize="9">
                {val.toFixed(1)}
              </text>
            </g>
          );
        })}

        {areaPath && (
          <path d={areaPath} fill={accent} fillOpacity={isDark ? '0.18' : '0.1'} />
        )}
        {points.length > 1 && (
          <path
            d={linePath}
            fill="none"
            stroke={accent}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {points.map((p, i) => (
          <circle
            key={p.r.date}
            cx={p.x}
            cy={p.y}
            r={i === 0 || i === points.length - 1 ? 3.8 : 2.3}
            fill={i === points.length - 1 ? textMain : accent}
          />
        ))}
        <text x={padX} y={h - 2} textAnchor="start" fill={textSub} fontSize="9">
          {formatShortDate(weightData.records[0].date)}
        </text>
        {count > 1 && (
          <text x={w - padX} y={h - 2} textAnchor="end" fill={textSub} fontSize="9">
            {formatShortDate(weightData.records[count - 1].date)}
          </text>
        )}
      </svg>
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex flex-col justify-end sm:justify-center items-center">
      <div className="w-full max-w-[430px] max-h-[94dvh] bg-[#F5F6F8] rounded-t-2xl sm:rounded-2xl flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-4 py-3 bg-white border-b border-[rgba(15,23,42,0.07)] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <h2 className="text-[14px] font-bold tracking-tight text-[#111827]">
              シェア画像プレビュー
            </h2>
            <span className="num text-[10px] font-medium text-[#64748B] bg-[#F5F6F8] rounded px-1.5 py-0.5">
              自動サイズ
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="w-8 h-8 rounded-full bg-[#F5F6F8] flex items-center justify-center text-[#111827] active:scale-[0.94]"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Theme Switcher */}
        <div className="px-4 py-2 bg-white/80 border-b border-[rgba(15,23,42,0.06)] flex items-center justify-between shrink-0">
          <span className="text-[11px] font-medium text-[#64748B]">カードテーマ</span>
          <div className="inline-flex bg-[#E8EBEF] rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`px-3 h-7 rounded-md text-[11px] font-semibold flex items-center gap-1 transition-all ${
                theme === 'light'
                  ? 'bg-white text-[#111827] shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                  : 'text-[#64748B]'
              }`}
            >
              <Sun className="w-3.5 h-3.5" strokeWidth={1.75} />
              ライト
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`px-3 h-7 rounded-md text-[11px] font-semibold flex items-center gap-1 transition-all ${
                theme === 'dark'
                  ? 'bg-[#111827] text-white shadow-[0_1px_2px_rgba(15,23,42,0.16)]'
                  : 'text-[#64748B]'
              }`}
            >
              <Moon className="w-3.5 h-3.5" strokeWidth={1.75} />
              ダーク
            </button>
          </div>
        </div>

        {/* Preview Stage (scrollable for long 10+ set workouts) */}
        <div className="flex-1 overflow-y-auto px-3 py-5 flex flex-col items-center justify-start">
          <div
            className="rounded-xl overflow-hidden shadow-[0_12px_32px_rgba(15,23,42,0.16)]"
            style={{ width: `${EXPORT_WIDTH}px`, maxWidth: '100%' }}
          >
            {/* Actual Auto-Height Export DOM (no CSS transform on cardRef itself) */}
            <div
              ref={cardRef}
              style={{
                width: `${EXPORT_WIDTH}px`,
                backgroundColor: bg,
                color: textMain,
              }}
              className="p-5 flex flex-col gap-4 font-sans"
            >
              {/* Swiss Editorial Top Header */}
              <div
                className="flex items-center justify-between gap-2 pb-3"
                style={{ borderBottom: `1px solid ${hairline}` }}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <GorillaIcon className="w-7 h-7 shrink-0" inverted={isDark} showBg={false} />
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold tracking-tight leading-none">
                      Training MEMO
                    </div>
                    <div
                      className="text-[9px] font-medium tracking-[0.08em] mt-1 uppercase"
                      style={{ color: textSub }}
                    >
                      {dailyData && 'WORKOUT LOG'}
                      {monthlyData && 'MONTHLY REPORT'}
                      {weightData && `BODY WEIGHT · ${weightData.periodLabel}`}
                    </div>
                  </div>
                </div>
                <div
                  className="num text-[11px] font-semibold tracking-tight shrink-0"
                  style={{ color: textSub }}
                >
                  {dailyData && formatShareDate(dailyData.date)}
                  {monthlyData && monthlyData.title}
                  {weightData && weightData.records.length > 0 && formatShortDate(weightData.records[weightData.records.length - 1].date)}
                </div>
              </div>

              {/* DAILY AUTO-HEIGHT CARD */}
              {dailyData && (
                <>
                  {/* 3-Column Metrics Strip */}
                  <div
                    className="rounded-xl overflow-hidden"
                    style={{ backgroundColor: surface, border: `1px solid ${hairline}` }}
                  >
                    <div className="grid grid-cols-3">
                      <div className="px-3 py-2.5" style={{ borderRight: `1px solid ${hairline}` }}>
                        <div
                          className="text-[9px] font-semibold tracking-[0.08em] uppercase"
                          style={{ color: textSub }}
                        >
                          VOLUME
                        </div>
                        <div className="num text-[15px] font-bold tracking-tight leading-tight mt-1">
                          {formatVolume(dailyData.totalVolumeKg)}
                        </div>
                      </div>
                      <div
                        className="px-3 py-2.5 text-center"
                        style={{ borderRight: `1px solid ${hairline}` }}
                      >
                        <div
                          className="text-[9px] font-semibold tracking-[0.08em] uppercase"
                          style={{ color: textSub }}
                        >
                          SETS
                        </div>
                        <div className="num text-[15px] font-bold tracking-tight leading-tight mt-1">
                          {dailyData.totalSets}
                        </div>
                      </div>
                      <div className="px-3 py-2.5 text-right">
                        <div
                          className="text-[9px] font-semibold tracking-[0.08em] uppercase"
                          style={{ color: textSub }}
                        >
                          EXERCISES
                        </div>
                        <div className="num text-[15px] font-bold tracking-tight leading-tight mt-1">
                          {dailyData.entries.length}
                        </div>
                      </div>
                    </div>

                    {dailyData.totalVolumeKg > 0 && (
                      <div
                        className="px-3 py-1.5 flex items-center justify-between text-[10px]"
                        style={{ borderTop: `1px solid ${hairline}`, color: textSub }}
                      >
                        <span>動物換算</span>
                        <span
                          className="num font-semibold flex items-center gap-1"
                          style={{ color: textMain }}
                        >
                          <AnimalIcon animal={dailyData.eq.animal} className="w-3.5 h-3.5" />
                          {dailyData.eq.label} × {dailyData.eq.count.toFixed(1)}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Full Exercises & Sets List (no truncation!) */}
                  <div className="flex flex-col">
                    {dailyData.entries.map((entry, entryIdx) => {
                      const est = calcEntryMax1RM(entry);
                      return (
                        <div
                          key={entry.id}
                          className="py-2.5"
                          style={{
                            borderTop: entryIdx === 0 ? 'none' : `1px solid ${hairline}`,
                            paddingTop: entryIdx === 0 ? '0px' : undefined,
                            paddingBottom:
                              entryIdx === dailyData.entries.length - 1 ? '0px' : undefined,
                          }}
                        >
                          <div className="flex items-baseline justify-between gap-2 mb-1.5">
                            <div className="min-w-0 flex items-center gap-1.5">
                              <span
                                className="text-[9px] font-semibold px-1.5 py-0.5 rounded shrink-0"
                                style={{ backgroundColor: chipBg, color: textSub }}
                              >
                                {entry.bodyPartName}
                              </span>
                              <span className="text-[12.5px] font-bold tracking-tight truncate">
                                {entry.exerciseName}
                              </span>
                            </div>
                            {est.value > 0 && (
                              <span
                                className="num text-[10px] font-semibold shrink-0"
                                style={{ color: accent }}
                              >
                                1RM {formatWeight(est.value)}
                                {est.unit}
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {entry.sets.map((s) => (
                              <span
                                key={s.id}
                                className="num inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10.5px] font-semibold"
                                style={{ backgroundColor: chipBg, color: textMain }}
                              >
                                <span
                                  className="text-[9px] font-medium"
                                  style={{ color: textSub }}
                                >
                                  #{s.setNumber}
                                </span>
                                {formatSetWeight(s, entry.unit)} × {s.reps}
                                {s.assisted && (
                                  <span
                                    className="text-[8.5px] font-medium"
                                    style={{ color: textSub }}
                                  >
                                    補
                                  </span>
                                )}
                              </span>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              {/* MONTHLY AUTO-HEIGHT CARD */}
              {monthlyData && (
                <>
                  <div
                    className="rounded-xl overflow-hidden"
                    style={{ backgroundColor: surface, border: `1px solid ${hairline}` }}
                  >
                    <div className="grid grid-cols-2">
                      <div className="px-3.5 py-3" style={{ borderRight: `1px solid ${hairline}` }}>
                        <div
                          className="text-[9px] font-semibold tracking-[0.08em] uppercase"
                          style={{ color: textSub }}
                        >
                          WORKOUT DAYS
                        </div>
                        <div className="num text-[22px] font-bold tracking-tight leading-tight mt-0.5">
                          {monthlyData.days}
                          <span className="text-[11px] font-medium ml-1" style={{ color: textSub }}>
                            日
                          </span>
                        </div>
                      </div>
                      <div className="px-3.5 py-3 text-right">
                        <div
                          className="text-[9px] font-semibold tracking-[0.08em] uppercase"
                          style={{ color: textSub }}
                        >
                          TOTAL VOLUME
                        </div>
                        <div className="num text-[18px] font-bold tracking-tight leading-tight mt-1.5">
                          {formatVolume(monthlyData.totalVolumeKg)}
                        </div>
                      </div>
                    </div>
                    {monthlyData.totalVolumeKg > 0 && (
                      <div
                        className="px-3.5 py-1.5 flex items-center justify-between text-[10px]"
                        style={{ borderTop: `1px solid ${hairline}`, color: textSub }}
                      >
                        <span>動物換算</span>
                        <span
                          className="num font-semibold flex items-center gap-1"
                          style={{ color: textMain }}
                        >
                          <AnimalIcon animal={monthlyData.eq.animal} className="w-3.5 h-3.5" />
                          {monthlyData.eq.label} × {monthlyData.eq.count.toFixed(1)}
                        </span>
                      </div>
                    )}
                  </div>

                  <div
                    className="rounded-xl p-3"
                    style={{ backgroundColor: surface, border: `1px solid ${hairline}` }}
                  >
                    <div className="grid grid-cols-7 mb-1.5">
                      {WEEK_LABELS.map((lbl) => (
                        <div
                          key={lbl}
                          className="text-center text-[9px] font-medium"
                          style={{ color: textSub }}
                        >
                          {lbl}
                        </div>
                      ))}
                    </div>
                    <div className="grid grid-cols-7 gap-y-1">
                      {monthlyData.cells.map((cell) => {
                        const isMarked = monthlyData.marked.has(cell.dateStr);
                        return (
                          <div
                            key={cell.dateStr}
                            className="h-6 flex items-center justify-center"
                          >
                            <span
                              className="num w-5 h-5 rounded-full flex items-center justify-center text-[9.5px] font-semibold"
                              style={{
                                backgroundColor: isMarked ? accent : 'transparent',
                                color: isMarked
                                  ? '#FFFFFF'
                                  : cell.inCurrentMonth
                                    ? textMain
                                    : isDark
                                      ? '#475569'
                                      : '#CBD5E1',
                              }}
                            >
                              {cell.day}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              {/* WEIGHT AUTO-HEIGHT CARD */}
              {weightData && (
                <>
                  <div
                    className="rounded-xl overflow-hidden grid grid-cols-2"
                    style={{ backgroundColor: surface, border: `1px solid ${hairline}` }}
                  >
                    <div className="px-3.5 py-3" style={{ borderRight: `1px solid ${hairline}` }}>
                      <div
                        className="text-[9px] font-semibold tracking-[0.08em] uppercase"
                        style={{ color: textSub }}
                      >
                        CHANGE
                      </div>
                      <div
                        className="num text-[22px] font-bold tracking-tight leading-tight mt-0.5"
                        style={{ color: accent }}
                      >
                        {weightData.records.length > 0
                          ? `${weightData.delta > 0 ? '+' : ''}${weightData.delta.toFixed(1)}`
                          : '—'}
                        <span className="text-[11px] font-medium ml-1" style={{ color: textSub }}>
                          kg
                        </span>
                      </div>
                    </div>
                    <div className="px-3.5 py-3 text-right">
                      <div
                        className="text-[9px] font-semibold tracking-[0.08em] uppercase"
                        style={{ color: textSub }}
                      >
                        START → CURRENT
                      </div>
                      <div className="num text-[13px] font-bold tracking-tight mt-2">
                        {weightData.records.length > 0
                          ? `${weightData.first.toFixed(1)} → ${weightData.last.toFixed(1)} kg`
                          : '—'}
                      </div>
                    </div>
                  </div>

                  <div
                    className="rounded-xl p-2"
                    style={{ backgroundColor: surface, border: `1px solid ${hairline}` }}
                  >
                    {renderWeightSvg()}
                  </div>
                </>
              )}

              {/* Swiss Editorial Footer */}
              <div
                className="pt-2.5 flex items-center justify-between text-[9px] font-medium tracking-[0.06em]"
                style={{ borderTop: `1px solid ${hairline}`, color: textSub }}
              >
                <span>#TrainingMEMO</span>
                <span className="num">OFFLINE WORKOUT LOG</span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Action */}
        <div
          className="px-4 py-3 border-t border-[rgba(15,23,42,0.07)] bg-white shrink-0 space-y-1.5"
          style={{ paddingBottom: 'calc(12px + env(safe-area-inset-bottom, 0px))' }}
        >
          {feedback && (
            <div className="text-center text-[11px] font-medium text-[#2563EB]">{feedback}</div>
          )}
          <button
            type="button"
            disabled={generating}
            onClick={handleExportPng}
            className="w-full h-11 bg-[#111827] text-white rounded-xl font-semibold text-[14px] tracking-tight flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.98] disabled:opacity-60 transition-all"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                画像を生成中...
              </>
            ) : (
              <>
                {typeof navigator !== 'undefined' && typeof navigator.share === 'function' ? (
                  <Share2 className="w-4 h-4" strokeWidth={1.75} />
                ) : (
                  <Download className="w-4 h-4" strokeWidth={1.75} />
                )}
                画像を保存・シェア
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

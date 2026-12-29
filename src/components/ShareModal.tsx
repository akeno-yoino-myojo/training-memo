import React, { useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { Download, Loader2, Moon, Share2, Sun, X } from 'lucide-react';
import type {
  BodyWeightRecord,
  ShareRatio,
  ShareState,
  ShareTheme,
  WorkoutEntry,
} from '../types/models';
import { GorillaIcon } from './GorillaIcon';
import { AnimalIcon } from './AnimalIcon';
import {
  calcEntryMax1RM,
  calcEntryVolumeKg,
  formatVolume,
  formatWeight,
  getAnimalEquivalency,
} from '../utils/calculations';
import {
  buildMonthGrid,
  formatDateJa,
  formatMonthTitle,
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

const CARD_DIMENSIONS: Record<ShareRatio, { width: number; height: number }> = {
  '1:1': { width: 360, height: 360 },
  '4:5': { width: 360, height: 450 },
  '9:16': { width: 360, height: 640 },
};

const WEEK_LABELS = ['日', '月', '火', '水', '木', '金', '土'];

export const ShareModal: React.FC<ShareModalProps> = ({
  shareState,
  entries,
  bodyWeights,
  onClose,
}) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [theme, setTheme] = useState<ShareTheme>('light');
  const [ratio, setRatio] = useState<ShareRatio>('4:5');
  const [generating, setGenerating] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const isDark = theme === 'dark';
  const dim = CARD_DIMENSIONS[ratio];

  // Prepare data for each share mode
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
      year: shareState.year,
      month: shareState.month,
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
        backgroundColor: isDark ? '#111827' : '#FFFFFF',
      };
      // Double render on iOS Safari to guarantee webfont/SVG rasterization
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

  // Scale preview to fit cleanly inside 375px screen width
  const previewScale = 0.86;

  // Color tokens for share card
  const bg = isDark ? '#111827' : '#FFFFFF';
  const surface = isDark ? '#1F2937' : '#F7F8FA';
  const border = isDark ? '#374151' : '#E5E7EB';
  const textMain = isDark ? '#FFFFFF' : '#111827';
  const textSub = isDark ? '#9CA3AF' : '#6B7280';
  const accent = isDark ? '#60A5FA' : '#2563EB';

  // Pure inline SVG path for weight share chart (reliable with html-to-image on iOS)
  const renderWeightSvg = () => {
    if (!weightData || weightData.records.length === 0) {
      return (
        <div
          className="h-full flex items-center justify-center text-[12px]"
          style={{ color: textSub }}
        >
          データなし
        </div>
      );
    }
    const w = 296;
    const h = ratio === '9:16' ? 220 : ratio === '4:5' ? 160 : 120;
    const padX = 16;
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
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
        {/* Horizontal grid lines */}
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
                stroke={border}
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
          <path d={areaPath} fill={accent} fillOpacity={isDark ? '0.16' : '0.1'} />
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
            r={i === 0 || i === points.length - 1 ? 4 : 2.5}
            fill={i === points.length - 1 ? textMain : accent}
          />
        ))}
        {/* First & last date labels */}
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
      <div className="w-full max-w-[430px] max-h-[95dvh] bg-white rounded-t-2xl sm:rounded-2xl flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-4 py-3 border-b border-[#E5E7EB] flex items-center justify-between shrink-0">
          <h2 className="text-[15px] font-bold text-[#111827]">シェア画像プレビュー</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="w-8 h-8 rounded-full bg-[#F7F8FA] flex items-center justify-center text-[#111827]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Controls */}
        <div className="px-4 py-2.5 border-b border-[#E5E7EB] flex items-center justify-between gap-2 shrink-0 bg-[#F7F8FA]">
          {/* Theme Toggle */}
          <div className="flex bg-white border border-[#E5E7EB] rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 ${
                theme === 'light' ? 'bg-[#111827] text-white' : 'text-[#6B7280]'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              ライト
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 ${
                theme === 'dark' ? 'bg-[#111827] text-white' : 'text-[#6B7280]'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              ダーク
            </button>
          </div>

          {/* Ratio Selector */}
          <div className="flex bg-white border border-[#E5E7EB] rounded-lg p-0.5">
            {(['1:1', '4:5', '9:16'] as ShareRatio[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRatio(r)}
                className={`num px-2 py-1 rounded-md text-[11px] font-semibold ${
                  ratio === r ? 'bg-[#111827] text-white' : 'text-[#6B7280]'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        {/* Preview Stage */}
        <div className="flex-1 overflow-y-auto py-4 flex items-center justify-center bg-[#E5E7EB]/60">
          <div
            style={{
              width: dim.width * previewScale,
              height: dim.height * previewScale,
            }}
            className="flex items-center justify-center"
          >
            <div
              style={{
                transform: `scale(${previewScale})`,
                transformOrigin: 'center center',
              }}
            >
              {/* Actual Export DOM */}
              <div
                ref={cardRef}
                style={{
                  width: `${dim.width}px`,
                  height: `${dim.height}px`,
                  backgroundColor: bg,
                  color: textMain,
                  borderColor: border,
                }}
                className="p-5 flex flex-col justify-between overflow-hidden font-sans"
              >
                {/* Card Top Brand Header */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <GorillaIcon className="w-7 h-7" inverted={isDark} showBg={false} />
                    <div>
                      <div className="text-[13px] font-bold tracking-tight leading-none">
                        Training MEMO
                      </div>
                      <div className="num text-[10px] mt-1" style={{ color: textSub }}>
                        {dailyData && formatDateJa(dailyData.date)}
                        {monthlyData && `${monthlyData.title} 月間サマリ`}
                        {weightData && `体重推移（${weightData.periodLabel}）`}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card Body */}
                {dailyData && (
                  <div className="flex-1 flex flex-col justify-center gap-3 my-3 overflow-hidden">
                    <div
                      className="rounded-xl p-3 border grid grid-cols-3 gap-2"
                      style={{ backgroundColor: surface, borderColor: border }}
                    >
                      <div>
                        <div className="text-[9px]" style={{ color: textSub }}>
                          総負荷量
                        </div>
                        <div className="num text-[14px] font-bold mt-0.5">
                          {formatVolume(dailyData.totalVolumeKg)}
                        </div>
                      </div>
                      <div className="text-center">
                        <div className="text-[9px]" style={{ color: textSub }}>
                          セット数
                        </div>
                        <div className="num text-[14px] font-bold mt-0.5">
                          {dailyData.totalSets}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[9px]" style={{ color: textSub }}>
                          種目数
                        </div>
                        <div className="num text-[14px] font-bold mt-0.5">
                          {dailyData.entries.length}
                        </div>
                      </div>
                    </div>

                    <div
                      className="flex items-center justify-center gap-1.5 rounded-lg py-1.5 px-2.5 border self-start"
                      style={{ backgroundColor: surface, borderColor: border }}
                    >
                      <AnimalIcon animal={dailyData.eq.animal} className="w-3.5 h-3.5" />
                      <span className="num text-[10px] font-semibold">
                        {dailyData.eq.label} × {dailyData.eq.count.toFixed(1)}
                      </span>
                    </div>

                    <div className="space-y-1.5 overflow-hidden">
                      {dailyData.entries
                        .slice(0, ratio === '1:1' ? 4 : ratio === '4:5' ? 6 : 10)
                        .map((entry) => {
                          const est = calcEntryMax1RM(entry);
                          return (
                            <div
                              key={entry.id}
                              className="border-b pb-1.5 last:border-b-0"
                              style={{ borderColor: border }}
                            >
                              <div className="flex items-baseline justify-between gap-2">
                                <span className="text-[11px] font-bold truncate">
                                  {entry.exerciseName}
                                </span>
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
                              <div
                                className="num text-[10px] mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5"
                                style={{ color: textSub }}
                              >
                                {entry.sets.map((s) => (
                                  <span key={s.id}>
                                    {formatWeight(s.weight)}
                                    {entry.unit}×{s.reps}
                                  </span>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                )}

                {monthlyData && (
                  <div className="flex-1 flex flex-col justify-center gap-3 my-3">
                    <div className="grid grid-cols-2 gap-2">
                      <div
                        className="rounded-xl p-3 border"
                        style={{ backgroundColor: surface, borderColor: border }}
                      >
                        <div className="text-[10px]" style={{ color: textSub }}>
                          トレーニング日数
                        </div>
                        <div className="num text-[22px] font-bold leading-tight mt-0.5">
                          {monthlyData.days}
                          <span className="text-[11px] font-normal ml-0.5" style={{ color: textSub }}>
                            日
                          </span>
                        </div>
                      </div>
                      <div
                        className="rounded-xl p-3 border"
                        style={{ backgroundColor: surface, borderColor: border }}
                      >
                        <div className="text-[10px]" style={{ color: textSub }}>
                          月間総負荷量
                        </div>
                        <div className="num text-[18px] font-bold leading-tight mt-1">
                          {formatVolume(monthlyData.totalVolumeKg)}
                        </div>
                      </div>
                    </div>

                    {/* Mini Calendar Grid */}
                    <div
                      className="rounded-xl p-2.5 border"
                      style={{ backgroundColor: surface, borderColor: border }}
                    >
                      <div className="grid grid-cols-7 mb-1">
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
                              className="h-5 flex items-center justify-center"
                            >
                              <span
                                className="num w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-semibold"
                                style={{
                                  backgroundColor: isMarked ? accent : 'transparent',
                                  color: isMarked
                                    ? '#FFFFFF'
                                    : cell.inCurrentMonth
                                      ? textMain
                                      : isDark
                                        ? '#4B5563'
                                        : '#D1D5DB',
                                }}
                              >
                                {cell.day}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div
                      className="flex items-center justify-center gap-1.5 rounded-lg py-1.5 px-3 border self-center"
                      style={{ backgroundColor: surface, borderColor: border }}
                    >
                      <AnimalIcon animal={monthlyData.eq.animal} className="w-4 h-4" />
                      <span className="num text-[11px] font-semibold">
                        {monthlyData.eq.label} × {monthlyData.eq.count.toFixed(1)}
                      </span>
                    </div>
                  </div>
                )}

                {weightData && (
                  <div className="flex-1 flex flex-col justify-center gap-3 my-3">
                    <div
                      className="rounded-xl p-3 border grid grid-cols-2 gap-2"
                      style={{ backgroundColor: surface, borderColor: border }}
                    >
                      <div>
                        <div className="text-[10px]" style={{ color: textSub }}>
                          期間内の変化
                        </div>
                        <div
                          className="num text-[24px] font-bold leading-tight mt-0.5"
                          style={{ color: accent }}
                        >
                          {weightData.records.length > 0
                            ? `${weightData.delta > 0 ? '+' : ''}${weightData.delta.toFixed(1)}`
                            : '—'}
                          <span className="text-[11px] font-medium ml-0.5" style={{ color: textSub }}>
                            kg
                          </span>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[10px]" style={{ color: textSub }}>
                          開始 → 現在
                        </div>
                        <div className="num text-[13px] font-bold mt-2">
                          {weightData.records.length > 0
                            ? `${weightData.first.toFixed(1)} → ${weightData.last.toFixed(1)} kg`
                            : '—'}
                        </div>
                      </div>
                    </div>

                    <div
                      className="rounded-xl p-2 border flex-1 min-h-[120px] flex items-center"
                      style={{ backgroundColor: surface, borderColor: border }}
                    >
                      {renderWeightSvg()}
                    </div>
                  </div>
                )}

                {/* Card Footer */}
                <div
                  className="pt-2 border-t flex items-center justify-between text-[9px]"
                  style={{ borderColor: border, color: textSub }}
                >
                  <span>#TrainingMEMO</span>
                  <span className="num">Offline Workout Log</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer Action */}
        <div
          className="px-4 py-3 border-t border-[#E5E7EB] bg-white shrink-0 space-y-2"
          style={{ paddingBottom: 'calc(12px + env(safe-area-inset-bottom, 0px))' }}
        >
          {feedback && (
            <div className="text-center text-[11px] font-medium text-[#2563EB]">{feedback}</div>
          )}
          <button
            type="button"
            disabled={generating}
            onClick={handleExportPng}
            className="w-full h-12 bg-[#111827] text-white rounded-xl font-semibold text-[14px] flex items-center justify-center gap-2 active:bg-[#374151] disabled:opacity-60"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                画像を生成中...
              </>
            ) : (
              <>
                {typeof navigator !== 'undefined' && typeof navigator.share === 'function' ? (
                  <Share2 className="w-4 h-4" />
                ) : (
                  <Download className="w-4 h-4" />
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

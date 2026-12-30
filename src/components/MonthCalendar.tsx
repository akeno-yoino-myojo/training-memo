import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  buildMonthGrid,
  formatMonthTitle,
  getTodayStr,
  shiftMonth,
} from '../utils/date';

const WEEK_LABELS = ['日', '月', '火', '水', '木', '金', '土'];
const SLIDE_MS = 260;
const SLIDE_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

interface MonthCalendarProps {
  year: number;
  month: number; // 0-11
  onChangeMonth: (delta: number) => void;
  markedDates: Set<string>;
  selectedDate: string;
  onSelectDate: (dateStr: string) => void;
  monthlyCount?: number;
  totalCount?: number;
  compact?: boolean;
}

export const MonthCalendar: React.FC<MonthCalendarProps> = ({
  year,
  month,
  onChangeMonth,
  markedDates,
  selectedDate,
  onSelectDate,
  monthlyCount,
  totalCount,
  compact = false,
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const startXRef = useRef<number | null>(null);
  const startYRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const axisLockRef = useRef<'x' | 'y' | null>(null);
  const animatingRef = useRef<boolean>(false);
  const timerRef = useRef<number | null>(null);

  // offsetPx relative to the center slide (-33.3333%)
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [slideDelta, setSlideDelta] = useState<-1 | 0 | 1>(0);
  const [isTransitioning, setIsTransitioning] = useState(false);

  const todayStr = getTodayStr();

  const prevYM = useMemo(() => shiftMonth(year, month, -1), [year, month]);
  const nextYM = useMemo(() => shiftMonth(year, month, 1), [year, month]);

  const months = useMemo(
    () => [
      { key: `${prevYM.year}-${prevYM.month}`, cells: buildMonthGrid(prevYM.year, prevYM.month) },
      { key: `${year}-${month}`, cells: buildMonthGrid(year, month) },
      { key: `${nextYM.year}-${nextYM.month}`, cells: buildMonthGrid(nextYM.year, nextYM.month) },
    ],
    [prevYM.year, prevYM.month, year, month, nextYM.year, nextYM.month],
  );

  // Reset position silently after year/month updates
  useEffect(() => {
    setIsTransitioning(false);
    setSlideDelta(0);
    setDragOffsetPx(0);
    animatingRef.current = false;
  }, [year, month]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const triggerSlide = useCallback(
    (delta: -1 | 1) => {
      if (animatingRef.current) return;
      animatingRef.current = true;
      setDragOffsetPx(0);
      setIsTransitioning(true);
      setSlideDelta(delta);

      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        onChangeMonth(delta);
        // Safety reset in case parent kept same year/month
        setIsTransitioning(false);
        setSlideDelta(0);
        setDragOffsetPx(0);
        animatingRef.current = false;
      }, SLIDE_MS + 10);
    },
    [onChangeMonth],
  );

  const handleTouchStart = (e: React.TouchEvent) => {
    if (animatingRef.current) return;
    const t = e.touches[0];
    startXRef.current = t.clientX;
    startYRef.current = t.clientY;
    startTimeRef.current = Date.now();
    axisLockRef.current = null;
    setIsTransitioning(false);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (startXRef.current === null || startYRef.current === null || animatingRef.current) return;
    const t = e.touches[0];
    const dx = t.clientX - startXRef.current;
    const dy = t.clientY - startYRef.current;

    if (axisLockRef.current === null) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dx) > Math.abs(dy) * 1.15) {
        axisLockRef.current = 'x';
      } else {
        axisLockRef.current = 'y';
        return;
      }
    }

    if (axisLockRef.current === 'x') {
      const width = viewportRef.current?.offsetWidth ?? 340;
      const clamped = Math.max(-width * 0.9, Math.min(width * 0.9, dx));
      setDragOffsetPx(clamped);
    }
  };

  const handleTouchEnd = () => {
    if (startXRef.current === null) return;
    const width = viewportRef.current?.offsetWidth ?? 340;
    const elapsed = Math.max(1, Date.now() - startTimeRef.current);
    const velocity = Math.abs(dragOffsetPx) / elapsed; // px/ms
    const lockedX = axisLockRef.current === 'x';

    startXRef.current = null;
    startYRef.current = null;
    axisLockRef.current = null;

    if (!lockedX) return;

    const shouldAdvance = Math.abs(dragOffsetPx) > width * 0.2 || (velocity > 0.35 && Math.abs(dragOffsetPx) > 24);

    if (shouldAdvance) {
      triggerSlide(dragOffsetPx < 0 ? 1 : -1);
    } else {
      setIsTransitioning(true);
      setDragOffsetPx(0);
    }
  };

  // Displayed header month smoothly follows target while sliding
  const displayYM =
    slideDelta === 1 ? nextYM : slideDelta === -1 ? prevYM : { year, month };

  const basePercent = slideDelta === 1 ? -66.6667 : slideDelta === -1 ? 0 : -33.3333;
  const trackTransform =
    dragOffsetPx !== 0
      ? `translate3d(calc(-33.3333% + ${dragOffsetPx}px), 0, 0)`
      : `translate3d(${basePercent}%, 0, 0)`;

  return (
    <section className="card-surface rounded-2xl p-3 select-none overflow-hidden">
      {/* Compact Header Row */}
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <button
          type="button"
          onClick={() => triggerSlide(-1)}
          aria-label="前月へ"
          className="w-8 h-8 flex items-center justify-center rounded-lg text-[#111827] hover:bg-[#F5F6F8] active:bg-[#E2E8F0]/70 active:scale-[0.94] transition-all"
        >
          <ChevronLeft className="w-[18px] h-[18px]" strokeWidth={1.75} />
        </button>

        <div className="flex flex-col items-center">
          <h2 className="num text-[15px] font-bold tracking-tight text-[#111827] leading-tight">
            {formatMonthTitle(displayYM.year, displayYM.month)}
          </h2>
          {(monthlyCount !== undefined || totalCount !== undefined) && (
            <div className="num text-[10px] font-medium text-[#64748B] flex items-center gap-2 mt-0.5">
              <span>
                月間 <strong className="text-[#111827] font-semibold">{monthlyCount ?? 0}</strong>日
              </span>
              <span className="text-[#CBD5E1]">·</span>
              <span>
                通算 <strong className="text-[#111827] font-semibold">{totalCount ?? 0}</strong>日
              </span>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => triggerSlide(1)}
          aria-label="翌月へ"
          className="w-8 h-8 flex items-center justify-center rounded-lg text-[#111827] hover:bg-[#F5F6F8] active:bg-[#E2E8F0]/70 active:scale-[0.94] transition-all"
        >
          <ChevronRight className="w-[18px] h-[18px]" strokeWidth={1.75} />
        </button>
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 mb-0.5">
        {WEEK_LABELS.map((label, idx) => (
          <div
            key={label}
            className={`text-center text-[10px] font-medium py-1 ${
              idx === 0 || idx === 6 ? 'text-[#94A3B8]' : 'text-[#64748B]'
            }`}
          >
            {label}
          </div>
        ))}
      </div>

      {/* 3-Month Sliding Carousel Viewport */}
      <div
        ref={viewportRef}
        className="w-full overflow-hidden touch-pan-y"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
      >
        <div
          className="flex w-[300%] will-change-transform"
          style={{
            transform: trackTransform,
            transition: isTransitioning ? `transform ${SLIDE_MS}ms ${SLIDE_EASE}` : 'none',
          }}
        >
          {months.map((m) => (
            <div key={m.key} className="w-1/3 shrink-0 grid grid-cols-7 gap-y-0.5">
              {m.cells.map((cell) => {
                const isMarked = markedDates.has(cell.dateStr);
                const isSelected = cell.dateStr === selectedDate;
                const isToday = cell.dateStr === todayStr;

                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    onClick={() => onSelectDate(cell.dateStr)}
                    className={`relative flex flex-col items-center justify-center ${
                      compact ? 'h-8' : 'h-[34px]'
                    } rounded-lg transition-transform active:scale-[0.94]`}
                    aria-label={`${cell.dateStr}${isMarked ? ' トレーニング実施' : ''}`}
                  >
                    <span
                      className={`num w-7 h-7 flex items-center justify-center rounded-full text-[12px] tracking-tight transition-colors ${
                        isSelected && isMarked
                          ? 'bg-[#2563EB] text-white font-bold ring-2 ring-[#93C5FD]'
                          : isSelected
                            ? 'bg-[#111827] text-white font-semibold'
                            : isMarked && cell.inCurrentMonth
                              ? `bg-[#DBEAFE] text-[#1D4ED8] font-bold ${
                                  isToday ? 'ring-1 ring-[#2563EB]' : ''
                                }`
                              : isMarked
                                ? 'bg-[#EFF6FF] text-[#60A5FA] font-semibold'
                                : isToday
                                  ? 'ring-1 ring-[#2563EB] text-[#2563EB] font-semibold'
                                  : cell.inCurrentMonth
                                    ? 'text-[#111827] font-medium hover:bg-[#F5F6F8]'
                                    : 'text-[#CBD5E1]'
                      }`}
                    >
                      {cell.day}
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

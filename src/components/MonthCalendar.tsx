import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { buildMonthGrid, formatMonthTitle, getTodayStr } from '../utils/date';

const WEEK_LABELS = ['日', '月', '火', '水', '木', '金', '土'];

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
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const todayStr = getTodayStr();
  const cells = buildMonthGrid(year, month);

  const handleTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touchStartX.current = t.clientX;
    touchStartY.current = t.clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStartX.current;
    const dy = t.clientY - touchStartY.current;
    touchStartX.current = null;
    touchStartY.current = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      onChangeMonth(dx < 0 ? 1 : -1);
    }
  };

  return (
    <section
      className="bg-[#F7F8FA] border border-[#E5E7EB] rounded-xl p-3.5 select-none"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-2.5">
        <button
          type="button"
          onClick={() => onChangeMonth(-1)}
          aria-label="前月へ"
          className="w-9 h-9 flex items-center justify-center rounded-lg text-[#111827] hover:bg-white active:bg-[#E5E7EB]/60 transition-colors"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <h2 className="num text-[15px] font-semibold tracking-tight text-[#111827]">
          {formatMonthTitle(year, month)}
        </h2>

        <button
          type="button"
          onClick={() => onChangeMonth(1)}
          aria-label="翌月へ"
          className="w-9 h-9 flex items-center justify-center rounded-lg text-[#111827] hover:bg-white active:bg-[#E5E7EB]/60 transition-colors"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* Stats row */}
      {(monthlyCount !== undefined || totalCount !== undefined) && (
        <div className="grid grid-cols-2 gap-2 mb-3">
          <div className="bg-white border border-[#E5E7EB] rounded-lg px-3 py-2 flex items-baseline justify-between">
            <span className="text-[11px] font-medium text-[#6B7280]">月間日数</span>
            <span className="num text-[16px] font-bold text-[#111827]">
              {monthlyCount ?? 0}
              <span className="text-[11px] font-medium text-[#6B7280] ml-0.5">日</span>
            </span>
          </div>
          <div className="bg-white border border-[#E5E7EB] rounded-lg px-3 py-2 flex items-baseline justify-between">
            <span className="text-[11px] font-medium text-[#6B7280]">通算日数</span>
            <span className="num text-[16px] font-bold text-[#111827]">
              {totalCount ?? 0}
              <span className="text-[11px] font-medium text-[#6B7280] ml-0.5">日</span>
            </span>
          </div>
        </div>
      )}

      {/* Weekday headers */}
      <div className="grid grid-cols-7 mb-1">
        {WEEK_LABELS.map((label, idx) => (
          <div
            key={label}
            className={`text-center text-[11px] font-medium py-1 ${
              idx === 0 ? 'text-[#9CA3AF]' : idx === 6 ? 'text-[#9CA3AF]' : 'text-[#6B7280]'
            }`}
          >
            {label}
          </div>
        ))}
      </div>

      {/* Days grid */}
      <div className="grid grid-cols-7 gap-y-0.5">
        {cells.map((cell) => {
          const isMarked = markedDates.has(cell.dateStr);
          const isSelected = cell.dateStr === selectedDate;
          const isToday = cell.dateStr === todayStr;

          return (
            <button
              key={cell.dateStr}
              type="button"
              onClick={() => onSelectDate(cell.dateStr)}
              className={`relative flex flex-col items-center justify-center ${
                compact ? 'h-9' : 'h-10'
              } rounded-lg transition-colors`}
              aria-label={`${cell.dateStr}${isMarked ? ' トレーニング実施' : ''}`}
            >
              <span
                className={`num w-8 h-8 flex items-center justify-center rounded-full text-[13px] transition-colors ${
                  isSelected
                    ? 'bg-[#111827] text-white font-semibold'
                    : isToday
                      ? 'border border-[#2563EB] text-[#2563EB] font-semibold'
                      : cell.inCurrentMonth
                        ? 'text-[#111827] font-medium hover:bg-white'
                        : 'text-[#D1D5DB]'
                }`}
              >
                {cell.day}
              </span>
              <span
                className={`absolute bottom-0.5 w-1.5 h-1.5 rounded-full transition-opacity ${
                  isMarked
                    ? isSelected
                      ? 'bg-[#60A5FA] opacity-100'
                      : cell.inCurrentMonth
                        ? 'bg-[#2563EB] opacity-100'
                        : 'bg-[#93C5FD] opacity-60'
                    : 'opacity-0'
                }`}
              />
            </button>
          );
        })}
      </div>
    </section>
  );
};

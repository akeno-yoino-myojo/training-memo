import type { WeightPeriod } from '../types/models';

const WEEKDAYS_JA = ['日', '月', '火', '水', '木', '金', '土'];
const WEEKDAYS_EN = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

export function formatShareDate(dateStr: string): string {
  const d = parseDateStr(dateStr);
  return `${d.getFullYear()}.${pad2(d.getMonth() + 1)}.${pad2(d.getDate())} ${WEEKDAYS_EN[d.getDay()]}`;
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatDateStr(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getTodayStr(): string {
  return formatDateStr(new Date());
}

export function parseDateStr(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function addDays(dateStr: string, delta: number): string {
  const d = parseDateStr(dateStr);
  d.setDate(d.getDate() + delta);
  return formatDateStr(d);
}

export function formatDateJa(dateStr: string, withWeekday = true): string {
  const d = parseDateStr(dateStr);
  const base = `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
  return withWeekday ? `${base}（${WEEKDAYS_JA[d.getDay()]}）` : base;
}

export function formatShortDate(dateStr: string): string {
  const d = parseDateStr(dateStr);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export function formatMonthTitle(year: number, monthZeroBased: number): string {
  return `${year}年 ${monthZeroBased + 1}月`;
}

export function shiftMonth(
  year: number,
  monthZeroBased: number,
  delta: number,
): { year: number; month: number } {
  const d = new Date(year, monthZeroBased + delta, 1);
  return { year: d.getFullYear(), month: d.getMonth() };
}

export interface CalendarCell {
  dateStr: string;
  day: number;
  inCurrentMonth: boolean;
}

/** Generate Sunday–Saturday cells for a month view. */
export function buildMonthGrid(year: number, monthZeroBased: number): CalendarCell[] {
  const firstDay = new Date(year, monthZeroBased, 1);
  const startWeekday = firstDay.getDay(); // 0=Sun
  const daysInMonth = new Date(year, monthZeroBased + 1, 0).getDate();
  const totalCells = Math.ceil((startWeekday + daysInMonth) / 7) * 7;

  const cells: CalendarCell[] = [];
  for (let i = 0; i < totalCells; i += 1) {
    const d = new Date(year, monthZeroBased, 1 - startWeekday + i);
    cells.push({
      dateStr: formatDateStr(d),
      day: d.getDate(),
      inCurrentMonth: d.getMonth() === monthZeroBased,
    });
  }
  return cells;
}

export interface WeekBucket {
  label: string;
  startDate: string; // Monday
  endDate: string; // Sunday
  isCurrent: boolean;
}

/** Returns the last 6 weeks (oldest -> current), Monday to Sunday. */
export function getLastSixWeeks(refDateStr = getTodayStr()): WeekBucket[] {
  const ref = parseDateStr(refDateStr);
  const dayOfWeek = ref.getDay(); // 0=Sun, 1=Mon
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const currentMonday = new Date(ref);
  currentMonday.setDate(ref.getDate() + diffToMonday);

  const buckets: WeekBucket[] = [];
  for (let i = 5; i >= 0; i -= 1) {
    const start = new Date(currentMonday);
    start.setDate(currentMonday.getDate() - i * 7);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    const startStr = formatDateStr(start);
    const endStr = formatDateStr(end);
    buckets.push({
      label: `${start.getMonth() + 1}/${start.getDate()}`,
      startDate: startStr,
      endDate: endStr,
      isCurrent: i === 0,
    });
  }
  return buckets;
}

export function getPeriodStartDate(period: WeightPeriod, refDateStr = getTodayStr()): string | null {
  if (period === 'all') return null;
  const d = parseDateStr(refDateStr);
  if (period === '1m') d.setMonth(d.getMonth() - 1);
  if (period === '3m') d.setMonth(d.getMonth() - 3);
  if (period === '1y') d.setFullYear(d.getFullYear() - 1);
  return formatDateStr(d);
}

export function getMonthKey(year: number, monthZeroBased: number): string {
  return `${year}-${pad2(monthZeroBased + 1)}`;
}

export function getPeriodLabel(period: WeightPeriod): string {
  switch (period) {
    case '1m':
      return '1ヶ月';
    case '3m':
      return '3ヶ月';
    case '1y':
      return '1年';
    case 'all':
      return '全期間';
  }
}

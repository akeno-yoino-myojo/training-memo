import React from 'react';
import { AnimalIcon } from './AnimalIcon';
import {
  formatVolume,
  formatVolumeCompact,
  getAnimalEquivalency,
} from '../utils/calculations';

export interface WeeklyVolumeItem {
  label: string;
  volumeKg: number;
  isCurrent: boolean;
}

interface VolumeSummaryCardProps {
  volume7dKg: number;
  volume28dKg: number;
  volumeTotalKg: number;
  weeklyVolumes: WeeklyVolumeItem[];
}

export const VolumeSummaryCard: React.FC<VolumeSummaryCardProps> = ({
  volume7dKg,
  volume28dKg,
  volumeTotalKg,
  weeklyVolumes,
}) => {
  const eq7 = getAnimalEquivalency(volume7dKg);
  const eq28 = getAnimalEquivalency(volume28dKg);
  const eqTotal = getAnimalEquivalency(volumeTotalKg);
  const maxWeekKg = Math.max(1, ...weeklyVolumes.map((w) => w.volumeKg));

  const rows = [
    { label: '7日間', value: volume7dKg, eq: eq7 },
    { label: '28日間', value: volume28dKg, eq: eq28 },
    { label: '総合計', value: volumeTotalKg, eq: eqTotal },
  ];

  return (
    <section className="bg-[#F7F8FA] border border-[#E5E7EB] rounded-xl p-3.5">
      <div className="flex items-center justify-between mb-2.5">
        <h2 className="text-[12px] font-semibold text-[#6B7280] tracking-wide">
          合計負荷量
        </h2>
        <span className="text-[11px] text-[#6B7280]">動物換算</span>
      </div>

      {/* 3 Volume metrics */}
      <div className="grid grid-cols-1 gap-2 mb-3.5">
        {rows.map((row) => (
          <div
            key={row.label}
            className="bg-white border border-[#E5E7EB] rounded-lg px-3 py-2.5 flex items-center justify-between gap-2"
          >
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-[#6B7280]">{row.label}</div>
              <div className="num text-[18px] font-bold text-[#111827] leading-tight mt-0.5">
                {formatVolume(row.value)}
              </div>
            </div>
            <div className="flex items-center gap-1.5 bg-[#F7F8FA] border border-[#E5E7EB] rounded-md px-2 py-1 shrink-0">
              <AnimalIcon animal={row.eq.animal} className="w-4 h-4 text-[#111827]" />
              <span className="num text-[11px] font-medium text-[#111827] whitespace-nowrap">
                {row.eq.label} × {row.eq.count.toFixed(1)}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* 6-week horizontal bar chart */}
      <div className="pt-2.5 border-t border-[#E5E7EB]">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-medium text-[#6B7280]">直近6週間の推移</span>
          <span className="text-[10px] text-[#9CA3AF]">週開始日</span>
        </div>
        <div className="space-y-1.5">
          {weeklyVolumes.map((w) => {
            const pct = w.volumeKg > 0 ? Math.max(4, Math.round((w.volumeKg / maxWeekKg) * 100)) : 0;
            return (
              <div key={w.label} className="flex items-center gap-2">
                <span
                  className={`num w-10 text-[11px] shrink-0 ${
                    w.isCurrent ? 'font-semibold text-[#2563EB]' : 'text-[#6B7280]'
                  }`}
                >
                  {w.label}
                </span>
                <div className="flex-1 h-3 bg-white border border-[#E5E7EB] rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      w.isCurrent ? 'bg-[#2563EB]' : 'bg-[#111827]'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span
                  className={`num w-14 text-right text-[11px] shrink-0 ${
                    w.isCurrent ? 'font-semibold text-[#2563EB]' : 'text-[#6B7280]'
                  }`}
                >
                  {formatVolumeCompact(w.volumeKg)}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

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

  const metrics = [
    { label: '7日間', value: volume7dKg, eq: eq7 },
    { label: '28日間', value: volume28dKg, eq: eq28 },
    { label: '総合計', value: volumeTotalKg, eq: eqTotal },
  ];

  return (
    <section className="card-surface rounded-2xl p-3.5">
      <div className="flex items-center justify-between mb-2.5">
        <h2 className="text-[11px] font-semibold text-[#64748B] tracking-wide">
          合計負荷量
        </h2>
        <span className="text-[10px] text-[#94A3B8]">動物換算</span>
      </div>

      {/* 3-Column Swiss Grid Metrics */}
      <div className="grid grid-cols-3 divide-x divide-[rgba(15,23,42,0.07)] pb-3 border-b border-[rgba(15,23,42,0.07)]">
        {metrics.map((m, idx) => (
          <div
            key={m.label}
            className={`${idx === 0 ? 'pr-2' : idx === 1 ? 'px-2' : 'pl-2'} min-w-0`}
          >
            <div className="text-[10px] font-medium text-[#64748B]">{m.label}</div>
            <div className="num text-[15px] font-bold tracking-tight text-[#111827] leading-tight mt-0.5 truncate">
              {formatVolume(m.value)}
            </div>
            <div className="flex items-center gap-1.5 mt-1.5 text-[#111827]">
              <AnimalIcon animal={m.eq.animal} className="w-6 h-6 text-[#111827] shrink-0" />
              <span className="num text-[12px] font-semibold truncate">
                ×{m.eq.count.toFixed(1)}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* 6-week compact horizontal bar chart */}
      <div className="pt-2.5">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[10px] font-medium text-[#64748B]">直近6週間</span>
          <span className="text-[10px] text-[#94A3B8]">週開始日</span>
        </div>
        <div className="space-y-1.5">
          {weeklyVolumes.map((w) => {
            const pct =
              w.volumeKg > 0 ? Math.max(4, Math.round((w.volumeKg / maxWeekKg) * 100)) : 0;
            return (
              <div key={w.label} className="flex items-center gap-2">
                <span
                  className={`num w-9 text-[10px] shrink-0 ${
                    w.isCurrent ? 'font-semibold text-[#2563EB]' : 'text-[#64748B]'
                  }`}
                >
                  {w.label}
                </span>
                <div className="flex-1 h-2 bg-[#F5F6F8] rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      w.isCurrent ? 'bg-[#2563EB]' : 'bg-[#111827]'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span
                  className={`num w-12 text-right text-[10px] shrink-0 ${
                    w.isCurrent ? 'font-semibold text-[#2563EB]' : 'text-[#64748B]'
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

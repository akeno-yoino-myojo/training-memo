import React, { useMemo, useState } from 'react';
import type { WeightUnit } from '../types/models';
import { calcEstimated1RM, calcRmTable, formatWeight } from '../utils/calculations';

interface RmCalculatorScreenProps {
  defaultUnit: WeightUnit;
}

export const RmCalculatorScreen: React.FC<RmCalculatorScreenProps> = ({ defaultUnit }) => {
  const [unit, setUnit] = useState<WeightUnit>(defaultUnit);
  const [weightStr, setWeightStr] = useState('80');
  const [repsStr, setRepsStr] = useState('10');

  const weight = parseFloat(weightStr);
  const reps = parseInt(repsStr, 10);

  const oneRm = useMemo(() => {
    if (!Number.isFinite(weight) || weight <= 0 || !Number.isFinite(reps) || reps <= 0) {
      return 0;
    }
    return calcEstimated1RM(weight, reps);
  }, [weight, reps]);

  const rows = useMemo(() => {
    if (oneRm <= 0) return [];
    return calcRmTable(weight, reps);
  }, [weight, reps, oneRm]);

  return (
    <div className="space-y-3 pb-8">
      <section className="card-surface rounded-2xl p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[12px] font-semibold text-[#64748B]">入力値（Epley式）</h2>
          <div className="inline-flex bg-[#E8EBEF] rounded-lg p-0.5">
            {(['kg', 'lbs'] as WeightUnit[]).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => setUnit(u)}
                className={`num px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                  unit === u
                    ? 'bg-white text-[#111827] shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                    : 'text-[#64748B]'
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[10px] font-medium text-[#64748B] mb-1">重量</label>
            <div className="relative">
              <input
                type="number"
                inputMode="decimal"
                step="0.5"
                value={weightStr}
                onChange={(e) => setWeightStr(e.target.value)}
                className="num w-full h-10 bg-[#F5F6F8] rounded-lg pl-3 pr-9 text-base font-bold text-[#111827] focus:outline-none focus:bg-white focus:ring-1 focus:ring-[#2563EB]"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-[#64748B]">
                {unit}
              </span>
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-medium text-[#64748B] mb-1">回数</label>
            <div className="relative">
              <input
                type="number"
                inputMode="numeric"
                step="1"
                value={repsStr}
                onChange={(e) => setRepsStr(e.target.value)}
                className="num w-full h-10 bg-[#F5F6F8] rounded-lg pl-3 pr-9 text-base font-bold text-[#111827] focus:outline-none focus:bg-white focus:ring-1 focus:ring-[#2563EB]"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-[#64748B]">
                回
              </span>
            </div>
          </div>
        </div>

        <div className="bg-[#F5F6F8] rounded-xl p-3 text-center">
          <div className="text-[10px] font-semibold tracking-[0.06em] text-[#64748B] uppercase">
            ESTIMATED 1RM
          </div>
          <div className="num text-[32px] font-bold tracking-tight text-[#2563EB] leading-tight mt-0.5">
            {oneRm > 0 ? formatWeight(oneRm) : '—'}
            {oneRm > 0 && (
              <span className="text-[14px] font-medium text-[#64748B] ml-1">{unit}</span>
            )}
          </div>
        </div>
      </section>

      {rows.length > 0 && (
        <section className="card-surface rounded-2xl overflow-hidden">
          <div className="px-3.5 py-2 bg-[#F8F9FB] grid grid-cols-3 text-[10px] font-semibold text-[#64748B] border-b border-[rgba(15,23,42,0.06)]">
            <span>RM</span>
            <span className="text-center">% of 1RM</span>
            <span className="text-right">推定重量</span>
          </div>
          <div className="divide-y divide-[rgba(15,23,42,0.05)] bg-white">
            {rows.map((row) => (
              <div
                key={row.reps}
                className={`px-3.5 py-2 grid grid-cols-3 items-center text-[12px] ${
                  row.reps === reps ? 'bg-[#EFF6FF]' : ''
                }`}
              >
                <span className="num font-bold text-[#111827]">{row.reps}RM</span>
                <span className="num text-center text-[#64748B]">{row.percent}%</span>
                <span className="num text-right font-bold text-[#111827]">
                  {formatWeight(row.weight)} {unit}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

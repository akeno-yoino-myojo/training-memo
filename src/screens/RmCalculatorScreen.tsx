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
    <div className="space-y-3.5 pb-8">
      <section className="bg-[#F7F8FA] border border-[#E5E7EB] rounded-xl p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[13px] font-semibold text-[#6B7280]">入力値（Epley式）</h2>
          <div className="flex bg-white border border-[#E5E7EB] rounded-lg p-0.5">
            {(['kg', 'lbs'] as WeightUnit[]).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => setUnit(u)}
                className={`num px-2.5 py-1 rounded text-[11px] font-semibold ${
                  unit === u ? 'bg-[#111827] text-white' : 'text-[#6B7280]'
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-medium text-[#6B7280] mb-1">重量</label>
            <div className="relative">
              <input
                type="number"
                inputMode="decimal"
                step="0.5"
                value={weightStr}
                onChange={(e) => setWeightStr(e.target.value)}
                className="num w-full h-11 bg-white border border-[#E5E7EB] rounded-lg pl-3 pr-9 text-base font-bold text-[#111827] focus:outline-none focus:border-[#2563EB]"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[12px] text-[#6B7280]">
                {unit}
              </span>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#6B7280] mb-1">回数</label>
            <div className="relative">
              <input
                type="number"
                inputMode="numeric"
                step="1"
                value={repsStr}
                onChange={(e) => setRepsStr(e.target.value)}
                className="num w-full h-11 bg-white border border-[#E5E7EB] rounded-lg pl-3 pr-9 text-base font-bold text-[#111827] focus:outline-none focus:border-[#2563EB]"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[12px] text-[#6B7280]">
                回
              </span>
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#E5E7EB] rounded-lg p-3.5 text-center">
          <div className="text-[11px] font-medium text-[#6B7280]">推定 1RM</div>
          <div className="num text-[32px] font-bold text-[#2563EB] leading-tight mt-0.5">
            {oneRm > 0 ? formatWeight(oneRm) : '—'}
            {oneRm > 0 && (
              <span className="text-[14px] font-medium text-[#6B7280] ml-1">{unit}</span>
            )}
          </div>
        </div>
      </section>

      {rows.length > 0 && (
        <section className="bg-[#F7F8FA] border border-[#E5E7EB] rounded-xl overflow-hidden">
          <div className="px-3.5 py-2 grid grid-cols-3 text-[11px] font-semibold text-[#6B7280] border-b border-[#E5E7EB]">
            <span>RM</span>
            <span className="text-center">% of 1RM</span>
            <span className="text-right">推定重量</span>
          </div>
          <div className="divide-y divide-[#E5E7EB] bg-white">
            {rows.map((row) => (
              <div
                key={row.reps}
                className={`px-3.5 py-2.5 grid grid-cols-3 items-center text-[13px] ${
                  row.reps === reps ? 'bg-[#EFF6FF]' : ''
                }`}
              >
                <span className="num font-bold text-[#111827]">{row.reps}RM</span>
                <span className="num text-center text-[#6B7280]">{row.percent}%</span>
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

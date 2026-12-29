import React, { useEffect, useState } from 'react';
import { Check, Scale } from 'lucide-react';
import type { BodyWeightRecord } from '../types/models';
import { saveBodyWeight } from '../db/database';
import { formatShortDate, getTodayStr } from '../utils/date';

interface QuickWeightCardProps {
  records: BodyWeightRecord[]; // sorted ascending by date
}

export const QuickWeightCard: React.FC<QuickWeightCardProps> = ({ records }) => {
  const today = getTodayStr();
  const todayRecord = records.find((r) => r.date === today);
  const latest = records.length > 0 ? records[records.length - 1] : null;
  const previous = records.length > 1 ? records[records.length - 2] : null;
  const delta = latest && previous ? latest.weightKg - previous.weightKg : null;

  const [inputValue, setInputValue] = useState(todayRecord ? String(todayRecord.weightKg) : '');
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    setInputValue(todayRecord ? String(todayRecord.weightKg) : '');
  }, [todayRecord?.weightKg]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(inputValue);
    if (!Number.isFinite(num) || num <= 0 || num > 350) return;
    await saveBodyWeight(today, num, todayRecord?.memo ?? '');
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 1800);
  };

  return (
    <section className="card-surface rounded-2xl p-3.5">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <Scale className="w-3.5 h-3.5 text-[#111827]" strokeWidth={1.75} />
          <h2 className="text-[11px] font-semibold text-[#64748B]">今日の体重</h2>
        </div>
        {latest ? (
          <div className="flex items-center gap-2 text-[11px]">
            <span className="num font-semibold text-[#111827]">
              {latest.weightKg.toFixed(1)} kg
              <span className="text-[#94A3B8] font-normal ml-1">
                {formatShortDate(latest.date)}
              </span>
            </span>
            {delta !== null && (
              <span
                className={`num font-semibold ${
                  delta < 0 ? 'text-[#2563EB]' : delta > 0 ? 'text-[#111827]' : 'text-[#64748B]'
                }`}
              >
                {delta > 0 ? `+${delta.toFixed(1)}` : delta.toFixed(1)}
              </span>
            )}
          </div>
        ) : (
          <span className="text-[11px] text-[#94A3B8]">未記録</span>
        )}
      </div>

      <form onSubmit={handleSave} className="flex items-center gap-2">
        <div className="relative flex-1">
          <input
            type="number"
            inputMode="decimal"
            step="0.1"
            min="20"
            max="300"
            placeholder={latest ? String(latest.weightKg.toFixed(1)) : '65.0'}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            className="num w-full h-9 bg-[#F5F6F8] border border-[rgba(15,23,42,0.07)] rounded-lg pl-3 pr-8 text-base font-semibold tracking-tight text-[#111827] placeholder:text-[#94A3B8] focus:outline-none focus:bg-white focus:border-[#2563EB] transition-colors"
          />
          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-medium text-[#64748B]">
            kg
          </span>
        </div>
        <button
          type="submit"
          className={`h-9 px-3.5 rounded-lg text-[12px] font-semibold flex items-center justify-center gap-1 transition-all active:scale-[0.97] shrink-0 ${
            savedToast
              ? 'bg-[#2563EB] text-white'
              : 'bg-[#111827] text-white active:bg-[#1F2937]'
          }`}
        >
          {savedToast ? (
            <>
              <Check className="w-3.5 h-3.5" strokeWidth={2} />
              保存
            </>
          ) : (
            '記録'
          )}
        </button>
      </form>
    </section>
  );
};

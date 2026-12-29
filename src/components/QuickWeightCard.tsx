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
    <section className="bg-[#F7F8FA] border border-[#E5E7EB] rounded-xl p-3.5">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <Scale className="w-4 h-4 text-[#111827]" />
          <h2 className="text-[12px] font-semibold text-[#6B7280]">今日の体重</h2>
        </div>
        {latest ? (
          <div className="flex items-center gap-2 text-[11px]">
            <span className="num font-semibold text-[#111827]">
              最新 {latest.weightKg.toFixed(1)} kg
              <span className="text-[#6B7280] font-normal ml-1">
                ({formatShortDate(latest.date)})
              </span>
            </span>
            {delta !== null && (
              <span
                className={`num font-semibold ${
                  delta < 0 ? 'text-[#2563EB]' : delta > 0 ? 'text-[#111827]' : 'text-[#6B7280]'
                }`}
              >
                {delta > 0 ? `+${delta.toFixed(1)}` : delta.toFixed(1)} kg
              </span>
            )}
          </div>
        ) : (
          <span className="text-[11px] text-[#9CA3AF]">未記録</span>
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
            className="num w-full h-10 bg-white border border-[#E5E7EB] rounded-lg pl-3 pr-9 text-base font-semibold text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#2563EB]"
          />
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[12px] font-medium text-[#6B7280]">
            kg
          </span>
        </div>
        <button
          type="submit"
          className={`h-10 px-4 rounded-lg text-[13px] font-semibold flex items-center justify-center gap-1 transition-colors shrink-0 ${
            savedToast
              ? 'bg-[#2563EB] text-white'
              : 'bg-[#111827] text-white active:bg-[#374151]'
          }`}
        >
          {savedToast ? (
            <>
              <Check className="w-4 h-4" />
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

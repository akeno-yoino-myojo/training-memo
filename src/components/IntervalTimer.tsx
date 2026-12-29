import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Timer } from 'lucide-react';

interface IntervalTimerProps {
  defaultSeconds: number;
}

const PRESETS = [60, 90, 120, 180];

function playBeep() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 500);
  } catch {
    // Ignore audio errors on locked iOS sessions
  }
}

export const IntervalTimer: React.FC<IntervalTimerProps> = ({ defaultSeconds }) => {
  const safeDefault = Number.isFinite(defaultSeconds) && defaultSeconds > 0 ? defaultSeconds : 90;
  const [targetSeconds, setTargetSeconds] = useState(safeDefault);
  const [remaining, setRemaining] = useState(safeDefault);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const endTimeRef = useRef<number | null>(null);

  useEffect(() => {
    if (!running) return;
    const interval = window.setInterval(() => {
      if (endTimeRef.current === null) return;
      const diff = Math.ceil((endTimeRef.current - Date.now()) / 1000);
      if (diff <= 0) {
        setRemaining(0);
        setRunning(false);
        setFinished(true);
        endTimeRef.current = null;
        playBeep();
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate([120, 60, 120]);
        }
      } else {
        setRemaining(diff);
      }
    }, 200);
    return () => window.clearInterval(interval);
  }, [running]);

  const handleToggle = () => {
    if (running) {
      setRunning(false);
      endTimeRef.current = null;
    } else {
      const startFrom = remaining > 0 ? remaining : targetSeconds;
      setRemaining(startFrom);
      setFinished(false);
      endTimeRef.current = Date.now() + startFrom * 1000;
      setRunning(true);
    }
  };

  const handleReset = () => {
    setRunning(false);
    setFinished(false);
    endTimeRef.current = null;
    setRemaining(targetSeconds);
  };

  const handleSelectPreset = (sec: number) => {
    setTargetSeconds(sec);
    setRemaining(sec);
    setRunning(false);
    setFinished(false);
    endTimeRef.current = null;
  };

  const handleCustomChange = (raw: string) => {
    const val = parseInt(raw, 10);
    if (!Number.isFinite(val) || val < 1) {
      setTargetSeconds(0);
      return;
    }
    const clamped = Math.min(999, val);
    setTargetSeconds(clamped);
    if (!running) {
      setRemaining(clamped);
      setFinished(false);
    }
  };

  const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
  const ss = String(remaining % 60).padStart(2, '0');
  const progress =
    targetSeconds > 0 ? Math.min(100, Math.max(0, ((targetSeconds - remaining) / targetSeconds) * 100)) : 0;

  return (
    <section className="bg-[#F7F8FA] border border-[#E5E7EB] rounded-xl p-3">
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-1.5">
          <Timer className="w-4 h-4 text-[#111827]" />
          <span className="text-[12px] font-semibold text-[#6B7280]">インターバル</span>
        </div>

        <div className="flex items-center gap-1">
          {PRESETS.map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => handleSelectPreset(sec)}
              className={`num px-2 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                targetSeconds === sec
                  ? 'bg-[#111827] text-white'
                  : 'bg-white border border-[#E5E7EB] text-[#6B7280]'
              }`}
            >
              {sec}s
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <div
          className={`num text-[28px] font-bold tracking-tight leading-none min-w-[82px] ${
            finished ? 'text-[#2563EB]' : running ? 'text-[#2563EB]' : 'text-[#111827]'
          }`}
        >
          {mm}:{ss}
        </div>

        <div className="w-16 relative shrink-0">
          <input
            type="number"
            inputMode="numeric"
            min="1"
            max="999"
            aria-label="タイマー秒数"
            value={targetSeconds || ''}
            onChange={(e) => handleCustomChange(e.target.value)}
            className="num w-full h-9 bg-white border border-[#E5E7EB] rounded-lg px-2 pr-5 text-base font-medium text-[#111827] text-right focus:outline-none focus:border-[#2563EB]"
          />
          <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[11px] text-[#6B7280]">
            秒
          </span>
        </div>

        <button
          type="button"
          onClick={handleToggle}
          disabled={targetSeconds <= 0}
          className={`flex-1 h-9 rounded-lg text-[12px] font-semibold flex items-center justify-center gap-1 transition-colors disabled:opacity-40 ${
            running
              ? 'bg-[#2563EB] text-white'
              : 'bg-[#111827] text-white active:bg-[#374151]'
          }`}
        >
          {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          {running ? 'STOP' : 'START'}
        </button>

        <button
          type="button"
          onClick={handleReset}
          aria-label="リセット"
          className="w-9 h-9 bg-white border border-[#E5E7EB] rounded-lg flex items-center justify-center text-[#6B7280] active:bg-[#E5E7EB]/60 shrink-0"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>

      {/* Progress bar */}
      <div className="mt-2.5 h-1.5 bg-white border border-[#E5E7EB] rounded-full overflow-hidden">
        <div
          className={`h-full transition-all duration-200 ${
            finished ? 'bg-[#2563EB]' : running ? 'bg-[#2563EB]' : 'bg-[#111827]'
          }`}
          style={{ width: `${progress}%` }}
        />
      </div>
    </section>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Timer } from 'lucide-react';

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

export interface IntervalTimerState {
  targetSeconds: number;
  remaining: number;
  running: boolean;
  finished: boolean;
  formatted: string;
  progress: number;
  toggle: () => void;
  reset: () => void;
  selectPreset: (sec: number) => void;
  setCustomSeconds: (raw: string) => void;
}

export function useIntervalTimer(defaultSeconds: number): IntervalTimerState {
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

  const toggle = () => {
    if (running) {
      setRunning(false);
      endTimeRef.current = null;
    } else {
      const startFrom = remaining > 0 ? remaining : targetSeconds;
      if (startFrom <= 0) return;
      setRemaining(startFrom);
      setFinished(false);
      endTimeRef.current = Date.now() + startFrom * 1000;
      setRunning(true);
    }
  };

  const reset = () => {
    setRunning(false);
    setFinished(false);
    endTimeRef.current = null;
    setRemaining(targetSeconds);
  };

  const selectPreset = (sec: number) => {
    setTargetSeconds(sec);
    setRemaining(sec);
    setRunning(false);
    setFinished(false);
    endTimeRef.current = null;
  };

  const setCustomSeconds = (raw: string) => {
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
    targetSeconds > 0
      ? Math.min(100, Math.max(0, ((targetSeconds - remaining) / targetSeconds) * 100))
      : 0;

  return {
    targetSeconds,
    remaining,
    running,
    finished,
    formatted: `${mm}:${ss}`,
    progress,
    toggle,
    reset,
    selectPreset,
    setCustomSeconds,
  };
}

interface TimerPillProps {
  timer: IntervalTimerState;
  expanded: boolean;
  onToggleExpand: () => void;
}

export const TimerPill: React.FC<TimerPillProps> = ({
  timer,
  expanded,
  onToggleExpand,
}) => {
  const showTime = timer.running || timer.finished || (timer.remaining < timer.targetSeconds && timer.remaining > 0);
  return (
    <button
      type="button"
      onClick={onToggleExpand}
      aria-expanded={expanded}
      aria-label="インターバルタイマー"
      className={`relative overflow-hidden h-8 px-2.5 rounded-full text-[12px] font-semibold flex items-center gap-1.5 shrink-0 transition-all active:scale-[0.96] border ${
        timer.running || timer.finished
          ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#2563EB]'
          : expanded
            ? 'bg-[#111827] border-[#111827] text-white'
            : 'bg-white border-[rgba(15,23,42,0.09)] text-[#111827] shadow-[0_1px_2px_rgba(15,23,42,0.04)]'
      }`}
    >
      <Timer className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
      <span className="num tracking-tight">{showTime ? timer.formatted : 'Timer'}</span>
      {(timer.running || (showTime && !expanded)) && (
        <span
          className="absolute bottom-0 left-0 h-[2px] bg-[#2563EB] transition-all duration-200"
          style={{ width: `${timer.progress}%` }}
        />
      )}
    </button>
  );
};

interface TimerPanelProps {
  timer: IntervalTimerState;
  expanded: boolean;
}

export const TimerPanel: React.FC<TimerPanelProps> = ({ timer, expanded }) => {
  return (
    <div
      className="collapse-grid"
      style={{
        gridTemplateRows: expanded ? '1fr' : '0fr',
        opacity: expanded ? 1 : 0,
      }}
      aria-hidden={!expanded}
    >
      <div>
        <div className="pt-2">
          <section className="card-surface rounded-2xl p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                {PRESETS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    tabIndex={expanded ? 0 : -1}
                    onClick={() => timer.selectPreset(sec)}
                    className={`num px-2 py-1 rounded-md text-[11px] font-semibold transition-all active:scale-[0.95] ${
                      timer.targetSeconds === sec
                        ? 'bg-[#111827] text-white'
                        : 'bg-[#F5F6F8] text-[#64748B]'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
              <div className="w-16 relative shrink-0">
                <input
                  type="number"
                  inputMode="numeric"
                  tabIndex={expanded ? 0 : -1}
                  min="1"
                  max="999"
                  aria-label="タイマー秒数"
                  value={timer.targetSeconds || ''}
                  onChange={(e) => timer.setCustomSeconds(e.target.value)}
                  className="num w-full h-7 bg-[#F5F6F8] rounded-md px-2 pr-4 text-[13px] font-semibold text-[#111827] text-right focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
                />
                <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-[#64748B]">
                  秒
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div
                className={`num text-[24px] font-bold tracking-tight leading-none min-w-[74px] ${
                  timer.running || timer.finished ? 'text-[#2563EB]' : 'text-[#111827]'
                }`}
              >
                {timer.formatted}
              </div>

              <button
                type="button"
                tabIndex={expanded ? 0 : -1}
                onClick={timer.toggle}
                disabled={timer.targetSeconds <= 0}
                className={`flex-1 h-8 rounded-lg text-[12px] font-semibold flex items-center justify-center gap-1 transition-all active:scale-[0.97] disabled:opacity-40 ${
                  timer.running
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-[#111827] text-white'
                }`}
              >
                {timer.running ? (
                  <Pause className="w-3.5 h-3.5" strokeWidth={2} />
                ) : (
                  <Play className="w-3.5 h-3.5" strokeWidth={2} />
                )}
                {timer.running ? 'STOP' : 'START'}
              </button>

              <button
                type="button"
                tabIndex={expanded ? 0 : -1}
                onClick={timer.reset}
                aria-label="リセット"
                className="w-8 h-8 bg-[#F5F6F8] rounded-lg flex items-center justify-center text-[#64748B] active:scale-[0.95] shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </div>

            <div className="h-1 bg-[#F5F6F8] rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-200 ${
                  timer.running || timer.finished ? 'bg-[#2563EB]' : 'bg-[#111827]'
                }`}
                style={{ width: `${timer.progress}%` }}
              />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

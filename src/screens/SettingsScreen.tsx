import React, { useRef, useState } from 'react';
import {
  Check,
  Download,
  HardDrive,
  RefreshCw,
  RotateCcw,
  Upload,
} from 'lucide-react';
import type { WeightUnit } from '../types/models';
import { resetPresets, setSetting } from '../db/database';
import {
  exportBackupJson,
  importBackupData,
  parseBackupJson,
} from '../utils/backup';

interface SettingsScreenProps {
  defaultUnit: WeightUnit;
  defaultTimerSeconds: number;
  workoutCount: number;
  bodyWeightCount: number;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  defaultUnit,
  defaultTimerSeconds,
  workoutCount,
  bodyWeightCount,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [timerInput, setTimerInput] = useState(String(defaultTimerSeconds));
  const [reloading, setReloading] = useState(false);

  const showStatus = (msg: string) => {
    setErrorMessage(null);
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 3500);
  };

  const showError = (msg: string) => {
    setStatusMessage(null);
    setErrorMessage(msg);
  };

  const handleUnitChange = async (unit: WeightUnit) => {
    await setSetting('defaultUnit', unit);
    showStatus(`デフォルト単位を ${unit} に変更しました。`);
  };

  const handleTimerSave = async () => {
    const val = parseInt(timerInput, 10);
    if (!Number.isFinite(val) || val < 5 || val > 999) {
      showError('5〜999秒の範囲で入力してください。');
      return;
    }
    await setSetting('defaultTimerSeconds', String(val));
    showStatus(`デフォルトタイマーを ${val} 秒に変更しました。`);
  };

  const handleExport = async () => {
    try {
      const result = await exportBackupJson();
      showStatus(
        result === 'shared'
          ? '共有シートを開きました。「ファイルに保存」→ Google Drive を選択できます。'
          : 'バックアップJSONをダウンロードしました。',
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      showError('エクスポートに失敗しました。');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const summary = parseBackupJson(text);
      const ok = window.confirm(
        `以下のバックアップを読み込みますか？\n現在の端末データは上書きされます。\n\n` +
          `・種目履歴: ${summary.workoutEntriesCount}件\n` +
          `・体重記録: ${summary.bodyWeightsCount}件\n` +
          `・部位 / 種目: ${summary.bodyPartsCount} / ${summary.exercisesCount}件\n` +
          `・書き出し日時: ${summary.exportedAt.slice(0, 10)}`,
      );
      if (!ok) return;
      await importBackupData(summary.data);
      showStatus('バックアップデータを復元しました。');
    } catch (err) {
      showError(err instanceof Error ? err.message : 'インポートに失敗しました。');
    }
  };

  const handleResetPresets = async () => {
    const ok = window.confirm(
      '初期の部位・種目プリセットを復元しますか？\n※カスタム追加した種目や、過去のトレーニング履歴は削除されません。',
    );
    if (!ok) return;
    await resetPresets();
    showStatus('初期種目プリセットを復元しました。');
  };

  const handleCheckAndReload = async () => {
    if (reloading) return;
    setReloading(true);
    try {
      if (typeof navigator !== 'undefined' && navigator.onLine) {
        if ('serviceWorker' in navigator) {
          const regs = await navigator.serviceWorker.getRegistrations();
          for (const reg of regs) {
            try {
              await reg.update();
              if (reg.waiting) {
                reg.waiting.postMessage({ type: 'SKIP_WAITING' });
              }
            } catch {
              // Ignore individual registration update errors
            }
          }
        }
        if (typeof caches !== 'undefined') {
          const keys = await caches.keys();
          await Promise.all(keys.map((key) => caches.delete(key)));
        }
        setTimeout(() => {
          window.location.reload();
        }, 250);
      } else {
        showStatus('オフラインのため、現在のキャッシュのまま再読み込みします。');
        setTimeout(() => {
          window.location.reload();
        }, 400);
      }
    } catch {
      window.location.reload();
    }
  };

  return (
    <div className="space-y-3 pb-8">
      {statusMessage && (
        <div className="bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E3A8A] rounded-xl px-3.5 py-2.5 text-[12px] font-medium flex items-start gap-2">
          <Check className="w-4 h-4 shrink-0 mt-0.5 text-[#2563EB]" strokeWidth={2} />
          <span>{statusMessage}</span>
        </div>
      )}
      {errorMessage && (
        <div className="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] rounded-xl px-3.5 py-2.5 text-[12px] font-medium">
          {errorMessage}
        </div>
      )}

      {/* General Settings */}
      <section className="card-surface rounded-2xl p-3.5 space-y-3">
        <h2 className="text-[11px] font-semibold text-[#64748B]">基本設定</h2>

        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-[13px] font-semibold text-[#111827]">デフォルト単位</div>
            <div className="text-[11px] text-[#64748B]">新規種目入力時の重量単位</div>
          </div>
          <div className="inline-flex bg-[#E8EBEF] rounded-lg p-0.5 shrink-0">
            {(['kg', 'lbs'] as WeightUnit[]).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => handleUnitChange(u)}
                className={`num px-3 py-1 rounded-md text-[12px] font-semibold transition-all ${
                  defaultUnit === u
                    ? 'bg-white text-[#111827] shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                    : 'text-[#64748B]'
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        </div>

        <div className="border-t border-[rgba(15,23,42,0.06)] pt-3 flex items-center justify-between gap-3">
          <div>
            <div className="text-[13px] font-semibold text-[#111827]">標準タイマー秒数</div>
            <div className="text-[11px] text-[#64748B]">インターバル初期値</div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <input
              type="number"
              inputMode="numeric"
              min="5"
              max="999"
              value={timerInput}
              onChange={(e) => setTimerInput(e.target.value)}
              className="num w-18 h-9 bg-[#F5F6F8] rounded-lg px-2 text-base font-semibold text-right text-[#111827] focus:outline-none focus:bg-white focus:ring-1 focus:ring-[#2563EB]"
            />
            <span className="text-[11px] text-[#64748B]">秒</span>
            <button
              type="button"
              onClick={handleTimerSave}
              className="h-9 px-3 bg-[#111827] text-white rounded-lg text-[12px] font-semibold active:scale-[0.96]"
            >
              保存
            </button>
          </div>
        </div>
      </section>

      {/* App Update & Reload */}
      <section className="card-surface rounded-2xl p-3.5 space-y-2.5">
        <h2 className="text-[11px] font-semibold text-[#64748B]">アプリ更新・リロード</h2>
        <p className="text-[11px] text-[#64748B] leading-relaxed">
          ホーム画面起動時に最新デザインへ更新します。保存済みの記録データ（IndexedDB）は消えません。
        </p>
        <button
          type="button"
          disabled={reloading}
          onClick={handleCheckAndReload}
          className="w-full h-10 bg-[#F5F6F8] rounded-xl text-[13px] font-semibold text-[#111827] flex items-center justify-center gap-1.5 active:scale-[0.98] disabled:opacity-60 transition-all"
        >
          <RefreshCw
            className={`w-4 h-4 ${reloading ? 'animate-spin' : ''}`}
            strokeWidth={1.75}
          />
          {reloading ? '更新を確認中...' : '最新バージョンを確認して再読み込み'}
        </button>
      </section>

      {/* Data Backup */}
      <section className="card-surface rounded-2xl p-3.5 space-y-2.5">
        <div className="flex items-center gap-1.5">
          <HardDrive className="w-4 h-4 text-[#111827]" strokeWidth={1.75} />
          <h2 className="text-[13px] font-bold tracking-tight text-[#111827]">
            データバックアップ（Google Drive対応）
          </h2>
        </div>

        <div className="bg-[#F5F6F8] rounded-xl px-3 py-2 flex items-center justify-between text-[12px]">
          <span className="text-[#64748B]">現在の保存データ</span>
          <span className="num font-semibold text-[#111827]">
            記録 {workoutCount}件 / 体重 {bodyWeightCount}件
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="w-full h-10 bg-[#111827] text-white rounded-xl text-[13px] font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all"
          >
            <Download className="w-4 h-4" strokeWidth={1.75} />
            JSONエクスポート（書き出し）
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full h-10 bg-[#F5F6F8] text-[#111827] rounded-xl text-[13px] font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all"
          >
            <Upload className="w-4 h-4" strokeWidth={1.75} />
            JSONインポート（復元）
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={handleFileChange}
          />
        </div>

        <div className="bg-[#F5F6F8] rounded-xl p-3 text-[11px] text-[#64748B] leading-relaxed">
          <div className="font-semibold text-[#111827] mb-1">
            iPhoneでのGoogle Drive保存・復元手順
          </div>
          <p>
            1. 「JSONエクスポート」を押すと共有シートが開きます。「ファイルに保存」を選び、Google Driveフォルダを指定してください。
          </p>
          <p className="mt-1">
            2. 復元時は「JSONインポート」から「ファイル」アプリ内のGoogle DriveフォルダにあるバックアップJSONを選択してください。
          </p>
        </div>
      </section>

      {/* Preset Reset */}
      <section className="card-surface rounded-2xl p-3.5 space-y-2.5">
        <h2 className="text-[11px] font-semibold text-[#64748B]">種目プリセット</h2>
        <p className="text-[11px] text-[#64748B] leading-relaxed">
          削除・非表示にした初期部位や初期種目を元に戻します。過去のトレーニング履歴データは保護されます。
        </p>
        <button
          type="button"
          onClick={handleResetPresets}
          className="w-full h-10 bg-[#F5F6F8] rounded-xl text-[12px] font-semibold text-[#111827] flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all"
        >
          <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
          初期種目プリセットを復元する
        </button>
      </section>

      <div className="text-center text-[10px] font-medium text-[#94A3B8] pt-1">
        Training MEMO · 完全オフライン保存（IndexedDB）
      </div>
    </div>
  );
};

import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { BarChart3, ChevronLeft, Home, Settings } from 'lucide-react';
import { registerSW } from 'virtual:pwa-register';
import { db, ensureInitialized, parseUnit } from './db/database';
import type { ActiveTab, ShareState, SubView, WorkoutEntry } from './types/models';
import { GorillaIcon } from './components/GorillaIcon';
import { ShareModal } from './components/ShareModal';
import { HomeScreen } from './screens/HomeScreen';
import { SelectExerciseScreen } from './screens/SelectExerciseScreen';
import { DaySummaryScreen } from './screens/DaySummaryScreen';
import { ExerciseLogScreen } from './screens/ExerciseLogScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { RmCalculatorScreen } from './screens/RmCalculatorScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { getTodayStr, shiftMonth } from './utils/date';

export default function App() {
  const [ready, setReady] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [subViewStack, setSubViewStack] = useState<Array<NonNullable<SubView>>>([]);
  const [shareState, setShareState] = useState<ShareState>(null);

  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState(getTodayStr());

  useEffect(() => {
    ensureInitialized().then(() => setReady(true));
    try {
      registerSW({ immediate: true });
    } catch {
      // Ignore SW registration errors in unsupported dev contexts
    }
  }, []);

  const bodyParts = useLiveQuery(() => db.bodyParts.orderBy('sortOrder').toArray(), [], []);
  const exercises = useLiveQuery(() => db.exercises.toArray(), [], []);
  const workoutEntries = useLiveQuery(() => db.workoutEntries.toArray(), [], []);
  const bodyWeights = useLiveQuery(() => db.bodyWeights.orderBy('date').toArray(), [], []);
  const settings = useLiveQuery(() => db.settings.toArray(), [], []);

  const defaultUnit = parseUnit(settings.find((s) => s.key === 'defaultUnit')?.value);
  const defaultTimerSeconds = (() => {
    const raw = parseInt(settings.find((s) => s.key === 'defaultTimerSeconds')?.value ?? '90', 10);
    return Number.isFinite(raw) && raw > 0 ? raw : 90;
  })();

  const currentSubView: SubView =
    subViewStack.length > 0 ? subViewStack[subViewStack.length - 1] : null;

  const pushSubView = (view: NonNullable<SubView>) => {
    setSubViewStack((prev) => [...prev, view]);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const popSubView = () => {
    setSubViewStack((prev) => prev.slice(0, -1));
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleChangeMonth = (delta: number) => {
    const next = shiftMonth(calYear, calMonth, delta);
    setCalYear(next.year);
    setCalMonth(next.month);
  };

  const handleSelectDate = (dateStr: string) => {
    setSelectedDate(dateStr);
    const [y, m] = dateStr.split('-').map(Number);
    if (y && m) {
      setCalYear(y);
      setCalMonth(m - 1);
    }
  };

  const handleEditEntry = (entry: WorkoutEntry) => {
    pushSubView({
      type: 'exercise-log',
      date: entry.date,
      exerciseId: entry.exerciseId,
      entryId: entry.id,
    });
  };

  const handleAddWorkout = (dateStr: string) => {
    setSelectedDate(dateStr);
    pushSubView({ type: 'select-exercise', date: dateStr });
  };

  const getHeaderTitle = (): string => {
    if (!currentSubView) {
      return activeTab === 'home' ? 'Training MEMO' : '履歴・分析';
    }
    switch (currentSubView.type) {
      case 'select-exercise':
        return '部位・種目を選択';
      case 'day-summary':
        return 'トレーニング詳細';
      case 'exercise-log':
        return '種目を記録';
      case 'rm-calc':
        return 'RM計算ツール';
      case 'settings':
        return '設定';
    }
  };

  if (!ready) {
    return (
      <div className="min-h-[100dvh] bg-white flex flex-col items-center justify-center gap-3">
        <GorillaIcon className="w-16 h-16" showBg />
        <p className="text-[13px] font-semibold text-[#6B7280]">読み込み中...</p>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-[#FFFFFF] flex justify-center">
      <div className="w-full max-w-[430px] min-h-[100dvh] flex flex-col bg-white relative">
        {/* Top Header */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-[#E5E7EB] safe-top">
          <div className="h-14 px-4 flex items-center justify-between gap-2">
            {currentSubView ? (
              <button
                type="button"
                onClick={popSubView}
                aria-label="戻る"
                className="w-9 h-9 -ml-1.5 rounded-lg flex items-center justify-center text-[#111827] active:bg-[#F7F8FA] shrink-0"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            ) : (
              <div className="flex items-center gap-2 shrink-0">
                <GorillaIcon className="w-7 h-7" showBg={false} />
              </div>
            )}

            <h1
              className={`text-[16px] font-bold tracking-tight text-[#111827] truncate flex-1 ${
                currentSubView ? 'text-center' : 'text-left'
              }`}
            >
              {getHeaderTitle()}
            </h1>

            {!currentSubView ? (
              <button
                type="button"
                onClick={() => pushSubView({ type: 'settings' })}
                aria-label="設定"
                className="w-9 h-9 -mr-1.5 rounded-lg flex items-center justify-center text-[#111827] active:bg-[#F7F8FA] shrink-0"
              >
                <Settings className="w-5 h-5" />
              </button>
            ) : (
              <div className="w-9 shrink-0" />
            )}
          </div>
        </header>

        {/* Main Content */}
        <main className={`flex-1 px-4 pt-3.5 ${currentSubView ? 'pb-4' : 'pb-24'}`}>
          {!currentSubView && activeTab === 'home' && (
            <HomeScreen
              year={calYear}
              month={calMonth}
              onChangeMonth={handleChangeMonth}
              selectedDate={selectedDate}
              onSelectDate={handleSelectDate}
              entries={workoutEntries}
              bodyWeights={bodyWeights}
              onAddWorkout={handleAddWorkout}
              onOpenDaySummary={(dateStr) => pushSubView({ type: 'day-summary', date: dateStr })}
              onEditEntry={handleEditEntry}
              onOpenShare={(s) => setShareState(s)}
              onOpenRmCalc={() => pushSubView({ type: 'rm-calc' })}
            />
          )}

          {!currentSubView && activeTab === 'history' && (
            <HistoryScreen
              year={calYear}
              month={calMonth}
              onChangeMonth={handleChangeMonth}
              selectedDate={selectedDate}
              onSelectDate={handleSelectDate}
              bodyParts={bodyParts}
              exercises={exercises}
              entries={workoutEntries}
              bodyWeights={bodyWeights}
              onEditEntry={handleEditEntry}
              onAddWorkout={handleAddWorkout}
              onShareWeight={(period) => setShareState({ mode: 'weight', period })}
            />
          )}

          {currentSubView?.type === 'select-exercise' && (
            <SelectExerciseScreen
              date={currentSubView.date}
              bodyParts={bodyParts}
              exercises={exercises}
              entries={workoutEntries}
              onSelectExercise={(exercise) => {
                pushSubView({
                  type: 'exercise-log',
                  date: currentSubView.date,
                  exerciseId: exercise.id,
                });
              }}
            />
          )}

          {currentSubView?.type === 'day-summary' && (
            <DaySummaryScreen
              date={currentSubView.date}
              entries={workoutEntries}
              onAddExercise={() =>
                pushSubView({ type: 'select-exercise', date: currentSubView.date })
              }
              onEditEntry={handleEditEntry}
              onOpenShare={() => setShareState({ mode: 'daily', date: currentSubView.date })}
            />
          )}

          {currentSubView?.type === 'exercise-log' && (
            <ExerciseLogScreen
              date={currentSubView.date}
              exerciseId={currentSubView.exerciseId}
              entryId={currentSubView.entryId}
              exercises={exercises}
              bodyParts={bodyParts}
              entries={workoutEntries}
              defaultUnit={defaultUnit}
              defaultTimerSeconds={defaultTimerSeconds}
              onSaved={() => {
                setSubViewStack((prev) => {
                  // Replace exercise-log/select-exercise flow cleanly with day-summary
                  const last = prev[prev.length - 1];
                  const date = last && 'date' in last ? last.date : selectedDate;
                  const withoutCurrent = prev.slice(0, -1);
                  const prevTop = withoutCurrent[withoutCurrent.length - 1];
                  if (prevTop?.type === 'select-exercise') {
                    return [...withoutCurrent.slice(0, -1), { type: 'day-summary', date }];
                  }
                  if (prevTop?.type === 'day-summary') {
                    return withoutCurrent;
                  }
                  return withoutCurrent;
                });
              }}
            />
          )}

          {currentSubView?.type === 'rm-calc' && (
            <RmCalculatorScreen defaultUnit={defaultUnit} />
          )}

          {currentSubView?.type === 'settings' && (
            <SettingsScreen
              defaultUnit={defaultUnit}
              defaultTimerSeconds={defaultTimerSeconds}
              workoutCount={workoutEntries.length}
              bodyWeightCount={bodyWeights.length}
            />
          )}
        </main>

        {/* Bottom 2-Tab Navigation (Home / History) */}
        {!currentSubView && (
          <nav
            className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] bg-white/95 backdrop-blur border-t border-[#E5E7EB] z-20"
            style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
          >
            <div className="grid grid-cols-2 h-14">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('home');
                  window.scrollTo({ top: 0, behavior: 'auto' });
                }}
                className={`flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  activeTab === 'home' ? 'text-[#111827]' : 'text-[#9CA3AF]'
                }`}
              >
                <Home className="w-5 h-5" strokeWidth={activeTab === 'home' ? 2.4 : 1.8} />
                <span className="text-[11px] font-semibold">ホーム</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('history');
                  window.scrollTo({ top: 0, behavior: 'auto' });
                }}
                className={`flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  activeTab === 'history' ? 'text-[#111827]' : 'text-[#9CA3AF]'
                }`}
              >
                <BarChart3
                  className="w-5 h-5"
                  strokeWidth={activeTab === 'history' ? 2.4 : 1.8}
                />
                <span className="text-[11px] font-semibold">履歴・分析</span>
              </button>
            </div>
          </nav>
        )}

        {/* Share Image Preview Modal */}
        {shareState && (
          <ShareModal
            shareState={shareState}
            entries={workoutEntries}
            bodyWeights={bodyWeights}
            onClose={() => setShareState(null)}
          />
        )}
      </div>
    </div>
  );
}

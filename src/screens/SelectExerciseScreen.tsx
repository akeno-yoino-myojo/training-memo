import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronRight,
  Pencil,
  Plus,
  Search,
  Settings2,
  Trash2,
  X,
} from 'lucide-react';
import type { BodyPart, Exercise, WorkoutEntry } from '../types/models';
import {
  addBodyPart,
  addExercise,
  archiveBodyPart,
  deleteExercise,
  moveBodyPart,
  moveExercise,
  renameBodyPart,
  renameExercise,
} from '../db/database';
import { formatElapsedTime } from '../utils/calculations';
import { parseDateStr } from '../utils/date';

interface SelectExerciseScreenProps {
  date: string;
  bodyParts: BodyPart[];
  exercises: Exercise[];
  entries: WorkoutEntry[];
  onSelectExercise: (exercise: Exercise) => void;
}

export const SelectExerciseScreen: React.FC<SelectExerciseScreenProps> = ({
  bodyParts,
  exercises,
  entries,
  onSelectExercise,
}) => {
  const [query, setQuery] = useState('');
  const [manageMode, setManageMode] = useState(false);

  // Add body part state
  const [newBpName, setNewBpName] = useState('');

  // Quick add exercise per body part
  const [addingForBpId, setAddingForBpId] = useState<string | null>(null);
  const [newExName, setNewExName] = useState('');

  // Inline rename states
  const [editingBpId, setEditingBpId] = useState<string | null>(null);
  const [editingBpName, setEditingBpName] = useState('');
  const [editingExId, setEditingExId] = useState<string | null>(null);
  const [editingExName, setEditingExName] = useState('');

  const activeBodyParts = useMemo(
    () =>
      bodyParts
        .filter((b) => b.isArchived === 0)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [bodyParts],
  );

  // Map bodyPartId -> latest timestamp (ms)
  const lastTrainedByBodyPart = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of entries) {
      if (entry.sets.length === 0) continue;
      // Use max of updatedAt if same day, or date at noon
      const entryDateMs = parseDateStr(entry.date).getTime();
      const ts =
        Math.abs(Date.now() - entry.updatedAt) < 1000 * 60 * 60 * 24 &&
        Math.abs(entryDateMs - entry.updatedAt) < 1000 * 60 * 60 * 36
          ? entry.updatedAt
          : entryDateMs;
      const prev = map.get(entry.bodyPartId) ?? 0;
      if (ts > prev) map.set(entry.bodyPartId, ts);
    }
    return map;
  }, [entries]);

  const trimmedQuery = query.trim().toLowerCase();

  const grouped = useMemo(() => {
    return activeBodyParts.map((bp) => {
      const list = exercises
        .filter((e) => e.bodyPartId === bp.id && e.isDeleted === 0)
        .filter((e) =>
          trimmedQuery ? e.name.toLowerCase().includes(trimmedQuery) || bp.name.toLowerCase().includes(trimmedQuery) : true,
        )
        .sort((a, b) => a.sortOrder - b.sortOrder);
      return { bp, exercises: list };
    });
  }, [activeBodyParts, exercises, trimmedQuery]);

  const handleAddBodyPart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBpName.trim()) return;
    await addBodyPart(newBpName);
    setNewBpName('');
  };

  const handleAddExercise = async (e: React.FormEvent, bpId: string) => {
    e.preventDefault();
    if (!newExName.trim()) return;
    await addExercise(bpId, newExName);
    setNewExName('');
    setAddingForBpId(null);
  };

  const handleSaveBpRename = async (id: string) => {
    if (editingBpName.trim()) {
      await renameBodyPart(id, editingBpName);
    }
    setEditingBpId(null);
  };

  const handleSaveExRename = async (id: string) => {
    if (editingExName.trim()) {
      await renameExercise(id, editingExName);
    }
    setEditingExId(null);
  };

  const handleArchiveBp = async (bp: BodyPart) => {
    if (!window.confirm(`部位「${bp.name}」を非表示にしますか？\n※過去のトレーニング履歴は削除されません。`)) {
      return;
    }
    await archiveBodyPart(bp.id);
  };

  const handleDeleteEx = async (ex: Exercise) => {
    if (!window.confirm(`種目「${ex.name}」を削除しますか？\n※過去のトレーニング履歴は保護されます。`)) {
      return;
    }
    await deleteExercise(ex.id);
  };

  return (
    <div className="space-y-3 pb-8">
      {/* Search + Manage Toggle */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="種目・部位を検索"
            className="w-full h-10 bg-[#F7F8FA] border border-[#E5E7EB] rounded-lg pl-9 pr-3 text-base text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#2563EB] focus:bg-white"
          />
        </div>
        <button
          type="button"
          onClick={() => setManageMode((v) => !v)}
          className={`h-10 px-3 rounded-lg text-[12px] font-semibold flex items-center gap-1 shrink-0 transition-colors ${
            manageMode
              ? 'bg-[#2563EB] text-white'
              : 'bg-[#F7F8FA] border border-[#E5E7EB] text-[#111827]'
          }`}
        >
          <Settings2 className="w-4 h-4" />
          {manageMode ? '完了' : '管理'}
        </button>
      </div>

      {/* Add Body Part Form in Manage Mode */}
      {manageMode && (
        <form
          onSubmit={handleAddBodyPart}
          className="bg-[#F7F8FA] border border-[#E5E7EB] rounded-xl p-3 flex items-center gap-2"
        >
          <input
            type="text"
            value={newBpName}
            onChange={(e) => setNewBpName(e.target.value)}
            placeholder="新しい部位を追加（例: 前腕）"
            className="flex-1 h-9 bg-white border border-[#E5E7EB] rounded-lg px-3 text-base text-[#111827] focus:outline-none focus:border-[#2563EB]"
          />
          <button
            type="submit"
            className="h-9 px-3 bg-[#111827] text-white rounded-lg text-[12px] font-semibold shrink-0"
          >
            追加
          </button>
        </form>
      )}

      {/* Body Part Groups */}
      <div className="space-y-3">
        {grouped.map(({ bp, exercises: bpExercises }, bpIndex) => {
          if (trimmedQuery && bpExercises.length === 0 && !manageMode) return null;
          const elapsed = formatElapsedTime(lastTrainedByBodyPart.get(bp.id) ?? null);

          return (
            <section
              key={bp.id}
              className="bg-[#F7F8FA] border border-[#E5E7EB] rounded-xl overflow-hidden"
            >
              {/* Body part header */}
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 border-b border-[#E5E7EB]">
                {editingBpId === bp.id ? (
                  <div className="flex items-center gap-1.5 flex-1">
                    <input
                      type="text"
                      value={editingBpName}
                      onChange={(e) => setEditingBpName(e.target.value)}
                      autoFocus
                      className="flex-1 h-8 bg-white border border-[#2563EB] rounded px-2 text-base font-bold text-[#111827]"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveBpRename(bp.id)}
                      className="w-8 h-8 bg-[#111827] text-white rounded flex items-center justify-center"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingBpId(null)}
                      className="w-8 h-8 bg-white border border-[#E5E7EB] rounded flex items-center justify-center text-[#6B7280]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="min-w-0">
                    <span className="text-[14px] font-bold text-[#111827]">{bp.name}</span>
                    <span className="num text-[11px] text-[#6B7280] ml-2">- {elapsed}</span>
                  </div>
                )}

                {manageMode && editingBpId !== bp.id ? (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={bpIndex === 0}
                      onClick={() => moveBodyPart(bp.id, 'up')}
                      aria-label="部位を上に移動"
                      className="w-7 h-7 bg-white border border-[#E5E7EB] rounded flex items-center justify-center text-[#111827] disabled:opacity-30"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={bpIndex === grouped.length - 1}
                      onClick={() => moveBodyPart(bp.id, 'down')}
                      aria-label="部位を下に移動"
                      className="w-7 h-7 bg-white border border-[#E5E7EB] rounded flex items-center justify-center text-[#111827] disabled:opacity-30"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingBpId(bp.id);
                        setEditingBpName(bp.name);
                      }}
                      aria-label="部位名編集"
                      className="w-7 h-7 bg-white border border-[#E5E7EB] rounded flex items-center justify-center text-[#111827]"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleArchiveBp(bp)}
                      aria-label="部位削除"
                      className="w-7 h-7 bg-white border border-[#E5E7EB] rounded flex items-center justify-center text-[#6B7280]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : editingBpId !== bp.id ? (
                  <button
                    type="button"
                    onClick={() => {
                      setAddingForBpId(addingForBpId === bp.id ? null : bp.id);
                      setNewExName('');
                    }}
                    className="text-[11px] font-semibold text-[#2563EB] flex items-center gap-0.5 px-2 py-1 rounded hover:bg-white shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    種目
                  </button>
                ) : null}
              </div>

              {/* Quick add exercise input */}
              {addingForBpId === bp.id && (
                <form
                  onSubmit={(e) => handleAddExercise(e, bp.id)}
                  className="px-3 py-2 bg-white border-b border-[#E5E7EB] flex items-center gap-2"
                >
                  <input
                    type="text"
                    autoFocus
                    value={newExName}
                    onChange={(e) => setNewExName(e.target.value)}
                    placeholder={`${bp.name}の新規種目名`}
                    className="flex-1 h-9 bg-[#F7F8FA] border border-[#E5E7EB] rounded-lg px-2.5 text-base text-[#111827] focus:outline-none focus:border-[#2563EB]"
                  />
                  <button
                    type="submit"
                    className="h-9 px-3 bg-[#111827] text-white rounded-lg text-[12px] font-semibold shrink-0"
                  >
                    追加
                  </button>
                </form>
              )}

              {/* Exercise list */}
              <div className="divide-y divide-[#E5E7EB] bg-white">
                {bpExercises.length === 0 ? (
                  <div className="px-3.5 py-3 text-[12px] text-[#9CA3AF]">種目がありません</div>
                ) : (
                  bpExercises.map((ex, exIdx) => (
                    <div key={ex.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                      {editingExId === ex.id ? (
                        <div className="flex items-center gap-1.5 flex-1">
                          <input
                            type="text"
                            autoFocus
                            value={editingExName}
                            onChange={(e) => setEditingExName(e.target.value)}
                            className="flex-1 h-8 bg-[#F7F8FA] border border-[#2563EB] rounded px-2 text-base text-[#111827]"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveExRename(ex.id)}
                            className="w-8 h-8 bg-[#111827] text-white rounded flex items-center justify-center"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingExId(null)}
                            className="w-8 h-8 bg-white border border-[#E5E7EB] rounded flex items-center justify-center text-[#6B7280]"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : manageMode ? (
                        <>
                          <span className="text-[14px] font-medium text-[#111827] truncate">
                            {ex.name}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={exIdx === 0}
                              onClick={() => moveExercise(ex.id, bp.id, 'up')}
                              aria-label="種目を上に移動"
                              className="w-7 h-7 bg-[#F7F8FA] border border-[#E5E7EB] rounded flex items-center justify-center text-[#111827] disabled:opacity-30"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={exIdx === bpExercises.length - 1}
                              onClick={() => moveExercise(ex.id, bp.id, 'down')}
                              aria-label="種目を下に移動"
                              className="w-7 h-7 bg-[#F7F8FA] border border-[#E5E7EB] rounded flex items-center justify-center text-[#111827] disabled:opacity-30"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingExId(ex.id);
                                setEditingExName(ex.name);
                              }}
                              aria-label="種目名編集"
                              className="w-7 h-7 bg-[#F7F8FA] border border-[#E5E7EB] rounded flex items-center justify-center text-[#111827]"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteEx(ex)}
                              aria-label="種目削除"
                              className="w-7 h-7 bg-[#F7F8FA] border border-[#E5E7EB] rounded flex items-center justify-center text-[#6B7280]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onSelectExercise(ex)}
                          className="w-full flex items-center justify-between text-left py-0.5 active:opacity-70"
                        >
                          <span className="text-[14px] font-medium text-[#111827]">{ex.name}</span>
                          <ChevronRight className="w-4 h-4 text-[#9CA3AF] shrink-0" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};

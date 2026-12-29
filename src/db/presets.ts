import type { AppSetting, BodyPart, Exercise } from '../types/models';

export const DEFAULT_BODY_PARTS: BodyPart[] = [
  { id: 'bp-chest', name: '胸', sortOrder: 0, isArchived: 0 },
  { id: 'bp-back', name: '背中', sortOrder: 1, isArchived: 0 },
  { id: 'bp-legs', name: '脚', sortOrder: 2, isArchived: 0 },
  { id: 'bp-shoulders', name: '肩', sortOrder: 3, isArchived: 0 },
  { id: 'bp-arms', name: '腕', sortOrder: 4, isArchived: 0 },
  { id: 'bp-abs', name: '腹筋', sortOrder: 5, isArchived: 0 },
  { id: 'bp-cardio', name: '有酸素', sortOrder: 6, isArchived: 0 },
];

const BASE_TIME = 1700000000000;

const EXERCISE_DEFS: Array<{ id: string; bodyPartId: string; name: string }> = [
  // 胸
  { id: 'ex-bench-press', bodyPartId: 'bp-chest', name: 'ベンチプレス' },
  { id: 'ex-incline-bench', bodyPartId: 'bp-chest', name: 'インクラインベンチプレス' },
  { id: 'ex-db-press', bodyPartId: 'bp-chest', name: 'ダンベルプレス' },
  { id: 'ex-incline-db-press', bodyPartId: 'bp-chest', name: 'インクラインダンベルプレス' },
  { id: 'ex-db-fly', bodyPartId: 'bp-chest', name: 'ダンベルフライ' },
  { id: 'ex-pec-deck', bodyPartId: 'bp-chest', name: 'ペックデックフライ' },
  { id: 'ex-dips', bodyPartId: 'bp-chest', name: 'ディップス' },

  // 背中
  { id: 'ex-deadlift', bodyPartId: 'bp-back', name: 'デッドリフト' },
  { id: 'ex-pull-up', bodyPartId: 'bp-back', name: '懸垂（チンニング）' },
  { id: 'ex-lat-pulldown', bodyPartId: 'bp-back', name: 'ラットプルダウン' },
  { id: 'ex-bent-over-row', bodyPartId: 'bp-back', name: 'ベントオーバーロウ' },
  { id: 'ex-seated-row', bodyPartId: 'bp-back', name: 'シーテッドロウ' },
  { id: 'ex-one-hand-row', bodyPartId: 'bp-back', name: 'ワンハンドダンベルロウ' },

  // 脚
  { id: 'ex-squat', bodyPartId: 'bp-legs', name: 'バーベルスクワット' },
  { id: 'ex-leg-press', bodyPartId: 'bp-legs', name: 'レッグプレス' },
  { id: 'ex-rdl', bodyPartId: 'bp-legs', name: 'ルーマニアンデッドリフト' },
  { id: 'ex-bulgarian-squat', bodyPartId: 'bp-legs', name: 'ブルガリアンスクワット' },
  { id: 'ex-leg-ext', bodyPartId: 'bp-legs', name: 'レッグエクステンション' },
  { id: 'ex-leg-curl', bodyPartId: 'bp-legs', name: 'レッグカール' },
  { id: 'ex-calf-raise', bodyPartId: 'bp-legs', name: 'カーフレイズ' },

  // 肩
  { id: 'ex-ohp', bodyPartId: 'bp-shoulders', name: 'オーバーヘッドプレス' },
  { id: 'ex-db-shoulder-press', bodyPartId: 'bp-shoulders', name: 'ダンベルショルダープレス' },
  { id: 'ex-side-raise', bodyPartId: 'bp-shoulders', name: 'サイドレイズ' },
  { id: 'ex-rear-raise', bodyPartId: 'bp-shoulders', name: 'リアレイズ' },
  { id: 'ex-face-pull', bodyPartId: 'bp-shoulders', name: 'フェイスプル' },

  // 腕
  { id: 'ex-barbell-curl', bodyPartId: 'bp-arms', name: 'バーベルカール' },
  { id: 'ex-db-curl', bodyPartId: 'bp-arms', name: 'ダンベルカール' },
  { id: 'ex-hammer-curl', bodyPartId: 'bp-arms', name: 'ハンマーカール' },
  { id: 'ex-triceps-pushdown', bodyPartId: 'bp-arms', name: 'トライセプスプッシュダウン' },
  { id: 'ex-skull-crusher', bodyPartId: 'bp-arms', name: 'スカルクラッシャー' },

  // 腹筋
  { id: 'ex-crunch', bodyPartId: 'bp-abs', name: 'クランチ' },
  { id: 'ex-ab-roller', bodyPartId: 'bp-abs', name: 'アブローラー' },
  { id: 'ex-leg-raise', bodyPartId: 'bp-abs', name: 'ハンギングレッグレイズ' },

  // 有酸素
  { id: 'ex-treadmill', bodyPartId: 'bp-cardio', name: 'トレッドミル' },
  { id: 'ex-bike', bodyPartId: 'bp-cardio', name: 'エアロバイク' },
];

export const DEFAULT_EXERCISES: Exercise[] = (() => {
  const counters = new Map<string, number>();
  return EXERCISE_DEFS.map((def) => {
    const order = counters.get(def.bodyPartId) ?? 0;
    counters.set(def.bodyPartId, order + 1);
    return {
      ...def,
      sortOrder: order,
      isDeleted: 0,
      createdAt: BASE_TIME,
    };
  });
})();

export const DEFAULT_SETTINGS: AppSetting[] = [
  { key: 'defaultUnit', value: 'kg' },
  { key: 'defaultTimerSeconds', value: '90' },
];

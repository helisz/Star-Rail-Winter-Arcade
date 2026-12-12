import { create } from 'zustand';
import {
  CHARACTERS,
  DEFAULT_SQUAD,
  INITIAL_SP,
  STAGES,
} from '../game/constants';
import type {
  BattleItemId,
  BattleItemSlot,
  BossHudState,
  CharacterId,
  DevFlags,
  ModalState,
  ScreenState,
  SquadMemberState,
  UltimateCutinState,
} from '../game/types';

function createInitialSquad(ids: CharacterId[]): SquadMemberState[] {
  return ids.map((id) => {
    const cfg = CHARACTERS[id];
    return {
      id,
      name: cfg.name,
      hp: cfg.maxHp,
      maxHp: cfg.maxHp,
      energy: 0,
      alive: true,
      shield: 0,
      isFrozen: false,
    };
  });
}

function detectDevQuery(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('dev') === '1';
}

const DEFAULT_LOADOUT: BattleItemSlot[] = [
  { id: 'heal_spray', count: 2 },
  { id: 'thaw_agent', count: 1 },
  { id: 'energy_drink', count: 1 },
];

export interface GameUIStore {
  screen: ScreenState;
  modal: ModalState;
  bootProgress: number;
  selectedStageId: string;
  selectedSquadIds: CharacterId[];
  loadoutItems: BattleItemSlot[];

  // 战斗实时状态（由 GameEngine 同步）
  battleRunId: number;
  currentCharacter: CharacterId;
  activeSquad: SquadMemberState[];
  battleItems: BattleItemSlot[];
  sp: number;
  waveIndex: number;
  totalWaves: number;
  showGoPrompt: boolean;
  combo: number;
  maxCombo: number;
  battleElapsedSec: number;
  bossHud: BossHudState | null;
  ultimateCutin: UltimateCutinState | null;
  trappedPrompt: { active: boolean; progress: number } | null;
  lastCallout: { text: string; color: string; id: number } | null;

  // 音频与 DEV
  muted: boolean;
  isPortraitBlocked: boolean;
  isDevEnabled: boolean;
  devFlags: DevFlags;

  // 引擎指令队列
  pendingSwitchTo: { id: CharacterId; triggerUltimate: boolean; seq: number } | null;
  pendingUseItem: { id: BattleItemId; seq: number } | null;
  pendingClearWaveSeq: number;

  // Actions
  setBootProgress: (progress: number) => void;
  setScreen: (screen: ScreenState) => void;
  setModal: (modal: ModalState) => void;
  selectStage: (stageId: string) => void;
  toggleSquadMember: (id: CharacterId) => void;
  adjustLoadoutItem: (id: BattleItemId, delta: 1 | -1) => void;
  startBattle: (stageId?: string) => void;
  restartBattle: () => void;
  exitBattleToMap: () => void;
  syncBattleHud: (payload: {
    currentCharacter: CharacterId;
    activeSquad: SquadMemberState[];
    battleItems: BattleItemSlot[];
    sp: number;
    waveIndex: number;
    totalWaves: number;
    showGoPrompt: boolean;
    combo: number;
    maxCombo: number;
    battleElapsedSec: number;
    bossHud: BossHudState | null;
    trappedPrompt: { active: boolean; progress: number } | null;
  }) => void;
  setUltimateCutin: (cutin: UltimateCutinState | null) => void;
  pushCallout: (text: string, color?: string) => void;
  requestSwitchCharacter: (id: CharacterId, triggerUltimate?: boolean) => void;
  clearPendingSwitch: () => void;
  requestUseBattleItem: (id: BattleItemId) => void;
  clearPendingUseItem: () => void;
  requestClearCurrentWave: () => void;
  toggleMute: () => void;
  setPortraitBlocked: (blocked: boolean) => void;
  setDevFlag: <K extends keyof DevFlags>(key: K, value: DevFlags[K]) => void;
}

export const useGameUIStore = create<GameUIStore>((set, get) => ({
  screen: 'BOOT',
  modal: 'NONE',
  bootProgress: 0,
  selectedStageId: STAGES[0].id,
  selectedSquadIds: [...DEFAULT_SQUAD],
  loadoutItems: DEFAULT_LOADOUT.map((s) => ({ ...s })),

  battleRunId: 0,
  currentCharacter: DEFAULT_SQUAD[0],
  activeSquad: createInitialSquad(DEFAULT_SQUAD),
  battleItems: DEFAULT_LOADOUT.map((s) => ({ ...s })),
  sp: INITIAL_SP,
  waveIndex: 1,
  totalWaves: STAGES[0].waves.length,
  showGoPrompt: false,
  combo: 0,
  maxCombo: 0,
  battleElapsedSec: 0,
  bossHud: null,
  ultimateCutin: null,
  trappedPrompt: null,
  lastCallout: null,

  muted: false,
  isPortraitBlocked: false,
  isDevEnabled: detectDevQuery(),
  devFlags: {
    godMode: false,
    infiniteResources: false,
    showHitboxes: false,
  },

  pendingSwitchTo: null,
  pendingUseItem: null,
  pendingClearWaveSeq: 0,

  setBootProgress: (progress) => set({ bootProgress: Math.min(100, Math.max(0, progress)) }),
  setScreen: (screen) => set({ screen, modal: 'NONE', ultimateCutin: null }),
  setModal: (modal) => set({ modal }),
  selectStage: (stageId) => set({ selectedStageId: stageId }),

  toggleSquadMember: (id) => {
    const current = get().selectedSquadIds;
    if (current.includes(id)) {
      if (current.length <= 1) return;
      set({ selectedSquadIds: current.filter((item) => item !== id) });
    } else if (current.length < 3) {
      set({ selectedSquadIds: [...current, id] });
    } else {
      set({ selectedSquadIds: [current[0], current[1], id] });
    }
  },

  adjustLoadoutItem: (id, delta) => {
    const items = get().loadoutItems.map((slot) => ({ ...slot }));
    const total = items.reduce((sum, s) => sum + s.count, 0);
    const target = items.find((s) => s.id === id);
    if (!target) return;
    if (delta > 0 && total >= 4) return; // 最多携带 4 个战前道具
    if (delta < 0 && target.count <= 0) return;
    target.count += delta;
    set({ loadoutItems: items });
  },

  startBattle: (stageId) => {
    const targetStageId = stageId ?? get().selectedStageId;
    const stage = STAGES.find((s) => s.id === targetStageId) ?? STAGES[0];
    const squadIds =
      get().selectedSquadIds.length === 3 ? get().selectedSquadIds : [...DEFAULT_SQUAD];
    const battleItems = get().loadoutItems.map((s) => ({ ...s }));

    set((state) => ({
      selectedStageId: stage.id,
      screen: 'BATTLE',
      modal: 'NONE',
      battleRunId: state.battleRunId + 1,
      currentCharacter: squadIds[0],
      activeSquad: createInitialSquad(squadIds),
      battleItems,
      sp: INITIAL_SP,
      waveIndex: 1,
      totalWaves: stage.waves.length,
      showGoPrompt: false,
      combo: 0,
      maxCombo: 0,
      battleElapsedSec: 0,
      bossHud: null,
      ultimateCutin: null,
      trappedPrompt: null,
      lastCallout: null,
      pendingSwitchTo: null,
      pendingUseItem: null,
    }));
  },

  restartBattle: () => {
    get().startBattle(get().selectedStageId);
  },

  exitBattleToMap: () => {
    set({
      screen: 'STAGE_MAP',
      modal: 'NONE',
      bossHud: null,
      ultimateCutin: null,
      trappedPrompt: null,
      showGoPrompt: false,
    });
  },

  syncBattleHud: (payload) => set(payload),

  setUltimateCutin: (cutin) => set({ ultimateCutin: cutin }),

  pushCallout: (text, color = '#F2D18B') =>
    set({ lastCallout: { text, color, id: Date.now() + Math.random() } }),

  requestSwitchCharacter: (id, triggerUltimate = false) =>
    set((state) => ({
      pendingSwitchTo: {
        id,
        triggerUltimate,
        seq: (state.pendingSwitchTo?.seq ?? 0) + 1,
      },
    })),

  clearPendingSwitch: () => set({ pendingSwitchTo: null }),

  requestUseBattleItem: (id) =>
    set((state) => ({
      pendingUseItem: {
        id,
        seq: (state.pendingUseItem?.seq ?? 0) + 1,
      },
    })),

  clearPendingUseItem: () => set({ pendingUseItem: null }),

  requestClearCurrentWave: () =>
    set((state) => ({ pendingClearWaveSeq: state.pendingClearWaveSeq + 1 })),

  toggleMute: () => set((state) => ({ muted: !state.muted })),

  setPortraitBlocked: (blocked) => set({ isPortraitBlocked: blocked }),

  setDevFlag: (key, value) =>
    set((state) => ({
      devFlags: {
        ...state.devFlags,
        [key]: value,
      },
    })),
}));

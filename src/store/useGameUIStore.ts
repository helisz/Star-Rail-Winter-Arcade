import { create } from 'zustand';
import {
  CHARACTERS,
  DEFAULT_SQUAD,
  INITIAL_SP,
  MATERIALS,
  STAGES,
  getMaxLevel,
  getExpNeeded,
} from '../game/constants';
import { LIGHT_CONES } from '../game/lightcone/types';
import { SUB_STAT_POOL } from '../game/relic/types';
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
import { saveManager } from '../game/save/SaveManager';
import type { GameSaveData } from '../game/save/types';
import { createInitialSave } from '../game/save/types';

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

function loadDevFlags(): DevFlags {
  if (typeof window === 'undefined') {
    return { godMode: false, infiniteResources: false, showHitboxes: false };
  }
  try {
    const saved = localStorage.getItem('devFlags');
    if (saved) {
      return JSON.parse(saved);
    }
  } catch {
    // ignore
  }
  return { godMode: false, infiniteResources: false, showHitboxes: false };
}

function saveDevFlags(flags: DevFlags): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem('devFlags', JSON.stringify(flags));
  } catch {
    // ignore
  }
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

  // 对话状态
  showDialogue: boolean;
  dialogueScript: string | null;
  setDialogueComplete: () => void;

  // 存档数据
  saveData: GameSaveData | null;
  isSaveLoaded: boolean;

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

  // 存档 Actions
  initSave: () => Promise<void>;
  saveGame: () => Promise<void>;
  loadGame: () => Promise<void>;
  resetSave: () => Promise<void>;
  updateCurrency: (stellarJade?: number, credits?: number) => void;
  addLightCone: (lightConeId: string) => void;
  addRelic: (relic: import('../game/relic/types').RelicConfig) => void;
  equipLightCone: (characterId: string, lightConeId: string | null) => void;
  equipRelic: (characterId: string, slot: number, relicId: string | null) => void;
  updateCharacterTrace: (characterId: string, traces: number[], tracePoints: number) => void;
  addMaterial: (materialId: string, count: number) => void;
  upgradeLightCone: (lightConeId: string) => { ok: boolean; message: string };
  upgradeRelic: (relicInstanceId: string) => { ok: boolean; message: string };
  dismantleLightCone: (lightConeId: string) => { ok: boolean; message: string };
  dismantleRelic: (relicInstanceId: string) => { ok: boolean; message: string };
  superimposeLightCone: (lightConeId: string, materialLightConeId: string) => { ok: boolean; message: string };
  washRelic: (relicInstanceId: string) => { ok: boolean; message: string };
  recordStageClear: (stageId: string, time: number, combo: number, rating: 'S' | 'A' | 'B' | 'C') => void;
  performGacha: (count: number) => Promise<import('../game/gacha/GachaSystem').GachaResult[]>;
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
  devFlags: loadDevFlags(),

  pendingSwitchTo: null,
  pendingUseItem: null,
  pendingClearWaveSeq: 0,

  // 对话状态
  showDialogue: false,
  dialogueScript: null,
  setDialogueComplete: () => set({ showDialogue: false, dialogueScript: null }),

  saveData: null,
  isSaveLoaded: false,

  setBootProgress: (progress) => set({ bootProgress: Math.min(100, Math.max(0, progress)) }),
  setScreen: (screen) => set({ screen, modal: 'NONE', ultimateCutin: null }),
  setModal: (modal) => set({ modal }),
  selectStage: (stageId) => set({ selectedStageId: stageId }),

  toggleSquadMember: (id) => {
    // 出战小队规则：开拓者必选，丹恒/三月七可选可不选，其余角色锁定
    if (id === 'trailblazer') return;
    if (id !== 'danheng' && id !== 'march7th') return;
    const current = get().selectedSquadIds.filter(
      (item) => item === 'trailblazer' || item === 'danheng' || item === 'march7th'
    );
    const withTrailblazer: CharacterId[] = current.includes('trailblazer')
      ? current
      : ['trailblazer', ...current];

    if (withTrailblazer.includes(id)) {
      set({ selectedSquadIds: withTrailblazer.filter((item) => item !== id) });
    } else if (withTrailblazer.length < 3) {
      set({ selectedSquadIds: [...withTrailblazer, id] });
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
    const filtered = get().selectedSquadIds.filter(
      (id) => id === 'trailblazer' || id === 'danheng' || id === 'march7th'
    );
    const squadIds: CharacterId[] = filtered.includes('trailblazer')
      ? filtered
      : ['trailblazer', ...filtered.slice(0, 2)];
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
      // 对话状态
      showDialogue: true,
      dialogueScript: `stage_${stage.id.replace('-', '_')}`,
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

  setDevFlag: (key, value) => {
    const newFlags = {
      ...get().devFlags,
      [key]: value,
    };
    saveDevFlags(newFlags);
    set({ devFlags: newFlags });
  },

  // 存档 Actions 实现
  initSave: async () => {
    await saveManager.init();
    const data = await saveManager.load();
    set({ saveData: data, isSaveLoaded: true });
    saveManager.startAutoSave();
  },

  saveGame: async () => {
    const { saveData } = get();
    if (saveData) {
      await saveManager.save(saveData);
    }
  },

  loadGame: async () => {
    const data = await saveManager.load();
    set({ saveData: data });
  },

  resetSave: async () => {
    await saveManager.deleteSave();
    const data = createInitialSave();
    await saveManager.save(data);
    set({ saveData: data });
  },

  updateCurrency: (stellarJade, credits) => {
    const { saveData } = get();
    if (!saveData) return;
    const newData = { ...saveData };
    if (stellarJade !== undefined) newData.currency.stellarJade += stellarJade;
    if (credits !== undefined) newData.currency.credits += credits;
    set({ saveData: newData });
    saveManager.save(newData);
  },

  addLightCone: (lightConeId) => {
    const { saveData } = get();
    if (!saveData) return;
    const newData = { ...saveData };
    newData.inventory.lightCones.push({
      id: lightConeId,
      level: 1,
      ascension: 0,
      superimposition: 1,
    });
    set({ saveData: newData });
    saveManager.save(newData);
  },

  addRelic: (relic) => {
    const { saveData } = get();
    if (!saveData) return;
    const newData = { ...saveData };
    newData.inventory.relics.push({
      id: relic.id,
      setId: relic.setId,
      slot: relic.slot,
      level: relic.level,
      mainStat: relic.mainStat,
      subStats: relic.subStats,
      rarity: relic.rarity,
    });
    set({ saveData: newData });
    saveManager.save(newData);
  },

  equipLightCone: (characterId, lightConeId) => {
    const { saveData } = get();
    if (!saveData) return;
    const newData = { ...saveData };
    const char = newData.characters.find((c) => c.id === characterId);
    if (char) {
      char.equippedLightCone = lightConeId;
      set({ saveData: newData });
      saveManager.save(newData);
    }
  },

  equipRelic: (characterId, slot, relicId) => {
    const { saveData } = get();
    if (!saveData) return;
    const newData = { ...saveData };
    const char = newData.characters.find((c) => c.id === characterId);
    if (char) {
      char.equippedRelics[slot] = relicId;
      set({ saveData: newData });
      saveManager.save(newData);
    }
  },

  updateCharacterTrace: (characterId, traces, tracePoints) => {
    const { saveData } = get();
    if (!saveData) return;
    const newData = { ...saveData };
    const char = newData.characters.find((c) => c.id === characterId);
    if (char) {
      char.traces = traces;
      char.tracePoints = tracePoints;
      set({ saveData: newData });
      saveManager.save(newData);
    }
  },

  addMaterial: (materialId, count) => {
    const { saveData } = get();
    if (!saveData) return;
    const newData = { ...saveData };
    newData.inventory.materials = {
      ...newData.inventory.materials,
      [materialId]: (newData.inventory.materials[materialId] ?? 0) + count,
    };
    set({ saveData: newData });
    saveManager.save(newData);
  },

  upgradeLightCone: (lightConeId) => {
    const { saveData } = get();
    if (!saveData) return { ok: false, message: '存档未加载' };
    const lc = saveData.inventory.lightCones.find((x) => x.id === lightConeId);
    if (!lc) return { ok: false, message: '光锥不存在' };
    const cfg = LIGHT_CONES[lightConeId];
    if (!cfg) return { ok: false, message: '光锥配置缺失' };

    const maxLv = cfg.rarity === 3 ? 9 : cfg.rarity === 4 ? 12 : 15;
    if (lc.level >= maxLv) return { ok: false, message: `已达等级上限 Lv.${maxLv}` };

    // 按稀有度决定所需材料：3★ 用小，4★ 用中，5★ 用大
    const matId =
      cfg.rarity === 3 ? 'mat_lc_exp_small' : cfg.rarity === 4 ? 'mat_lc_exp_mid' : 'mat_lc_exp_large';
    const ownMaterial = saveData.inventory.materials[matId] ?? 0;
    const creditsCost = lc.level * 100;
    if (ownMaterial < 1) return { ok: false, message: `缺少 ${MATERIALS[matId].name}` };
    if (saveData.currency.credits < creditsCost) return { ok: false, message: '信用点不足' };

    const newData = { ...saveData };
    newData.inventory.materials = { ...newData.inventory.materials, [matId]: ownMaterial - 1 };
    newData.currency = { ...newData.currency, credits: newData.currency.credits - creditsCost };
    const target = newData.inventory.lightCones.find((x) => x.id === lightConeId)!;
    target.level = Math.min(maxLv, target.level + 1);
    set({ saveData: newData });
    saveManager.save(newData);
    return { ok: true, message: `${cfg.name} 强化至 Lv.${target.level}` };
  },

  upgradeRelic: (relicInstanceId) => {
    const { saveData } = get();
    if (!saveData) return { ok: false, message: '存档未加载' };
    const relic = saveData.inventory.relics.find((x) => x.id === relicInstanceId);
    if (!relic) return { ok: false, message: '遗器不存在' };

    const maxLv = relic.rarity === 3 ? 9 : relic.rarity === 4 ? 12 : 15;
    if (relic.level >= maxLv) return { ok: false, message: `已达等级上限 Lv.${maxLv}` };

    const matId =
      relic.rarity === 3
        ? 'mat_relic_exp_small'
        : relic.rarity === 4
          ? 'mat_relic_exp_mid'
          : 'mat_relic_exp_large';
    const ownMaterial = saveData.inventory.materials[matId] ?? 0;
    const creditsCost = relic.level * 100;
    if (ownMaterial < 1) return { ok: false, message: `缺少 ${MATERIALS[matId].name}` };
    if (saveData.currency.credits < creditsCost) return { ok: false, message: '信用点不足' };

    const newData = { ...saveData };
    newData.inventory.materials = { ...newData.inventory.materials, [matId]: ownMaterial - 1 };
    newData.currency = { ...newData.currency, credits: newData.currency.credits - creditsCost };
    const target = newData.inventory.relics.find((x) => x.id === relicInstanceId)!;
    target.level = Math.min(maxLv, target.level + 1);
    set({ saveData: newData });
    saveManager.save(newData);
    return { ok: true, message: `遗器强化至 Lv.${target.level}` };
  },

  dismantleLightCone: (lightConeId) => {
    const { saveData } = get();
    if (!saveData) return { ok: false, message: '存档未加载' };
    const lc = saveData.inventory.lightCones.find((x) => x.id === lightConeId);
    if (!lc) return { ok: false, message: '光锥不存在' };
    const cfg = LIGHT_CONES[lightConeId];
    if (!cfg) return { ok: false, message: '光锥配置缺失' };

    const matId =
      cfg.rarity === 3 ? 'mat_lc_exp_small' : cfg.rarity === 4 ? 'mat_lc_exp_mid' : 'mat_lc_exp_large';
    const newData = { ...saveData };
    newData.inventory.lightCones = newData.inventory.lightCones.filter((x) => x.id !== lightConeId);
    newData.inventory.materials = {
      ...newData.inventory.materials,
      [matId]: (newData.inventory.materials[matId] ?? 0) + 1,
    };
    // 卸下已装备该光锥的角色
    for (const c of newData.characters) {
      if (c.equippedLightCone === lightConeId) c.equippedLightCone = null;
    }
    set({ saveData: newData });
    saveManager.save(newData);
    return { ok: true, message: `分解 ${cfg.name}，获得 ${MATERIALS[matId].name} ×1` };
  },

  dismantleRelic: (relicInstanceId) => {
    const { saveData } = get();
    if (!saveData) return { ok: false, message: '存档未加载' };
    const relic = saveData.inventory.relics.find((x) => x.id === relicInstanceId);
    if (!relic) return { ok: false, message: '遗器不存在' };

    const matId =
      relic.rarity === 3
        ? 'mat_relic_exp_small'
        : relic.rarity === 4
          ? 'mat_relic_exp_mid'
          : 'mat_relic_exp_large';
    const newData = { ...saveData };
    newData.inventory.relics = newData.inventory.relics.filter((x) => x.id !== relicInstanceId);
    newData.inventory.materials = {
      ...newData.inventory.materials,
      [matId]: (newData.inventory.materials[matId] ?? 0) + 1,
    };
    // 5★ 遗器额外产出洗练石
    if (relic.rarity === 5) {
      newData.inventory.materials = {
        ...newData.inventory.materials,
        mat_relic_wash_stone: (newData.inventory.materials.mat_relic_wash_stone ?? 0) + 1,
      };
    }
    // 卸下已装备该遗器的角色
    for (const c of newData.characters) {
      c.equippedRelics = c.equippedRelics.map((r) => (r === relicInstanceId ? null : r));
    }
    set({ saveData: newData });
    saveManager.save(newData);
    const extra = relic.rarity === 5 ? ' + 洗练石 ×1' : '';
    return { ok: true, message: `分解遗器，获得 ${MATERIALS[matId].name} ×1${extra}` };
  },

  superimposeLightCone: (lightConeId, materialLightConeId) => {
    const { saveData } = get();
    if (!saveData) return { ok: false, message: '存档未加载' };
    if (lightConeId === materialLightConeId) return { ok: false, message: '不能用自己叠影' };
    const target = saveData.inventory.lightCones.find((x) => x.id === lightConeId);
    const material = saveData.inventory.lightCones.find((x) => x.id === materialLightConeId);
    if (!target || !material) return { ok: false, message: '光锥不存在' };
    if (target.superimposition >= 5) return { ok: false, message: '叠影已满级' };

    const newData = { ...saveData };
    const t = newData.inventory.lightCones.find((x) => x.id === lightConeId)!;
    t.superimposition = Math.min(5, t.superimposition + 1);
    newData.inventory.lightCones = newData.inventory.lightCones.filter(
      (x) => x.id !== materialLightConeId
    );
    for (const c of newData.characters) {
      if (c.equippedLightCone === materialLightConeId) c.equippedLightCone = null;
    }
    set({ saveData: newData });
    saveManager.save(newData);
    return { ok: true, message: `叠影提升至 ${t.superimposition} 阶` };
  },

  washRelic: (relicInstanceId) => {
    const { saveData } = get();
    if (!saveData) return { ok: false, message: '存档未加载' };
    const relic = saveData.inventory.relics.find((x) => x.id === relicInstanceId);
    if (!relic) return { ok: false, message: '遗器不存在' };
    if ((saveData.inventory.materials.mat_relic_wash_stone ?? 0) < 1) {
      return { ok: false, message: '缺少洗练石' };
    }

    // 重新生成副属性（主属性不变）
    const subCount = relic.rarity === 3 ? 2 : relic.rarity === 4 ? 3 : 4;
    const used = new Set<string>([relic.mainStat.type]);
    const subStats: { type: string; value: number }[] = [];
    while (subStats.length < subCount) {
      const t = SUB_STAT_POOL[Math.floor(Math.random() * SUB_STAT_POOL.length)];
      if (used.has(t)) continue;
      used.add(t);
      subStats.push({ type: t, value: Math.round((0.05 + Math.random() * 0.2) * 1000) / 10 });
    }

    const newData = { ...saveData };
    newData.inventory.materials = {
      ...newData.inventory.materials,
      mat_relic_wash_stone: (newData.inventory.materials.mat_relic_wash_stone ?? 0) - 1,
    };
    const target = newData.inventory.relics.find((x) => x.id === relicInstanceId)!;
    target.subStats = subStats;
    set({ saveData: newData });
    saveManager.save(newData);
    return { ok: true, message: '洗练完成，副属性已重置' };
  },

  recordStageClear: (stageId, time, combo, rating) => {
    const { saveData } = get();
    if (!saveData) return;
    const newData = { ...saveData };
    const stage = newData.stages.find((s) => s.stageId === stageId);
    if (stage) {
      stage.cleared = true;
      stage.clearCount += 1;
      if (!stage.bestTime || time < stage.bestTime) stage.bestTime = time;
      if (combo > stage.bestCombo) stage.bestCombo = combo;
      if (!stage.bestRating || rating < stage.bestRating) stage.bestRating = rating;
      // 首通奖励
      if (stage.clearCount === 1) {
        const rewards: Record<string, number> = { '1-1': 160, '1-2': 240, '1-3': 320, '1-4': 600, '2-1': 800, '2-2': 1000, '2-3': 1500 };
        newData.currency.stellarJade += rewards[stageId] ?? 0;
        newData.currency.credits += (rewards[stageId] ?? 0) * 25;
      }

      // 材料掉落（根据关卡）
      const stageConfig = STAGES.find((s) => s.id === stageId);
      if (stageConfig) {
        const materialDrops: Record<string, string[]> = {
          '1-3': ['mat_physical_blade', 'mat_wind_feather', 'mat_ice_core'],
          '2-3': ['mat_fire_heart', 'mat_imaginary_shard', 'mat_quantum_crystal'],
        };
        const drops = materialDrops[stageId];
        if (drops) {
          for (const matId of drops) {
            // 每个材料独立判定掉落
            if (Math.random() < 0.3) {
              newData.inventory.materials[matId] = (newData.inventory.materials[matId] ?? 0) + 1;
            }
          }
        }
      }

      // 角色经验获取（所有上场角色）
      const expGain = stageConfig ? stageConfig.enemyLevel * 100 : 100;
      for (const char of newData.characters) {
        // 只有上场角色获得经验
        if (get().selectedSquadIds.includes(char.id as CharacterId)) {
          char.exp += expGain;
          // 自动升级
          while (char.level < getMaxLevel(char.ascension)) {
            const expNeeded = getExpNeeded(char.level);
            if (char.exp >= expNeeded) {
              char.exp -= expNeeded;
              char.level += 1;
            } else {
              break;
            }
          }
        }
      }

      set({ saveData: newData });
      saveManager.save(newData);
    }
  },

  performGacha: async (count) => {
    const { saveData } = get();
    if (!saveData) throw new Error('No save data');

    const { pullSingle, pullTen, canAffordPull } = await import('../game/gacha/GachaSystem');
    const cost = count * 160;
    if (!canAffordPull(saveData.currency.stellarJade, count)) {
      throw new Error('Insufficient stellar jade');
    }

    const ownedIds = saveData.inventory.lightCones.map((lc) => lc.id);
    let results: import('../game/gacha/GachaSystem').GachaResult[];
    let newGachaData: typeof saveData.gacha;

    if (count === 1) {
      const { result, newGachaData: data } = pullSingle(saveData.gacha, ownedIds);
      results = [result];
      newGachaData = data;
    } else {
      const { results: r, newGachaData: data } = pullTen(saveData.gacha, ownedIds);
      results = r;
      newGachaData = data;
    }

    const newData = { ...saveData };
    newData.currency.stellarJade -= cost;
    newData.gacha = newGachaData;

    // 添加新获得的光锥
    for (const result of results) {
      if (result.isNew) {
        newData.inventory.lightCones.push({
          id: result.item.id,
          level: 1,
          ascension: 0,
          superimposition: 1,
        });
      } else {
        // 重复获得：叠影 +1
        const existing = newData.inventory.lightCones.find((lc) => lc.id === result.item.id);
        if (existing && existing.superimposition < 5) {
          existing.superimposition += 1;
        }
      }
    }

    set({ saveData: newData });
    await saveManager.save(newData);
    return results;
  },
}));

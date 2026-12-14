export type ScreenState = 'BOOT' | 'TITLE' | 'STAGE_MAP' | 'ARMORY' | 'GACHA' | 'GROWTH' | 'ACHIEVEMENT' | 'GALLERY' | 'BATTLE';

export type ModalState = 'NONE' | 'PAUSE' | 'VICTORY' | 'DEFEAT' | 'DEV_TOOLS';

export type CharacterId = 'trailblazer' | 'danheng' | 'march7th' | 'natasha' | 'himeko' | 'welt' | 'seele';

export type InputAction =
  | 'ATTACK'
  | 'JUMP'
  | 'SKILL'
  | 'ULTIMATE'
  | 'DASH'
  | 'SKILL2'
  | 'SWITCH_PREV'
  | 'SWITCH_NEXT';

export type EnemyType =
  | 'everwinter_shade'
  | 'frostspawn'
  | 'elite_frostspawn'
  | 'silvermane_guard'
  | 'automaton_hound'
  | 'silvermane_lieutenant'
  | 'automaton_beetle'
  | 'automaton_grizzly'
  | 'boss_svarog'
  | 'svarog_hand'
  | 'boss_cocolia'
  | 'ice_pillar'
  | 'exploder_bot'
  | 'sniper'
  | 'shield_guardian'
  | 'healer';

export type BattleItemId = 'heal_spray' | 'thaw_agent' | 'energy_drink';

// 材料类型（突破 + 装备强化）
export type MaterialId =
  // 突破材料
  | 'mat_physical_blade'    // 破碎残刃
  | 'mat_wind_feather'      // 风之羽
  | 'mat_ice_core'          // 冰晶核
  | 'mat_fire_heart'        // 熔火之心
  | 'mat_imaginary_shard'   // 虚空碎片
  | 'mat_quantum_crystal'   // 量子结晶
  // 光锥经验材料
  | 'mat_lc_exp_small'
  | 'mat_lc_exp_mid'
  | 'mat_lc_exp_large'
  // 遗器经验材料
  | 'mat_relic_exp_small'
  | 'mat_relic_exp_mid'
  | 'mat_relic_exp_large'
  // 洗练石
  | 'mat_relic_wash_stone';

export type MaterialCategory = 'ascension' | 'lightcone_exp' | 'relic_exp' | 'wash';

export interface MaterialConfig {
  id: MaterialId;
  name: string;
  /** 突破材料有属性，装备强化材料为 'none' */
  element: 'physical' | 'wind' | 'ice' | 'fire' | 'imaginary' | 'quantum' | 'none';
  description: string;
  sourceStage: string; // 掉落关卡 / 获取方式
  dropRate: number;    // 掉落概率 0-1
  category: MaterialCategory;
  /** 作为经验材料时提供的经验值 */
  expValue?: number;
}

export interface BattleItemConfig {
  id: BattleItemId;
  name: string;
  shortName: string;
  description: string;
  color: string;
}

export interface BattleItemSlot {
  id: BattleItemId;
  count: number;
}

export interface CharacterConfig {
  id: CharacterId;
  name: string;
  title: string;
  weaponType: string;
  element: 'physical' | 'wind' | 'ice' | 'fire' | 'imaginary' | 'quantum';
  maxHp: number;
  atk: number;
  speed: number;
  primaryColor: number;
  secondaryColor: number;
  accentColor: number;
  vfxColor: number;
  hexPrimary: string;
  hexAccent: string;
  skill1Name: string;
  skill2Name: string;
  ultimateName: string;
  ultimateQuote: string;
  isRanged?: boolean;
}

export interface SquadMemberState {
  id: CharacterId;
  name: string;
  hp: number;
  maxHp: number;
  energy: number; // 0..100
  alive: boolean;
  shield: number;
  isFrozen?: boolean;
}

export interface BossHudState {
  name: string;
  hp: number;
  maxHp: number;
  bars: number;
  toughness: number;
  maxToughness: number;
  isBroken: boolean;
  isCharging: boolean;
  chargeLabel?: string;
  chargeProgress: number; // 0..1
  phase?: number;
  shieldedByPillars?: boolean;
}

export interface UltimateCutinState {
  characterId: CharacterId;
  characterName: string;
  ultimateName: string;
  quote: string;
  hexAccent: string;
  hexPrimary: string;
  /** 每次施放递增，立绘组件用它判断是否重播进场动画 */
  id?: number;
}

export interface StageWaveEnemyDef {
  type: EnemyType;
  xOffset: number;
  worldY: number;
}

export interface StageCrateDef {
  kind: 'med_crate' | 'energy_canister';
  worldX: number;
  worldY: number;
}

// 批次定义：一个 wave 内的连续刷怪组
export interface StageBatchDef {
  id: number;
  enemies: StageWaveEnemyDef[];
  isElite?: boolean; // 精英单独算一批
}

export interface StageWaveDef {
  id: number;
  lockMinX: number;
  lockMaxX: number;
  triggerX: number;
  batches: StageBatchDef[]; // 改为批次数组
  crates?: StageCrateDef[];
  isBossWave?: boolean;
}

export interface StageConfig {
  id: string;
  code: string;
  name: string;
  subtitle: string;
  theme: 'snowfield' | 'trench' | 'mine' | 'altar';
  enemyLevel: number;
  worldWidth: number;
  description: string;
  rewards: string;
  waves: StageWaveDef[];
}

export interface DevFlags {
  godMode: boolean;
  infiniteResources: boolean;
  showHitboxes: boolean;
}

export interface GameDebugSnapshot {
  screen: ScreenState;
  modal: ModalState;
  playerPos: { x: number; y: number; z: number };
  playerState: string;
  currentCharacter: CharacterId;
  activeSquad: SquadMemberState[];
  sp: number;
  energy: number;
  waveIndex: number;
  totalWaves: number;
  waveCleared: boolean;
  fps: number;
  activeEnemies: number;
  combo: number;
  isSystemPaused: boolean;
  worldTimeScale: number;
  trappedByHand: boolean;
}

declare global {
  interface Window {
    __GAME_DEBUG__?: GameDebugSnapshot;
  }
}

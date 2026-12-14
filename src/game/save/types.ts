// 存档数据结构定义

export interface CharacterSaveData {
  id: string;
  level: number;
  exp: number;
  ascension: number; // 突破阶段
  equippedLightCone: string | null; // 装备的光锥 ID
  equippedRelics: (string | null)[]; // 6 部位遗器 ID 数组
  tracePoints: number; // 行迹点
  traces: number[]; // 已解锁行迹节点索引（0-14）
}

export interface LightConeSaveData {
  id: string;
  level: number;
  ascension: number;
  superimposition: number; // 叠影等级 1-5
}

export interface RelicSaveData {
  id: string;
  setId: string; // 套装 ID
  slot: number; // 0=头 1=手 2=躯干 3=脚 4=位面球 5=连结绳
  level: number;
  mainStat: { type: string; value: number };
  subStats: { type: string; value: number }[];
  rarity: number; // 3=蓝 4=紫 5=金
}

export interface InventoryData {
  lightCones: LightConeSaveData[];
  relics: RelicSaveData[];
  materials: Record<string, number>; // 材料 ID -> 数量
}

export interface CurrencyData {
  stellarJade: number; // 星琼
  credits: number; // 信用点
}

export interface StageProgress {
  stageId: string;
  cleared: boolean;
  bestTime: number | null; // 最佳通关时间（秒）
  bestCombo: number;
  bestRating: 'S' | 'A' | 'B' | 'C' | null;
  clearCount: number;
}

export interface GachaSaveData {
  totalPulls: number; // 总抽数
  pity4Star: number; // 4★ 保底计数（0-9）
  pity5Star: number; // 5★ 保底计数（0-49）
  history: GachaPullRecord[];
}

export interface GachaPullRecord {
  timestamp: number;
  itemId: string;
  itemType: 'lightcone' | 'character';
  rarity: number;
  isNew: boolean;
}

export interface GameSaveData {
  version: number; // 存档版本号
  timestamp: number; // 最后保存时间
  playerLevel: number; // 玩家等级（账号等级）
  playerExp: number;
  characters: CharacterSaveData[];
  inventory: InventoryData;
  currency: CurrencyData;
  stages: StageProgress[];
  gacha: GachaSaveData;
  settings: {
    muted: boolean;
    language: string;
  };
}

// 初始存档数据
export function createInitialSave(): GameSaveData {
  return {
    version: 1,
    timestamp: Date.now(),
    playerLevel: 1,
    playerExp: 0,
    characters: [
      {
        id: 'trailblazer',
        level: 1,
        exp: 0,
        ascension: 0,
        equippedLightCone: null,
        equippedRelics: [null, null, null, null, null, null],
        tracePoints: 0,
        traces: [],
      },
      {
        id: 'danheng',
        level: 1,
        exp: 0,
        ascension: 0,
        equippedLightCone: null,
        equippedRelics: [null, null, null, null, null, null],
        tracePoints: 0,
        traces: [],
      },
      {
        id: 'march7th',
        level: 1,
        exp: 0,
        ascension: 0,
        equippedLightCone: null,
        equippedRelics: [null, null, null, null, null, null],
        tracePoints: 0,
        traces: [],
      },
      {
        id: 'natasha',
        level: 1,
        exp: 0,
        ascension: 0,
        equippedLightCone: null,
        equippedRelics: [null, null, null, null, null, null],
        tracePoints: 0,
        traces: [],
      },
      {
        id: 'himeko',
        level: 1,
        exp: 0,
        ascension: 0,
        equippedLightCone: null,
        equippedRelics: [null, null, null, null, null, null],
        tracePoints: 0,
        traces: [],
      },
      {
        id: 'welt',
        level: 1,
        exp: 0,
        ascension: 0,
        equippedLightCone: null,
        equippedRelics: [null, null, null, null, null, null],
        tracePoints: 0,
        traces: [],
      },
      {
        id: 'seele',
        level: 1,
        exp: 0,
        ascension: 0,
        equippedLightCone: null,
        equippedRelics: [null, null, null, null, null, null],
        tracePoints: 0,
        traces: [],
      },
    ],
    inventory: {
      lightCones: [],
      relics: [],
      materials: {},
    },
    currency: {
      stellarJade: 1600, // 初始送 10 抽
      credits: 10000,
    },
    stages: [
      { stageId: '1-1', cleared: false, bestTime: null, bestCombo: 0, bestRating: null, clearCount: 0 },
      { stageId: '1-2', cleared: false, bestTime: null, bestCombo: 0, bestRating: null, clearCount: 0 },
      { stageId: '1-3', cleared: false, bestTime: null, bestCombo: 0, bestRating: null, clearCount: 0 },
      { stageId: '1-4', cleared: false, bestTime: null, bestCombo: 0, bestRating: null, clearCount: 0 },
      { stageId: '2-1', cleared: false, bestTime: null, bestCombo: 0, bestRating: null, clearCount: 0 },
      { stageId: '2-2', cleared: false, bestTime: null, bestCombo: 0, bestRating: null, clearCount: 0 },
      { stageId: '2-3', cleared: false, bestTime: null, bestCombo: 0, bestRating: null, clearCount: 0 },
    ],
    gacha: {
      totalPulls: 0,
      pity4Star: 0,
      pity5Star: 0,
      history: [],
    },
    settings: {
      muted: false,
      language: 'zh-CN',
    },
  };
}

// 遗器数据定义

export type RelicSlot = 0 | 1 | 2 | 3 | 4 | 5; // 0=头 1=手 2=躯干 3=脚 4=位面球 5=连结绳
export type RelicRarity = 3 | 4 | 5;

export interface RelicStat {
  type: string;
  value: number;
}

export interface RelicConfig {
  id: string;
  setId: string; // 套装 ID
  setName: string;
  slot: RelicSlot;
  rarity: RelicRarity;
  mainStat: RelicStat;
  subStats: RelicStat[];
  level: number;
  maxLevel: number;
}

// 部位名称
export const RELIC_SLOT_NAMES: Record<RelicSlot, string> = {
  0: '头部',
  1: '手部',
  2: '躯干',
  3: '脚部',
  4: '位面球',
  5: '连结绳',
};

// 主属性池（按部位）
export const MAIN_STAT_POOL: Record<RelicSlot, string[]> = {
  0: ['hp'], // 头部固定生命
  1: ['atk'], // 手部固定攻击
  2: ['hp_pct', 'atk_pct', 'def_pct', 'crit_rate', 'crit_dmg', 'healing_bonus'], // 躯干
  3: ['hp_pct', 'atk_pct', 'def_pct', 'speed'], // 脚部
  4: ['hp_pct', 'atk_pct', 'def_pct', 'physical_dmg', 'ice_dmg', 'wind_dmg'], // 位面球
  5: ['hp_pct', 'atk_pct', 'def_pct', 'energy_regen'], // 连结绳
};

// 副属性池
export const SUB_STAT_POOL = [
  'hp', 'atk', 'def',
  'hp_pct', 'atk_pct', 'def_pct',
  'speed', 'crit_rate', 'crit_dmg',
  'effect_hit_rate', 'effect_resist', 'break_effect',
];

// 属性名称映射
export const STAT_NAMES: Record<string, string> = {
  hp: '生命值',
  atk: '攻击力',
  def: '防御力',
  hp_pct: '生命值%',
  atk_pct: '攻击力%',
  def_pct: '防御力%',
  speed: '速度',
  crit_rate: '暴击率',
  crit_dmg: '暴击伤害',
  healing_bonus: '治疗量加成',
  physical_dmg: '物理属性伤害',
  ice_dmg: '冰属性伤害',
  wind_dmg: '风属性伤害',
  energy_regen: '能量恢复效率',
  effect_hit_rate: '效果命中',
  effect_resist: '效果抵抗',
  break_effect: '击破特攻',
};

// 生成随机遗器
export function generateRelic(slot: RelicSlot, rarity: RelicRarity, setId: string): RelicConfig {
  const mainStatType = MAIN_STAT_POOL[slot][Math.floor(Math.random() * MAIN_STAT_POOL[slot].length)];
  const mainStatValue = getMainStatBaseValue(mainStatType, rarity);

  // 生成 2-4 条副属性
  const subStatCount = rarity === 3 ? 2 : rarity === 4 ? 3 : 4;
  const subStats: RelicStat[] = [];
  const usedStats = new Set<string>([mainStatType]);

  for (let i = 0; i < subStatCount; i++) {
    let statType: string;
    do {
      statType = SUB_STAT_POOL[Math.floor(Math.random() * SUB_STAT_POOL.length)];
    } while (usedStats.has(statType));
    usedStats.add(statType);
    subStats.push({
      type: statType,
      value: getSubStatBaseValue(statType, rarity),
    });
  }

  return {
    id: `relic_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    setId,
    setName: getSetName(setId),
    slot,
    rarity,
    mainStat: { type: mainStatType, value: mainStatValue },
    subStats,
    level: 0,
    maxLevel: rarity === 3 ? 9 : rarity === 4 ? 12 : 15,
  };
}

function getMainStatBaseValue(type: string, rarity: RelicRarity): number {
  const baseValues: Record<string, number> = {
    hp: 100 + rarity * 50,
    atk: 20 + rarity * 10,
    def: 15 + rarity * 8,
    hp_pct: 5 + rarity * 2,
    atk_pct: 5 + rarity * 2,
    def_pct: 5 + rarity * 2,
    speed: 5 + rarity * 2,
    crit_rate: 3 + rarity * 1.5,
    crit_dmg: 6 + rarity * 3,
    healing_bonus: 5 + rarity * 2,
    physical_dmg: 5 + rarity * 2,
    ice_dmg: 5 + rarity * 2,
    wind_dmg: 5 + rarity * 2,
    energy_regen: 5 + rarity * 2,
  };
  return baseValues[type] ?? 10;
}

function getSubStatBaseValue(type: string, rarity: RelicRarity): number {
  const baseValues: Record<string, number> = {
    hp: 30 + rarity * 15,
    atk: 8 + rarity * 4,
    def: 6 + rarity * 3,
    hp_pct: 2 + rarity * 1,
    atk_pct: 2 + rarity * 1,
    def_pct: 2 + rarity * 1,
    speed: 2 + rarity * 1,
    crit_rate: 1.5 + rarity * 0.8,
    crit_dmg: 3 + rarity * 1.5,
    effect_hit_rate: 2 + rarity * 1,
    effect_resist: 2 + rarity * 1,
    break_effect: 3 + rarity * 1.5,
  };
  return baseValues[type] ?? 5;
}

function getSetName(setId: string): string {
  const sets: Record<string, string> = {
    set_snow: '雪原猎手',
    set_ice: '冰风迷途',
    set_wind: '晨昏交界',
    set_physical: '街头拳王',
    set_heal: '云无留迹',
    set_def: '净庭教宗',
  };
  return sets[setId] ?? '未知套装';
}

// 强化遗器
export function upgradeRelic(relic: RelicConfig): RelicConfig {
  if (relic.level >= relic.maxLevel) return relic;

  const newLevel = relic.level + 1;
  const newMainStat = { ...relic.mainStat };
  newMainStat.value = getMainStatValueAtLevel(newMainStat.type, relic.rarity, newLevel);

  // 每 3 级随机强化一条副属性
  const newSubStats = [...relic.subStats];
  if (newLevel % 3 === 0 && newSubStats.length > 0) {
    const randomIndex = Math.floor(Math.random() * newSubStats.length);
    newSubStats[randomIndex] = {
      ...newSubStats[randomIndex],
      value: newSubStats[randomIndex].value * 1.2, // 强化 20%
    };
  }

  return {
    ...relic,
    level: newLevel,
    mainStat: newMainStat,
    subStats: newSubStats,
  };
}

function getMainStatValueAtLevel(type: string, rarity: RelicRarity, level: number): number {
  const base = getMainStatBaseValue(type, rarity);
  return Math.floor(base * (1 + level * 0.15)); // 每级 +15%
}

// 分解遗器获得信用点
export function getRelicSalvageValue(relic: RelicConfig): number {
  const baseValue = relic.rarity === 3 ? 500 : relic.rarity === 4 ? 1500 : 5000;
  return Math.floor(baseValue * (1 + relic.level * 0.1));
}

// 计算遗器总属性加成
export function calcRelicTotalStats(relics: (RelicConfig | null)[]): Record<string, number> {
  const total: Record<string, number> = {};

  for (const relic of relics) {
    if (!relic) continue;

    // 主属性
    total[relic.mainStat.type] = (total[relic.mainStat.type] ?? 0) + relic.mainStat.value;

    // 副属性
    for (const sub of relic.subStats) {
      total[sub.type] = (total[sub.type] ?? 0) + sub.value;
    }
  }

  return total;
}

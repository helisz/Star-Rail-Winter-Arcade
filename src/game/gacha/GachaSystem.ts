// 抽卡系统

import { LIGHT_CONES, type LightConeConfig } from '../lightcone/types';
import type { GachaSaveData } from '../save/types';

export interface GachaPoolItem {
  id: string;
  type: 'lightcone' | 'character';
  rarity: number;
  weight: number; // 权重
}

export interface GachaResult {
  item: GachaPoolItem;
  isNew: boolean;
  isPity: boolean; // 是否保底触发
}

// 标准卡池配置
export const STANDARD_POOL: GachaPoolItem[] = [
  // 5★ 光锥 (0.6% 基础概率)
  { id: 'lc_5star_night', type: 'lightcone', rarity: 5, weight: 30 },
  { id: 'lc_5star_battle', type: 'lightcone', rarity: 5, weight: 30 },

  // 4★ 光锥 (5.1% 基础概率)
  { id: 'lc_4star_silence', type: 'lightcone', rarity: 4, weight: 255 },
  { id: 'lc_4star_hunt', type: 'lightcone', rarity: 4, weight: 255 },

  // 3★ 光锥 (94.3% 基础概率)
  { id: 'lc_3star_sword', type: 'lightcone', rarity: 3, weight: 4715 },
  { id: 'lc_3star_bow', type: 'lightcone', rarity: 3, weight: 4715 },
];

// 保底常量
export const PITY_4STAR = 10; // 10 抽必出 4★
export const PITY_5STAR = 50; // 50 抽必出 5★
export const SOFT_PITY_5STAR_START = 40; // 40 抽后开始软保底（概率递增）

// 计算 5★ 概率（含软保底）
export function get5StarRate(pityCount: number): number {
  if (pityCount >= PITY_5STAR - 1) return 1.0; // 硬保底
  if (pityCount >= SOFT_PITY_5STAR_START) {
    // 软保底：从 40 抽开始，每抽递增 6%
    const softPityPulls = pityCount - SOFT_PITY_5STAR_START + 1;
    return Math.min(1.0, 0.006 + softPityPulls * 0.06);
  }
  return 0.006; // 基础概率 0.6%
}

// 计算 4★ 概率
export function get4StarRate(pityCount: number): number {
  if (pityCount >= PITY_4STAR - 1) return 1.0; // 硬保底
  return 0.051; // 基础概率 5.1%
}

// 执行单抽
export function pullSingle(
  gachaData: GachaSaveData,
  ownedLightCones: string[],
  pool: GachaPoolItem[] = STANDARD_POOL
): { result: GachaResult; newGachaData: GachaSaveData } {
  const newPity5 = gachaData.pity5Star + 1;
  const newPity4 = gachaData.pity4Star + 1;

  const rate5 = get5StarRate(gachaData.pity5Star);
  const rate4 = get4StarRate(gachaData.pity4Star);

  const roll = Math.random();
  let selectedRarity: number;
  let isPity = false;

  if (roll < rate5) {
    selectedRarity = 5;
    isPity = gachaData.pity5Star >= SOFT_PITY_5STAR_START;
  } else if (roll < rate5 + rate4) {
    selectedRarity = 4;
    isPity = gachaData.pity4Star >= PITY_4STAR - 1;
  } else {
    selectedRarity = 3;
  }

  // 从对应稀有度中随机选一个
  const candidates = pool.filter((item) => item.rarity === selectedRarity);
  const totalWeight = candidates.reduce((sum, item) => sum + item.weight, 0);
  let weightRoll = Math.random() * totalWeight;
  let selectedItem = candidates[0];

  for (const item of candidates) {
    weightRoll -= item.weight;
    if (weightRoll <= 0) {
      selectedItem = item;
      break;
    }
  }

  // 检查是否已拥有
  const isNew = !ownedLightCones.includes(selectedItem.id);

  // 更新保底计数
  const newGachaData: GachaSaveData = {
    totalPulls: gachaData.totalPulls + 1,
    pity5Star: selectedRarity === 5 ? 0 : newPity5,
    pity4Star: selectedRarity >= 4 ? 0 : newPity4,
    history: [
      ...gachaData.history,
      {
        timestamp: Date.now(),
        itemId: selectedItem.id,
        itemType: selectedItem.type,
        rarity: selectedItem.rarity,
        isNew,
      },
    ],
  };

  return {
    result: {
      item: selectedItem,
      isNew,
      isPity,
    },
    newGachaData,
  };
}

// 执行十连
export function pullTen(
  gachaData: GachaSaveData,
  ownedLightCones: string[],
  pool: GachaPoolItem[] = STANDARD_POOL
): { results: GachaResult[]; newGachaData: GachaSaveData } {
  let currentData = { ...gachaData };
  const results: GachaResult[] = [];
  const currentOwned = [...ownedLightCones];

  for (let i = 0; i < 10; i++) {
    const { result, newGachaData } = pullSingle(currentData, currentOwned, pool);
    results.push(result);
    currentData = newGachaData;

    // 如果是新光锥，加入已拥有列表（影响后续 isNew 判定）
    if (result.isNew) {
      currentOwned.push(result.item.id);
    }
  }

  return { results, newGachaData: currentData };
}

// 获取抽卡消耗
export function getPullCost(count: number): number {
  return count * 160; // 每抽 160 星琼
}

// 检查星琼是否足够
export function canAffordPull(stellarJade: number, count: number): boolean {
  return stellarJade >= getPullCost(count);
}

// 获取光锥显示信息
export function getLightConeDisplayInfo(itemId: string): LightConeConfig | null {
  return LIGHT_CONES[itemId] ?? null;
}

// 获取保底进度描述
export function getPityDescription(gachaData: GachaSaveData): string {
  const pity5 = PITY_5STAR - gachaData.pity5Star;
  const pity4 = PITY_4STAR - gachaData.pity4Star;
  return `5★ 保底: ${pity5} 抽内 | 4★ 保底: ${pity4} 抽内`;
}

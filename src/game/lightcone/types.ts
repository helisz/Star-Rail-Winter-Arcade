// 光锥数据定义

export type LightConeRarity = 3 | 4 | 5;

export interface LightConeConfig {
  id: string;
  name: string;
  rarity: LightConeRarity;
  baseHp: number;
  baseAtk: number;
  baseDef: number;
  // 每级成长
  hpPerLevel: number;
  atkPerLevel: number;
  defPerLevel: number;
  // 被动技能描述
  passiveName: string;
  passiveDesc: string;
  // 外观资源（Spine 插槽替换用）
  texturePath: string; // 武器贴图路径
  vfxColor: number; // 刀光颜色
  // 获取方式
  source: 'gacha' | 'quest' | 'shop';
}

// 光锥数据库
export const LIGHT_CONES: Record<string, LightConeConfig> = {
  // 3★ 光锥
  lc_3star_sword: {
    id: 'lc_3star_sword',
    name: '锋镝',
    rarity: 3,
    baseHp: 38,
    baseAtk: 16,
    baseDef: 12,
    hpPerLevel: 3.8,
    atkPerLevel: 1.6,
    defPerLevel: 1.2,
    passiveName: '锋锐',
    passiveDesc: '装备者攻击力提高 12%',
    texturePath: '/textures/weapons/sword_3star.png',
    vfxColor: 0xcccccc,
    source: 'gacha',
  },
  lc_3star_bow: {
    id: 'lc_3star_bow',
    name: '鸦羽',
    rarity: 3,
    baseHp: 33,
    baseAtk: 18,
    baseDef: 10,
    hpPerLevel: 3.3,
    atkPerLevel: 1.8,
    defPerLevel: 1.0,
    passiveName: '疾风',
    passiveDesc: '装备者速度提高 8%',
    texturePath: '/textures/weapons/bow_3star.png',
    vfxColor: 0x7dd3fc,
    source: 'gacha',
  },

  // 4★ 光锥
  lc_4star_silence: {
    id: 'lc_4star_silence',
    name: '唯有沉默',
    rarity: 4,
    baseHp: 52,
    baseAtk: 24,
    baseDef: 18,
    hpPerLevel: 5.2,
    atkPerLevel: 2.4,
    defPerLevel: 1.8,
    passiveName: '静默之刃',
    passiveDesc: '装备者暴击率提高 16%，攻击时有 20% 概率使目标沉默 2 秒',
    texturePath: '/textures/weapons/sword_4star.png',
    vfxColor: 0xc9a66b,
    source: 'gacha',
  },
  lc_4star_hunt: {
    id: 'lc_4star_hunt',
    name: '星海巡航',
    rarity: 4,
    baseHp: 48,
    baseAtk: 26,
    baseDef: 16,
    hpPerLevel: 4.8,
    atkPerLevel: 2.6,
    defPerLevel: 1.6,
    passiveName: '巡猎',
    passiveDesc: '装备者对生命值低于 50% 的敌人造成伤害提高 24%',
    texturePath: '/textures/weapons/bow_4star.png',
    vfxColor: 0x48b8b0,
    source: 'gacha',
  },

  // 5★ 光锥
  lc_5star_night: {
    id: 'lc_5star_night',
    name: '于夜色中',
    rarity: 5,
    baseHp: 66,
    baseAtk: 33,
    baseDef: 24,
    hpPerLevel: 6.6,
    atkPerLevel: 3.3,
    defPerLevel: 2.4,
    passiveName: '夜色温柔',
    passiveDesc: '装备者暴击伤害提高 36%。攻击暴击时，有 40% 概率额外造成一次 80% 攻击力的伤害',
    texturePath: '/textures/weapons/sword_5star.png',
    vfxColor: 0xf2d18b,
    source: 'gacha',
  },
  lc_5star_battle: {
    id: 'lc_5star_battle',
    name: '但战斗还未结束',
    rarity: 5,
    baseHp: 72,
    baseAtk: 30,
    baseDef: 28,
    hpPerLevel: 7.2,
    atkPerLevel: 3.0,
    defPerLevel: 2.8,
    passiveName: '不灭意志',
    passiveDesc: '装备者生命值上限提高 24%。受到致命伤害时，保留 1 点生命并获得护盾（每场战斗触发 1 次）',
    texturePath: '/textures/weapons/gun_5star.png',
    vfxColor: 0xf59e0b,
    source: 'gacha',
  },
};

// 计算光锥属性
export function calcLightConeStats(config: LightConeConfig, level: number, ascension: number) {
  const effectiveLevel = level + ascension * 10; // 突破增加等级上限
  return {
    hp: Math.floor(config.baseHp + config.hpPerLevel * effectiveLevel),
    atk: Math.floor(config.baseAtk + config.atkPerLevel * effectiveLevel),
    def: Math.floor(config.baseDef + config.defPerLevel * effectiveLevel),
  };
}

// 获取光锥最大等级
export function getMaxLevel(rarity: LightConeRarity, ascension: number): number {
  const baseMax = rarity === 3 ? 40 : rarity === 4 ? 50 : 60;
  return baseMax + ascension * 10;
}

// 获取突破最大阶段
export function getMaxAscension(rarity: LightConeRarity): number {
  return rarity === 3 ? 4 : rarity === 4 ? 5 : 6;
}

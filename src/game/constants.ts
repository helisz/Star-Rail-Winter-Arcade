import type {
  BattleItemConfig,
  BattleItemId,
  CharacterConfig,
  CharacterId,
  StageConfig,
  MaterialConfig,
  MaterialId,
} from './types';

// 360p 基准垂直视口分辨率 + 432px 扩展垂直地图（支持上下平滑滚动）
export const BASE_HEIGHT = 360;
export const BASE_WIDTH_16_9 = 640;

// ===== Wave 区域边界规则 =====
/** 单波区域宽度下限（= 一屏） */
export const MIN_WAVE_WIDTH = 640;
/** 相邻波区域重叠量，避免接缝出现不可达区 */
export const WAVE_OVERLAP = 40;
/** 第一波触发点距左边界距离 */
export const TRIGGER_INSET = 120;
/** 后续波触发点在区域内的相对位置（0-1） */
export const TRIGGER_RATIO = 0.42;
/** 刷怪点距区域边界的留白 */
export const SPAWN_PADDING = 60;
/** 同一批次内敌人最小水平间距 */
export const SPAWN_MIN_GAP = 90;
export const WORLD_HEIGHT = 432;
export const MAX_CAMERA_Y = WORLD_HEIGHT - BASE_HEIGHT; // 72px 垂直滚动空间

// 可行走纵深区间（128px 宽敞纵深带，护栏位于 y = 244）
export const WALK_MIN_Y = 248;
export const WALK_MAX_Y = 376;
export const RAILING_Y = 244;

// 2.5D 纵深 Y 轴移动速度倍率（X:Y ≈ 2.2:1，经典街机透视手感）
export const WALK_Y_SPEED_RATIO = 0.45;
export const AIR_Y_SPEED_RATIO = 0.32;
export const DASH_Y_SPEED_RATIO = 0.28;

/**
 * 场景分层 zIndex 常量（统一在 groundY 坐标空间内）。
 *
 * 实体与 pixelfx 特效的 zIndex 用 worldY（248~376）直接排序，
 * 因此固定层必须落在这个区间之外，语义才不会靠"碰巧"。
 */
/** 地面特效层：低于所有可行走 groundY，永远被实体踩在脚下 */
export const GROUND_LAYER_Z = WALK_MIN_Y - 100;
/** 世界 VFX 层（伤害飘字、普通粒子）：高于所有 groundY，永远浮在最上层 */
export const WORLD_VFX_Z = WALK_MAX_Y + 200;
/** 调试图形层 */
export const DEBUG_LAYER_Z = 9998;

// 移动速度全局加成 40%
export const MOVE_SPEED_MULTIPLIER = 1.4;

// 批次刷怪系统常量
export const MAX_CONCURRENT_BATCHES = 3; // 场上最多同时存在的批次数
export const BATCH_SPAWN_INTERVAL = 3; // 批次之间的刷新间隔（秒）

// 2.5D 透视近大远小缩放范围
export const DEPTH_SCALE_MIN = 0.9;
export const DEPTH_SCALE_MAX = 1.05;

// 2.5D 纵深命中判定阈值（360p 基准）
export const HIT_DEPTH_TOLERANCE = 22;

// 重力与物理参数（自研 2.5D 坐标驱动，严禁 2D 物理引擎）
export const GRAVITY = 900;
export const JUMP_VELOCITY = 295;

// 三阶梯度顿帧参数（轻击 / 重击挑空 / 下砸暴击破韧）
export const HITSTOP_LIGHT = 0.055;
export const HITSTOP_HEAVY = 0.095;
export const HITSTOP_IMPACT = 0.125;
export const HITSTOP_SECONDS = HITSTOP_LIGHT;
// 弹反并入 DASH：冲刺起始的无敌帧内撞上敌人攻击判定 = 完美闪避
export const PARRY_WINDOW_SECONDS = 0.15;
export const PARRY_SP_REWARD = 1; // 完美闪避回 1 点 SP

/**
 * 第二技能（U 键）独立冷却，按角色定位分档。
 *
 * 不消耗 SP —— SP 是战技1 的资源，skill2 是防御/保命向的主动技，
 * 用冷却而非资源约束，避免两个技能抢同一池导致玩家不敢用防御。
 * 数值依据：进攻向短 CD（2.4s），带护盾/回复的长 CD（3.6~4s）。
 */
export const SKILL2_COOLDOWN: Record<string, number> = {
  trailblazer: 3.2, // 挑空 + 30% 护盾
  march7th: 3.0, // 冰箭散射 + 30% 护盾
  danheng: 2.4, // 纯进攻挑空连段
  seele: 2.4, // 幻影突袭位移
  himeko: 3.4, // 熔火范围清怪
  welt: 3.8, // 黑洞聚怪（强控场）
  natasha: 4.0, // 榴弹 + 全队回复
};
/** 未配置角色的兜底冷却 */
export const SKILL2_COOLDOWN_DEFAULT = 3.2;
/** skill2 护盾：占最大生命百分比 */
export const SKILL2_SHIELD_RATIO = 0.3;

// 3 人小队与双资源参数
export const MAX_SP = 5;
export const INITIAL_SP = 3;
export const MAX_ENERGY = 100;
export const BENCH_HEAL_RATE_PER_SEC = 0.015; // 后台每秒回复 1.5% 最大生命
export const BENCH_ENERGY_SHARE = 0.5; // 后台获取能量 50%

// 配色（雅利洛-VI 现代赛博像素风）
export const PALETTE = {
  bgDeep: 0x1b2029,
  bgPanel: 0x2b303a,
  jade: 0x2a7b76,
  jadeBright: 0x48b8b0,
  gold: 0xc9a66b,
  goldBright: 0xf2d18b,
  iceLight: 0x9ce3f5,
  iceDark: 0x3b6e8c,
  snowTop: 0xd9e4ec,
  snowMid: 0xb7c7d6,
  snowShadow: 0x738599,
  danger: 0xe65353,
};

export const BATTLE_ITEMS: Record<BattleItemId, BattleItemConfig> = {
  heal_spray: {
    id: 'heal_spray',
    name: '急救喷雾',
    shortName: '急救',
    description: '立即恢复当前角色 40% 最大生命值',
    color: '#34D399',
  },
  thaw_agent: {
    id: 'thaw_agent',
    name: '解冻剂',
    shortName: '解冻',
    description: '解除冻结/机械臂束缚并获得 3 秒护盾',
    color: '#7DD3FC',
  },
  energy_drink: {
    id: 'energy_drink',
    name: '能量饮料',
    shortName: '能量',
    description: '立即回复 +2 SP 与全队 +35 终结技能量',
    color: '#F2D18B',
  },
};

export const ALL_BATTLE_ITEM_IDS: BattleItemId[] = [
  'heal_spray',
  'thaw_agent',
  'energy_drink',
];

export const CHARACTERS: Record<CharacterId, CharacterConfig> = {
  trailblazer: {
    id: 'trailblazer',
    name: '开拓者',
    title: '银河球棒侠',
    weaponType: '物理球棒',
    element: 'physical',
    maxHp: 1200,
    atk: 118,
    speed: 136,
    primaryColor: 0x2b303a,
    secondaryColor: 0xc9a66b,
    accentColor: 0xe8d5a8,
    vfxColor: 0xf2d18b,
    hexPrimary: '#2B303A',
    hexAccent: '#C9A66B',
    skill1Name: '安息全垒打',
    skill2Name: '前锋冲撞',
    ultimateName: '星尘王牌',
    ultimateQuote: '规则，就是用来打破的！',
  },
  danheng: {
    id: 'danheng',
    name: '丹恒',
    title: '冷面小青龙',
    weaponType: '风系长枪',
    element: 'wind',
    maxHp: 980,
    atk: 135,
    speed: 160,
    primaryColor: 0x1f3d3b,
    secondaryColor: 0x2a7b76,
    accentColor: 0x5eead4,
    vfxColor: 0x48e5c2,
    hexPrimary: '#1F3D3B',
    hexAccent: '#48B8B0',
    skill1Name: '云骑枪术·疾雨',
    skill2Name: '升龙穿云',
    ultimateName: '洞天幻化·长梦一觉',
    ultimateQuote: '生死虚实，一念之间——破！',
  },
  march7th: {
    id: 'march7th',
    name: '三月七',
    title: '六相冰弓手',
    weaponType: '冰系长弓',
    element: 'ice',
    maxHp: 1050,
    atk: 105,
    speed: 144,
    primaryColor: 0x3b4d6b,
    secondaryColor: 0x7dd3fc,
    accentColor: 0xf9a8d4,
    vfxColor: 0x7dd3fc,
    hexPrimary: '#3B4D6B',
    hexAccent: '#7DD3FC',
    skill1Name: '冰霜陷阱',
    skill2Name: '可爱即是正义',
    ultimateName: '冰刻箭雨之时',
    ultimateQuote: '试试本姑娘的厉害吧！',
    isRanged: true,
  },
  natasha: {
    id: 'natasha',
    name: '娜塔莎',
    title: '地火医生',
    weaponType: '物理榴弹炮',
    element: 'physical',
    maxHp: 1320,
    atk: 98,
    speed: 128,
    primaryColor: 0x3d354b,
    secondaryColor: 0x2a7b76,
    accentColor: 0xc9a66b,
    vfxColor: 0xf59e0b,
    hexPrimary: '#3D354B',
    hexAccent: '#F59E0B',
    skill1Name: '镇静榴弹',
    skill2Name: '战地急救',
    ultimateName: '新生之礼',
    ultimateQuote: '乖孩子，打针一点也不痛哦。',
    isRanged: true,
  },
  himeko: {
    id: 'himeko',
    name: '姬子',
    title: '群星的探险家',
    weaponType: '火系大剑',
    element: 'fire',
    maxHp: 1100,
    atk: 85,
    speed: 95,
    primaryColor: 0x7f1d1d,
    secondaryColor: 0xdc2626,
    accentColor: 0xfbbf24,
    vfxColor: 0xef4444,
    hexPrimary: '#7F1D1D',
    hexAccent: '#EF4444',
    skill1Name: '熔火爆裂',
    skill2Name: '余热',
    ultimateName: '天基轨道炮',
    ultimateQuote: '人类从不掩饰掌控星空的欲望，也包括我在内。',
  },
  welt: {
    id: 'welt',
    name: '瓦尔特',
    title: '以世界之名',
    weaponType: '虚数手杖',
    element: 'imaginary',
    maxHp: 950,
    atk: 70,
    speed: 100,
    primaryColor: 0x1e1b4b,
    secondaryColor: 0x6366f1,
    accentColor: 0xa5b4fc,
    vfxColor: 0x818cf8,
    hexPrimary: '#1E1B4B',
    hexAccent: '#818CF8',
    skill1Name: '虚空黑洞',
    skill2Name: '理之律者',
    ultimateName: '时空断裂',
    ultimateQuote: '这份力量的沉重，你一无所知。',
  },
  seele: {
    id: 'seele',
    name: '希儿',
    title: '地火的蝴蝶',
    weaponType: '量子镰刀',
    element: 'quantum',
    maxHp: 900,
    atk: 95,
    speed: 110,
    primaryColor: 0x3b0764,
    secondaryColor: 0x7c3aed,
    accentColor: 0xc084fc,
    vfxColor: 0xa855f7,
    hexPrimary: '#3B0764',
    hexAccent: '#A855F7',
    skill1Name: '幻影突袭',
    skill2Name: '量子纠缠',
    ultimateName: '蝶影纷飞',
    ultimateQuote: '随蝴蝶一起消散吧，旧日的幻影。',
  },
};

export const ALL_CHARACTER_IDS: CharacterId[] = [
  'trailblazer',
  'danheng',
  'march7th',
  'natasha',
  'himeko',
  'welt',
  'seele',
];

export const DEFAULT_SQUAD: CharacterId[] = ['trailblazer', 'danheng', 'march7th'];

export const STAGES: StageConfig[] = [
  {
    id: '1-1',
    code: '1-1',
    name: '寒潮雪原',
    subtitle: '雅利洛-VI · 城郊雪原教学防线',
    theme: 'snowfield',
    enemyLevel: 6,
    worldWidth: 1920,
    description: '击退永冬灾影与霜晶造物，打破补给木箱回血，在第三屏击破精英·巨型霜晶造物的寒冰吐息蓄力。',
    rewards: '首通 160 星琼 + 2,000 信用点 · 解锁 Lv.8',
    waves: [
      // Wave 1: 4批
      {
        id: 1,
        lockMinX: 0,
        lockMaxX: 640,
        triggerX: 120,
        batches: [
          { id: 1, enemies: [
            { type: 'everwinter_shade', xOffset: 430, worldY: 265 },
            { type: 'everwinter_shade', xOffset: 510, worldY: 315 },
            { type: 'everwinter_shade', xOffset: 560, worldY: 285 },
          ]},
          { id: 2, enemies: [
            { type: 'everwinter_shade', xOffset: 480, worldY: 340 },
            { type: 'everwinter_shade', xOffset: 450, worldY: 260 },
            { type: 'everwinter_shade', xOffset: 520, worldY: 300 },
            { type: 'everwinter_shade', xOffset: 580, worldY: 280 },
          ]},
          { id: 3, enemies: [
            { type: 'frostspawn', xOffset: 460, worldY: 270 },
            { type: 'frostspawn', xOffset: 530, worldY: 320 },
            { type: 'everwinter_shade', xOffset: 490, worldY: 290 },
          ]},
          { id: 4, enemies: [
            { type: 'everwinter_shade', xOffset: 440, worldY: 265 },
            { type: 'frostspawn', xOffset: 500, worldY: 310 },
            { type: 'frostspawn', xOffset: 550, worldY: 280 },
            { type: 'everwinter_shade', xOffset: 580, worldY: 330 },
          ]},
        ],
      },
      // Wave 2: 5批
      {
        id: 2,
        lockMinX: 600,
        lockMaxX: 1280,
        triggerX: 885,
        crates: [{ kind: 'med_crate', worldX: 880, worldY: 256 }],
        batches: [
          { id: 1, enemies: [
            { type: 'everwinter_shade', xOffset: 1020, worldY: 258 },
            { type: 'everwinter_shade', xOffset: 1090, worldY: 328 },
            { type: 'frostspawn', xOffset: 1180, worldY: 270 },
          ]},
          { id: 2, enemies: [
            { type: 'frostspawn', xOffset: 1050, worldY: 290 },
            { type: 'frostspawn', xOffset: 1120, worldY: 310 },
            { type: 'everwinter_shade', xOffset: 1150, worldY: 260 },
            { type: 'everwinter_shade', xOffset: 1200, worldY: 330 },
          ]},
          { id: 3, enemies: [
            { type: 'everwinter_shade', xOffset: 1080, worldY: 275 },
            { type: 'frostspawn', xOffset: 1130, worldY: 295 },
            { type: 'frostspawn', xOffset: 1170, worldY: 315 },
          ]},
          { id: 4, enemies: [
            { type: 'frostspawn', xOffset: 1100, worldY: 265 },
            { type: 'everwinter_shade', xOffset: 1140, worldY: 285 },
            { type: 'everwinter_shade', xOffset: 1180, worldY: 305 },
            { type: 'frostspawn', xOffset: 1220, worldY: 325 },
          ]},
          { id: 5, enemies: [
            { type: 'everwinter_shade', xOffset: 1160, worldY: 270 },
            { type: 'frostspawn', xOffset: 1190, worldY: 290 },
            { type: 'frostspawn', xOffset: 1210, worldY: 310 },
            { type: 'everwinter_shade', xOffset: 1230, worldY: 330 },
          ]},
        ],
      },
      // Wave 3: Boss（精英单独1批）
      {
        id: 3,
        lockMinX: 1240,
        lockMaxX: 1920,
        triggerX: 1525,
        isBossWave: true,
        batches: [
          { id: 1, isElite: true, enemies: [
            { type: 'elite_frostspawn', xOffset: 1760, worldY: 292 },
          ]},
        ],
      },
    ],
  },
  {
    id: '1-2',
    code: '1-2',
    name: '银鬃封锁线',
    subtitle: '雅利洛-VI · 残响回廊前哨',
    theme: 'trench',
    enemyLevel: 10,
    worldWidth: 2560,
    description: '银鬃近卫正面持盾格挡（需绕背或用战技破防），齿狼高速扑咬，关底迎战吹哨召唤援军的银鬃尉官。',
    rewards: '首通 240 星琼 + 4,000 信用点 · 解锁 Lv.12',
    waves: [
      // Wave 1: 4批
      {
        id: 1,
        lockMinX: 0,
        lockMaxX: 640,
        triggerX: 120,
        batches: [
          { id: 1, enemies: [
            { type: 'silvermane_guard', xOffset: 430, worldY: 268 },
            { type: 'silvermane_guard', xOffset: 510, worldY: 318 },
            { type: 'silvermane_guard', xOffset: 570, worldY: 290 },
          ]},
          { id: 2, enemies: [
            { type: 'silvermane_guard', xOffset: 460, worldY: 280 },
            { type: 'silvermane_guard', xOffset: 520, worldY: 300 },
            { type: 'automaton_hound', xOffset: 550, worldY: 260 },
          ]},
          { id: 3, enemies: [
            { type: 'automaton_hound', xOffset: 480, worldY: 270 },
            { type: 'silvermane_guard', xOffset: 530, worldY: 310 },
            { type: 'silvermane_guard', xOffset: 580, worldY: 290 },
          ]},
          { id: 4, enemies: [
            { type: 'silvermane_guard', xOffset: 450, worldY: 265 },
            { type: 'automaton_hound', xOffset: 500, worldY: 285 },
            { type: 'automaton_hound', xOffset: 540, worldY: 305 },
            { type: 'silvermane_guard', xOffset: 590, worldY: 325 },
          ]},
        ],
      },
      // Wave 2: 5批
      {
        id: 2,
        lockMinX: 600,
        lockMaxX: 1280,
        triggerX: 885,
        crates: [{ kind: 'med_crate', worldX: 900, worldY: 332 }],
        batches: [
          { id: 1, enemies: [
            { type: 'automaton_hound', xOffset: 1020, worldY: 260 },
            { type: 'automaton_hound', xOffset: 1090, worldY: 325 },
            { type: 'automaton_hound', xOffset: 1150, worldY: 290 },
          ]},
          { id: 2, enemies: [
            { type: 'frostspawn', xOffset: 1050, worldY: 272 },
            { type: 'silvermane_guard', xOffset: 1100, worldY: 300 },
            { type: 'automaton_hound', xOffset: 1140, worldY: 280 },
          ]},
          { id: 3, enemies: [
            { type: 'silvermane_guard', xOffset: 1080, worldY: 265 },
            { type: 'frostspawn', xOffset: 1120, worldY: 285 },
            { type: 'automaton_hound', xOffset: 1160, worldY: 305 },
            { type: 'silvermane_guard', xOffset: 1200, worldY: 325 },
          ]},
          { id: 4, enemies: [
            { type: 'automaton_hound', xOffset: 1060, worldY: 270 },
            { type: 'silvermane_guard', xOffset: 1110, worldY: 290 },
            { type: 'frostspawn', xOffset: 1150, worldY: 310 },
          ]},
          { id: 5, enemies: [
            { type: 'silvermane_guard', xOffset: 1130, worldY: 275 },
            { type: 'automaton_hound', xOffset: 1170, worldY: 295 },
            { type: 'frostspawn', xOffset: 1210, worldY: 315 },
            { type: 'silvermane_guard', xOffset: 1240, worldY: 330 },
          ]},
        ],
      },
      // Wave 3: 5批
      {
        id: 3,
        lockMinX: 1240,
        lockMaxX: 1920,
        triggerX: 1525,
        crates: [
          { kind: 'med_crate', worldX: 1520, worldY: 262 },
          { kind: 'energy_canister', worldX: 1580, worldY: 322 },
        ],
        batches: [
          { id: 1, enemies: [
            { type: 'silvermane_guard', xOffset: 1700, worldY: 274 },
            { type: 'automaton_hound', xOffset: 1760, worldY: 312 },
          ]},
          { id: 2, enemies: [
            { type: 'automaton_hound', xOffset: 1720, worldY: 280 },
            { type: 'silvermane_guard', xOffset: 1750, worldY: 300 },
            { type: 'frostspawn', xOffset: 1780, worldY: 320 },
          ]},
          { id: 3, enemies: [
            { type: 'frostspawn', xOffset: 1680, worldY: 265 },
            { type: 'silvermane_guard', xOffset: 1730, worldY: 285 },
            { type: 'automaton_hound', xOffset: 1770, worldY: 305 },
          ]},
          { id: 4, enemies: [
            { type: 'silvermane_guard', xOffset: 1710, worldY: 270 },
            { type: 'automaton_hound', xOffset: 1740, worldY: 290 },
            { type: 'frostspawn', xOffset: 1790, worldY: 310 },
            { type: 'silvermane_guard', xOffset: 1820, worldY: 330 },
          ]},
          { id: 5, enemies: [
            { type: 'automaton_hound', xOffset: 1760, worldY: 275 },
            { type: 'silvermane_guard', xOffset: 1800, worldY: 295 },
            { type: 'frostspawn', xOffset: 1830, worldY: 315 },
          ]},
        ],
      },
      // Wave 4: Boss
      {
        id: 4,
        lockMinX: 1880,
        lockMaxX: 2560,
        triggerX: 2165,
        isBossWave: true,
        batches: [
          { id: 1, enemies: [
            { type: 'silvermane_guard', xOffset: 2180, worldY: 262 },
            { type: 'silvermane_lieutenant', xOffset: 2320, worldY: 294 },
          ]},
        ],
      },
    ],
  },
  {
    id: '1-3',
    code: '1-3',
    name: '大矿区与机械聚落',
    subtitle: '雅利洛-VI · 下层区史瓦罗防线',
    theme: 'mine',
    enemyLevel: 15,
    worldWidth: 3200,
    description: '迎战空中暴走工蜂与重型霸体灰熊，关底对决史瓦罗：躲避红圈导弹，挣脱或切人打爆辅助机械臂！',
    rewards: '首通 320 星琼 + 8,000 信用点 · 解锁 Lv.16',
    waves: [
      // Wave 1: 4批
      {
        id: 1,
        lockMinX: 0,
        lockMaxX: 640,
        triggerX: 120,
        batches: [
          { id: 1, enemies: [
            { type: 'automaton_beetle', xOffset: 440, worldY: 270 },
            { type: 'automaton_beetle', xOffset: 520, worldY: 316 },
            { type: 'automaton_grizzly', xOffset: 560, worldY: 292 },
          ]},
          { id: 2, enemies: [
            { type: 'automaton_beetle', xOffset: 460, worldY: 280 },
            { type: 'automaton_hound', xOffset: 510, worldY: 300 },
            { type: 'automaton_beetle', xOffset: 550, worldY: 260 },
          ]},
          { id: 3, enemies: [
            { type: 'automaton_hound', xOffset: 480, worldY: 270 },
            { type: 'automaton_beetle', xOffset: 530, worldY: 310 },
            { type: 'automaton_grizzly', xOffset: 580, worldY: 290 },
          ]},
          { id: 4, enemies: [
            { type: 'automaton_beetle', xOffset: 450, worldY: 265 },
            { type: 'automaton_hound', xOffset: 500, worldY: 285 },
            { type: 'automaton_beetle', xOffset: 540, worldY: 305 },
            { type: 'automaton_grizzly', xOffset: 590, worldY: 325 },
          ]},
        ],
      },
      // Wave 2: 5批
      {
        id: 2,
        lockMinX: 600,
        lockMaxX: 1280,
        triggerX: 885,
        batches: [
          { id: 1, enemies: [
            { type: 'automaton_hound', xOffset: 1020, worldY: 264 },
            { type: 'automaton_beetle', xOffset: 1120, worldY: 280 },
            { type: 'automaton_grizzly', xOffset: 1180, worldY: 318 },
          ]},
          { id: 2, enemies: [
            { type: 'automaton_beetle', xOffset: 1050, worldY: 272 },
            { type: 'automaton_hound', xOffset: 1100, worldY: 300 },
            { type: 'automaton_beetle', xOffset: 1140, worldY: 280 },
          ]},
          { id: 3, enemies: [
            { type: 'automaton_grizzly', xOffset: 1080, worldY: 265 },
            { type: 'automaton_beetle', xOffset: 1120, worldY: 285 },
            { type: 'automaton_hound', xOffset: 1160, worldY: 305 },
            { type: 'automaton_beetle', xOffset: 1200, worldY: 325 },
          ]},
          { id: 4, enemies: [
            { type: 'automaton_hound', xOffset: 1060, worldY: 270 },
            { type: 'automaton_beetle', xOffset: 1110, worldY: 290 },
            { type: 'automaton_grizzly', xOffset: 1150, worldY: 310 },
          ]},
          { id: 5, enemies: [
            { type: 'automaton_beetle', xOffset: 1130, worldY: 275 },
            { type: 'automaton_hound', xOffset: 1170, worldY: 295 },
            { type: 'automaton_beetle', xOffset: 1210, worldY: 315 },
            { type: 'automaton_grizzly', xOffset: 1240, worldY: 330 },
          ]},
        ],
      },
      // Wave 3: 5批
      {
        id: 3,
        lockMinX: 1240,
        lockMaxX: 1920,
        triggerX: 1525,
        crates: [
          { kind: 'med_crate', worldX: 1500, worldY: 266 },
          { kind: 'energy_canister', worldX: 1560, worldY: 324 },
        ],
        batches: [
          { id: 1, enemies: [
            { type: 'automaton_beetle', xOffset: 1720, worldY: 290 },
          ]},
          { id: 2, enemies: [
            { type: 'automaton_hound', xOffset: 1700, worldY: 280 },
            { type: 'automaton_beetle', xOffset: 1750, worldY: 300 },
            { type: 'automaton_beetle', xOffset: 1780, worldY: 320 },
          ]},
          { id: 3, enemies: [
            { type: 'automaton_grizzly', xOffset: 1680, worldY: 265 },
            { type: 'automaton_beetle', xOffset: 1730, worldY: 285 },
            { type: 'automaton_hound', xOffset: 1770, worldY: 305 },
          ]},
          { id: 4, enemies: [
            { type: 'automaton_beetle', xOffset: 1710, worldY: 270 },
            { type: 'automaton_hound', xOffset: 1740, worldY: 290 },
            { type: 'automaton_grizzly', xOffset: 1790, worldY: 310 },
            { type: 'automaton_beetle', xOffset: 1820, worldY: 330 },
          ]},
          { id: 5, enemies: [
            { type: 'automaton_hound', xOffset: 1760, worldY: 275 },
            { type: 'automaton_beetle', xOffset: 1800, worldY: 295 },
            { type: 'automaton_beetle', xOffset: 1830, worldY: 315 },
          ]},
        ],
      },
      // Wave 4: 5批
      {
        id: 4,
        lockMinX: 1880,
        lockMaxX: 2560,
        triggerX: 2165,
        batches: [
          { id: 1, enemies: [
            { type: 'automaton_beetle', xOffset: 2000, worldY: 270 },
            { type: 'automaton_hound', xOffset: 2050, worldY: 290 },
            { type: 'automaton_grizzly', xOffset: 2100, worldY: 310 },
          ]},
          { id: 2, enemies: [
            { type: 'automaton_hound', xOffset: 2020, worldY: 265 },
            { type: 'automaton_beetle', xOffset: 2060, worldY: 285 },
            { type: 'automaton_beetle', xOffset: 2120, worldY: 305 },
          ]},
          { id: 3, enemies: [
            { type: 'automaton_grizzly', xOffset: 2040, worldY: 275 },
            { type: 'automaton_beetle', xOffset: 2080, worldY: 295 },
            { type: 'automaton_hound', xOffset: 2140, worldY: 315 },
            { type: 'automaton_beetle', xOffset: 2180, worldY: 330 },
          ]},
          { id: 4, enemies: [
            { type: 'automaton_beetle', xOffset: 2010, worldY: 260 },
            { type: 'automaton_hound', xOffset: 2070, worldY: 280 },
            { type: 'automaton_grizzly', xOffset: 2110, worldY: 300 },
          ]},
          { id: 5, enemies: [
            { type: 'automaton_hound', xOffset: 2030, worldY: 270 },
            { type: 'automaton_beetle', xOffset: 2090, worldY: 290 },
            { type: 'automaton_beetle', xOffset: 2130, worldY: 310 },
            { type: 'automaton_grizzly', xOffset: 2170, worldY: 325 },
          ]},
        ],
      },
      // Wave 5: Boss
      {
        id: 5,
        lockMinX: 2520,
        lockMaxX: 3200,
        triggerX: 2805,
        isBossWave: true,
        batches: [
          { id: 1, enemies: [
            { type: 'automaton_beetle', xOffset: 2280, worldY: 258 },
            { type: 'boss_svarog', xOffset: 2380, worldY: 294 },
          ]},
        ],
      },
    ],
  },
  {
    id: '1-4',
    code: '1-4',
    name: '永冬岭祭坛',
    subtitle: '雅利洛-VI · 章节决战「虚妄之母」',
    theme: 'altar',
    enemyLevel: 20,
    worldWidth: 3840,
    description: '最终决战可可利亚：一阶段优先击碎「无尽寒冬冰柱」破除减伤，二阶段全力削韧打断全屏必杀「创世绝响」！',
    rewards: '首通 600 星琼 + 15,000 信用点 · 解锁 Lv.20',
    waves: [
      // Wave 1: 4批
      {
        id: 1,
        lockMinX: 0,
        lockMaxX: 640,
        triggerX: 120,
        batches: [
          { id: 1, enemies: [
            { type: 'automaton_hound', xOffset: 430, worldY: 266 },
            { type: 'frostspawn', xOffset: 510, worldY: 320 },
            { type: 'automaton_grizzly', xOffset: 560, worldY: 292 },
          ]},
          { id: 2, enemies: [
            { type: 'frostspawn', xOffset: 460, worldY: 280 },
            { type: 'automaton_hound', xOffset: 510, worldY: 300 },
            { type: 'frostspawn', xOffset: 550, worldY: 260 },
          ]},
          { id: 3, enemies: [
            { type: 'automaton_grizzly', xOffset: 480, worldY: 270 },
            { type: 'frostspawn', xOffset: 530, worldY: 310 },
            { type: 'automaton_hound', xOffset: 580, worldY: 290 },
          ]},
          { id: 4, enemies: [
            { type: 'frostspawn', xOffset: 450, worldY: 265 },
            { type: 'automaton_hound', xOffset: 500, worldY: 285 },
            { type: 'frostspawn', xOffset: 540, worldY: 305 },
            { type: 'automaton_grizzly', xOffset: 590, worldY: 325 },
          ]},
        ],
      },
      // Wave 2: 5批
      {
        id: 2,
        lockMinX: 600,
        lockMaxX: 1280,
        triggerX: 885,
        crates: [
          { kind: 'med_crate', worldX: 880, worldY: 262 },
          { kind: 'energy_canister', worldX: 940, worldY: 324 },
        ],
        batches: [
          { id: 1, enemies: [
            { type: 'silvermane_guard', xOffset: 1080, worldY: 274 },
            { type: 'automaton_beetle', xOffset: 1150, worldY: 312 },
          ]},
          { id: 2, enemies: [
            { type: 'automaton_beetle', xOffset: 1050, worldY: 280 },
            { type: 'silvermane_guard', xOffset: 1100, worldY: 300 },
            { type: 'frostspawn', xOffset: 1140, worldY: 260 },
          ]},
          { id: 3, enemies: [
            { type: 'frostspawn', xOffset: 1080, worldY: 270 },
            { type: 'automaton_beetle', xOffset: 1120, worldY: 310 },
            { type: 'silvermane_guard', xOffset: 1160, worldY: 290 },
          ]},
          { id: 4, enemies: [
            { type: 'silvermane_guard', xOffset: 1060, worldY: 265 },
            { type: 'frostspawn', xOffset: 1110, worldY: 285 },
            { type: 'automaton_beetle', xOffset: 1150, worldY: 305 },
            { type: 'frostspawn', xOffset: 1200, worldY: 325 },
          ]},
          { id: 5, enemies: [
            { type: 'automaton_beetle', xOffset: 1130, worldY: 275 },
            { type: 'silvermane_guard', xOffset: 1170, worldY: 295 },
            { type: 'frostspawn', xOffset: 1210, worldY: 315 },
          ]},
        ],
      },
      // Wave 3: 5批
      {
        id: 3,
        lockMinX: 1240,
        lockMaxX: 1920,
        triggerX: 1525,
        batches: [
          { id: 1, enemies: [
            { type: 'frostspawn', xOffset: 1500, worldY: 270 },
            { type: 'automaton_hound', xOffset: 1550, worldY: 290 },
            { type: 'silvermane_guard', xOffset: 1600, worldY: 310 },
          ]},
          { id: 2, enemies: [
            { type: 'automaton_hound', xOffset: 1520, worldY: 265 },
            { type: 'frostspawn', xOffset: 1560, worldY: 285 },
            { type: 'automaton_beetle', xOffset: 1620, worldY: 305 },
          ]},
          { id: 3, enemies: [
            { type: 'silvermane_guard', xOffset: 1540, worldY: 275 },
            { type: 'automaton_hound', xOffset: 1580, worldY: 295 },
            { type: 'frostspawn', xOffset: 1640, worldY: 315 },
            { type: 'automaton_beetle', xOffset: 1680, worldY: 330 },
          ]},
          { id: 4, enemies: [
            { type: 'frostspawn', xOffset: 1510, worldY: 260 },
            { type: 'silvermane_guard', xOffset: 1570, worldY: 280 },
            { type: 'automaton_hound', xOffset: 1610, worldY: 300 },
          ]},
          { id: 5, enemies: [
            { type: 'automaton_beetle', xOffset: 1530, worldY: 270 },
            { type: 'frostspawn', xOffset: 1590, worldY: 290 },
            { type: 'silvermane_guard', xOffset: 1630, worldY: 310 },
            { type: 'automaton_hound', xOffset: 1670, worldY: 325 },
          ]},
        ],
      },
      // Wave 4: 5批
      {
        id: 4,
        lockMinX: 1880,
        lockMaxX: 2560,
        triggerX: 2165,
        batches: [
          { id: 1, enemies: [
            { type: 'frostspawn', xOffset: 1750, worldY: 270 },
            { type: 'automaton_hound', xOffset: 1800, worldY: 290 },
            { type: 'silvermane_guard', xOffset: 1850, worldY: 310 },
          ]},
          { id: 2, enemies: [
            { type: 'automaton_beetle', xOffset: 1770, worldY: 265 },
            { type: 'frostspawn', xOffset: 1810, worldY: 285 },
            { type: 'automaton_hound', xOffset: 1870, worldY: 305 },
          ]},
          { id: 3, enemies: [
            { type: 'silvermane_guard', xOffset: 1790, worldY: 275 },
            { type: 'automaton_beetle', xOffset: 1830, worldY: 295 },
            { type: 'frostspawn', xOffset: 1890, worldY: 315 },
            { type: 'automaton_hound', xOffset: 1930, worldY: 330 },
          ]},
          { id: 4, enemies: [
            { type: 'automaton_hound', xOffset: 1760, worldY: 260 },
            { type: 'silvermane_guard', xOffset: 1820, worldY: 280 },
            { type: 'frostspawn', xOffset: 1860, worldY: 300 },
          ]},
          { id: 5, enemies: [
            { type: 'frostspawn', xOffset: 1780, worldY: 270 },
            { type: 'automaton_beetle', xOffset: 1840, worldY: 290 },
            { type: 'silvermane_guard', xOffset: 1880, worldY: 310 },
            { type: 'automaton_hound', xOffset: 1920, worldY: 325 },
          ]},
        ],
      },
      // Wave 5: 5批
      {
        id: 5,
        lockMinX: 2520,
        lockMaxX: 3200,
        triggerX: 2805,
        batches: [
          { id: 1, enemies: [
            { type: 'frostspawn', xOffset: 2050, worldY: 270 },
            { type: 'automaton_hound', xOffset: 2100, worldY: 290 },
            { type: 'silvermane_guard', xOffset: 2150, worldY: 310 },
          ]},
          { id: 2, enemies: [
            { type: 'automaton_beetle', xOffset: 2070, worldY: 265 },
            { type: 'frostspawn', xOffset: 2110, worldY: 285 },
            { type: 'automaton_hound', xOffset: 2170, worldY: 305 },
          ]},
          { id: 3, enemies: [
            { type: 'silvermane_guard', xOffset: 2090, worldY: 275 },
            { type: 'automaton_beetle', xOffset: 2130, worldY: 295 },
            { type: 'frostspawn', xOffset: 2190, worldY: 315 },
            { type: 'automaton_hound', xOffset: 2230, worldY: 330 },
          ]},
          { id: 4, enemies: [
            { type: 'automaton_hound', xOffset: 2060, worldY: 260 },
            { type: 'silvermane_guard', xOffset: 2120, worldY: 280 },
            { type: 'frostspawn', xOffset: 2160, worldY: 300 },
          ]},
          { id: 5, enemies: [
            { type: 'frostspawn', xOffset: 2080, worldY: 270 },
            { type: 'automaton_beetle', xOffset: 2140, worldY: 290 },
            { type: 'silvermane_guard', xOffset: 2180, worldY: 310 },
            { type: 'automaton_hound', xOffset: 2220, worldY: 325 },
          ]},
        ],
      },
      // Wave 6: Boss
      {
        id: 6,
        lockMinX: 3160,
        lockMaxX: 3840,
        triggerX: 3445,
        isBossWave: true,
        batches: [
          { id: 1, enemies: [
            { type: 'boss_cocolia', xOffset: 2400, worldY: 292 },
          ]},
        ],
      },
    ],
  },
  {
    id: '1-5',
    code: '1-5',
    name: '星核决战',
    subtitle: '雅利洛-VI · 最终决战「星核可可利亚」',
    theme: 'altar',
    enemyLevel: 25,
    worldWidth: 3840,
    description: '星核完全觉醒的可可利亚：三阶段形态变化，冰柱召唤频率提升，创世绝响伤害翻倍！',
    rewards: '首通 1000 星琼 + 30,000 信用点 · 解锁 Lv.25',
    waves: [
      // Wave 1: 5批
      {
        id: 1,
        lockMinX: 0,
        lockMaxX: 640,
        triggerX: 120,
        batches: [
          { id: 1, enemies: [
            { type: 'frostspawn', xOffset: 430, worldY: 265 },
            { type: 'frostspawn', xOffset: 510, worldY: 315 },
            { type: 'elite_frostspawn', xOffset: 560, worldY: 285 },
          ]},
          { id: 2, enemies: [
            { type: 'frostspawn', xOffset: 460, worldY: 280 },
            { type: 'elite_frostspawn', xOffset: 510, worldY: 300 },
            { type: 'frostspawn', xOffset: 550, worldY: 260 },
          ]},
          { id: 3, enemies: [
            { type: 'elite_frostspawn', xOffset: 480, worldY: 270 },
            { type: 'frostspawn', xOffset: 530, worldY: 310 },
            { type: 'frostspawn', xOffset: 580, worldY: 290 },
          ]},
          { id: 4, enemies: [
            { type: 'frostspawn', xOffset: 450, worldY: 265 },
            { type: 'elite_frostspawn', xOffset: 500, worldY: 285 },
            { type: 'frostspawn', xOffset: 540, worldY: 305 },
            { type: 'frostspawn', xOffset: 590, worldY: 325 },
          ]},
          { id: 5, enemies: [
            { type: 'elite_frostspawn', xOffset: 470, worldY: 275 },
            { type: 'frostspawn', xOffset: 520, worldY: 295 },
            { type: 'frostspawn', xOffset: 570, worldY: 315 },
          ]},
        ],
      },
      // Wave 2: 5批
      {
        id: 2,
        lockMinX: 600,
        lockMaxX: 1280,
        triggerX: 885,
        crates: [
          { kind: 'med_crate', worldX: 880, worldY: 262 },
          { kind: 'energy_canister', worldX: 940, worldY: 324 },
        ],
        batches: [
          { id: 1, enemies: [
            { type: 'silvermane_guard', xOffset: 1080, worldY: 274 },
            { type: 'automaton_beetle', xOffset: 1150, worldY: 312 },
            { type: 'elite_frostspawn', xOffset: 1210, worldY: 280 },
          ]},
          { id: 2, enemies: [
            { type: 'automaton_beetle', xOffset: 1050, worldY: 280 },
            { type: 'silvermane_guard', xOffset: 1100, worldY: 300 },
            { type: 'elite_frostspawn', xOffset: 1140, worldY: 260 },
          ]},
          { id: 3, enemies: [
            { type: 'elite_frostspawn', xOffset: 1080, worldY: 270 },
            { type: 'automaton_beetle', xOffset: 1120, worldY: 310 },
            { type: 'silvermane_guard', xOffset: 1160, worldY: 290 },
          ]},
          { id: 4, enemies: [
            { type: 'silvermane_guard', xOffset: 1060, worldY: 265 },
            { type: 'elite_frostspawn', xOffset: 1110, worldY: 285 },
            { type: 'automaton_beetle', xOffset: 1150, worldY: 305 },
            { type: 'frostspawn', xOffset: 1200, worldY: 325 },
          ]},
          { id: 5, enemies: [
            { type: 'automaton_beetle', xOffset: 1130, worldY: 275 },
            { type: 'silvermane_guard', xOffset: 1170, worldY: 295 },
            { type: 'elite_frostspawn', xOffset: 1210, worldY: 315 },
          ]},
        ],
      },
      // Wave 3: 5批
      {
        id: 3,
        lockMinX: 1240,
        lockMaxX: 1920,
        triggerX: 1525,
        batches: [
          { id: 1, enemies: [
            { type: 'frostspawn', xOffset: 1500, worldY: 270 },
            { type: 'automaton_hound', xOffset: 1550, worldY: 290 },
            { type: 'elite_frostspawn', xOffset: 1600, worldY: 310 },
          ]},
          { id: 2, enemies: [
            { type: 'automaton_hound', xOffset: 1520, worldY: 265 },
            { type: 'frostspawn', xOffset: 1560, worldY: 285 },
            { type: 'elite_frostspawn', xOffset: 1620, worldY: 305 },
          ]},
          { id: 3, enemies: [
            { type: 'elite_frostspawn', xOffset: 1540, worldY: 275 },
            { type: 'automaton_hound', xOffset: 1580, worldY: 295 },
            { type: 'frostspawn', xOffset: 1640, worldY: 315 },
            { type: 'automaton_beetle', xOffset: 1680, worldY: 330 },
          ]},
          { id: 4, enemies: [
            { type: 'frostspawn', xOffset: 1510, worldY: 260 },
            { type: 'elite_frostspawn', xOffset: 1570, worldY: 280 },
            { type: 'automaton_hound', xOffset: 1610, worldY: 300 },
          ]},
          { id: 5, enemies: [
            { type: 'automaton_beetle', xOffset: 1530, worldY: 270 },
            { type: 'frostspawn', xOffset: 1590, worldY: 290 },
            { type: 'elite_frostspawn', xOffset: 1630, worldY: 310 },
            { type: 'automaton_hound', xOffset: 1670, worldY: 325 },
          ]},
        ],
      },
      // Wave 4: 5批
      {
        id: 4,
        lockMinX: 1880,
        lockMaxX: 2560,
        triggerX: 2165,
        batches: [
          { id: 1, enemies: [
            { type: 'frostspawn', xOffset: 1750, worldY: 270 },
            { type: 'automaton_hound', xOffset: 1800, worldY: 290 },
            { type: 'elite_frostspawn', xOffset: 1850, worldY: 310 },
          ]},
          { id: 2, enemies: [
            { type: 'automaton_beetle', xOffset: 1770, worldY: 265 },
            { type: 'frostspawn', xOffset: 1810, worldY: 285 },
            { type: 'elite_frostspawn', xOffset: 1870, worldY: 305 },
          ]},
          { id: 3, enemies: [
            { type: 'elite_frostspawn', xOffset: 1790, worldY: 275 },
            { type: 'automaton_beetle', xOffset: 1830, worldY: 295 },
            { type: 'frostspawn', xOffset: 1890, worldY: 315 },
            { type: 'automaton_hound', xOffset: 1930, worldY: 330 },
          ]},
          { id: 4, enemies: [
            { type: 'automaton_hound', xOffset: 1760, worldY: 260 },
            { type: 'elite_frostspawn', xOffset: 1820, worldY: 280 },
            { type: 'frostspawn', xOffset: 1860, worldY: 300 },
          ]},
          { id: 5, enemies: [
            { type: 'frostspawn', xOffset: 1780, worldY: 270 },
            { type: 'automaton_beetle', xOffset: 1840, worldY: 290 },
            { type: 'elite_frostspawn', xOffset: 1880, worldY: 310 },
            { type: 'automaton_hound', xOffset: 1920, worldY: 325 },
          ]},
        ],
      },
      // Wave 5: 5批
      {
        id: 5,
        lockMinX: 2520,
        lockMaxX: 3200,
        triggerX: 2805,
        batches: [
          { id: 1, enemies: [
            { type: 'frostspawn', xOffset: 2050, worldY: 270 },
            { type: 'automaton_hound', xOffset: 2100, worldY: 290 },
            { type: 'elite_frostspawn', xOffset: 2150, worldY: 310 },
          ]},
          { id: 2, enemies: [
            { type: 'automaton_beetle', xOffset: 2070, worldY: 265 },
            { type: 'frostspawn', xOffset: 2110, worldY: 285 },
            { type: 'elite_frostspawn', xOffset: 2170, worldY: 305 },
          ]},
          { id: 3, enemies: [
            { type: 'elite_frostspawn', xOffset: 2090, worldY: 275 },
            { type: 'automaton_beetle', xOffset: 2130, worldY: 295 },
            { type: 'frostspawn', xOffset: 2190, worldY: 315 },
            { type: 'automaton_hound', xOffset: 2230, worldY: 330 },
          ]},
          { id: 4, enemies: [
            { type: 'automaton_hound', xOffset: 2060, worldY: 260 },
            { type: 'elite_frostspawn', xOffset: 2120, worldY: 280 },
            { type: 'frostspawn', xOffset: 2160, worldY: 300 },
          ]},
          { id: 5, enemies: [
            { type: 'frostspawn', xOffset: 2080, worldY: 270 },
            { type: 'automaton_beetle', xOffset: 2140, worldY: 290 },
            { type: 'elite_frostspawn', xOffset: 2180, worldY: 310 },
            { type: 'automaton_hound', xOffset: 2220, worldY: 325 },
          ]},
        ],
      },
      // Wave 6: Boss
      {
        id: 6,
        lockMinX: 3160,
        lockMaxX: 3840,
        triggerX: 3445,
        isBossWave: true,
        batches: [
          { id: 1, enemies: [
            { type: 'boss_cocolia', xOffset: 2400, worldY: 292 },
          ]},
        ],
      },
    ],
  },
  {
    id: '2-1',
    code: '2-1',
    name: '永冬岭深处',
    subtitle: '雅利洛-VI · 极寒试炼',
    theme: 'snowfield',
    enemyLevel: 25,
    worldWidth: 3200,
    description: '深入永冬岭：滑冰地面惯性增强，小心冰冻陷阱与自爆机器人，关底可可利亚再次登场！',
    rewards: '首通 800 星琼 + 20,000 信用点 · 解锁 Lv.25',
    waves: [
      // Wave 1: 4批
      {
        id: 1,
        lockMinX: 0,
        lockMaxX: 640,
        triggerX: 120,
        batches: [
          { id: 1, enemies: [
            { type: 'frostspawn', xOffset: 430, worldY: 265 },
            { type: 'frostspawn', xOffset: 510, worldY: 315 },
            { type: 'exploder_bot', xOffset: 560, worldY: 285 },
          ]},
          { id: 2, enemies: [
            { type: 'frostspawn', xOffset: 460, worldY: 280 },
            { type: 'exploder_bot', xOffset: 510, worldY: 300 },
            { type: 'frostspawn', xOffset: 550, worldY: 260 },
          ]},
          { id: 3, enemies: [
            { type: 'exploder_bot', xOffset: 480, worldY: 270 },
            { type: 'frostspawn', xOffset: 530, worldY: 310 },
            { type: 'frostspawn', xOffset: 580, worldY: 290 },
          ]},
          { id: 4, enemies: [
            { type: 'frostspawn', xOffset: 450, worldY: 265 },
            { type: 'exploder_bot', xOffset: 500, worldY: 285 },
            { type: 'frostspawn', xOffset: 540, worldY: 305 },
            { type: 'exploder_bot', xOffset: 590, worldY: 325 },
          ]},
        ],
      },
      // Wave 2: 5批
      {
        id: 2,
        lockMinX: 600,
        lockMaxX: 1280,
        triggerX: 885,
        crates: [{ kind: 'med_crate', worldX: 880, worldY: 256 }],
        batches: [
          { id: 1, enemies: [
            { type: 'sniper', xOffset: 1020, worldY: 258 },
            { type: 'exploder_bot', xOffset: 1090, worldY: 328 },
            { type: 'frostspawn', xOffset: 1180, worldY: 270 },
          ]},
          { id: 2, enemies: [
            { type: 'exploder_bot', xOffset: 1050, worldY: 280 },
            { type: 'sniper', xOffset: 1100, worldY: 300 },
            { type: 'frostspawn', xOffset: 1140, worldY: 260 },
          ]},
          { id: 3, enemies: [
            { type: 'frostspawn', xOffset: 1080, worldY: 270 },
            { type: 'exploder_bot', xOffset: 1120, worldY: 310 },
            { type: 'sniper', xOffset: 1160, worldY: 290 },
          ]},
          { id: 4, enemies: [
            { type: 'sniper', xOffset: 1060, worldY: 265 },
            { type: 'frostspawn', xOffset: 1110, worldY: 285 },
            { type: 'exploder_bot', xOffset: 1150, worldY: 305 },
            { type: 'frostspawn', xOffset: 1200, worldY: 325 },
          ]},
          { id: 5, enemies: [
            { type: 'exploder_bot', xOffset: 1130, worldY: 275 },
            { type: 'sniper', xOffset: 1170, worldY: 295 },
            { type: 'frostspawn', xOffset: 1210, worldY: 315 },
          ]},
        ],
      },
      // Wave 3: 5批
      {
        id: 3,
        lockMinX: 1240,
        lockMaxX: 1920,
        triggerX: 1525,
        crates: [
          { kind: 'med_crate', worldX: 1520, worldY: 262 },
          { kind: 'energy_canister', worldX: 1580, worldY: 322 },
        ],
        batches: [
          { id: 1, enemies: [
            { type: 'shield_guardian', xOffset: 1700, worldY: 274 },
            { type: 'sniper', xOffset: 1760, worldY: 312 },
          ]},
          { id: 2, enemies: [
            { type: 'sniper', xOffset: 1720, worldY: 280 },
            { type: 'shield_guardian', xOffset: 1750, worldY: 300 },
            { type: 'exploder_bot', xOffset: 1780, worldY: 320 },
          ]},
          { id: 3, enemies: [
            { type: 'exploder_bot', xOffset: 1680, worldY: 265 },
            { type: 'sniper', xOffset: 1730, worldY: 285 },
            { type: 'shield_guardian', xOffset: 1770, worldY: 305 },
          ]},
          { id: 4, enemies: [
            { type: 'shield_guardian', xOffset: 1710, worldY: 270 },
            { type: 'exploder_bot', xOffset: 1740, worldY: 290 },
            { type: 'sniper', xOffset: 1790, worldY: 310 },
            { type: 'frostspawn', xOffset: 1820, worldY: 330 },
          ]},
          { id: 5, enemies: [
            { type: 'sniper', xOffset: 1760, worldY: 275 },
            { type: 'shield_guardian', xOffset: 1800, worldY: 295 },
            { type: 'exploder_bot', xOffset: 1830, worldY: 315 },
          ]},
        ],
      },
      // Wave 4: 5批
      {
        id: 4,
        lockMinX: 1880,
        lockMaxX: 2560,
        triggerX: 2165,
        batches: [
          { id: 1, enemies: [
            { type: 'healer', xOffset: 2050, worldY: 262 },
            { type: 'shield_guardian', xOffset: 2100, worldY: 290 },
            { type: 'sniper', xOffset: 2150, worldY: 310 },
          ]},
          { id: 2, enemies: [
            { type: 'sniper', xOffset: 2070, worldY: 265 },
            { type: 'healer', xOffset: 2110, worldY: 285 },
            { type: 'exploder_bot', xOffset: 2170, worldY: 305 },
          ]},
          { id: 3, enemies: [
            { type: 'exploder_bot', xOffset: 2090, worldY: 275 },
            { type: 'sniper', xOffset: 2130, worldY: 295 },
            { type: 'healer', xOffset: 2190, worldY: 315 },
            { type: 'shield_guardian', xOffset: 2230, worldY: 330 },
          ]},
          { id: 4, enemies: [
            { type: 'shield_guardian', xOffset: 2060, worldY: 260 },
            { type: 'exploder_bot', xOffset: 2120, worldY: 280 },
            { type: 'sniper', xOffset: 2160, worldY: 300 },
          ]},
          { id: 5, enemies: [
            { type: 'sniper', xOffset: 2080, worldY: 270 },
            { type: 'healer', xOffset: 2140, worldY: 290 },
            { type: 'exploder_bot', xOffset: 2180, worldY: 310 },
            { type: 'shield_guardian', xOffset: 2220, worldY: 325 },
          ]},
        ],
      },
      // Wave 5: Boss
      {
        id: 5,
        lockMinX: 2520,
        lockMaxX: 3200,
        triggerX: 2805,
        isBossWave: true,
        batches: [
          { id: 1, enemies: [
            { type: 'healer', xOffset: 2280, worldY: 262 },
            { type: 'boss_cocolia', xOffset: 2380, worldY: 294 },
          ]},
        ],
      },
    ],
  },
  {
    id: '2-2',
    code: '2-2',
    name: '机械聚落核心',
    subtitle: '雅利洛-VI · 史瓦罗的终极防线',
    theme: 'mine',
    enemyLevel: 30,
    worldWidth: 3840,
    description: '突破机械聚落：移动平台与激光栅栏交错，自爆机器人成群出现，史瓦罗进入狂暴模式！',
    rewards: '首通 1000 星琼 + 25,000 信用点 · 解锁 Lv.30',
    waves: [
      // Wave 1: 5批
      {
        id: 1,
        lockMinX: 0,
        lockMaxX: 640,
        triggerX: 120,
        batches: [
          { id: 1, enemies: [
            { type: 'exploder_bot', xOffset: 430, worldY: 270 },
            { type: 'exploder_bot', xOffset: 520, worldY: 316 },
            { type: 'automaton_grizzly', xOffset: 560, worldY: 292 },
          ]},
          { id: 2, enemies: [
            { type: 'exploder_bot', xOffset: 460, worldY: 280 },
            { type: 'automaton_grizzly', xOffset: 510, worldY: 300 },
            { type: 'exploder_bot', xOffset: 550, worldY: 260 },
          ]},
          { id: 3, enemies: [
            { type: 'automaton_grizzly', xOffset: 480, worldY: 270 },
            { type: 'exploder_bot', xOffset: 530, worldY: 310 },
            { type: 'exploder_bot', xOffset: 580, worldY: 290 },
          ]},
          { id: 4, enemies: [
            { type: 'exploder_bot', xOffset: 450, worldY: 265 },
            { type: 'automaton_grizzly', xOffset: 500, worldY: 285 },
            { type: 'exploder_bot', xOffset: 540, worldY: 305 },
            { type: 'exploder_bot', xOffset: 590, worldY: 325 },
          ]},
          { id: 5, enemies: [
            { type: 'automaton_grizzly', xOffset: 470, worldY: 275 },
            { type: 'exploder_bot', xOffset: 520, worldY: 295 },
            { type: 'exploder_bot', xOffset: 570, worldY: 315 },
          ]},
        ],
      },
      // Wave 2: 5批
      {
        id: 2,
        lockMinX: 600,
        lockMaxX: 1280,
        triggerX: 885,
        batches: [
          { id: 1, enemies: [
            { type: 'shield_guardian', xOffset: 1020, worldY: 264 },
            { type: 'automaton_beetle', xOffset: 1120, worldY: 280 },
            { type: 'exploder_bot', xOffset: 1180, worldY: 318 },
          ]},
          { id: 2, enemies: [
            { type: 'automaton_beetle', xOffset: 1050, worldY: 272 },
            { type: 'shield_guardian', xOffset: 1100, worldY: 300 },
            { type: 'exploder_bot', xOffset: 1140, worldY: 280 },
          ]},
          { id: 3, enemies: [
            { type: 'exploder_bot', xOffset: 1080, worldY: 265 },
            { type: 'automaton_beetle', xOffset: 1120, worldY: 285 },
            { type: 'shield_guardian', xOffset: 1160, worldY: 305 },
            { type: 'exploder_bot', xOffset: 1200, worldY: 325 },
          ]},
          { id: 4, enemies: [
            { type: 'shield_guardian', xOffset: 1060, worldY: 270 },
            { type: 'exploder_bot', xOffset: 1110, worldY: 290 },
            { type: 'automaton_beetle', xOffset: 1150, worldY: 310 },
          ]},
          { id: 5, enemies: [
            { type: 'automaton_beetle', xOffset: 1130, worldY: 275 },
            { type: 'shield_guardian', xOffset: 1170, worldY: 295 },
            { type: 'exploder_bot', xOffset: 1210, worldY: 315 },
            { type: 'exploder_bot', xOffset: 1240, worldY: 330 },
          ]},
        ],
      },
      // Wave 3: 5批
      {
        id: 3,
        lockMinX: 1240,
        lockMaxX: 1920,
        triggerX: 1525,
        crates: [
          { kind: 'med_crate', worldX: 1500, worldY: 266 },
          { kind: 'energy_canister', worldX: 1560, worldY: 324 },
        ],
        batches: [
          { id: 1, enemies: [
            { type: 'sniper', xOffset: 1620, worldY: 258 },
            { type: 'healer', xOffset: 1720, worldY: 290 },
            { type: 'shield_guardian', xOffset: 1780, worldY: 320 },
          ]},
          { id: 2, enemies: [
            { type: 'healer', xOffset: 1650, worldY: 280 },
            { type: 'sniper', xOffset: 1700, worldY: 300 },
            { type: 'exploder_bot', xOffset: 1740, worldY: 260 },
          ]},
          { id: 3, enemies: [
            { type: 'shield_guardian', xOffset: 1680, worldY: 270 },
            { type: 'healer', xOffset: 1720, worldY: 310 },
            { type: 'sniper', xOffset: 1760, worldY: 290 },
          ]},
          { id: 4, enemies: [
            { type: 'sniper', xOffset: 1660, worldY: 265 },
            { type: 'shield_guardian', xOffset: 1710, worldY: 285 },
            { type: 'healer', xOffset: 1750, worldY: 305 },
            { type: 'exploder_bot', xOffset: 1800, worldY: 325 },
          ]},
          { id: 5, enemies: [
            { type: 'exploder_bot', xOffset: 1730, worldY: 275 },
            { type: 'sniper', xOffset: 1770, worldY: 295 },
            { type: 'healer', xOffset: 1810, worldY: 315 },
          ]},
        ],
      },
      // Wave 4: 5批
      {
        id: 4,
        lockMinX: 1880,
        lockMaxX: 2560,
        triggerX: 2165,
        batches: [
          { id: 1, enemies: [
            { type: 'automaton_beetle', xOffset: 2000, worldY: 270 },
            { type: 'exploder_bot', xOffset: 2050, worldY: 290 },
            { type: 'shield_guardian', xOffset: 2100, worldY: 310 },
          ]},
          { id: 2, enemies: [
            { type: 'exploder_bot', xOffset: 2020, worldY: 265 },
            { type: 'automaton_beetle', xOffset: 2060, worldY: 285 },
            { type: 'sniper', xOffset: 2120, worldY: 305 },
          ]},
          { id: 3, enemies: [
            { type: 'shield_guardian', xOffset: 2040, worldY: 275 },
            { type: 'exploder_bot', xOffset: 2080, worldY: 295 },
            { type: 'automaton_beetle', xOffset: 2140, worldY: 315 },
            { type: 'healer', xOffset: 2180, worldY: 330 },
          ]},
          { id: 4, enemies: [
            { type: 'automaton_beetle', xOffset: 2010, worldY: 260 },
            { type: 'shield_guardian', xOffset: 2070, worldY: 280 },
            { type: 'exploder_bot', xOffset: 2110, worldY: 300 },
          ]},
          { id: 5, enemies: [
            { type: 'exploder_bot', xOffset: 2030, worldY: 270 },
            { type: 'automaton_beetle', xOffset: 2090, worldY: 290 },
            { type: 'sniper', xOffset: 2130, worldY: 310 },
            { type: 'shield_guardian', xOffset: 2170, worldY: 325 },
          ]},
        ],
      },
      // Wave 5: 5批
      {
        id: 5,
        lockMinX: 2520,
        lockMaxX: 3200,
        triggerX: 2805,
        batches: [
          { id: 1, enemies: [
            { type: 'exploder_bot', xOffset: 2300, worldY: 270 },
            { type: 'automaton_beetle', xOffset: 2350, worldY: 290 },
            { type: 'shield_guardian', xOffset: 2400, worldY: 310 },
          ]},
          { id: 2, enemies: [
            { type: 'automaton_beetle', xOffset: 2320, worldY: 265 },
            { type: 'exploder_bot', xOffset: 2360, worldY: 285 },
            { type: 'sniper', xOffset: 2420, worldY: 305 },
          ]},
          { id: 3, enemies: [
            { type: 'shield_guardian', xOffset: 2340, worldY: 275 },
            { type: 'automaton_beetle', xOffset: 2380, worldY: 295 },
            { type: 'exploder_bot', xOffset: 2440, worldY: 315 },
            { type: 'healer', xOffset: 2480, worldY: 330 },
          ]},
          { id: 4, enemies: [
            { type: 'exploder_bot', xOffset: 2310, worldY: 260 },
            { type: 'shield_guardian', xOffset: 2370, worldY: 280 },
            { type: 'automaton_beetle', xOffset: 2410, worldY: 300 },
          ]},
          { id: 5, enemies: [
            { type: 'automaton_beetle', xOffset: 2330, worldY: 270 },
            { type: 'exploder_bot', xOffset: 2390, worldY: 290 },
            { type: 'sniper', xOffset: 2430, worldY: 310 },
            { type: 'shield_guardian', xOffset: 2470, worldY: 325 },
          ]},
        ],
      },
      // Wave 6: Boss
      {
        id: 6,
        lockMinX: 3160,
        lockMaxX: 3840,
        triggerX: 3445,
        isBossWave: true,
        batches: [
          { id: 1, enemies: [
            { type: 'automaton_beetle', xOffset: 2680, worldY: 258 },
            { type: 'exploder_bot', xOffset: 2750, worldY: 310 },
            { type: 'boss_svarog', xOffset: 2820, worldY: 294 },
          ]},
        ],
      },
    ],
  },
  {
    id: '2-3',
    code: '2-3',
    name: '星穹列车',
    subtitle: '星穹列车 · 双 Boss 连战',
    theme: 'altar',
    enemyLevel: 35,
    worldWidth: 3200,
    description: '最终试炼：低重力环境下连续迎战史瓦罗与可可利亚，注意氧气补给与太空裂缝！',
    rewards: '首通 1500 星琼 + 50,000 信用点 · 解锁 Lv.35',
    waves: [
      // Wave 1: 5批
      {
        id: 1,
        lockMinX: 0,
        lockMaxX: 640,
        triggerX: 120,
        batches: [
          { id: 1, enemies: [
            { type: 'automaton_beetle', xOffset: 430, worldY: 266 },
            { type: 'frostspawn', xOffset: 510, worldY: 320 },
            { type: 'exploder_bot', xOffset: 560, worldY: 292 },
          ]},
          { id: 2, enemies: [
            { type: 'frostspawn', xOffset: 460, worldY: 280 },
            { type: 'automaton_beetle', xOffset: 510, worldY: 300 },
            { type: 'exploder_bot', xOffset: 550, worldY: 260 },
          ]},
          { id: 3, enemies: [
            { type: 'exploder_bot', xOffset: 480, worldY: 270 },
            { type: 'frostspawn', xOffset: 530, worldY: 310 },
            { type: 'automaton_beetle', xOffset: 580, worldY: 290 },
          ]},
          { id: 4, enemies: [
            { type: 'automaton_beetle', xOffset: 450, worldY: 265 },
            { type: 'exploder_bot', xOffset: 500, worldY: 285 },
            { type: 'frostspawn', xOffset: 540, worldY: 305 },
            { type: 'exploder_bot', xOffset: 590, worldY: 325 },
          ]},
          { id: 5, enemies: [
            { type: 'frostspawn', xOffset: 470, worldY: 275 },
            { type: 'automaton_beetle', xOffset: 520, worldY: 295 },
            { type: 'exploder_bot', xOffset: 570, worldY: 315 },
          ]},
        ],
      },
      // Wave 2: 5批
      {
        id: 2,
        lockMinX: 600,
        lockMaxX: 1280,
        triggerX: 885,
        crates: [
          { kind: 'med_crate', worldX: 880, worldY: 262 },
          { kind: 'energy_canister', worldX: 940, worldY: 324 },
        ],
        batches: [
          { id: 1, enemies: [
            { type: 'sniper', xOffset: 1080, worldY: 274 },
            { type: 'healer', xOffset: 1150, worldY: 312 },
            { type: 'shield_guardian', xOffset: 1210, worldY: 280 },
          ]},
          { id: 2, enemies: [
            { type: 'healer', xOffset: 1050, worldY: 280 },
            { type: 'sniper', xOffset: 1100, worldY: 300 },
            { type: 'shield_guardian', xOffset: 1140, worldY: 260 },
          ]},
          { id: 3, enemies: [
            { type: 'shield_guardian', xOffset: 1080, worldY: 270 },
            { type: 'healer', xOffset: 1120, worldY: 310 },
            { type: 'sniper', xOffset: 1160, worldY: 290 },
          ]},
          { id: 4, enemies: [
            { type: 'sniper', xOffset: 1060, worldY: 265 },
            { type: 'shield_guardian', xOffset: 1110, worldY: 285 },
            { type: 'healer', xOffset: 1150, worldY: 305 },
            { type: 'exploder_bot', xOffset: 1200, worldY: 325 },
          ]},
          { id: 5, enemies: [
            { type: 'shield_guardian', xOffset: 1130, worldY: 275 },
            { type: 'sniper', xOffset: 1170, worldY: 295 },
            { type: 'healer', xOffset: 1210, worldY: 315 },
          ]},
        ],
      },
      // Wave 3: 5批
      {
        id: 3,
        lockMinX: 1240,
        lockMaxX: 1920,
        triggerX: 1525,
        batches: [
          { id: 1, enemies: [
            { type: 'automaton_beetle', xOffset: 1500, worldY: 270 },
            { type: 'exploder_bot', xOffset: 1550, worldY: 290 },
            { type: 'shield_guardian', xOffset: 1600, worldY: 310 },
          ]},
          { id: 2, enemies: [
            { type: 'exploder_bot', xOffset: 1520, worldY: 265 },
            { type: 'automaton_beetle', xOffset: 1560, worldY: 285 },
            { type: 'sniper', xOffset: 1620, worldY: 305 },
          ]},
          { id: 3, enemies: [
            { type: 'shield_guardian', xOffset: 1540, worldY: 275 },
            { type: 'exploder_bot', xOffset: 1580, worldY: 295 },
            { type: 'automaton_beetle', xOffset: 1640, worldY: 315 },
            { type: 'healer', xOffset: 1680, worldY: 330 },
          ]},
          { id: 4, enemies: [
            { type: 'automaton_beetle', xOffset: 1510, worldY: 260 },
            { type: 'shield_guardian', xOffset: 1570, worldY: 280 },
            { type: 'exploder_bot', xOffset: 1610, worldY: 300 },
          ]},
          { id: 5, enemies: [
            { type: 'exploder_bot', xOffset: 1530, worldY: 270 },
            { type: 'automaton_beetle', xOffset: 1590, worldY: 290 },
            { type: 'sniper', xOffset: 1630, worldY: 310 },
            { type: 'shield_guardian', xOffset: 1670, worldY: 325 },
          ]},
        ],
      },
      // Wave 4: Boss 1（史瓦罗）
      {
        id: 4,
        lockMinX: 1880,
        lockMaxX: 2560,
        triggerX: 2165,
        isBossWave: true,
        batches: [
          { id: 1, enemies: [
            { type: 'automaton_beetle', xOffset: 2050, worldY: 258 },
            { type: 'boss_svarog', xOffset: 2150, worldY: 294 },
          ]},
        ],
      },
      // Wave 5: Boss 2（可可利亚）
      {
        id: 5,
        lockMinX: 2520,
        lockMaxX: 3200,
        triggerX: 2805,
        isBossWave: true,
        batches: [
          { id: 1, enemies: [
            { type: 'boss_cocolia', xOffset: 2650, worldY: 292 },
          ]},
        ],
      },
    ],
  },
];

// ==================== 突破材料配置 ====================
export const MATERIALS: Record<MaterialId, MaterialConfig> = {
  mat_physical_blade: {
    id: 'mat_physical_blade',
    category: 'ascension',
    name: '破碎残刃',
    element: 'physical',
    description: '断裂的武器碎片，蕴含物理之力',
    sourceStage: '1-3',
    dropRate: 0.3,
  },
  mat_wind_feather: {
    id: 'mat_wind_feather',
    category: 'ascension',
    name: '风之羽',
    element: 'wind',
    description: '轻盈的风之羽毛，随风飘散',
    sourceStage: '1-3',
    dropRate: 0.3,
  },
  mat_ice_core: {
    id: 'mat_ice_core',
    category: 'ascension',
    name: '冰晶核',
    element: 'ice',
    description: '永冻冰晶的核心，寒气逼人',
    sourceStage: '1-3',
    dropRate: 0.3,
  },
  mat_fire_heart: {
    id: 'mat_fire_heart',
    category: 'ascension',
    name: '熔火之心',
    element: 'fire',
    description: '燃烧的熔火核心，炽热无比',
    sourceStage: '2-3',
    dropRate: 0.25,
  },
  mat_imaginary_shard: {
    id: 'mat_imaginary_shard',
    category: 'ascension',
    name: '虚空碎片',
    element: 'imaginary',
    description: '来自虚数的碎片，扭曲现实',
    sourceStage: '2-3',
    dropRate: 0.25,
  },
  mat_quantum_crystal: {
    id: 'mat_quantum_crystal',
    category: 'ascension',
    name: '量子结晶',
    element: 'quantum',
    description: '量子态的结晶体，闪烁不定',
    sourceStage: '2-3',
    dropRate: 0.25,
  },

  // ===== 光锥经验材料 =====
  mat_lc_exp_small: {
    id: 'mat_lc_exp_small',
    name: '光锥经验·小',
    element: 'none',
    description: '分解 3★ 光锥获得',
    sourceStage: '分解光锥',
    dropRate: 1,
    category: 'lightcone_exp',
    expValue: 500,
  },
  mat_lc_exp_mid: {
    id: 'mat_lc_exp_mid',
    name: '光锥经验·中',
    element: 'none',
    description: '分解 4★ 光锥获得',
    sourceStage: '分解光锥',
    dropRate: 1,
    category: 'lightcone_exp',
    expValue: 2000,
  },
  mat_lc_exp_large: {
    id: 'mat_lc_exp_large',
    name: '光锥经验·大',
    element: 'none',
    description: '分解 5★ 光锥获得',
    sourceStage: '分解光锥',
    dropRate: 1,
    category: 'lightcone_exp',
    expValue: 8000,
  },

  // ===== 遗器经验材料 =====
  mat_relic_exp_small: {
    id: 'mat_relic_exp_small',
    name: '遗器经验·小',
    element: 'none',
    description: '分解 3★ 遗器获得',
    sourceStage: '分解遗器',
    dropRate: 1,
    category: 'relic_exp',
    expValue: 500,
  },
  mat_relic_exp_mid: {
    id: 'mat_relic_exp_mid',
    name: '遗器经验·中',
    element: 'none',
    description: '分解 4★ 遗器获得',
    sourceStage: '分解遗器',
    dropRate: 1,
    category: 'relic_exp',
    expValue: 2000,
  },
  mat_relic_exp_large: {
    id: 'mat_relic_exp_large',
    name: '遗器经验·大',
    element: 'none',
    description: '分解 5★ 遗器获得',
    sourceStage: '分解遗器',
    dropRate: 1,
    category: 'relic_exp',
    expValue: 8000,
  },

  // ===== 洗练石 =====
  mat_relic_wash_stone: {
    id: 'mat_relic_wash_stone',
    name: '洗练石',
    element: 'none',
    description: '分解 5★ 遗器获得，可重置遗器副属性',
    sourceStage: '分解遗器',
    dropRate: 1,
    category: 'wash',
  },
};

// 角色属性到材料的映射
export const ELEMENT_TO_MATERIAL: Record<string, MaterialId> = {
  physical: 'mat_physical_blade',
  wind: 'mat_wind_feather',
  ice: 'mat_ice_core',
  fire: 'mat_fire_heart',
  imaginary: 'mat_imaginary_shard',
  quantum: 'mat_quantum_crystal',
};

// 突破需求表
export const ASCENSION_REQUIREMENTS = [
  { ascension: 0, maxLevel: 20, materialCount: 0, credits: 0 },
  { ascension: 1, maxLevel: 30, materialCount: 3, credits: 5000 },
  { ascension: 2, maxLevel: 40, materialCount: 5, credits: 10000 },
  { ascension: 3, maxLevel: 50, materialCount: 8, credits: 20000 },
  { ascension: 4, maxLevel: 60, materialCount: 12, credits: 50000 },
  { ascension: 5, maxLevel: 70, materialCount: 20, credits: 100000 },
];

// 经验计算
export function getExpNeeded(level: number): number {
  if (level <= 20) {
    return Math.floor(100 * Math.pow(level, 1.5));
  }
  return Math.floor(100 * Math.pow(20, 1.5) * Math.pow(20, level - 20));
}

// 角色属性成长计算
export function calcCharacterStats(base: CharacterConfig, level: number, ascension: number) {
  return {
    hp: Math.floor(base.maxHp * (1 + 0.08 * (level - 1) + 0.15 * ascension)),
    atk: Math.floor(base.atk * (1 + 0.06 * (level - 1) + 0.12 * ascension)),
    speed: Math.floor(base.speed * (1 + 0.02 * (level - 1))),
  };
}

// 获取角色当前等级上限
export function getMaxLevel(ascension: number): number {
  return ASCENSION_REQUIREMENTS[ascension]?.maxLevel ?? 20;
}
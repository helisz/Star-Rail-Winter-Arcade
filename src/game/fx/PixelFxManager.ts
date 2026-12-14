import {
  PixelFxRenderer,
  type PixelFxParent,
  type PixelFxSpawnConfig,
  GROUND_PERSPECTIVE_SQUASH,
} from './PixelFxRenderer';

export { PALETTES, type PaletteName } from './PixiFxLayer';

/** 特效模块的动态加载器 */
const FX_LOADERS: Record<string, () => Promise<unknown>> = {
  'impacts/hit-spark': () => import('pixelfx/fx/impacts/hit-spark'),
  'impacts/crit-hit': () => import('pixelfx/fx/impacts/crit-hit'),
  'impacts/parry': () => import('pixelfx/fx/impacts/parry'),
  'impacts/shield-block': () => import('pixelfx/fx/impacts/shield-block'),
  'impacts/ground-slam': () => import('pixelfx/fx/impacts/ground-slam'),
  'ice/frost-nova': () => import('pixelfx/fx/ice/frost-nova'),
  'ice/ice-shatter': () => import('pixelfx/fx/ice/ice-shatter'),
  'ice/snowflake-burst': () => import('pixelfx/fx/ice/snowflake-burst'),
  'fire/fire-ring': () => import('pixelfx/fx/fire/fire-ring'),
  'fire/flame-pillar': () => import('pixelfx/fx/fire/flame-pillar'),
  'lightning/zap-hit': () => import('pixelfx/fx/lightning/zap-hit'),
  'lightning/lightning-strike': () => import('pixelfx/fx/lightning/lightning-strike'),
  'melee/heavy-cleave': () => import('pixelfx/fx/melee/heavy-cleave'),
  'melee/spin-slash': () => import('pixelfx/fx/melee/spin-slash'),
  'arcane/mana-burst': () => import('pixelfx/fx/arcane/mana-burst'),
  'explosions/plasma-explosion': () => import('pixelfx/fx/explosions/plasma-explosion'),
  'explosions/dirt-explosion': () => import('pixelfx/fx/explosions/dirt-explosion'),
  'explosions/big-explosion': () => import('pixelfx/fx/explosions/big-explosion'),
  'status/frozen': () => import('pixelfx/fx/status/frozen'),
  'status/burning': () => import('pixelfx/fx/status/burning'),
  'status/poisoned': () => import('pixelfx/fx/status/poisoned'),
  'status/stunned': () => import('pixelfx/fx/status/stunned'),
  'spawn/poof': () => import('pixelfx/fx/spawn/poof'),
  'spawn/shatter-death': () => import('pixelfx/fx/spawn/shatter-death'),
  'spawn/spawn-portal': () => import('pixelfx/fx/spawn/spawn-portal'),
  'spawn/summon-rise': () => import('pixelfx/fx/spawn/summon-rise'),
  'ui/combo-counter': () => import('pixelfx/fx/ui/combo-counter'),
  'ui/crit-number': () => import('pixelfx/fx/ui/crit-number'),
};

const modCache = new Map<string, unknown>();
const pendingLoads = new Map<string, Promise<unknown>>();

async function loadFxModule(effectId: string): Promise<unknown | null> {
  if (modCache.has(effectId)) return modCache.get(effectId);
  const loader = FX_LOADERS[effectId];
  if (!loader) return null;

  const existing = pendingLoads.get(effectId);
  if (existing) return existing;

  const p = loader()
    .then((mod) => {
      modCache.set(effectId, mod);
      pendingLoads.delete(effectId);
      return mod;
    })
    .catch(() => {
      pendingLoads.delete(effectId);
      return null;
    });
  pendingLoads.set(effectId, p);
  return p;
}

/**
 * 贴地特效白名单：这些特效的视觉原点在地面，不应浮在角色胸口。
 *
 * 判定标准：特效语义是「从地面炸开 / 铺在地面」的 AOE 演出。
 * 这些特效会被锚到施法者脚下。
 *
 * 注意：本集合只决定**定位**（Y 用 groundY 而非命中点），
 * 不决定是否透视压扁——竖直特效（火柱、落雷）需要贴地定位但不该压扁，
 * 见 FLAT_GROUND_IDS。
 */
export const GROUND_EFFECT_IDS = new Set([
  'impacts/ground-slam',
  'ice/frost-nova',
  'fire/fire-ring',
  'melee/spin-slash',
  'spawn/spawn-portal',
  'explosions/plasma-explosion',
  'explosions/dirt-explosion',
  'explosions/big-explosion',
  'ice/ice-shatter',
  'ice/snowflake-burst',
  'fire/flame-pillar',
  'lightning/lightning-strike',
  // 命中类：原先锚在敌人胸口高度（实测高出脚底 51px），
  // 视觉上像从头顶冒火。统一贴到地面，与其它特效一致。
  'impacts/hit-spark',
  'impacts/crit-hit',
  'impacts/shield-block',
  'melee/heavy-cleave',
  'lightning/zap-hit',
  'arcane/mana-burst',
]);

/**
 * 需要纵向透视压扁的贴地特效子集。
 *
 * 只有「平铺在地面上的环/阵/波」才压扁（scale.y *= 0.55）。
 * 竖直向特效（flame-pillar 火柱、lightning-strike 落雷、ground-slam 冲击波）
 * 虽然从地面起，但本身是高的，压扁会变成一摊——保持原始比例。
 */
export const FLAT_GROUND_IDS = new Set([
  'ice/frost-nova',
  'fire/fire-ring',
  'spawn/spawn-portal',
  'ice/ice-shatter',
  'ice/snowflake-burst',
  'melee/spin-slash',
]);

const MAX_ACTIVE = 32;

/**
 * 全局特效管理器。
 *
 * 职责：
 * - 管理特效生命周期（生成 / 每帧 update / 播完自动回收）
 * - 每帧同步 zIndex（随 groundY 变化，支持实体移动后重新排序）
 * - 对象池复用：销毁的 renderer 资源直接释放，避免显存泄漏
 *
 * 性能约束：**不得写入 Zustand，不得触发 React 重渲染**。
 */
export class PixelFxManager {
  private renderers: PixelFxRenderer[] = [];
  private parent: PixelFxParent | null = null;
  private disposed = false;

  /** 绑定场景容器（worldContainer）；容器需开启 sortableChildren */
  public attach(parent: PixelFxParent): void {
    this.parent = parent;
    // 已存在的特效迁移到新容器
    for (const r of this.renderers) r.attachTo(parent);
  }

  /** 每帧驱动：更新全部特效，回收已完成的 */
  public update(dt: number): void {
    if (this.disposed) return;

    for (let i = this.renderers.length - 1; i >= 0; i -= 1) {
      const r = this.renderers[i];
      r.update(dt);

      if (r.isDone()) {
        r.destroy();
        this.renderers.splice(i, 1);
        continue;
      }

      // groundY 在生成时已固定；zIndex 不需要每帧重算，除非需要跟随实体。
      this.syncZIndex(r);
    }
  }

  /** 同步单个特效的 zIndex（groundY ± 0.1） */
  private syncZIndex(r: PixelFxRenderer): void {
    const { groundY, sprites } = r.instance;
    if (sprites.back) sprites.back.zIndex = groundY - 0.1;
    if (sprites.front) sprites.front.zIndex = groundY + 0.1;
  }

  /** 生成特效；返回 renderer 以便调用方持有引用 */
  public async spawn(
    cfg: Omit<PixelFxSpawnConfig, 'isGroundEffect'> & { isGroundEffect?: boolean },
    parent?: PixelFxParent
  ): Promise<PixelFxRenderer | null> {
    if (this.disposed) return null;

    const target = parent ?? this.parent;
    if (!target) return null;

    // 超上限淘汰最老的
    while (this.renderers.length >= MAX_ACTIVE) {
      const oldest = this.renderers.shift();
      oldest?.destroy();
    }

    const mod = await loadFxModule(cfg.effectId);
    if (!mod || this.disposed) return null;

    const isGroundEffect = cfg.isGroundEffect ?? GROUND_EFFECT_IDS.has(cfg.effectId);
    // 压扁只作用于「平铺型」地面特效，竖直型（火柱/落雷/冲击波）保持等比
    const flatten = cfg.flatten ?? (isGroundEffect && FLAT_GROUND_IDS.has(cfg.effectId));

    const renderer = new PixelFxRenderer(mod, { ...cfg, isGroundEffect, flatten }, target);
    this.renderers.push(renderer);
    return renderer;
  }

  /** 当前活动特效数量 */
  public get count(): number {
    return this.renderers.length;
  }

  /** 调试自检 */
  public debugSnapshot() {
    const items = this.renderers.map((r) => ({
      ...r.debugInfo(),
      parent: r.instance.parent ? 'yes' : 'NO PARENT',
      layer: r.instance.sprites.back && r.instance.sprites.front ? 'both' : r.instance.sprites.back ? 'back' : 'front',
    }));
    return {
      count: items.length,
      squashed: items.filter((i) => i.isGroundEffect).length,
      items,
    };
  }

  /** 清空所有特效（切关 / 重开） */
  public clear(): void {
    for (const r of this.renderers) r.destroy();
    this.renderers = [];
  }

  /** 彻底销毁（引擎卸载） */
  public dispose(): void {
    this.clear();
    this.disposed = true;
    this.parent = null;
  }
}

export { GROUND_PERSPECTIVE_SQUASH };
export type { PixelFxSpawnConfig, PixelFxInstance } from './PixelFxRenderer';

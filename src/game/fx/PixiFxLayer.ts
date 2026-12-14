import { createFrame, clearFrame, createFx, composite } from 'pixelfx';
import { CanvasSource, Sprite, Texture } from 'pixi.js';

/** 品牌调色板：暗 → 亮 渐变 ramp */
export const PALETTES = {
  ice: ['#041018', '#0d2a3a', '#2A7B76', '#449DDF', '#cfe9ff', '#ffffff'],
  fire: ['#041018', '#3a1a0d', '#8a3a10', '#c9631b', '#f2a24a', '#fff2cc'],
  physical: ['#041018', '#1f2733', '#4a5568', '#8b95a5', '#d6dde8', '#ffffff'],
  heal: ['#041018', '#0d3a2a', '#1f7a5a', '#48B8B0', '#a8f0e0', '#ffffff'],
  shield: ['#041018', '#1a1d44', '#333d8a', '#5c6fd6', '#a8b8ff', '#ffffff'],
  quantum: ['#041018', '#1a0d2a', '#4a1f7a', '#8a4ad6', '#c8a8ff', '#ffffff'],
} as const;

export type PaletteName = keyof typeof PALETTES;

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

/** 单个活动特效实例 */
interface ActiveFx {
  effectId: string;
  fx: ReturnType<typeof createFx>;
  frame: ReturnType<typeof createFrame>;
  imageData: ImageData;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: Texture;
  sprite: Sprite;
  layer: 'back' | 'front';
}

export interface FxSpawnOptions {
  effectId: string;
  /** 世界坐标 X（特效原点对齐处） */
  x: number;
  /** 世界坐标 Y（特效原点对齐处） */
  y: number;
  /** 额外缩放，默认 1 */
  scale?: number;
  flip?: boolean;
  palette?: PaletteName;
  layer?: 'back' | 'front';
  seed?: number;
  /** 本作角色像素高度；pixelfx 基准是 38px，用来等比缩放特效 */
  actorHeight?: number;
  /** 尺寸权重：命中火花 0.65，地面/技能演出 1.0 */
  sizeWeight?: number;
}

const MAX_ACTIVE = 24;

/**
 * pixelfx 特效层：管理特效实例的生命周期，输出为 PixiJS Sprite。
 * 每个特效维护自己的离屏 canvas，更新时重绘并刷新 texture。
 */
export class PixiFxLayer {
  private active: ActiveFx[] = [];
  private timeMs = 0;

  /** 每帧更新所有特效 */
  public update(dt: number): void {
    this.timeMs += dt * 1000;

    for (let i = this.active.length - 1; i >= 0; i -= 1) {
      const a = this.active[i];
      a.fx.update(dt);

      if (a.fx.done()) {
        a.sprite.destroy();
        a.texture.destroy(true);
        this.active.splice(i, 1);
        continue;
      }

      // 重绘到离屏 canvas，再刷到纹理
      clearFrame(a.frame);
      a.fx.draw(a.frame, 'back');
      a.fx.draw(a.frame, 'front');
      composite(a.frame, a.imageData.data, null);
      a.ctx.putImageData(a.imageData, 0, 0);
      a.texture.source.update();
    }
  }

  /**
   * 生成一个特效。调用方需要把返回的 sprite 加到场景容器里。
   * 返回 null 表示该特效未注册或加载失败。
   */
  public async spawn(
    opts: FxSpawnOptions,
    parent?: { addChild: (c: Sprite) => void }
  ): Promise<Sprite | null> {
    // 超上限时淘汰最老的
    while (this.active.length >= MAX_ACTIVE) {
      const oldest = this.active.shift();
      if (oldest) {
        oldest.sprite.destroy();
        oldest.texture.destroy(true);
      }
    }

    const mod = await loadFxModule(opts.effectId);
    if (!mod) return null;

    const meta = (mod as { meta?: { size?: [number, number]; origin?: [number, number] } }).meta;
    const [w, h] = meta?.size ?? [128, 96];
    const [ox, oy] = meta?.origin ?? [w / 2, h];

    const fx = createFx(mod as never, {
      // 关键：painter.place(x, y) 决定 origin 在 canvas 内的落点。传 0 会把整个
      // 特效画到 canvas 左上角（只露出一角的根因），必须传 meta.origin。
      x: ox,
      y: oy,
      flip: opts.flip ?? false,
      seed: opts.seed ?? Math.floor(Math.random() * 1e9),
      palette: opts.palette ? [...PALETTES[opts.palette]] : undefined,
    } as never);

    const frame = createFrame(w, h);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    const imageData = ctx.createImageData(w, h);

    // 用 CanvasSource 显式创建纹理源，并立刻绘制首帧，避免首帧全透明
    const source = new CanvasSource({ resource: canvas, scaleMode: 'nearest' });
    const texture = new Texture({ source });

    // 首帧渲染
    fx.update(0);
    clearFrame(frame);
    fx.draw(frame, 'back');
    fx.draw(frame, 'front');
    composite(frame, imageData.data, null);
    ctx.putImageData(imageData, 0, 0);
    source.update();

    const sprite = new Sprite(texture);
    // pixelfx 约定：(0,0) 是锚点（命中点/角色脚下），origin 是锚点在 canvas 内的像素坐标。
    // 水平翻转时绘制内容镜像，锚点的 canvas x 也要跟着镜像。
    const flip = opts.flip ?? false;
    const anchorPxX = flip ? w - ox : ox;
    sprite.anchor.set(anchorPxX / w, oy / h);
    sprite.x = opts.x;
    sprite.y = opts.y;

    // pixelfx 特效按 24x38 标准角色绘制。本作角色 78px，理论比 2.05x；
    // 命中火花按满比会盖过角色，取 0.65 权重让火花贴身而不糊脸。
    const actorRatio = opts.actorHeight ? opts.actorHeight / 38 : 1;
    const s = (opts.scale ?? 1) * actorRatio * (opts.sizeWeight ?? 1);
    sprite.scale.set(s);
    // 15 = 在实体层(10)之上、VFX 层(20)之下
    sprite.zIndex = opts.layer === 'back' ? 8 : 15;

    if (parent) parent.addChild(sprite);

    this.active.push({
      effectId: opts.effectId,
      fx,
      frame,
      imageData,
      canvas,
      ctx,
      texture,
      sprite,
      layer: opts.layer ?? 'front',
    });

    return sprite;
  }

  /** 当前活动特效数量 */
  public get count(): number {
    return this.active.length;
  }

  /** 调试自检：返回所有活动特效的状态 */
  public debugSnapshot() {
    return {
      count: this.active.length,
      items: this.active.map((a) => {
        const b = a.sprite.getBounds();
        return {
          effect: a.effectId,
          x: Math.round(a.sprite.x),
          y: Math.round(a.sprite.y),
          visible: a.sprite.visible,
          alpha: a.sprite.alpha,
          width: Math.round(a.sprite.width),
          height: Math.round(a.sprite.height),
          onScreen: b.width > 0 && b.height > 0,
          zIndex: a.sprite.zIndex,
          parent: a.sprite.parent ? 'yes' : 'NO PARENT',
          t: Number(a.fx.t.toFixed(2)),
          done: a.fx.done(),
        };
      }),
    };
  }

  /** 清空所有特效（切关/重开时调用） */
  public clear(): void {
    for (const a of this.active) {
      a.sprite.destroy();
      a.texture.destroy(true);
    }
    this.active = [];
  }
}

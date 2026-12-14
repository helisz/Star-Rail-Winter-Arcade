import { createFrame, clearFrame, createFx, composite } from 'pixelfx';
import { CanvasSource, Sprite, Texture } from 'pixi.js';

/** pixelfx 标准人形高度（AUTHORING: actor 基准 24x38） */
export const PIXELFX_ACTOR_HEIGHT = 38;

/** 贴地特效的纵向透视压扁系数：让圆环看起来平铺在地面上，而非竖立在屏幕里 */
export const GROUND_PERSPECTIVE_SQUASH = 0.55;

export type FxLayerName = 'back' | 'front';

/** 一个特效实例持有的 PixiJS 资源 */
export interface PixelFxInstance {
  effectId: string;
  fx: ReturnType<typeof createFx>;
  frame: ReturnType<typeof createFrame>;
  imageData: ImageData;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  /** back 层与 front 层各一个 sprite，共享同一张纹理 */
  textures: { back: Texture; front: Texture };
  /** 两层是否都被创建（只有 back/front 都有内容时才需要两个 sprite） */
  sprites: { back: Sprite | null; front: Sprite | null };
  /** 创建时的逻辑地面 Y（= 实体 worldY），zIndex 排序基准 */
  groundY: number;
  /** 是否贴地特效（锚定地面） */
  isGroundEffect: boolean;
  /** 是否做透视压扁 */
  flatten: boolean;
  /** 本次实例的缩放（不含压扁） */
  scale: number;
  /** 已存活时间 */
  age: number;
  /** 总时长 */
  duration: number;
  /** 所属容器 */
  parent: PixelFxParent | null;
}

/** 最小容器契约，避免直接依赖 Container 类型 */
export interface PixelFxParent {
  addChild: (child: Sprite) => void;
  removeChild?: (child: Sprite) => void;
}

export interface PixelFxSpawnConfig {
  effectId: string;
  /** 世界坐标 X：特效 origin 的水平落点 */
  x: number;
  /** 屏幕坐标 Y：特效视觉落点（命中点 / 脚下） */
  screenY: number;
  /** 逻辑地面 Y（实体 worldY）：zIndex 排序基准，缺省等于 screenY */
  groundY?: number;
  /** 额外缩放，默认 1 */
  scale?: number;
  flip?: boolean;
  palette?: readonly string[];
  seed?: number;
  /** 是否只渲染某一层；缺省两层都渲染 */
  layer?: FxLayerName;
  /** 是否贴地特效：true 时锚定地面（Y 用 groundY，锚点移到图片底边中点） */
  isGroundEffect?: boolean;
  /**
   * 是否做纵向透视压扁（scale.y *= 0.55）。
   *
   * 与 isGroundEffect 分开：竖直特效（火柱、落雷）需要贴地定位但不应压扁，
   * 压扁会变成一摊。缺省跟随 isGroundEffect。
   */
  flatten?: boolean;
  /** 本作角色像素高度；pixelfx 基准 38px，用于等比缩放 */
  actorHeight?: number;
  /** 尺寸权重：命中火花 0.65，地面/技能演出 1.0 */
  sizeWeight?: number;
  /** 基础 zIndex 偏移；最终 zIndex = groundY + offset */
  zOffset?: number;
}

interface FxMeta {
  size?: [number, number];
  origin?: [number, number];
  duration?: number;
}

/**
 * 单个 pixelfx 特效 ↔ PixiJS v8 Sprite 的封装。
 *
 * 关键设计：
 * 1. **一张纹理 + 两个 Sprite**：back / front 共用同一张 CanvasSource 纹理，
 *    只是 zIndex 不同（groundY ± 0.1），无需两份显存。
 * 2. **zIndex 绑定 groundY**：不再写死层级，交给 worldContainer 的 sortableChildren。
 * 3. **贴地特效透视压扁**：scale.y *= 0.55 且 anchor 归到中心贴地，视觉平铺。
 * 4. **nearest 采样**：CanvasSource scaleMode='nearest' 保持像素锐利。
 */
export class PixelFxRenderer {
  public readonly instance: PixelFxInstance;

  constructor(mod: unknown, cfg: PixelFxSpawnConfig, parent: PixelFxParent | null) {
    const meta = ((mod as { meta?: FxMeta }).meta ?? {}) as FxMeta;
    const [w, h] = meta.size ?? [128, 96];
    const [ox, oy] = meta.origin ?? [w / 2, h];

    const flip = cfg.flip ?? false;

    const fx = createFx(mod as never, {
      // painter.place(x, y) 决定 origin 在 canvas 内的落点，必须传 meta.origin
      x: ox,
      y: oy,
      flip,
      seed: cfg.seed ?? Math.floor(Math.random() * 1e9),
      palette: cfg.palette ? [...cfg.palette] : undefined,
    } as never);

    const frame = createFrame(w, h);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    const imageData = ctx.createImageData(w, h);

    // 一张纹理，两个 sprite 共享
    const source = new CanvasSource({ resource: canvas, scaleMode: 'nearest' });
    const texture = new Texture({ source });
    const textures = { back: texture, front: texture };

    const isGroundEffect = cfg.isGroundEffect ?? false;
    const flatten = cfg.flatten ?? isGroundEffect;
    const actorRatio = cfg.actorHeight ? cfg.actorHeight / PIXELFX_ACTOR_HEIGHT : 1;
    const scale = (cfg.scale ?? 1) * actorRatio * (cfg.sizeWeight ?? 1);
    const groundY = cfg.groundY ?? cfg.screenY;

    const anchorPxX = flip ? w - ox : ox;

    const makeSprite = (layer: FxLayerName): Sprite => {
      const sp = new Sprite(texture);
      sp.x = cfg.x;
      sp.y = cfg.screenY;

      if (isGroundEffect) {
        // 贴地：让 meta.origin 指定的「爆点」落在地面线上，而不是贴图底边。
        //
        // pixelFX 每个特效的 origin.y 都不同（ground-slam 距底边 44px、
        // zap-hit 56px、dirt-explosion 34px…），那正是作者设计的冲击点位置。
        // 早先一律 anchor.set(0.5, 1) 把整张图底边压到地面线，等于把每个
        // 特效的爆点都往下平移了 (h - oy) 个源像素，实测导致火焰从中段
        // 冒出来、爆炸浮在半空。改用 oy/h 作 anchorY 后全部自动对齐。
        sp.anchor.set(anchorPxX / w, oy / h);
        // 只有平铺型（环/阵/波）才纵向压扁；竖直型（火柱/落雷）保持等比，
        // 否则高大的特效会被压成一摊。
        sp.scale.set(scale, flatten ? scale * GROUND_PERSPECTIVE_SQUASH : scale);
        sp.y = groundY;
      } else {
        sp.anchor.set(anchorPxX / w, oy / h);
        sp.scale.set(scale);
      }

      // zIndex = groundY ± 0.1：back 在释放者身后，front 在身前
      sp.zIndex = groundY + (layer === 'back' ? -0.1 : 0.1);
      return sp;
    };

    const wantLayer = cfg.layer;
    const sprites: { back: Sprite | null; front: Sprite | null } = {
      back: wantLayer === 'front' ? null : makeSprite('back'),
      front: wantLayer === 'back' ? null : makeSprite('front'),
    };

    this.instance = {
      effectId: cfg.effectId,
      fx,
      frame,
      imageData,
      canvas,
      ctx,
      textures,
      sprites,
      groundY,
      isGroundEffect,
      flatten,
      scale,
      age: 0,
      duration: meta.duration ?? 1,
      parent: null,
    };

    // 先渲染首帧，否则首帧纹理全透明
    this.renderFrame();
    source.update();

    if (parent) this.attachTo(parent);
  }

  /** 把两层 sprite 挂到容器 */
  public attachTo(parent: PixelFxParent): void {
    const { sprites } = this.instance;
    const seen = new Set<Sprite>();
    for (const sp of [sprites.back, sprites.front]) {
      if (!sp || seen.has(sp)) continue;
      seen.add(sp);
      parent.addChild(sp);
    }
    this.instance.parent = parent;
  }

  /** 从容器移除两层 sprite */
  public detach(): void {
    const { sprites, parent } = this.instance;
    if (!parent) return;
    const seen = new Set<Sprite>();
    for (const sp of [sprites.back, sprites.front]) {
      if (!sp || seen.has(sp)) continue;
      seen.add(sp);
      parent.removeChild?.(sp);
    }
    this.instance.parent = null;
  }

  /** 推进时间并重绘 */
  public update(dt: number): void {
    this.instance.fx.update(dt);
    this.instance.age += dt;
    if (!this.isDone()) this.renderFrame();
  }

  public isDone(): boolean {
    return this.instance.fx.done();
  }

  /** 重绘离屏 canvas 并通知纹理源刷新 */
  public renderFrame(): void {
    const { fx, frame, imageData, ctx, textures, sprites } = this.instance;

    // 双层合并画到同一张纹理；只想渲染一层时跳过另一层
    clearFrame(frame);
    if (sprites.back) fx.draw(frame, 'back');
    if (sprites.front) fx.draw(frame, 'front');
    composite(frame, imageData.data, null);
    ctx.putImageData(imageData, 0, 0);

    // back / front 共享同一 source，只需刷新一次
    textures.front.source.update();
  }

  /** 销毁并释放显存 */
  public destroy(): void {
    const { sprites, textures } = this.instance;
    const seen = new Set<Sprite>();
    for (const sp of [sprites.back, sprites.front]) {
      if (!sp || seen.has(sp)) continue;
      seen.add(sp);
      sp.destroy();
    }
    // back / front 共享同一个 source，只释放一次
    textures.back.destroy(true);
    if (textures.front !== textures.back) textures.front.destroy(false);
    sprites.back = null;
    sprites.front = null;
    this.instance.parent = null;
  }

  /** 调试快照 */
  public debugInfo() {
    const { sprites, effectId, groundY, isGroundEffect, flatten, age, duration } = this.instance;
    const sp = sprites.front ?? sprites.back;
    return {
      effect: effectId,
      x: sp ? Math.round(sp.x) : 0,
      y: sp ? Math.round(sp.y) : 0,
      groundY,
      isGroundEffect,
      flatten,
      zIndexBack: sprites.back?.zIndex ?? null,
      zIndexFront: sprites.front?.zIndex ?? null,
      visible: sp?.visible ?? false,
      width: sp ? Math.round(sp.width) : 0,
      height: sp ? Math.round(sp.height) : 0,
      t: Number(age.toFixed(2)),
      duration,
    };
  }
}

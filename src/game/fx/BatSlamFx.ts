/**
 * 金色球棒砸地演出（开拓者终结技）
 *
 * 一根放大的金色球棒从天而降，砸到地面后压扁回弹并淡出，
 * 砸地瞬间在落点炸开一团爆炸特效。
 *
 * 时间轴（秒）：
 *   0.00 - 0.22  高空加速下落（ease-in，越落越快）
 *   0.22 - 0.26  砸地压缩（纵向压扁、横向变宽）
 *   0.26 - 0.34  回弹（轻微拉伸后复位）
 *   0.34 - 0.85  停在地面，逐渐淡出
 *
 * 砸地时刻（0.22s）由 GameEngine 收到 onGroundHit 回调后触发爆炸，
 * 保证声画同步 —— 特效层不应自己决定什么时候炸。
 */

import { Container, Sprite, Texture, Assets } from 'pixi.js';

const BAT_URL = () => `${import.meta.env.BASE_URL || './'}sprites/fx/gold-bat.png`;

/** 球棒渲染后的世界高度（角色 78px 高，球棒约 2.2 倍高才够"巨大"） */
const BAT_HEIGHT = 172;

/** 整段演出总时长（秒） */
export const BAT_SLAM_DURATION = 0.85;

/** 砸地时刻（秒）—— 外部在此刻触发爆炸 */
export const BAT_SLAM_IMPACT_TIME = 0.22;

/** 起始高度（世界像素，从落点往上算） */
const START_HEIGHT = 210;

interface ActiveSlam {
  root: Container;
  sprite: Sprite;
  elapsed: number;
  /** 落点（世界坐标） */
  x: number;
  y: number;
  facing: number;
  /** 砸地回调是否已触发 */
  impactFired: boolean;
}

export class BatSlamFx {
  private layer: Container;
  private active: ActiveSlam[] = [];
  private texture: Texture | null = null;
  private loading = false;

  constructor(layer: Container) {
    this.layer = layer;
  }

  /** 预加载球棒贴图；失败时静默降级（不影响战斗） */
  public async preload(): Promise<void> {
    if (this.texture || this.loading) return;
    this.loading = true;
    try {
      const tex = await Assets.load<Texture>(BAT_URL());
      tex.source.scaleMode = 'linear'; // 球棒是高分辨率图，用平滑采样
      this.texture = tex;
    } catch {
      this.texture = null;
    } finally {
      this.loading = false;
    }
  }

  public isReady(): boolean {
    return this.texture !== null;
  }

  /**
   * 在 (x, y) 触发一次砸地演出。
   * y 是地面线（worldY），球棒会从该点上方落下。
   */
  public spawn(x: number, y: number, facing: number): void {
    if (!this.texture) return;

    const sprite = new Sprite(this.texture);
    sprite.anchor.set(0.5, 1); // 底端对齐落点
    const scale = BAT_HEIGHT / this.texture.height;
    sprite.scale.set(scale);
    // 球棒竖直、棍头朝上；flip 只镜像不旋转，保持竖直砸地
    sprite.scale.x *= facing >= 0 ? 1 : -1;

    const root = new Container();
    // 落点坐标：root 定位到世界坐标，sprite 只在 root 内部做垂直位移
    root.x = x;
    root.y = y;
    root.addChild(sprite);
    root.zIndex = y + 40; // 压在角色前面一点，砸地时挡住脚
    this.layer.addChild(root);

    this.active.push({
      root,
      sprite,
      elapsed: 0,
      x,
      y,
      facing,
      impactFired: false,
    });
    // debug：确认球棒实际落在哪
    if (typeof window !== 'undefined') {
      const w = window as unknown as Record<string, unknown>;
      w.__batSlamDebug = () => ({
        x: root.x,
        y: root.y,
        zIndex: root.zIndex,
        visible: root.visible,
        alpha: root.alpha,
        texW: this.texture?.width,
        texH: this.texture?.height,
        spriteScale: sprite.scale.x,
        spriteY: sprite.y,
        parent: root.parent?.constructor.name ?? null,
      });
    }
  }

  /**
   * 每帧推进。
   *
   * @param dt        帧时间
   * @param onImpact  到达砸地时刻时回调（只触发一次）
   */
  public update(dt: number, onImpact: (x: number, y: number, facing: number) => void): void {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const a = this.active[i];
      a.elapsed += dt;
      const t = a.elapsed;

      const baseScale = BAT_HEIGHT / (this.texture?.height || 1);
      const dir = a.facing >= 0 ? 1 : -1;

      if (t < BAT_SLAM_IMPACT_TIME) {
        // 加速下落：ease-in（t²），从 START_HEIGHT 落到 0
        const p = t / BAT_SLAM_IMPACT_TIME;
        const drop = START_HEIGHT * (1 - p * p);
        a.sprite.y = -drop;
        a.sprite.scale.set(baseScale * dir, baseScale);
        a.sprite.alpha = 1;
      } else if (t < BAT_SLAM_IMPACT_TIME + 0.06) {
        // 砸地压缩：纵向压到 78%，横向撑到 118%
        const p = (t - BAT_SLAM_IMPACT_TIME) / 0.06;
        const squashY = 1 - 0.22 * Math.sin(p * Math.PI);
        const squashX = 1 + 0.18 * Math.sin(p * Math.PI);
        a.sprite.y = 0;
        a.sprite.scale.set(baseScale * dir * squashX, baseScale * squashY);
        a.sprite.alpha = 1;
      } else if (t < BAT_SLAM_IMPACT_TIME + 0.14) {
        // 回弹：先微拉伸再复位
        const p = (t - BAT_SLAM_IMPACT_TIME - 0.06) / 0.08;
        const stretch = 1 + 0.08 * Math.sin(p * Math.PI);
        a.sprite.y = 0;
        a.sprite.scale.set(baseScale * dir / stretch, baseScale * stretch);
        a.sprite.alpha = 1;
      } else {
        // 停留并淡出
        const fadeStart = BAT_SLAM_IMPACT_TIME + 0.14;
        const p = Math.min(1, (t - fadeStart) / (BAT_SLAM_DURATION - fadeStart));
        a.sprite.y = 0;
        a.sprite.scale.set(baseScale * dir, baseScale);
        a.sprite.alpha = 1 - p;
      }

      // 砸地回调：只触发一次
      if (!a.impactFired && t >= BAT_SLAM_IMPACT_TIME) {
        a.impactFired = true;
        onImpact(a.x, a.y, a.facing);
      }

      // 结束清理
      if (t >= BAT_SLAM_DURATION) {
        this.layer.removeChild(a.root);
        a.root.destroy({ children: true });
        this.active.splice(i, 1);
      }
    }
  }

  /** 清场（重开战斗时调用） */
  public clear(): void {
    for (const a of this.active) {
      this.layer.removeChild(a.root);
      a.root.destroy({ children: true });
    }
    this.active = [];
  }

  public get count(): number {
    return this.active.length;
  }
}

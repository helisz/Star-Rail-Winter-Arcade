/**
 * 开拓者雪碧图皮肤（帧动画）
 *
 * 用 AI 出的 8 帧雪碧图替换分件骨骼方案：
 * - 第 1 行 4 帧 = IDLE 待机循环
 * - 第 2 行 4 帧 = MOVE 走路循环
 *
 * 为什么换掉骨骼方案：分件图是「手臂下垂」姿态，而骨骼按 T-pose 旋转，
 * 导致手臂甩到身体外、关节脱离；分件图还要求每个部件锚点精确落在关节上，
 * 任何一件源图比例偏差都会散架。雪碧图是成品帧，没有装配问题。
 *
 * 未覆盖的状态（跳跃 / 攻击 / 技能 / 受击）继续走程序化 Graphics，
 * 由 PlayerEntity 的 redrawRig 判断是否接管。
 */

import { Container, Sprite, Texture, Assets } from 'pixi.js';

const ANIM_DIR = 'sprites/player/anim';

/** 每行帧数 */
const FRAMES_PER_ROW = 4;

/** 两个循环的播放速率（帧/秒） */
const FPS = {
  idle: 6,
  move: 12,
};

export type SpriteAnimState = 'idle' | 'move';

export interface AnimRow {
  w: number;
  h: number;
  baseY: number;
  frames: string[];
}

function animUrl(file: string): string {
  return `${import.meta.env.BASE_URL || './'}${ANIM_DIR}/${file}`;
}

export class TrailblazerSprite {
  public readonly root: Container;
  private sprite: Sprite;
  private rows: Record<SpriteAnimState, AnimRow>;
  /** 画布尺寸（源像素） */
  private canvasH: number;
  /** 世界高度基准：让角色渲染为 hurtHeight≈78px */
  private baseScale: number;
  private current: SpriteAnimState = 'idle';
  private elapsed = 0;
  private ready = false;

  constructor() {
    this.root = new Container();
    this.sprite = new Sprite();
    this.rows = {
      idle: { w: 0, h: 0, baseY: 0, frames: [] },
      move: { w: 0, h: 0, baseY: 0, frames: [] },
    };
    this.canvasH = 0;
    this.baseScale = 1;
  }

  /** 预加载 8 帧纹理，读 meta 拿画布尺寸 */
  public async preload(): Promise<void> {
    const [idle, move, meta] = await Promise.all([
      Promise.all(
        Array.from({ length: FRAMES_PER_ROW }, (_, i) =>
          Assets.load<Texture>(animUrl(`idle_${i}.png`))
        )
      ),
      Promise.all(
        Array.from({ length: FRAMES_PER_ROW }, (_, i) =>
          Assets.load<Texture>(animUrl(`move_${i}.png`))
        )
      ),
      fetch(animUrl('meta.json')).then((r) => r.json()),
    ]);

    const idleMeta = meta.rows.idle;
    const moveMeta = meta.rows.move;

    this.rows.idle = {
      w: idleMeta.w,
      h: idleMeta.h,
      baseY: idleMeta.baseY,
      frames: idle.map((_, i) => `idle_${i}.png`),
    };
    this.rows.move = {
      w: moveMeta.w,
      h: moveMeta.h,
      baseY: moveMeta.baseY,
      frames: move.map((_, i) => `move_${i}.png`),
    };

    // 两行画布尺寸一致（meta 保证），取 idle 的
    this.canvasH = idleMeta.h;

    // 让画布高度对应世界 78px
    this.baseScale = 78 / this.canvasH;

    // 纹理关掉平滑，保持像素锐利
    for (const tex of [...idle, ...move]) {
      tex.source.scaleMode = 'nearest';
    }

    this.sprite.texture = idle[0];
    this.sprite.anchor.set(0.5, 1); // 底部中心 → 脚底对齐
    this.sprite.scale.set(this.baseScale);
    this.root.addChild(this.sprite);
    this.ready = true;
  }

  public isReady(): boolean {
    return this.ready;
  }

  /**
   * 每帧同步。
   *
   * @param state  逻辑状态（只关心是否 moving）
   * @param dt     本帧时间增量（秒）
   * @param moving 是否在移动
   * @param facing 朝向 1 / -1
   * @param bobY   呼吸/起伏偏移（世界像素），正值向上
   */
  public sync(
    _state: string,
    dt: number,
    moving: boolean,
    facing: number,
    bobY: number
  ): void {
    if (!this.ready) return;

    const next: SpriteAnimState = moving ? 'move' : 'idle';
    if (next !== this.current) {
      this.current = next;
      this.elapsed = 0;
    }

    // 推进帧
    this.elapsed += dt;
    const row = this.rows[this.current];
    const fps = FPS[this.current];
    const frameIdx = Math.floor(this.elapsed * fps) % FRAMES_PER_ROW;
    const file = row.frames[frameIdx];

    const tex = Assets.get<Texture>(animUrl(file));
    if (tex) this.sprite.texture = tex;

    // 朝向 + 呼吸起伏
    this.sprite.scale.x = this.baseScale * facing;
    this.sprite.y = -bobY;
  }

  /** 供 PlayerEntity 取世界高度（用于 hurtHeight / 血条高度） */
  public getWorldHeight(): number {
    return this.canvasH * this.baseScale;
  }
}

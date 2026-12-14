/**
 * 开拓者雪碧图皮肤（帧动画）
 *
 * 每个动作一张雪碧图，均匀切格后进 public/sprites/player/anim/：
 *   待机/走路/技能/大招/受击/倒地/跳跃  512x1024  → 人物基准身高 ~951px (scale ≈ 0.082)
 *   挑空/空中下砸                     1024x1024 → 与 512x1024 同头身比例 (scale ≈ 0.082)
 *   普攻三连                          512x682   → 人物基准身高 ~648px (scale ≈ 0.120)
 *   冲刺/冲刺攻击                     512x512   → 人物基准身高 ~492px (scale ≈ 0.158)
 *   空中三连                          584x584   → 人物基准身高 ~492px (scale ≈ 0.158)
 *
 * 关键原则（防止人物切换动作时「忽大忽小」）：
 *   1. 每个动作组使用一套基于「人物真实头身/体量」校准的统一固定 scale，
 *      严禁按单帧 bbox 高度逐帧拉伸（否则下蹲/俯身帧会被强行放大 1.4 倍，
 *      高举武器帧反而缩水）。
 *   2. 脚底锚点支持逐帧 frameFootY，确保每帧稳稳踩地不飘移。
 */

import { Container, Sprite, Texture, Assets } from 'pixi.js';

const ANIM_DIR = 'sprites/player/anim';

const FRAME_COUNT = 4;

const CLIP_FRAMES: Record<string, number> = {
  jump: 8,
  airatk: 12,
  dash: 8,
};

const FPS: Record<string, number> = {
  idle: 6,
  move: 12,
  attack1: 14,
  attack2: 14,
  attack3: 14,
  skill1: 14,
  skill2: 12,
  ult1: 11,
  ult2: 11,
  hurt: 12,
  dead: 6,
  jump: 10,
  airatk: 16,
  airslam: 14,
  launcher: 14,
  dash: 16,
};

const LOOPING = new Set(['idle', 'move']);

interface ClipGeomSpec {
  /** 该动作组对应人物站立等效高度（源像素），用于计算组内统一固定缩放 WORLD_HEIGHT / refHeight */
  refHeight: number;
  /** 默认脚底 y（源像素，从顶部算） */
  footY: number;
  /** 可选：逐帧实测脚底 y（消除下砸/倒地/空连时的脚部跳动） */
  frameFootY?: number[];
}

/**
 * 经全量 84 帧 Alpha 包围盒与像素体量实测校准后的几何表：
 * 所有 1024px 高画布均与 idle 保持同头身基准 (951px)，
 * attack(682px) 基准 648px，dash(512px) 与 airatk(584px) 基准 492px。
 */
const CLIP_GEOM: Record<string, ClipGeomSpec> = {
  idle: { refHeight: 951, footY: 1000 },
  move: { refHeight: 951, footY: 1000, frameFootY: [1000, 992, 1000, 992] },
  attack1: { refHeight: 648, footY: 664 },
  attack2: { refHeight: 648, footY: 662 },
  attack3: { refHeight: 648, footY: 664, frameFootY: [668, 660, 660, 668] },
  skill1: { refHeight: 951, footY: 1000 },
  skill2: { refHeight: 951, footY: 1000 },
  ult1: { refHeight: 951, footY: 1000 },
  ult2: { refHeight: 951, footY: 1000, frameFootY: [992, 1000, 1011, 1000] },
  hurt: { refHeight: 951, footY: 1000 },
  dead: { refHeight: 951, footY: 1000, frameFootY: [1000, 944, 984, 928] },
  jump: {
    refHeight: 951,
    footY: 1000,
    frameFootY: [1000, 1000, 976, 976, 992, 1000, 1000, 1000],
  },
  launcher: { refHeight: 951, footY: 984 },
  airslam: {
    refHeight: 951,
    footY: 984,
    frameFootY: [848, 824, 984, 968],
  },
  dash: {
    refHeight: 492,
    footY: 480,
    frameFootY: [480, 480, 468, 480, 480, 484, 484, 480],
  },
  airatk: {
    refHeight: 492,
    footY: 548,
    frameFootY: [548, 552, 538, 543, 548, 552, 561, 538, 538, 529, 538, 557],
  },
};

const CLIP_NAMES = [
  'idle',
  'move',
  'attack1',
  'attack2',
  'attack3',
  'skill1',
  'skill2',
  'ult1',
  'ult2',
  'hurt',
  'dead',
  'jump',
  'airatk',
  'airslam',
  'launcher',
  'dash',
] as const;
export type ClipName = (typeof CLIP_NAMES)[number];

/** 角色渲染后的世界高度（基准 78 增大 15% → 90） */
const WORLD_HEIGHT = 90;

function animUrl(file: string): string {
  return `${import.meta.env.BASE_URL || './'}${ANIM_DIR}/${file}`;
}

interface ClipData {
  textures: Texture[];
  /** 该动作组统一固定缩放（保证人物头身大小在所有动作间恒定） */
  scale: number;
  /** 默认脚底锚点 y */
  anchorY: number;
  /** 逐帧脚底锚点 y（避免下砸/倒地/空连脚部飘移） */
  frameAnchorsY?: number[];
}

export class TrailblazerSprite {
  public readonly root: Container;
  private sprite: Sprite;
  private clips: Record<string, ClipData>;
  private current: ClipName = 'idle';
  private elapsed = 0;
  private lastRange: [number, number] | null = null;
  private ready = false;

  constructor() {
    this.root = new Container();
    this.sprite = new Sprite();
    this.clips = {};
  }

  public async preload(): Promise<void> {
    const lists = await Promise.all(
      CLIP_NAMES.map((name) => {
        const count = CLIP_FRAMES[name] ?? FRAME_COUNT;
        return Promise.all(
          Array.from({ length: count }, (_, i) =>
            Assets.load<Texture>(animUrl(`${name}_${i}.png`))
          )
        );
      })
    );

    CLIP_NAMES.forEach((name, i) => {
      const textures = lists[i];
      const geom = CLIP_GEOM[name];

      for (const t of textures) t.source.scaleMode = 'nearest';

      const canvasH = textures[0].height;
      this.clips[name] = {
        textures,
        scale: WORLD_HEIGHT / geom.refHeight,
        anchorY: geom.footY / canvasH,
        frameAnchorsY: geom.frameFootY?.map((fy) => fy / canvasH),
      };
    });

    const idle = this.clips.idle;
    this.sprite.texture = idle.textures[0];
    this.sprite.anchor.set(0.5, idle.anchorY);
    this.sprite.scale.set(idle.scale);
    this.root.addChild(this.sprite);
    this.ready = true;
  }

  public isReady(): boolean {
    return this.ready;
  }

  public hasClip(name: string): boolean {
    return !!this.clips[name];
  }

  public getElapsed(): number {
    return this.elapsed;
  }

  public clipDebug(): { clip: string; idx: number; total: number; range: [number, number] } {
    const data = this.clips[this.current];
    const total = data ? data.textures.length : 0;
    const fps = FPS[this.current] ?? 10;
    const r: [number, number] = this.lastRange ?? [0, Math.max(0, total - 1)];
    const span = r[1] - r[0] + 1;
    const raw = Math.floor(this.elapsed * fps);
    const idx = r[0] + Math.min(Math.max(0, span - 1), raw % Math.max(1, span));
    return { clip: this.current, idx, total, range: r };
  }

  public getDuration(name: string): number {
    const fps = FPS[name] ?? 10;
    const count = CLIP_FRAMES[name] ?? FRAME_COUNT;
    return count / fps;
  }

  public sync(
    clip: string,
    dt: number,
    bobY: number,
    progress?: number,
    frameRange?: [number, number]
  ): void {
    if (!this.ready) return;

    const name = (this.hasClip(clip) ? clip : 'idle') as ClipName;
    const data = this.clips[name];
    const lo = frameRange ? frameRange[0] : 0;
    const hi = frameRange ? frameRange[1] : data.textures.length - 1;

    // 同一 clip 跨区间切换（如 dash [0,3] -> dash_attack [4,7]，或 airatk 1->2->3）时也重置播放进度
    const rangeChanged =
      this.lastRange !== null && (this.lastRange[0] !== lo || this.lastRange[1] !== hi);
    if (name !== this.current || rangeChanged) {
      this.current = name;
      this.elapsed = 0;
      this.sprite.scale.set(data.scale);
    }

    this.elapsed += dt;
    const fps = FPS[name] ?? 10;
    const frames = data.textures;
    const span = hi - lo + 1;
    this.lastRange = [lo, hi];

    let idx: number;
    if (progress !== undefined) {
      idx = lo + Math.min(span - 1, Math.floor(progress * span));
    } else {
      const step = Math.floor(this.elapsed * fps);
      if (LOOPING.has(name)) {
        idx = lo + (step % span);
      } else if (step >= span) {
        idx = hi;
      } else {
        idx = lo + step;
      }
    }

    this.sprite.texture = frames[idx];
    this.sprite.scale.set(data.scale);
    this.sprite.anchor.y = data.frameAnchorsY?.[idx] ?? data.anchorY;
    this.sprite.y = -bobY;
  }
}

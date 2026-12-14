/**
 * 开拓者雪碧图皮肤（帧动画）
 *
 * 每个动作一张雪碧图，均匀切格后进 public/sprites/player/anim/：
 *   待机/走路   2x4，格 512x1024  → idle_0..3 / move_0..3
 *   普攻三连    3x4，格 512x682   → attack1_0..3 / attack2_0..3 / attack3_0..3
 *   战技+第二技 2x4，格 512x1024  → skill1_0..3 / skill2_0..3
 *   终结技      2x4，格 512x1024  → ult1_0..3 / ult2_0..3
 *   受击+倒地   2x4，格 512x1024  → hurt_0..3 / dead_0..3
 *
 * 关键约定：**各组图的格子高度不同**（1024 vs 682），角色本体在格子里的
 * 占比也不同（887~989px vs 640px）。若共用一个 scale，切换动作时角色会
 * 瞬间缩水或胀大。因此每个动作按 **自身本体高度** 换算缩放，让渲染后本体
 * 恒为 78px；锚点则按 **自身脚底像素位置** 对齐，帧才能踩在地上。
 *
 * 终结技拆成 ult1 / ult2 两段（各 4 帧 = 蓄力砸地 / 砸地收招），
 * 由 PlayerEntity 按 ultimate 的进度切段播放。
 *
 * 跳跃（JUMP）仍走程序化 Graphics 绘制 —— 用户明确保留原方案。
 */

import { Container, Sprite, Texture, Assets } from 'pixi.js';

const ANIM_DIR = 'sprites/player/anim';

/** 每个动作的帧数（默认雪碧图每行 4 列） */
const FRAME_COUNT = 4;

/** 帧数与众不同的动作（跳跃是 2x4 共 8 帧的完整循环） */
const CLIP_FRAMES: Record<string, number> = {
  jump: 8,
  airatk: 12,
  dash: 8,
};

/** 各动作播放速率（帧/秒） */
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

/** 循环播放的动作；其余为一次性播放（切换时从第 0 帧开始） */
const LOOPING = new Set(['idle', 'move']);

/**
 * 每个动作的几何信息（源像素）。
 *
 * bodyH：该组图里角色本体（头顶到脚底）的高度。
 * footY：脚底在格子里的 y 坐标（从顶部算）。
 *
 * 数值由 slice_rest.py 逐帧实测前景包围盒求出。
 */
const CLIP_GEOM: Record<
  string,
  { bodyH: number; footY: number; perFrame?: number[] }
> = {
  idle: { bodyH: 951, footY: 999 },
  move: { bodyH: 951, footY: 999 },
  attack1: { bodyH: 640, footY: 660 },
  attack2: { bodyH: 640, footY: 660 },
  attack3: { bodyH: 640, footY: 660 },
  skill1: { bodyH: 951, footY: 999 },
  skill2: { bodyH: 951, footY: 999 },
  ult1: { bodyH: 989, footY: 999 },
  ult2: { bodyH: 962, footY: 1010 },
  hurt: { bodyH: 936, footY: 1000 },
  dead: { bodyH: 887, footY: 999 },
  // 跳跃 8 帧的 bodyH 不一致（下蹲时角色被压扁），必须逐帧取值，
  // 否则共用一套缩放会让角色在起跳/落地时忽大忽小。
  // 数值来自切图时的实测 alpha 包围盒。
  jump: { bodyH: 951, footY: 999, perFrame: [855, 927, 927, 927, 943, 951, 871, 951] },
  // 空中三连 3x4 共 12 帧：三行长挥/上挑/下砸，角色腾空姿态逐帧差异大
  airatk: {
    bodyH: 498,
    footY: 560,
    perFrame: [498, 451, 433, 447, 448, 442, 547, 511, 483, 419, 406, 452],
  },
  // 空中下砸 1x4
  airslam: { bodyH: 808, footY: 983, perFrame: [808, 656, 624, 696] },
  // 挑空 1x4
  launcher: { bodyH: 960, footY: 983, perFrame: [672, 728, 960, 808] },
  // 冲刺 + 冲刺攻击 2x4 共 8 帧
  dash: {
    bodyH: 408,
    footY: 483,
    perFrame: [408, 412, 384, 414, 412, 420, 420, 420],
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
  // 跳跃是 2x4 共 8 帧，帧数在 CLIP_FRAMES 里单独配
  'jump',
  'airatk',
  'airslam',
  'launcher',
  'dash',
] as const;
export type ClipName = (typeof CLIP_NAMES)[number];

/** 角色渲染后的世界高度 */
const WORLD_HEIGHT = 78;

function animUrl(file: string): string {
  return `${import.meta.env.BASE_URL || './'}${ANIM_DIR}/${file}`;
}

interface ClipData {
  textures: Texture[];
  /** 该动作专用缩放：让本体高度渲染为 WORLD_HEIGHT */
  scale: number;
  /** 逐帧缩放（跳跃下蹲时角色被压扁，bodyH 每帧不同）；缺省用 scale */
  frameScales?: number[];
  /** 锚点 y：脚底在纹理内的比例位置 */
  anchorY: number;
}

export class TrailblazerSprite {
  public readonly root: Container;
  private sprite: Sprite;
  private clips: Record<string, ClipData>;
  private current: ClipName = 'idle';
  private elapsed = 0;
  /** 上一帧 sync 使用的帧区间，供 clipDebug 还原真实播放位置 */
  private lastRange: [number, number] | null = null;
  private ready = false;

  constructor() {
    this.root = new Container();
    this.sprite = new Sprite();
    this.clips = {};
  }

  /** 预加载全部动作的帧纹理 */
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

      // 关掉平滑，保持像素锐利
      for (const t of textures) t.source.scaleMode = 'nearest';

      const canvasH = textures[0].height;
      this.clips[name] = {
        textures,
        scale: WORLD_HEIGHT / geom.bodyH,
        // 逐帧几何：跳跃下蹲帧被压扁，bodyH 每帧不同，
        // 共用一套 scale 会让角色在起跳/落地时忽大忽小
        frameScales: geom.perFrame?.map((h) => WORLD_HEIGHT / h),
        anchorY: geom.footY / canvasH,
      };
    });

    const idle = this.clips.idle;
    this.sprite.texture = idle.textures[0];
    this.sprite.anchor.set(0.5, idle.anchorY); // 脚底对齐
    this.sprite.scale.set(idle.scale);
    this.root.addChild(this.sprite);
    this.ready = true;
  }

  public isReady(): boolean {
    return this.ready;
  }

  /** 该动作是否已接入雪碧图（未接入则回退程序化绘制） */
  public hasClip(name: string): boolean {
    return !!this.clips[name];
  }

  /** 当前动作播完了几轮（一次性动作用它判断是否该结束） */
  public getElapsed(): number {
    return this.elapsed;
  }

  /** 调试：当前 clip 名与帧序号 */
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

  /** 该动作一整套播完需要多少秒 */
  public getDuration(name: string): number {
    const fps = FPS[name] ?? 10;
    const count = CLIP_FRAMES[name] ?? FRAME_COUNT;
    return count / fps;
  }

  /**
   * 每帧同步。
   *
   * 切换到新动作时从第 0 帧开始重播（攻击段必须从起手帧播起），
   * 并切换该动作自己的 scale / anchor，保证本体大小与踩地一致。
   *
   * @param clip      动作 id
   * @param dt        本帧时间增量（秒）
   * @param bobY      呼吸/起伏偏移（世界像素），正值向上
   * @param progress  可选：指定播放进度 0..1（终结技分两段时用）
   */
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
    if (name !== this.current) {
      this.current = name;
      this.elapsed = 0;
      // 换动作时同步切换几何，否则攻击帧会按待机的 scale 渲染
      this.sprite.anchor.y = data.anchorY;
      // 首帧缩放要取区间起点那一帧，否则三连第二/三行会因为读到第 0 帧的
      // bodyH 而缩放错位（三行 bodyH 差异可达 100px）
      const firstIdx = frameRange ? frameRange[0] : 0;
      const s0 = data.frameScales?.[firstIdx] ?? data.scale;
      this.sprite.scale.x = s0;
      this.sprite.scale.y = s0;
    }

    this.elapsed += dt;
    const fps = FPS[name] ?? 10;
    const frames = data.textures;
    let idx: number;

    // 帧区间：同一张图里有多段动作时（冲刺上排/冲刺攻击下排），
    // 只在子区间内循环，不跨段。
    const lo = frameRange ? frameRange[0] : 0;
    const hi = frameRange ? frameRange[1] : frames.length - 1;
    const span = hi - lo + 1;
    this.lastRange = [lo, hi];

    if (progress !== undefined) {
      // 外部给定进度（终结技两段拼接）：直接映射到帧
      idx = lo + Math.min(span - 1, Math.floor(progress * span));
    } else {
      idx = Math.floor(this.elapsed * fps);
      if (LOOPING.has(name) || frameRange) {
        idx = lo + (idx % span);
      } else if (idx >= span) {
        idx = hi; // 一次性动作停在区间最后一帧
      } else {
        idx = lo + idx;
      }
    }

    this.sprite.texture = frames[idx];
    // 朝向翻转由父层 bodyContainer.scale 统一处理（Entity25D:94）。
    // 这里再乘一次 facing 会与父层互相抵消，导致向左走仍显示朝右的帧。
    const s = data.frameScales?.[idx] ?? data.scale;
    this.sprite.scale.x = s;
    this.sprite.scale.y = s;
    this.sprite.y = -bobY;
  }
}

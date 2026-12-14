/**
 * 开拓者雪碧图皮肤（帧动画）
 *
 * 每个动作一张雪碧图，均匀切格后进 public/sprites/player/anim/：
 *   待机/走路   2x4，格 512x1024  → idle_0..3 / move_0..3
 *   普攻三连    3x4，格 512x682   → attack1_0..3 / attack2_0..3 / attack3_0..3
 *
 * 关键约定：**两组图的格子高度不同**（1024 vs 682），角色本体在格子里的
 * 占比也不同（951px vs 640px）。若共用一个 scale，攻击时角色会瞬间缩水。
 * 因此每个动作按 **自身本体高度** 换算缩放，让渲染后本体恒为 78px；
 * 锚点则按 **自身脚底像素位置** 对齐，帧才能踩在地上。
 *
 * 未出图的动作（跳跃/技能/终结技/受击）由 PlayerEntity 隐藏本层，
 * 回退到程序化 Graphics 绘制。
 */

import { Container, Sprite, Texture, Assets } from 'pixi.js';

const ANIM_DIR = 'sprites/player/anim';

/** 每个动作的帧数（雪碧图每行列数） */
const FRAME_COUNT = 4;

/** 各动作播放速率（帧/秒） */
const FPS: Record<string, number> = {
  idle: 6,
  move: 12,
  attack1: 14,
  attack2: 14,
  attack3: 14,
};

/** 循环播放的动作；其余为一次性播放（切换时从第 0 帧开始） */
const LOOPING = new Set(['idle', 'move']);

/**
 * 每个动作的几何信息（源像素）。
 *
 * bodyH：该组图里角色本体（头顶到脚底）的高度。
 * footY：脚底在格子里的 y 坐标（从顶部算）。
 *
 * 这两项从切图时实测得出：待机/走路 bodyH=951 footY=999，
 * 攻击 bodyH=640 footY=660（球棒挥出去占了下半格，本体更小）。
 */
const CLIP_GEOM: Record<string, { bodyH: number; footY: number }> = {
  idle: { bodyH: 951, footY: 999 },
  move: { bodyH: 951, footY: 999 },
  attack1: { bodyH: 640, footY: 660 },
  attack2: { bodyH: 640, footY: 660 },
  attack3: { bodyH: 640, footY: 660 },
};

const CLIP_NAMES = ['idle', 'move', 'attack1', 'attack2', 'attack3'] as const;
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
  /** 锚点 y：脚底在纹理内的比例位置 */
  anchorY: number;
}

export class TrailblazerSprite {
  public readonly root: Container;
  private sprite: Sprite;
  private clips: Record<string, ClipData>;
  private current: ClipName = 'idle';
  private elapsed = 0;
  private ready = false;

  constructor() {
    this.root = new Container();
    this.sprite = new Sprite();
    this.clips = {};
  }

  /** 预加载全部动作的帧纹理 */
  public async preload(): Promise<void> {
    const lists = await Promise.all(
      CLIP_NAMES.map((name) =>
        Promise.all(
          Array.from({ length: FRAME_COUNT }, (_, i) =>
            Assets.load<Texture>(animUrl(`${name}_${i}.png`))
          )
        )
      )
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

  /**
   * 每帧同步。
   *
   * 切换到新动作时从第 0 帧开始重播（攻击段必须从起手帧播起），
   * 并切换该动作自己的 scale / anchor，保证本体大小与踩地一致。
   *
   * @param clip   动作 id
   * @param dt     本帧时间增量（秒）
   * @param facing 朝向 1 / -1
   * @param bobY   呼吸/起伏偏移（世界像素），正值向上
   */
  public sync(clip: string, dt: number, bobY: number): void {
    if (!this.ready) return;

    const name = (this.hasClip(clip) ? clip : 'idle') as ClipName;
    const data = this.clips[name];

    if (name !== this.current) {
      this.current = name;
      this.elapsed = 0;
      // 换动作时同步切换几何，否则攻击帧会按待机的 scale 渲染
      this.sprite.anchor.y = data.anchorY;
    }

    this.elapsed += dt;
    const fps = FPS[name] ?? 10;
    const frames = data.textures;
    let idx = Math.floor(this.elapsed * fps);

    if (LOOPING.has(name)) {
      idx %= frames.length;
    } else if (idx >= frames.length) {
      idx = frames.length - 1; // 一次性动作停在最后一帧
    }

    this.sprite.texture = frames[idx];
    // 朝向翻转由父层 bodyContainer.scale 统一处理（Entity25D:94）。
    // 这里再乘一次 facing 会与父层互相抵消，导致向左走仍显示朝右的帧。
    this.sprite.scale.x = data.scale;
    this.sprite.scale.y = data.scale;
    this.sprite.y = -bobY;
  }
}

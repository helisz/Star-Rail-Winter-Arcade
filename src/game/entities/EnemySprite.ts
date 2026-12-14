import { Assets, Container, Sprite, Texture } from 'pixi.js';
import type { EnemyType } from '../types';
import type { EnemyState } from './EnemyEntity';

export type EnemyClipName = 'idle' | 'move' | 'attack' | 'hurt' | 'dead';

interface FrameMeta {
  file: string;
  footY: number;
  centerX: number;
  height: number;
}

interface EnemySheetMeta {
  canvasSize: number;
  refHeight: number;
  clips: Record<EnemyClipName, FrameMeta[]>;
}

interface LoadedEnemySheet {
  canvasSize: number;
  refHeight: number;
  clips: Record<
    EnemyClipName,
    {
      textures: Texture[];
      footAnchorsY: number[];
    }
  >;
}

const ANIM_BASE = 'sprites/enemies/anim';

const SPRITE_ID_MAP: Partial<Record<EnemyType, string>> = {
  everwinter_shade: 'everwinter_shade',
  frostspawn: 'frostspawn',
  elite_frostspawn: 'frostspawn',
  silvermane_guard: 'silvermane_guard',
  silvermane_lieutenant: 'silvermane_guard',
  automaton_hound: 'automaton_hound',
  automaton_beetle: 'automaton_beetle',
  automaton_grizzly: 'automaton_grizzly',
  boss_svarog: 'boss_svarog',
  boss_cocolia: 'boss_cocolia',
};

const CLIP_FPS: Record<EnemyClipName, number> = {
  idle: 6,
  move: 9,
  attack: 10,
  hurt: 10,
  dead: 5,
};

let metaPromise: Promise<Record<string, EnemySheetMeta>> | null = null;
const sheetCache = new Map<string, Promise<LoadedEnemySheet | null>>();

function assetUrl(rel: string): string {
  return `${import.meta.env.BASE_URL || './'}${ANIM_BASE}/${rel}`;
}

async function loadMeta(): Promise<Record<string, EnemySheetMeta>> {
  if (!metaPromise) {
    metaPromise = fetch(assetUrl('meta.json'))
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<Record<string, EnemySheetMeta>>;
      })
      .catch(() => ({}));
  }
  return metaPromise;
}

function loadEnemySheet(spriteId: string): Promise<LoadedEnemySheet | null> {
  const existing = sheetCache.get(spriteId);
  if (existing) return existing;

  const promise = (async (): Promise<LoadedEnemySheet | null> => {
    try {
      const allMeta = await loadMeta();
      const sheetMeta = allMeta[spriteId];
      if (!sheetMeta) return null;

      const clipNames: EnemyClipName[] = ['idle', 'move', 'attack', 'hurt', 'dead'];
      const loadedClips = {} as LoadedEnemySheet['clips'];

      await Promise.all(
        clipNames.map(async (clipName) => {
          const frames = sheetMeta.clips[clipName] ?? [];
          const textures = await Promise.all(
            frames.map((f) => Assets.load<Texture>(assetUrl(`${spriteId}/${f.file}`)))
          );
          for (const tex of textures) {
            tex.source.scaleMode = 'nearest';
          }
          loadedClips[clipName] = {
            textures,
            footAnchorsY: frames.map((f) => f.footY / sheetMeta.canvasSize),
          };
        })
      );

      return {
        canvasSize: sheetMeta.canvasSize,
        refHeight: sheetMeta.refHeight,
        clips: loadedClips,
      };
    } catch {
      return null;
    }
  })();

  sheetCache.set(spriteId, promise);
  return promise;
}

export function hasEnemySprite(type: EnemyType): boolean {
  return Boolean(SPRITE_ID_MAP[type]);
}

export class EnemySprite {
  public readonly root = new Container();
  private readonly sprite = new Sprite();
  private sheet: LoadedEnemySheet | null = null;
  private readonly targetHeight: number;
  private baseScale = 1;
  private ready = false;
  private currentClip: EnemyClipName = 'idle';
  private elapsed = 0;

  constructor(type: EnemyType, targetHeight: number) {
    this.targetHeight = targetHeight;
    this.root.addChild(this.sprite);
    const spriteId = SPRITE_ID_MAP[type];
    if (spriteId) {
      void loadEnemySheet(spriteId).then((loaded) => {
        if (!loaded) return;
        this.sheet = loaded;
        // 统一固定缩放：以 idle 基准身高计算，全动作恒定不忽大忽小
        this.baseScale = this.targetHeight / Math.max(1, loaded.refHeight);
        const idleClip = loaded.clips.idle;
        if (idleClip.textures.length > 0) {
          this.sprite.texture = idleClip.textures[0];
          this.sprite.anchor.set(0.5, idleClip.footAnchorsY[0] ?? 0.9);
          this.sprite.scale.set(this.baseScale);
          this.ready = true;
        }
      });
    }
  }

  public isReady(): boolean {
    return this.ready;
  }

  public sync(
    state: EnemyState,
    dt: number,
    options: {
      windupProgress: number;
      attackProgress: number;
      flash: boolean;
      frozen: boolean;
      isWeak: boolean;
      isEliteVariant?: boolean;
    }
  ): void {
    if (!this.ready || !this.sheet) return;

    let clip: EnemyClipName = 'idle';
    let explicitFrame: number | null = null;

    switch (state) {
      case 'CHASE':
        clip = 'move';
        break;
      case 'WINDUP':
        clip = 'attack';
        // 蓄力预警阶段停在攻击起手前 2 帧 (0 -> 1)
        explicitFrame = options.windupProgress < 0.5 ? 0 : 1;
        break;
      case 'ATTACK':
        clip = 'attack';
        // 攻击判定阶段播放挥击后 2 帧 (2 -> 3)
        explicitFrame = options.attackProgress < 0.55 ? 2 : 3;
        break;
      case 'HURT':
      case 'STAGGER':
        clip = 'hurt';
        break;
      case 'BREAK':
        clip = 'hurt';
        explicitFrame = 1;
        break;
      case 'DEAD':
        clip = 'dead';
        break;
      default:
        clip = 'idle';
        break;
    }

    if (clip !== this.currentClip) {
      this.currentClip = clip;
      this.elapsed = 0;
    }
    this.elapsed += dt;

    const clipData = this.sheet.clips[clip];
    const count = clipData.textures.length;
    if (count === 0) return;

    let idx: number;
    if (explicitFrame !== null) {
      idx = Math.max(0, Math.min(count - 1, explicitFrame));
    } else {
      const step = Math.floor(this.elapsed * CLIP_FPS[clip]);
      if (clip === 'idle' || clip === 'move') {
        idx = step % count;
      } else {
        idx = Math.min(count - 1, step);
      }
    }

    this.sprite.texture = clipData.textures[idx];
    this.sprite.anchor.set(0.5, clipData.footAnchorsY[idx] ?? 0.9);
    this.sprite.scale.set(this.baseScale);

    // 受击闪白 / 冻结冰蓝 / 破韧暗蓝 / 精英偏色
    if (options.flash) {
      this.sprite.blendMode = 'add';
      this.sprite.tint = 0xffffff;
    } else {
      this.sprite.blendMode = 'normal';
      if (options.frozen) {
        this.sprite.tint = 0x7dd3fc;
      } else if (options.isWeak) {
        this.sprite.tint = 0xb4c6e7;
      } else if (options.isEliteVariant) {
        this.sprite.tint = 0xdbeafe;
      } else {
        this.sprite.tint = 0xffffff;
      }
    }
  }
}

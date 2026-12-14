import { Application, Container, Graphics, TextureSource } from 'pixi.js';
import { useGameUIStore } from '../store/useGameUIStore';
import { AudioManager, type SfxName } from './AudioManager';
import { BackgroundRenderer } from './BackgroundRenderer';
import {
  BASE_HEIGHT,
  BASE_WIDTH_16_9,
  BENCH_ENERGY_SHARE,
  BENCH_HEAL_RATE_PER_SEC,
  CHARACTERS,
  GRAVITY,
  HIT_DEPTH_TOLERANCE,
  PARRY_SP_REWARD,
  HITSTOP_HEAVY,
  HITSTOP_IMPACT,
  HITSTOP_LIGHT,
  INITIAL_SP,
  BATCH_SPAWN_INTERVAL,
  MAX_CAMERA_Y,
  MAX_CONCURRENT_BATCHES,
  MAX_ENERGY,
  MAX_SP,
  STAGES,
  WALK_MAX_Y,
  WALK_MIN_Y,
} from './constants';
import { CrateEntity } from './entities/CrateEntity';
import { EnemyEntity, type EnemyAttackEvent } from './entities/EnemyEntity';
import {
  PlayerEntity,
  type AttackEventPayload,
  type HitstopTier,
} from './entities/PlayerEntity';
import { InputManager } from './InputManager';
import { ObjectPool } from './ObjectPool';
import type {
  BattleItemId,
  BattleItemSlot,
  BossHudState,
  CharacterConfig,
  CharacterId,
  SquadMemberState,
  StageConfig,
  StageWaveDef,
} from './types';
import { VfxManager } from './VfxManager';
import { PixelFxManager, PALETTES, GROUND_EFFECT_IDS, type PaletteName } from './fx/PixelFxManager';
import { BatSlamFx } from './fx/BatSlamFx';
import { LIGHT_CONES, calcLightConeStats } from './lightcone/types';
import { calcRelicTotalStats } from './relic/types';
import {
  SPAWN_MIN_GAP,
  SPAWN_PADDING,
  calcCharacterStats,
  GROUND_LAYER_Z,
  WORLD_VFX_Z,
  DEBUG_LAYER_Z,
} from './constants';
import { calcTraceBonus } from './trace';
import { validateStages } from './validateStages';

interface Projectile {
  gfx: Graphics;
  fromPlayer: boolean;
  worldX: number;
  worldY: number;
  worldZ: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  damage: number;
  toughnessDmg: number;
  poiseWeight: number;
  color: number;
  age: number;
  maxAge: number;
  pierce?: boolean;
  explosiveRadius?: number;
  applySlow?: boolean;
  applyWeaken?: boolean;
  launchZ?: number;
  hitIds?: Set<number>;
  ownerEnemy?: EnemyEntity;
}

interface GroundZone {
  kind: 'frost_trap' | 'heal_beacon';
  worldX: number;
  worldY: number;
  radius: number;
  remaining: number;
  tickTimer: number;
  gfx: Graphics;
}

interface HazardCircle {
  worldX: number;
  worldY: number;
  radius: number;
  age: number;
  detonateTime: number;
  damage: number;
  color: number;
  gfx: Graphics;
}

function getHitstopSeconds(tier: HitstopTier): number {
  if (tier === 'impact') return HITSTOP_IMPACT;
  if (tier === 'heavy') return HITSTOP_HEAVY;
  return HITSTOP_LIGHT;
}

export class GameEngine {
  public readonly inputManager: InputManager;

  private app: Application | null = null;

  /** 统一相机缩放舞台：同时包裹 background 与 worldContainer，确保大招 2x 特写时背景与人物绝对零错位 */
  private cameraStage = new Container();
  private worldContainer = new Container();
  private groundEffectLayer = new Container();
  private entityLayer = new Container();
  private debugBoundsGfx = new Graphics();
  private background: BackgroundRenderer | null = null;
  private vfx: VfxManager | null = null;
  private fxLayer: PixelFxManager | null = null;
  /** 金色球棒砸地演出（开拓者终结技） */
  private batSlam: BatSlamFx | null = null;

  private player: PlayerEntity | null = null;
  private enemies: EnemyEntity[] = [];
  private crates: CrateEntity[] = [];
  private enemyIdCounter = 1;

  private projectilePool: ObjectPool<Graphics> | null = null;
  private projectiles: Projectile[] = [];
  private groundZones: GroundZone[] = [];
  private hazards: HazardCircle[] = [];
  /** 由主循环 worldDt 驱动的简朴像素传送光圈（替代原生 setInterval/setTimeout，暂停冻结且重开可清理） */
  private activeSpawnEffects: {
    x: number;
    y: number;
    elapsed: number;
    duration: number;
    gfx: Graphics;
    onComplete: () => void;
  }[] = [];

  // 舞台尺寸与双轴摄像机
  private viewportWidth = BASE_WIDTH_16_9;
  private renderScale = 1;
  private cameraX = 0;
  private cameraY = 24;
  /** 瞬发队员大招时借用的 config，非空表示正在放大招，禁止再触发 */
  private borrowedUltConfig: { restore: CharacterConfig } | null = null;
  /** 待还原：大招状态退出后把 config 还回去 */
  private pendingUltRestore: { restore: CharacterConfig } | null = null;
  /** 大招特写冻结结束后才触发的实际攻击数据（Phase I 暂停特写 -> Phase II 回到1x解冻 -> Phase III 攻击） */
  private pendingUltExecution: {
    targetConfig: CharacterConfig;
    ownConfig: CharacterConfig;
    savesOwnConfig: boolean;
  } | null = null;
  private shakeFrames = 0;
  private shakeIntensity = 3;

  // 分层时间控制：isSystemPaused 与 worldTimeScale 严格解耦
  private isSystemPaused = false;
  private worldTimeScale = 1;
  private hitstopTimer = 0;
  /** 终结技立绘剩余时长（秒）；>0 时立绘在场 */
  private ultCutinTimer = 0;
  /** 受击硬直期间按下的大招槽位，硬直结束后补放；-1 = 无待办 */
  private pendingUltSlot = -1;
  /** 待放大招的剩余排队时间（秒），超时则丢弃 */
  private pendingUltTimer = 0;
  /** 镜头推近倍率，1 = 正常，大招期间平滑升到 2 */
  private cameraZoom = 1;

  // 史瓦罗机械臂抓捕状态
  private trappedHand: EnemyEntity | null = null;
  private trappedCharacterId: CharacterId | null = null;
  private trapEscapeProgress = 0;
  private trapDamageTick = 0;

  // 战斗状态
  private stage: StageConfig = STAGES[0];
  private squad: SquadMemberState[] = [];
  private battleItems: BattleItemSlot[] = [];
  private activeSquadIdx = 0;
  private sp = INITIAL_SP;
  private basicHitCounterForSp = 0;
  private waveIndex = 0;
  private waveSpawned = false;
  private waveCleared = false;
  private currentBatchIndex = 0;
  private spawnQueue: number[] = [];
  private spawnCooldown = 0;
  /** 已触发预告但尚未落地的敌人数（1 秒光效窗口），用于阻止 wave 提前判定完成 */
  private pendingSpawnEffects = 0;
  private battleFinished = false;

  private combo = 0;
  private maxCombo = 0;
  private comboResetTimer = 0;
  private battleElapsedSec = 0;

  private hudSyncTimer = 0;
  private lastClearWaveSeq = 0;
  private lastBattleRunId = -1;
  private destroyed = false;

  // FPS 统计
  private fps = 60;
  private fpsSamples = 0;
  private fpsTimer = 0;

  constructor() {
    this.inputManager = new InputManager(
      () => {
        const store = useGameUIStore.getState();
        if (store.screen !== 'BATTLE') return;
        if (store.modal === 'PAUSE') {
          store.setModal('NONE');
        } else if (store.modal === 'NONE') {
          store.setModal('PAUSE');
        }
      },
      (itemId) => {
        const store = useGameUIStore.getState();
        if (store.screen === 'BATTLE' && store.modal === 'NONE') {
          store.requestUseBattleItem(itemId);
        }
      },
      () => {
        if (this.trappedHand && this.trappedCharacterId === this.getActiveMember()?.id) {
          this.trapEscapeProgress = Math.min(100, this.trapEscapeProgress + 16);
          if (this.trapEscapeProgress >= 100) {
            this.releaseFromTrap(true);
          }
        }
      },
      (slotIndex) => {
        const store = useGameUIStore.getState();
        if (store.screen === 'BATTLE' && store.modal === 'NONE') {
          this.castUltimateBySlot(slotIndex);
        }
      }
    );
  }

  public async mount(host: HTMLElement, stageW = 960, stageH = 540): Promise<void> {
    this.destroyed = false;

    TextureSource.defaultOptions.scaleMode = 'nearest';

    const app = new Application();
    const initialW = this.computeLogicalWidth(stageW, stageH);
    this.viewportWidth = initialW;

    // 逻辑高度固定 BASE_HEIGHT(360)；用宿主容器的实际像素高度决定渲染倍率，
    // 把 canvas 缓冲放大到接近真实像素，避免 1.5~2.2x CSS 拉伸导致字和像素糊掉
    const hostRect = host.getBoundingClientRect();
    const containerPxH = hostRect.height > 0 ? hostRect.height : stageH;
    this.renderScale = Math.max(1, Math.min(4, containerPxH / BASE_HEIGHT));
    await app.init({
      width: initialW,
      height: BASE_HEIGHT,
      backgroundColor: 0x161920,
      antialias: false,
      roundPixels: true,
      resolution: this.renderScale,
      autoDensity: true,
      powerPreference: 'high-performance',
    });

    if (this.destroyed) {
      app.destroy(true);
      return;
    }

    this.app = app;
    const canvas = app.canvas;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.imageRendering = 'pixelated';
    host.innerHTML = '';
    host.appendChild(canvas);

    // 地面特效层：统一到 groundY 坐标空间。
    // 原先写 zIndex = 5，与实体层的 248~376 不在同一尺度，靠"碰巧"排在下面。
    // 现在给一个低于所有可行走 groundY 的固定值，语义明确：永远在地面之下。
    this.groundEffectLayer.zIndex = GROUND_LAYER_Z;
    this.worldContainer.addChild(this.groundEffectLayer);

    // 2.5D 纵深：entityLayer 内部按 groundY(=worldY) 排序，特效则直接挂在
    // worldContainer 上以同一个 groundY 系排序；两者通过 shared zIndex 空间对齐。
    this.entityLayer.sortableChildren = true;
    // entityLayer 自身不参与 worldContainer 的排序竞争（zIndex 固定为实体基准）
    this.entityLayer.zIndex = 0;
    this.worldContainer.sortableChildren = true;
    // 地形/背景固定在最底层
    this.worldContainer.addChild(this.entityLayer);

    this.vfx = new VfxManager();
    // 飘字/普通粒子：永远浮在所有地面实体之上（WALK_MAX_Y + 200）
    this.vfx.container.zIndex = WORLD_VFX_Z;
    this.worldContainer.addChild(this.vfx.container);

    // pixelfx 特效管理器：zIndex = groundY ± 0.1，与实体在同一容器内参与纵深排序
    // 必须挂在 entityLayer（而非 worldContainer），否则整层永远压在或垫在所有实体之下
    this.fxLayer = new PixelFxManager();
    this.fxLayer.attach(this.entityLayer);

    // 金色球棒砸地演出（开拓者终结技）：直接挂在 entityLayer 上，
    // 这样才能和实体一起参与 2.5D 纵深排序（球棒要能挡住角色脚部）
    this.batSlam = new BatSlamFx(this.entityLayer);
    void this.batSlam.preload();

    // dev 自检钩子：__fxDebug() 返回特效层状态，__fxSpawn() 手动触发一个特效
    if (typeof window !== 'undefined') {
      (window as unknown as Record<string, unknown>).__fxDebug = () => {
        const snap = this.fxLayer?.debugSnapshot();        // 实体与特效的 zIndex 交错情况：按渲染顺序列出，用于验证 2.5D 纵深排序
        const renderOrder = this.entityLayer.children
          .filter((c) => typeof c.zIndex === 'number')
          .map((c) => ({ z: Math.round(c.zIndex * 10) / 10, kind: c.label || c.constructor.name }))
          .sort((a, b) => a.z - b.z);
        return {
          ...snap,
          playerX: this.player ? Math.round(this.player.worldX) : null,
          playerY: this.player ? Math.round(this.player.worldY) : null,
          playerZIndex: this.player ? this.player.container.zIndex : null,
          playerLabel: this.player ? this.player.container.label : null,
          playerState: this.player?.getState() ?? null,
          batSlamCount: this.batSlam?.count ?? 0,
          cameraZoom: Math.round(this.cameraZoom * 100) / 100,
          cameraX: Math.round(this.cameraX),
          ultCutinTimer: Math.round(this.ultCutinTimer * 100) / 100,
          hasJumpClip: (() => {
            const p = this.player as unknown as {
              spriteSkin?: { hasClip(n: string): boolean };
              useSpriteSkin?: boolean;
            } | null;
            if (!p?.spriteSkin) return 'no-skin';
            return `${p.useSpriteSkin ? 'on' : 'off'}:${p.spriteSkin.hasClip('jump')}`;
          })(),
          // 当前播放的 clip 与帧序号，用于验证新接入的动作真的在走帧
          clipDebug: (() => {
            const p = this.player as unknown as {
              spriteSkin?: {
                clipDebug?: () => { clip: string; idx: number; total: number } | null;
              };
            } | null;
            return p?.spriteSkin?.clipDebug?.() ?? null;
          })(),
          entityLayerSortable: this.entityLayer.sortableChildren,
          entityLayerChildCount: this.entityLayer.children.length,
          enemyYs: this.enemies.filter((e) => e.isAlive()).map((e) => Math.round(e.worldY)),
          waveIndex: this.waveIndex,
          waveCleared: this.waveCleared,
          enemies: this.enemies.filter((e) => e.isAlive()).length,
          renderOrder,
        };
      };
      (window as unknown as Record<string, unknown>).__bgDebug = () => this.background?.debugInfo() ?? null;
      // skill2 冷却探针
      (window as unknown as Record<string, unknown>).__skill2Debug = () =>
        this.player
          ? {
              cd: Number(this.player.getSkill2Cooldown().toFixed(2)),
              max: this.player.getSkill2CooldownMax(),
              ready: this.player.getSkill2Cooldown() <= 0,
              shield: this.getActiveMember().shield,
              state: this.player.getState(),
              grounded: this.player.isGrounded(),
              parry: Number(this.player.getParryTimer().toFixed(2)),
            }
          : null;
      // 直连关卡（跳过菜单），仅 dev 下可用
      (window as unknown as Record<string, unknown>).__gotoStage = (stageId: string) => {
        const s = useGameUIStore.getState();
        s.selectStage(stageId);
        s.startBattle(stageId);
      };
      // 队伍能量探针：__fillEnergy() 全员充满，用于验证 1/2/3 瞬发大招
      (window as unknown as Record<string, unknown>).__fillEnergy = () => {
        for (const m of this.squad) m.energy = MAX_ENERGY;
        return this.squad.map((m) => ({ id: m.id, energy: m.energy }));
      };
      // 测试用：强行进入受击硬直，用于验证「硬直期间按大招会排队补放」
      (window as unknown as Record<string, unknown>).__forceHurt = (secs = 0.3) => {
        if (!this.player) return 'no-player';
        this.player.state = 'HURT';
        // stateTimer 是私有字段，测试钩子直接写 0，让硬直从头计时
        (this.player as unknown as { stateTimer: number }).stateTimer = 0;
        void secs;
        return 'ok';
      };
      (window as unknown as Record<string, unknown>).__pendingUlt = () => ({
        slot: this.pendingUltSlot,
        timer: Math.round(this.pendingUltTimer * 100) / 100,
      });
      (window as unknown as Record<string, unknown>).__fxSpawn = (id = 'impacts/hit-spark', px?: number, py?: number) => {
        const x = px ?? (this.player ? this.player.worldX : 300);
        const y = py ?? (this.player ? this.player.worldY - 40 : 260);
        const groundY = this.player ? this.player.worldY : y;
        return this.fxLayer
          ?.spawn(
            {
              effectId: id,
              x,
              screenY: y,
              groundY,
              palette: PALETTES.ice,
            },
            this.entityLayer
          )
          .then((r) => (r ? `spawned ${id} at ${x},${y} groundY=${groundY}` : `FAILED ${id}`));
      };
    }

    this.debugBoundsGfx.zIndex = DEBUG_LAYER_Z;
    this.worldContainer.addChild(this.debugBoundsGfx);

    this.projectilePool = new ObjectPool<Graphics>(
      () => {
        const g = new Graphics();
        g.visible = false;
        this.entityLayer.addChild(g);
        return g;
      },
      36,
      (g) => {
        g.clear();
        g.visible = false;
      }
    );

    this.cameraStage.addChild(this.worldContainer);
    app.stage.addChild(this.cameraStage);
    this.inputManager.mount();

    const store = useGameUIStore.getState();
    this.lastBattleRunId = store.battleRunId;
    this.lastClearWaveSeq = store.pendingClearWaveSeq;
    this.initBattleFromStore();

    app.ticker.add(this.tick);
  }

  public setStageSize(stageW: number, stageH: number): void {
    // 逻辑分辨率恒定 640x360，这里只调「每逻辑像素占几个物理像素」，
    // 保证高分屏不糊。世界可见范围不变，所以画面比例绝不改变。
    const nextLogicalW = this.computeLogicalWidth(stageW, stageH);
    const nextScale = Math.max(
      1,
      Math.min(4, (stageH > 0 ? stageH : BASE_HEIGHT) / BASE_HEIGHT)
    );
    if (nextLogicalW === this.viewportWidth && nextScale === this.renderScale) return;
    this.viewportWidth = nextLogicalW;
    this.renderScale = nextScale;
    if (this.app) {
      this.app.renderer.resolution = nextScale;
      this.app.renderer.resize(nextLogicalW, BASE_HEIGHT);
      this.background?.setViewportWidth(nextLogicalW);
    }
  }

  public destroy(): void {
    this.destroyed = true;
    this.clearSpawnEffects();
    this.inputManager.unmount();
    if (this.app) {
      this.app.ticker.remove(this.tick);
      this.app.destroy(true, { children: true });
      this.app = null;
    }
  }

  private computeLogicalWidth(stageW: number, stageH: number): number {
    // 适配 4:3 ~ 21:9 横屏比例（480x360 ~ 840x360），与 #game-stage 1:1 对应避免拉伸变形
    const safeH = stageH > 0 ? stageH : BASE_HEIGHT;
    const aspect = Math.max(4 / 3, Math.min(21 / 9, stageW / safeH));
    return Math.round(BASE_HEIGHT * aspect);
  }

  private initBattleFromStore(): void {
    if (!this.app) return;
    const store = useGameUIStore.getState();

    // dev 模式下校验关卡 wave 区域配置
    if (store.devFlags.showHitboxes || window.location.search.includes('dev=1')) {
      const errors = validateStages(STAGES);
      if (errors.length > 0) {
        console.error('[validateStages] 关卡配置错误：');
        for (const e of errors) {
          console.error(`  ${e.stageId} wave${e.waveIndex}: ${e.message}`);
        }
      } else {
        console.info('[validateStages] 全部关卡 wave 区域配置通过校验');
      }
    }

    this.stage = STAGES.find((s) => s.id === store.selectedStageId) ?? STAGES[0];

    for (const e of this.enemies) {
      this.entityLayer.removeChild(e.container);
    }
    this.enemies = [];
    for (const c of this.crates) {
      this.entityLayer.removeChild(c.container);
    }
    this.crates = [];
    this.clearProjectiles();
    this.clearGroundZonesAndHazards();
    this.clearSpawnEffects();
    this.vfx?.clearAll();

    if (this.player) {
      this.entityLayer.removeChild(this.player.container);
      this.player = null;
    }

    if (this.background) {
      this.cameraStage.removeChild(this.background.container);
    }
    this.background = new BackgroundRenderer(this.stage.worldWidth, this.stage.id);
    this.background.setViewportWidth(this.viewportWidth);
    this.cameraStage.addChildAt(this.background.container, 0);

    this.squad = store.activeSquad.map((m) => ({ ...m }));
    if (this.squad.length === 0) {
      this.squad = (['trailblazer', 'danheng', 'march7th'] as CharacterId[]).map((id) => ({
        id,
        name: CHARACTERS[id].name,
        hp: CHARACTERS[id].maxHp,
        maxHp: CHARACTERS[id].maxHp,
        energy: 0,
        alive: true,
        shield: 0,
        isFrozen: false,
      }));
    }
    this.battleItems = store.battleItems.map((s) => ({ ...s }));
    this.activeSquadIdx = 0;
    this.sp = INITIAL_SP;
    this.basicHitCounterForSp = 0;

    const player = new PlayerEntity(this.squad[0].id);
    player.worldX = 110;
    player.worldY = 308;
    player.worldZ = 0;
    player.facing = 1;
    this.player = player;
    this.entityLayer.addChild(player.container);
    // 异步启用开拓者贴图皮肤；失败时 PlayerEntity 内部静默回退程序化绘制
    void player.enableSpriteSkin();

    this.cameraX = 0;
    this.cameraY = 32;
    this.waveIndex = 0;
    this.waveSpawned = false;
    this.waveCleared = false;
    this.battleFinished = false;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboResetTimer = 0;
    this.battleElapsedSec = 0;
    this.hitstopTimer = 0;
    this.ultCutinTimer = 0;
    this.pendingUltExecution = null;
    this.borrowedUltConfig = null;
    this.pendingUltRestore = null;
    this.pendingUltSlot = -1;
    this.pendingUltTimer = 0;
    this.borrowedUltConfig = null;
    this.pendingUltRestore = null;
    this.cameraZoom = 1;
    this.worldTimeScale = 1;
    this.trappedHand = null;
    this.trappedCharacterId = null;
    this.trapEscapeProgress = 0;

    store.setUltimateCutin(null);
    this.fxLayer?.clear();
    // 对话期间不刷怪，等对话完成后再刷
    if (!store.showDialogue) {
      this.spawnWave(0);
    }
    this.syncHudToStore(true);
    this.updateDebugGlobal();
  }

  private spawnWave(index: number): void {
    const wave = this.stage.waves[index];
    if (!wave) return;
    this.waveIndex = index;
    this.waveSpawned = true;
    this.waveCleared = false;
    this.currentBatchIndex = 0;
    this.spawnQueue = [];
    this.spawnCooldown = 0;
    this.pendingSpawnEffects = 0;

    // 初始入队前 3 批（最多 3 批同时在場）
    const initialBatches = Math.min(3, wave.batches.length);
    for (let i = 0; i < initialBatches; i++) {
      this.spawnQueue.push(i);
    }
    this.currentBatchIndex = initialBatches - 1;

    // 立即刷第 1 批，其余排队等待
    this.flushSpawnQueue(wave);

    if (wave.crates) {
      for (const cDef of wave.crates) {
        const crate = new CrateEntity(cDef.kind, cDef.worldX, cDef.worldY);
        this.crates.push(crate);
        this.entityLayer.addChild(crate.container);
      }
    }

    if (wave.isBossWave) {
      useGameUIStore.getState().pushCallout('WARNING · 强敌来袭', '#E65353');
    }
  }

  /** 从队列中按冷却时间逐批刷出 */
  private flushSpawnQueue(wave: StageWaveDef): void {
    if (this.spawnQueue.length === 0) return;
    if (this.waveCleared) return;
    if (this.spawnCooldown > 0) return;
    // 场上存活批次数已达上限，等待
    if (this.countAliveBatches() >= MAX_CONCURRENT_BATCHES) return;

    const batchIndex = this.spawnQueue.shift()!;
    this.spawnBatch(wave, batchIndex);
    this.spawnCooldown = BATCH_SPAWN_INTERVAL;
  }

  /** 统计场上仍有存活敌人的批次数 */
  private countAliveBatches(): number {
    const alive = new Set<number>();
    for (const e of this.enemies) {
      if (e.isAlive() && e.waveIndex === this.waveIndex) alive.add(e.batchIndex);
    }
    return alive.size;
  }

  private spawnBatch(wave: StageWaveDef, batchIndex: number): void {
    const batch = wave.batches[batchIndex];
    if (!batch) return;

    const levelScale = 1 + (this.stage.enemyLevel - 6) * 0.08;
    // 同批敌人按序号均匀铺开，避免窄区域内重叠成一点
    const usableWidth = wave.lockMaxX - wave.lockMinX - SPAWN_PADDING * 2;
    const enemyCount = Math.max(1, batch.enemies.length);
    const gap = Math.min(SPAWN_MIN_GAP, usableWidth / enemyCount);

    for (let enemyIdx = 0; enemyIdx < batch.enemies.length; enemyIdx += 1) {
      const def = batch.enemies[enemyIdx];
      const spawnX = Math.max(
        wave.lockMinX + SPAWN_PADDING,
        Math.min(
          wave.lockMinX + SPAWN_PADDING + gap * enemyIdx + gap / 2 + (def.xOffset - wave.lockMinX) * 0.15,
          wave.lockMaxX - SPAWN_PADDING
        )
      );
      const spawnY = Math.max(WALK_MIN_Y, Math.min(def.worldY, WALK_MAX_Y)); // 与可行走纵深常量保持一致

      // 创建光效预告（1秒后刷怪）
      this.createSpawnEffect(spawnX, spawnY, () => {
        const enemy = new EnemyEntity(
          this.enemyIdCounter++,
          def.type,
          spawnX,
          spawnY,
          levelScale,
          batchIndex
        );
        // 每一关最终波次的 Boss 血量 x5
        if (this.waveIndex === this.stage.waves.length - 1 && enemy.isBoss) {
          enemy.maxHp = Math.round(enemy.maxHp * 5);
          enemy.hp = enemy.maxHp;
        }
        enemy.waveIndex = this.waveIndex;
        enemy.setGroundBounceCallback((bounced) => this.handleEnemyGroundBounce(bounced));
        this.enemies.push(enemy);
        this.entityLayer.addChild(enemy.container);
      });
    }

    if (batch.isElite) {
      useGameUIStore.getState().pushCallout('精英敌人出现！', '#F2D18B');
    }
  }

  private createSpawnEffect(x: number, y: number, onComplete: () => void): void {
    this.pendingSpawnEffects += 1;
    // 简朴克制的地面像素传送光环 + 轻量微光柱，避免过于浮夸的召唤门特效
    const gfx = new Graphics();
    gfx.x = Math.round(x);
    gfx.y = Math.round(y);
    this.groundEffectLayer.addChild(gfx);

    this.activeSpawnEffects.push({
      x,
      y,
      elapsed: 0,
      duration: 0.52,
      gfx,
      onComplete,
    });
  }

  private updateSpawnEffects(dt: number): void {
    for (let i = this.activeSpawnEffects.length - 1; i >= 0; i -= 1) {
      const item = this.activeSpawnEffects[i];
      item.elapsed += dt;
      const p = Math.min(1, item.elapsed / item.duration);

      // 绘制克制的青白色像素传送椭圆与细微光柱
      const g = item.gfx;
      g.clear();
      const rx = Math.round(10 + p * 10);
      const ry = Math.round(4 + p * 3);
      const ringAlpha = (1 - Math.abs(p - 0.5) * 1.4) * 0.72;
      g.ellipse(0, 0, rx, ry)
        .fill({ color: 0x48b8b0, alpha: Math.max(0.06, ringAlpha * 0.25) })
        .stroke({ color: 0x9ce3f5, width: 1.5, alpha: Math.max(0.15, ringAlpha) });

      // 落地前短暂升起一条朴素的像素细光柱
      if (p > 0.35) {
        const beamP = (p - 0.35) / 0.65;
        const beamH = Math.round(16 + beamP * 38);
        const beamW = Math.max(2, Math.round(12 * (1 - beamP * 0.55)));
        g.rect(-beamW / 2, -beamH, beamW, beamH).fill({
          color: 0xe0f2fe,
          alpha: (1 - beamP) * 0.38,
        });
      }

      if (item.elapsed >= item.duration) {
        this.activeSpawnEffects.splice(i, 1);
        this.pendingSpawnEffects = Math.max(0, this.pendingSpawnEffects - 1);
        item.gfx.destroy();
        // 敌人出现瞬间仅触发轻量像素烟尘 poof
        void this.fxLayer?.spawn(
          {
            effectId: 'spawn/poof',
            x: item.x,
            screenY: item.y,
            groundY: item.y,
            palette: PALETTES.ice,
            isGroundEffect: true,
            actorHeight: 68,
            scale: 0.72,
          },
          this.entityLayer
        );
        item.onComplete();
      }
    }
  }

  private clearSpawnEffects(): void {
    for (const item of this.activeSpawnEffects) {
      item.gfx.destroy();
    }
    this.activeSpawnEffects = [];
    this.pendingSpawnEffects = 0;
  }

  private handleEnemyGroundBounce(enemy: EnemyEntity): void {
    this.vfx?.spawnSlamImpact(enemy.worldX, enemy.worldY, 0x9ce3f5, 34);
    AudioManager.playSfx('bounce');
    this.triggerCameraShake(2, 2);
  }

  private tick = (): void => {
    if (!this.app) return;
    const rawDt = Math.min(0.05, this.app.ticker.deltaMS / 1000);

    this.fpsSamples += 1;
    this.fpsTimer += rawDt;
    if (this.fpsTimer >= 0.5) {
      this.fps = Math.round(this.fpsSamples / this.fpsTimer);
      this.fpsSamples = 0;
      this.fpsTimer = 0;
    }

    const store = useGameUIStore.getState();

    if (store.battleRunId !== this.lastBattleRunId) {
      this.lastBattleRunId = store.battleRunId;
      this.initBattleFromStore();
    }

    this.isSystemPaused =
      store.screen !== 'BATTLE' || store.modal !== 'NONE' || store.isPortraitBlocked || store.showDialogue;
    if (this.isSystemPaused) {
      if (store.isPortraitBlocked) {
        this.inputManager.reset();
      }
      this.updateDebugGlobal();
      return;
    }

    // 对话刚结束，刷第一波怪
    if (!store.showDialogue && !this.waveSpawned && this.waveIndex === 0) {
      this.spawnWave(0);
    }

    if (store.pendingClearWaveSeq !== this.lastClearWaveSeq) {
      this.lastClearWaveSeq = store.pendingClearWaveSeq;
      for (const e of this.enemies) {
        if (e.isAlive()) {
          e.applyDamage(99999, 999, 0, 0);
        }
      }
    }

    if (store.devFlags.infiniteResources) {
      this.sp = MAX_SP;
      for (const m of this.squad) {
        if (m.alive) m.energy = MAX_ENERGY;
      }
    }

    if (store.pendingUseItem) {
      const req = store.pendingUseItem;
      store.clearPendingUseItem();
      this.useBattleItem(req.id);
    }

    // 大招三段时序：
    // I.  全屏大招立绘 + 镜头拉近特写期间（1.0x -> 1.4x -> 停留1s -> 1.0x），世界时间完全暂停；
    // II. 特写结束回到 1x 后，解除时间暂停并清除立绘；
    // III.解除暂停的瞬间，才真正触发大招的实际攻击动画与伤害判定。
    let isUltFrozen = false;
    if (this.ultCutinTimer > 0) {
      this.ultCutinTimer -= rawDt;
      if (this.ultCutinTimer > 0) {
        isUltFrozen = true;
      } else {
        this.ultCutinTimer = 0;
        this.cameraZoom = 1.0;
        store.setUltimateCutin(null);
        if (this.pendingUltExecution && this.player) {
          const exec = this.pendingUltExecution;
          this.pendingUltExecution = null;
          if (exec.savesOwnConfig) {
            this.borrowedUltConfig = { restore: exec.ownConfig };
            this.player.config = exec.targetConfig;
          }
          const started = this.player.triggerUltimateImmediate(this.createPlayerCallbacks());
          if (started) {
            if (exec.savesOwnConfig) {
              this.pendingUltRestore = { restore: exec.ownConfig };
            }
          } else if (exec.savesOwnConfig) {
            this.player.config = exec.ownConfig;
            this.borrowedUltConfig = null;
          }
        }
      }
    }

    // 受击硬直期间排队的大招：硬直一结束就补放，超时则丢弃
    if (this.pendingUltSlot >= 0 && !isUltFrozen) {
      this.pendingUltTimer -= rawDt;
      const st = this.player?.state;
      if (st === 'HURT' && this.pendingUltTimer > 0) {
        // 还在硬直，继续等
      } else if (this.pendingUltTimer > 0 && st !== 'DEAD') {
        const slot = this.pendingUltSlot;
        this.pendingUltSlot = -1;
        this.castUltimateBySlot(slot);
      } else {
        this.pendingUltSlot = -1;
      }
    }

    // 分层时间缩放：大招特写期间完全冻结，其余走三阶顿帧
    if (isUltFrozen) {
      this.worldTimeScale = 0;
    } else if (this.hitstopTimer > 0) {
      this.hitstopTimer -= rawDt;
      this.worldTimeScale = 0.03;
    } else {
      this.worldTimeScale = 1;
    }

    const worldDt = rawDt * this.worldTimeScale;
    this.battleElapsedSec += worldDt;

    if (this.combo > 0) {
      this.comboResetTimer -= worldDt;
      if (this.comboResetTimer <= 0) {
        this.combo = 0;
      }
    }

    // 后台存活角色每秒回复 1.5% 最大生命
    for (let i = 0; i < this.squad.length; i += 1) {
      if (i !== this.activeSquadIdx && this.squad[i].alive) {
        const m = this.squad[i];
        m.hp = Math.min(m.maxHp, m.hp + m.maxHp * BENCH_HEAL_RATE_PER_SEC * worldDt);
      }
    }

    const input = this.inputManager.sample();
    this.handleSquadSwitching(input.justPressed.SWITCH_PREV, input.justPressed.SWITCH_NEXT);

    // R 键释放当前操控角色的终结技。
    // KeyR 在 InputManager 的 KEY_TO_ACTION 里早就映射成了 ULTIMATE，但引擎
    // 从来没有读这个动作——按 R 实际上什么都不做，只有 HUD 按钮和 1/2/3
    // 能用。这里把它接到当前槽位，与 HUD 按钮走同一条 castUltimateBySlot。
    if (input.justPressed.ULTIMATE) {
      this.castUltimateBySlot(this.activeSquadIdx);
    }

    this.tickUltConfigRestore();

    if (this.trappedHand && !this.trappedHand.isAlive()) {
      this.releaseFromTrap(false);
    }

    const isActiveCharTrapped =
      this.trappedHand !== null &&
      this.trappedHand.isAlive() &&
      this.trappedCharacterId === this.getActiveMember().id;

    if (isActiveCharTrapped && this.trappedHand && this.player) {
      this.player.worldX = this.trappedHand.worldX;
      this.player.worldY = this.trappedHand.worldY;
      this.player.worldZ = 10;
      this.trapDamageTick += worldDt;
      if (this.trapDamageTick >= 0.85) {
        this.trapDamageTick = 0;
        this.applyDirectDamageToActive(38, '抓捕挤压');
      }
    }

    const currentWave = this.stage.waves[this.waveIndex];
    const minBoundX = currentWave ? currentWave.lockMinX : 0;
    // wave 未清完：严格锁在 lockMaxX
    // wave 清完后：一路开放到下一波区域的右边界，玩家可以走过去触发
    let maxBoundX = this.stage.worldWidth;
    if (currentWave) {
      if (!this.waveCleared) {
        maxBoundX = currentWave.lockMaxX;
      } else if (this.waveIndex < this.stage.waves.length - 1) {
        const nextWave = this.stage.waves[this.waveIndex + 1];
        maxBoundX = Math.min(this.stage.worldWidth, nextWave.lockMaxX);
      }
    }

    // 大招特写冻结期间玩家与世界同步暂停，解除暂停后才播大招动画与攻击
    const playerDt = isUltFrozen ? 0 : worldDt;
    if (this.player && !isActiveCharTrapped && !isUltFrozen) {
      this.player.update(playerDt, input, minBoundX, maxBoundX, this.createPlayerCallbacks());
    }

    const hasAlivePillars = this.enemies.some((e) => e.type === 'ice_pillar' && e.isAlive());
    if (!isUltFrozen) {
      for (const enemy of this.enemies) {
        if (enemy.type === 'boss_cocolia') {
          enemy.shieldedByPillars = hasAlivePillars;
        }
        // 顿帧期间受击敌人继续高频震颤（卡肉感核心）
        enemy.updateHitShake(rawDt);
      }

      if (this.player) {
        for (let i = this.enemies.length - 1; i >= 0; i -= 1) {
          const enemy = this.enemies[i];
          enemy.update(
            worldDt,
            this.player.worldX,
            this.player.worldY,
            minBoundX,
            maxBoundX,
            (ev) => this.resolveEnemyAttack(ev)
          );
          if (enemy.isReadyToRemove()) {
            this.entityLayer.removeChild(enemy.container);
            this.enemies.splice(i, 1);
          }
        }
      }
    }

    for (const c of this.crates) {
      if (!c.broken) {
        c.update(worldDt);
        c.syncVisualTransform(store.devFlags.showHitboxes);
      }
    }
    this.updateSpawnEffects(worldDt);
    this.updateGroundZones(worldDt);
    this.updateHazards(worldDt);
    this.updateProjectiles(worldDt);
    this.updateWaveProgression(worldDt);

    // 摄像机始终以当前 wave 区域为界：清波后放开行走范围，但镜头不提前拉向下一个地图
    const camMinX = currentWave ? currentWave.lockMinX : minBoundX;
    const camMaxX = currentWave ? currentWave.lockMaxX : maxBoundX;
    this.updateCamera(camMinX, camMaxX);
    this.background?.update(this.cameraX, this.cameraY, worldDt);
    // 特效与火星粒子在大招特写冻结期间同步暂停，普通顿帧期间保持实时飞散
    const fxDt = isUltFrozen ? 0 : rawDt;
    this.vfx?.update(fxDt);
    this.fxLayer?.update(fxDt);
    // 金色球棒：砸地瞬间在落点炸开一团爆炸并震屏
    this.batSlam?.update(fxDt, (x, y, facing) => {
      this.triggerCameraShake(10, 7);
      void this.fxLayer?.spawn({
        effectId: 'explosions/dirt-explosion',
        x,
        screenY: y,
        groundY: y,
        palette: PALETTES.fire,
        flip: facing < 0,
        isGroundEffect: true,
        // 角色 78px vs pixelfx 基准 38px，再放大一点让爆炸够震撼
        actorHeight: 78,
        scale: 1.6,
      });
    });

    const showHitboxes = store.devFlags.showHitboxes;
    this.player?.syncVisualTransform(showHitboxes);
    for (const enemy of this.enemies) {
      enemy.syncVisualTransform(showHitboxes);
    }
    this.drawDebugWalkBounds(showHitboxes, minBoundX, maxBoundX);

    this.hudSyncTimer += rawDt;
    if (this.hudSyncTimer >= 0.05) {
      this.hudSyncTimer = 0;
      this.syncHudToStore(false);
    }

    this.updateDebugGlobal();
  };

  private createPlayerCallbacks() {
    const store = useGameUIStore.getState();
    return {
      onHitFrame: (payload: AttackEventPayload) => this.resolvePlayerHitFrame(payload),
      onSlamLand: (payload: AttackEventPayload) => this.resolvePlayerSlamLand(payload),
      onAfterimage: (x: number, y: number, facing: 1 | -1, color: number) =>
        this.vfx?.spawnAfterimage(x, y, facing, color),
      onPlaySfx: (name: SfxName) => AudioManager.playSfx(name),
      canSpendSp: () => this.sp >= 1 || store.devFlags.infiniteResources,
      spendSp: () => {
        if (!store.devFlags.infiniteResources) {
          this.sp = Math.max(0, this.sp - 1);
        }
      },
      canUseUltimate: () =>
        this.getActiveMember().energy >= MAX_ENERGY || store.devFlags.infiniteResources,
      consumeUltimate: () => {
        if (!store.devFlags.infiniteResources) {
          this.getActiveMember().energy = 0;
        }
        if (this.player) {
          this.triggerUltimateCutin(this.player.config);
        }
      },
      onGainShield: (amount: number) => {
        const m = this.getActiveMember();
        m.shield = Math.min(m.maxHp * 0.5, m.shield + amount);
        if (this.player) {
          this.vfx?.spawnText(this.player.worldX, this.player.worldY - 88, `+SHIELD`, '#7DD3FC', 10);
        }
      },
      onCallout: (text: string, color?: string) => store.pushCallout(text, color),
    };
  }

  private triggerUltimateCutin(cfg: CharacterConfig): void {
    if (!this.player) return;
    // 立绘靠 CSS 播完进出：0.2s 进 + 1.2s 停留 + 0.2s 出 = 1.6s。
    // 期间世界暂停并执行 1.0x -> 1.4x -> 停留1s -> 1.0x 镜头特写，回到 1x 后再触发实际大招攻击。
    this.ultCutinTimer = 1.6;
    this.triggerCameraShake(6, 4);
    const prev = useGameUIStore.getState().ultimateCutin;
    useGameUIStore.getState().setUltimateCutin({
      characterId: cfg.id,
      characterName: cfg.name,
      ultimateName: cfg.ultimateName,
      quote: cfg.ultimateQuote,
      hexAccent: cfg.hexAccent,
      hexPrimary: cfg.hexPrimary,
      // 递增，立绘组件据此重播进场动画
      id: (prev?.id ?? 0) + 1,
    });
  }

  private getActiveMember(): SquadMemberState {
    return this.squad[this.activeSquadIdx] ?? this.squad[0];
  }

  private gainTeamEnergy(activeAmount: number): void {
    for (let i = 0; i < this.squad.length; i += 1) {
      const m = this.squad[i];
      if (!m.alive) continue;
      const gain = i === this.activeSquadIdx ? activeAmount : activeAmount * BENCH_ENERGY_SHARE;
      m.energy = Math.min(MAX_ENERGY, m.energy + gain);
    }
  }

  private useBattleItem(id: BattleItemId): void {
    const slot = this.battleItems.find((s) => s.id === id);
    if (!slot || slot.count <= 0 || !this.player) return;
    slot.count -= 1;
    AudioManager.playSfx('skill');

    const active = this.getActiveMember();
    if (id === 'heal_spray') {
      const heal = Math.round(active.maxHp * 0.4);
      active.hp = Math.min(active.maxHp, active.hp + heal);
      this.vfx?.spawnText(this.player.worldX, this.player.worldY - 88, `+${heal} HP`, '#34D399', 12);
      useGameUIStore.getState().pushCallout('使用急救喷雾 +40% HP', '#34D399');
    } else if (id === 'thaw_agent') {
      active.isFrozen = false;
      active.shield = Math.min(active.maxHp * 0.4, active.shield + Math.round(active.maxHp * 0.25));
      if (this.trappedHand) this.releaseFromTrap(true);
      this.vfx?.spawnText(this.player.worldX, this.player.worldY - 88, '解除异常+护盾', '#7DD3FC', 11);
      useGameUIStore.getState().pushCallout('使用解冻剂 · 异常解除', '#7DD3FC');
    } else if (id === 'energy_drink') {
      this.sp = Math.min(MAX_SP, this.sp + 2);
      for (const m of this.squad) {
        if (m.alive) m.energy = Math.min(MAX_ENERGY, m.energy + 35);
      }
      this.vfx?.spawnText(this.player.worldX, this.player.worldY - 88, '+2 SP / +35 EN', '#F2D18B', 11);
      useGameUIStore.getState().pushCallout('能量饮料 · SP与能量补充', '#F2D18B');
    }
    this.syncHudToStore(true);
  }

  private handleSquadSwitching(switchPrev: boolean, switchNext: boolean): void {
    const store = useGameUIStore.getState();

    if (store.pendingSwitchTo) {
      const req = store.pendingSwitchTo;
      store.clearPendingSwitch();
      const targetIdx = this.squad.findIndex((m) => m.id === req.id && m.alive);
      if (targetIdx !== -1) {
        // 开拓者固定上场：HUD 点击只用于触发大招，不再切换角色
        if (req.triggerUltimate && this.player) {
          this.castUltimateBySlot(targetIdx);
        }
      }
      return;
    }

    // Q/E 切人已停用。参数保留以免改动调用点。
    void switchPrev;
    void switchNext;
  }

  /**
   * 瞬发队伍第 slotIndex 名角色的大招。
   *
   * 开拓者固定上场，所以不切角色 —— 只临时借用目标角色的 config，
   * 让伤害属性、元素特效、台词都走对方那套，播完再还原。
   * 外观（雪碧图/facing）不受影响，因为 characterId 没动。
   */
  private castUltimateBySlot(slotIndex: number): void {
    if (!this.player) return;
    // 必须等当前大招（含特写冻结阶段与攻击阶段）完全结束后才能按下一个
    if (
      this.borrowedUltConfig ||
      this.pendingUltExecution ||
      this.ultCutinTimer > 0 ||
      this.player.state === 'ULTIMATE'
    ) {
      return;
    }
    if (this.player.state === 'DEAD') return;

    const member = this.squad[slotIndex];
    if (!member || !member.alive) return;

    const store = useGameUIStore.getState();
    const infinite = store.devFlags.infiniteResources;
    if (!infinite && member.energy < MAX_ENERGY) return;

    // 受击硬直期间记下本次满能量大招，硬直结束后自动补放
    if (this.player.state === 'HURT') {
      this.pendingUltSlot = slotIndex;
      this.pendingUltTimer = 0.6;
      return;
    }

    const ownConfig = this.player.config;
    const targetConfig = CHARACTERS[member.id];
    const savesOwnConfig = targetConfig !== ownConfig;

    // 仅扣除实际施放者的能量；先进入 Phase I（全屏立绘 + 1.4x特写 + 时间暂停），
    // 等特写结束回到 1x 解冻后，再自动执行大招实际攻击动画与判定
    if (!infinite) {
      member.energy = 0;
    }
    this.pendingUltExecution = {
      targetConfig,
      ownConfig,
      savesOwnConfig,
    };
    AudioManager.playSfx('ultimate');
    this.triggerUltimateCutin(targetConfig);
    this.syncHudToStore(true);
  }

  /** 大招借用的 config 还原（在 update 里检测状态退出） */
  private tickUltConfigRestore(): void {
    const pending = this.pendingUltRestore;
    if (!pending) return;
    if (this.player && this.player.state === 'ULTIMATE') return;
    if (this.player) this.player.config = pending.restore;
    this.pendingUltRestore = null;
    this.borrowedUltConfig = null;
  }

  /** 开拓者陨星重砸 / 丹恒螺旋落枪 落地瞬间震地 AOE 结算 */
  private resolvePlayerSlamLand(payload: AttackEventPayload): void {
    if (!this.player) return;
    const player = this.player;
    const cfg = player.config;
    const slamX = player.worldX + player.facing * payload.offsetX;
    const radius = payload.rangeX * 0.5;

    this.vfx?.spawnSlamImpact(slamX, player.worldY, cfg.vfxColor, radius);
    AudioManager.playSfx('slam');
    this.triggerCameraShake(6, 5);

    let hitCount = 0;
    for (const crate of this.crates) {
      if (crate.broken) continue;
      if (
        Math.abs(crate.worldY - player.worldY) < 42 &&
        Math.abs(crate.worldX - slamX) <= radius + 18
      ) {
        if (crate.hit()) this.onCrateDestroyed(crate);
      }
    }

    for (const enemy of this.enemies) {
      if (!enemy.isAlive()) continue;
      if (Math.abs(enemy.worldY - player.worldY) >= 44) continue;
      if (Math.abs(enemy.worldX - slamX) > radius + enemy.hurtWidth * 0.5) continue;

      this.applyPlayerHitToEnemy(enemy, payload);
      hitCount += 1;
    }

    if (hitCount > 0) {
      this.hitstopTimer = Math.max(this.hitstopTimer, HITSTOP_IMPACT);
      this.gainTeamEnergy(10 * hitCount);
    }
  }

  /** 按攻击类型与属性选择 pixelfx 命中特效 */
  private spawnPixelfxHit(
    x: number,
    y: number,
    payload: AttackEventPayload,
    isCrit: boolean,
    blocked: boolean,
    /** 被命中实体的逻辑地面 Y（worldY）；用于 2.5D 纵深排序与贴地特效锚定 */
    impactGroundY?: number
  ): void {
    if (!this.fxLayer) return;

    const cfg = this.player?.config;
    const element = (cfg?.element ?? 'physical') as string;

    let effectId: string;
    let palette: PaletteName;

    if (blocked) {
      effectId = 'impacts/shield-block';
      palette = 'shield';
    } else if (isCrit) {
      effectId = 'impacts/crit-hit';
      palette = 'physical';
    } else if (payload.kind === 'ultimate') {
      // 终结技按属性走大特效
      if (element === 'ice') {
        effectId = 'ice/ice-shatter';
        palette = 'ice';
      } else if (element === 'fire') {
        effectId = 'fire/flame-pillar';
        palette = 'fire';
      } else if (element === 'lightning') {
        effectId = 'lightning/lightning-strike';
        palette = 'shield';
      } else if (element === 'quantum' || element === 'imaginary') {
        effectId = 'explosions/plasma-explosion';
        palette = 'quantum';
      } else {
        effectId = 'melee/spin-slash';
        palette = 'physical';
      }
    } else if (payload.kind === 'skill1' || payload.kind === 'skill2') {
      if (element === 'ice') {
        effectId = 'ice/frost-nova';
        palette = 'ice';
      } else if (element === 'fire') {
        effectId = 'fire/fire-ring';
        palette = 'fire';
      } else if (element === 'lightning') {
        effectId = 'lightning/zap-hit';
        palette = 'shield';
      } else if (element === 'quantum' || element === 'imaginary') {
        effectId = 'arcane/mana-burst';
        palette = 'quantum';
      } else {
        effectId = 'melee/heavy-cleave';
        palette = 'physical';
      }
    } else if (payload.kind === 'air_slam' || payload.kind === 'launcher') {
      effectId = 'impacts/ground-slam';
      palette = 'physical';
    } else {
      effectId = 'impacts/hit-spark';
      palette = 'physical';
    }

    const isGroundEffect = GROUND_EFFECT_IDS.has(effectId);

    // 2.5D 纵深：groundY 决定贴地特效落在哪个地面，以及 zIndex 排序基准。
    //
    // 分两种情况：
    // - 命中类特效（hit-spark 等）：锚在**被命中者**脚下，打在谁身上就在谁身上。
    // - 技能/AOE 类贴地特效（frost-nova、ice-shatter、flame-pillar…）：
    //   是**释放者**的演出，必须锚在施法者脚下，否则远程放技能时
    //   冰环会出现在敌人脚下，看起来像敌人放的。
    //
    // 三维锚点规则（2.5D 纵深）：
    // - 命中类特效（hit-spark / crit-hit / shield-block / heavy-cleave…）：
    //   应落在**被命中者脚下的地面**，横纵都用敌人位置。原先用施法者位置，
    //   导致远程攻击时火花出现在自己脚下；纵坐标还会浮到胸口高度。
    // - AOE/技能演出特效（frost-nova / flame-pillar / ice-shatter…）：
    //   是**施法者**的演出，必须锚在施法者脚下，否则像敌人放的。
    const HIT_EFFECT_IDS = new Set([
      'impacts/hit-spark',
      'impacts/crit-hit',
      'impacts/shield-block',
      'melee/heavy-cleave',
      'lightning/zap-hit',
      'arcane/mana-burst',
    ]);
    const isHitEffect = HIT_EFFECT_IDS.has(effectId);

    const casterGroundY = this.player?.worldY ?? y;
    // 命中类落到敌人脚底；其余贴地特效落到施法者脚底
    const groundY = Math.round(
      isHitEffect ? (impactGroundY ?? casterGroundY) : casterGroundY
    );
    // 命中类横向用命中点（敌人位置），技能类用施法者位置
    const effectX = isHitEffect ? x : isGroundEffect ? Math.round(this.player?.worldX ?? x) : x;

    void this.fxLayer.spawn(
      {
        effectId,
        x: effectX,
        // 所有贴地特效的 origin 都是地面线，不再用命中点高度
        screenY: isGroundEffect ? groundY : y,
        groundY,
        palette: PALETTES[palette],
        flip: (this.player?.worldX ?? 0) > effectX,
        isGroundEffect,
        // 本作角色 hurtHeight=78，pixelfx 基准 38px，等比放大保持特效占比；
        // 命中火花用 0.65 权重避免盖住角色，技能/地面演出用满比
        actorHeight: this.player?.hurtHeight ?? 78,
        sizeWeight:
          effectId.startsWith('impacts/') || effectId.startsWith('melee/') ? 0.65 : 1.0,
      },
      this.entityLayer
    );
  }

  private resolvePlayerHitFrame(payload: AttackEventPayload): void {
    if (!this.player) return;
    const player = this.player;
    const cfg = player.config;

    // 特殊地面技能
    if (payload.kind === 'skill1' && cfg.id === 'march7th') {
      this.spawnGroundZone('frost_trap', player.worldX + player.facing * 72, player.worldY, 46, 6.0);
    } else if (payload.kind === 'skill2' && cfg.id === 'natasha') {
      this.spawnGroundZone('heal_beacon', player.worldX, player.worldY, 58, 6.0);
    } else if (payload.kind === 'ultimate' && cfg.id === 'natasha') {
      this.vfx?.spawnSkyRain(player.worldX, 0x34d399, 14);
      for (const m of this.squad) {
        if (m.alive) {
          m.hp = Math.min(m.maxHp, m.hp + Math.round(m.maxHp * 0.35));
          m.isFrozen = false;
        }
      }
      if (this.trappedHand) this.releaseFromTrap(true);
      this.vfx?.spawnText(player.worldX, player.worldY - 94, '全队 +35% HP', '#34D399', 13);
      return;
    }
    // 姬子：熔火爆裂 - 范围火焰伤害
    if (payload.kind === 'skill1' && cfg.id === 'himeko') {
      this.vfx?.spawnSlamImpact(player.worldX + player.facing * 60, player.worldY, 0xFF6B35, 80);
      // 范围伤害在下方统一处理
    }
    // 姬子：天基轨道炮 - 全屏火焰雨
    if (payload.kind === 'ultimate' && cfg.id === 'himeko') {
      this.vfx?.spawnSkyRain(player.worldX, 0xFF6B35, 20);
      this.vfx?.spawnText(player.worldX, player.worldY - 94, '天基轨道炮！', '#FF6B35', 14);
    }
    // 瓦尔特：虚空黑洞 - 聚怪
    if (payload.kind === 'skill1' && cfg.id === 'welt') {
      const pullX = player.worldX + player.facing * 80;
      for (const enemy of this.enemies) {
        if (!enemy.isAlive()) continue;
        const dx = pullX - enemy.worldX;
        if (Math.abs(dx) < 200) {
          enemy.worldX += dx * 0.3; // 向黑洞中心拉扯
        }
      }
      this.vfx?.spawnSlamImpact(pullX, player.worldY, 0x9C27B0, 60);
    }
    // 瓦尔特：时空断裂 - 时停
    if (payload.kind === 'ultimate' && cfg.id === 'welt') {
      this.vfx?.spawnText(player.worldX, player.worldY - 94, '时空断裂！', '#9C27B0', 14);
      // 时停效果：敌人减速
      for (const enemy of this.enemies) {
        if (enemy.isAlive()) {
          enemy.slowTimer = Math.max(enemy.slowTimer, 2.0); // 2秒减速
        }
      }
    }
    // 希儿：蝶影纷飞 - 多段单体爆发
    if (payload.kind === 'ultimate' && cfg.id === 'seele') {
      this.vfx?.spawnSlash(player.worldX + player.facing * 50, player.worldY - 40, player.facing, 0xE91E63, true, 0);
      this.vfx?.spawnText(player.worldX, player.worldY - 94, '蝶影纷飞！', '#E91E63', 14);
    }

    // 远程/特殊弹道派生（三月七冰箭系列、娜塔莎抛物线榴弹系列）
    if (payload.isRanged && payload.rangedStyle) {
      this.spawnCharacterRangedAttack(payload);
      return;
    }

    // 专属视觉刀光/冰棱
    if (payload.rangedStyle === 'ice_spike') {
      // 三月七 W+J 远程地面升腾冰棱挑空
      const spikeX = player.worldX + player.facing * payload.offsetX;
      this.vfx?.spawnIceSpike(spikeX, player.worldY);
      AudioManager.playSfx('launch');
    } else if (payload.kind === 'launcher') {
      this.vfx?.spawnLauncherArc(
        player.worldX + player.facing * 26,
        player.worldY - player.worldZ - 36,
        player.facing,
        cfg.vfxColor
      );
    } else if (payload.kind === 'ultimate') {
      if (cfg.id === 'danheng') {
        this.vfx?.spawnDragonBeam(player.worldX, player.worldY - 36, player.facing);
      } else if (cfg.id === 'march7th') {
        this.vfx?.spawnSkyRain(player.worldX + player.facing * 60, 0x7dd3fc, 16);
      } else {
        // 开拓者：金色球棒从天而降砸地，落点炸开一团爆炸
        const hitX = player.worldX + player.facing * 45;
        if (this.batSlam?.isReady()) {
          this.batSlam.spawn(hitX, player.worldY, player.facing);
        } else {
          // 贴图没加载好时退回原来的冲击波，避免终结技变成空放
          this.vfx?.spawnSlamImpact(hitX, player.worldY, cfg.vfxColor, 115);
        }
      }
    } else {
      const isBig =
        payload.kind === 'skill1' ||
        payload.kind === 'skill2' ||
        payload.kind === 'basic3' ||
        payload.kind === 'air3' ||
        payload.kind === 'dash_attack';
      const tilt = payload.kind === 'basic2' ? -0.35 : payload.kind === 'basic3' ? 0.35 : 0;
      // 斩击弧线必须贴地。原先 -38 把弧心抬到角色腰高，视觉上像浮在身体中间。
      this.vfx?.spawnSlash(
        player.worldX + player.facing * payload.offsetX,
        player.worldY - player.worldZ,
        player.facing,
        cfg.vfxColor,
        isBig,
        tilt
      );
    }

    const hitCenterX =
      payload.kind === 'ultimate' && cfg.id === 'danheng'
        ? player.worldX + player.facing * 190
        : player.worldX + player.facing * payload.offsetX;
    const halfRangeX =
      payload.kind === 'ultimate' && cfg.id === 'danheng'
        ? 210
        : payload.kind === 'ultimate' && cfg.id === 'march7th'
          ? 280
          : payload.rangeX * 0.5;
    const depthTolerance =
      payload.kind === 'ultimate'
        ? 105
        : payload.kind === 'skill1' || payload.kind === 'skill2'
          ? 34
          : HIT_DEPTH_TOLERANCE;

    for (const crate of this.crates) {
      if (crate.broken) continue;
      if (Math.abs(player.worldY - crate.worldY) >= depthTolerance + 10) continue;
      if (Math.abs(crate.worldX - hitCenterX) <= halfRangeX + 20) {
        const destroyed = crate.hit();
        this.vfx?.spawnHitSpark(crate.worldX, crate.worldY - 18, cfg.vfxColor, false);
        AudioManager.playSfx('hit');
        if (destroyed) this.onCrateDestroyed(crate);
      }
    }

    let hitCount = 0;
    let killCount = 0;

    for (const enemy of this.enemies) {
      if (!enemy.isAlive()) continue;
      if (Math.abs(player.worldY - enemy.worldY) >= depthTolerance) continue;
      const dx = Math.abs(enemy.worldX - hitCenterX);
      if (dx > halfRangeX + enemy.hurtWidth * 0.5) continue;

      const zAllowance = payload.kind === 'ultimate' ? 150 : 68;
      if (Math.abs(player.worldZ - enemy.worldZ) > zAllowance) continue;

      const killed = this.applyPlayerHitToEnemy(enemy, payload);
      hitCount += 1;
      if (killed) killCount += 1;
    }

    if (payload.kind === 'ultimate' && cfg.id === 'trailblazer' && killCount > 0) {
      this.getActiveMember().energy = Math.min(MAX_ENERGY, this.getActiveMember().energy + 30);
      this.vfx?.spawnText(player.worldX, player.worldY - 94, '+30 ENERGY', '#F2D18B', 11);
    }

    if (hitCount > 0) {
      player.notifyHitConfirmed();
      this.hitstopTimer = Math.max(this.hitstopTimer, getHitstopSeconds(payload.hitstopTier));

      const isBasic =
        payload.kind === 'basic1' ||
        payload.kind === 'basic2' ||
        payload.kind === 'basic3' ||
        payload.kind === 'launcher' ||
        payload.kind === 'dash_attack' ||
        payload.kind === 'air1' ||
        payload.kind === 'air2' ||
        payload.kind === 'air3';
      if (isBasic) {
        this.gainTeamEnergy(5 * hitCount);
        this.basicHitCounterForSp += hitCount;
        if (this.basicHitCounterForSp >= 3) {
          this.basicHitCounterForSp -= 3;
          if (this.sp < MAX_SP) {
            this.sp += 1;
            this.vfx?.spawnText(player.worldX, player.worldY - 92, '+1 SP', '#48B8B0', 10);
          }
        }
      } else if (payload.kind === 'skill1' || payload.kind === 'skill2') {
        this.gainTeamEnergy(20);
      }
    }
  }

  private spawnCharacterRangedAttack(payload: AttackEventPayload): void {
    if (!this.player) return;
    const p = this.player;
    const cfg = p.config;
    const baseDmg = Math.round(cfg.atk * payload.damageMult);
    const style = payload.rangedStyle;

    this.vfx?.spawnSlash(
      p.worldX + p.facing * 20,
      p.worldY - p.worldZ - 38,
      p.facing,
      cfg.vfxColor,
      style === 'arrow_pierce' || style === 'grenade_heavy'
    );

    if (style === 'arrow' || style === 'arrow_pierce') {
      this.spawnProjectile({
        fromPlayer: true,
        worldX: p.worldX + p.facing * 20,
        worldY: p.worldY,
        worldZ: p.worldZ + 38,
        vx: p.facing * (style === 'arrow_pierce' ? 390 : 340),
        vy: 0,
        vz: 0,
        gravity: 0,
        damage: baseDmg,
        toughnessDmg: payload.toughnessDmg,
        poiseWeight: payload.poiseWeight,
        color: style === 'arrow_pierce' ? 0xe0f2fe : cfg.vfxColor,
        maxAge: 0.9,
        pierce: style === 'arrow_pierce',
        launchZ: payload.launchZ,
        hitIds: new Set<number>(),
      });
    } else if (style === 'arrow_fan2') {
      // 三月七冲刺后撤双冰箭
      for (const vyOff of [-22, 22]) {
        this.spawnProjectile({
          fromPlayer: true,
          worldX: p.worldX + p.facing * 18,
          worldY: p.worldY,
          worldZ: p.worldZ + 36,
          vx: p.facing * 330,
          vy: vyOff,
          vz: 0,
          gravity: 0,
          damage: Math.round(baseDmg * 0.72),
          toughnessDmg: 10,
          poiseWeight: 1,
          color: 0x7dd3fc,
          maxAge: 0.8,
          applySlow: true,
        });
      }
    } else if (style === 'arrow_fan3_down') {
      // 三月七空中 S+J：斜下 45° 齐射 3 支减速冰箭雨
      for (const spread of [-1, 0, 1]) {
        this.spawnProjectile({
          fromPlayer: true,
          worldX: p.worldX + p.facing * 16,
          worldY: p.worldY + spread * 10,
          worldZ: Math.max(18, p.worldZ + 28),
          vx: p.facing * (250 + spread * 40),
          vy: spread * 24,
          vz: -210,
          gravity: 220,
          damage: Math.round(baseDmg * 0.6),
          toughnessDmg: 12,
          poiseWeight: 1,
          color: 0x7dd3fc,
          maxAge: 0.75,
          applySlow: true,
        });
      }
    } else if (style === 'grenade' || style === 'grenade_heavy' || style === 'grenade_drop') {
      // 娜塔莎抛物线爆破榴弹（落地或命中触发范围爆炸）
      const isDrop = style === 'grenade_drop';
      const isHeavy = style === 'grenade_heavy' || isDrop;
      this.spawnProjectile({
        fromPlayer: true,
        worldX: p.worldX + p.facing * (isDrop ? 8 : 20),
        worldY: p.worldY,
        worldZ: p.worldZ + 36,
        vx: isDrop ? p.facing * 35 : p.facing * (isHeavy ? 255 : 225),
        vy: 0,
        vz: isDrop ? -180 : isHeavy ? 150 : 120,
        gravity: GRAVITY * 0.65,
        damage: baseDmg,
        toughnessDmg: payload.toughnessDmg,
        poiseWeight: payload.poiseWeight,
        color: isHeavy ? 0xf59e0b : 0xfbbf24,
        maxAge: 1.1,
        explosiveRadius: isDrop ? 78 : isHeavy ? 58 : 44,
        applyWeaken: isDrop,
        launchZ: isDrop ? 165 : isHeavy ? 115 : 40,
      });
    }
  }

  private detonateGrenade(p: Projectile): void {
    const radius = p.explosiveRadius ?? 50;
    this.vfx?.spawnExplosion(p.worldX, p.worldY - Math.max(8, p.worldZ), p.color, radius);
    AudioManager.playSfx('explode');
    this.triggerCameraShake(4, radius >= 70 ? 4 : 3);

    for (const crate of this.crates) {
      if (crate.broken) continue;
      if (
        Math.abs(crate.worldY - p.worldY) < 34 &&
        Math.abs(crate.worldX - p.worldX) <= radius + 16
      ) {
        if (crate.hit()) this.onCrateDestroyed(crate);
      }
    }

    let hitCount = 0;
    for (const enemy of this.enemies) {
      if (!enemy.isAlive()) continue;
      if (Math.abs(enemy.worldY - p.worldY) >= 36) continue;
      if (Math.abs(enemy.worldX - p.worldX) > radius + enemy.hurtWidth * 0.5) continue;

      if (p.applyWeaken) enemy.applyStatus('weaken', 4.5);
      this.applyPlayerHitToEnemy(enemy, {
        kind: 'basic3',
        rangeX: radius,
        offsetX: 0,
        damageMult: p.damage / Math.max(1, this.player?.config.atk ?? 100),
        toughnessDmg: p.toughnessDmg,
        knockbackX: 46,
        launchZ: p.launchZ ?? 75,
        hitstopTier: radius >= 70 ? 'impact' : 'heavy',
        poiseWeight: p.poiseWeight,
        causesGroundBounce: radius >= 55,
      });
      hitCount += 1;
    }

    if (hitCount > 0) {
      this.hitstopTimer = Math.max(this.hitstopTimer, radius >= 70 ? HITSTOP_IMPACT : HITSTOP_HEAVY);
      this.gainTeamEnergy(6 * hitCount);
    }
  }

  private onCrateDestroyed(crate: CrateEntity): void {
    if (crate.kind === 'med_crate') {
      for (const m of this.squad) {
        if (m.alive) m.hp = Math.min(m.maxHp, m.hp + Math.round(m.maxHp * 0.3));
      }
      this.vfx?.spawnText(crate.worldX, crate.worldY - 38, '急救补给 +30% HP', '#34D399', 11);
      useGameUIStore.getState().pushCallout('破坏补给箱 · 全队回复 30% HP', '#34D399');
    } else {
      this.sp = Math.min(MAX_SP, this.sp + 2);
      for (const m of this.squad) {
        if (m.alive) m.energy = Math.min(MAX_ENERGY, m.energy + 30);
      }
      this.vfx?.spawnText(crate.worldX, crate.worldY - 38, '+2 SP / +30 EN', '#F2D18B', 11);
      useGameUIStore.getState().pushCallout('摧毁地髓罐 · SP 与能量大增', '#F2D18B');
    }
  }

  private applyPlayerHitToEnemy(enemy: EnemyEntity, payload: AttackEventPayload): boolean {
    if (!this.player) return false;
    const cfg = this.player.config;
    const store = useGameUIStore.getState();
    const saveData = store.saveData;

    // 获取角色成长属性
    let charLevel = 1;
    let charAscension = 0;
    if (saveData) {
      const charSave = saveData.characters.find((c) => c.id === cfg.id);
      if (charSave) {
        charLevel = charSave.level;
        charAscension = charSave.ascension;
      }
    }

    // 计算成长后的基础属性
    const grownStats = calcCharacterStats(cfg, charLevel, charAscension);

    // 计算装备加成
    let equipAtkBonus = 0;
    let equipCritRateBonus = 0;
    let equipCritDmgBonus = 0;

    if (saveData) {
      const charSave = saveData.characters.find((c) => c.id === cfg.id);
      if (charSave) {
        // 光锥加成
        if (charSave.equippedLightCone) {
          const lc = LIGHT_CONES[charSave.equippedLightCone];
          const lcSave = saveData.inventory.lightCones.find((l) => l.id === charSave.equippedLightCone);
          if (lc && lcSave) {
            const stats = calcLightConeStats(lc, lcSave.level, lcSave.ascension);
            equipAtkBonus += stats.atk;
            // 光锥被动：暴击率/暴击伤害加成（简化处理）
            if (lc.id === 'lc_4star_silence') equipCritRateBonus += 0.16;
            if (lc.id === 'lc_5star_night') equipCritDmgBonus += 0.36;
          }
        }

        // 遗器加成（将存档数据转换为 RelicConfig 格式）
        const equippedRelics = charSave.equippedRelics
          .map((id) => {
            const r = saveData.inventory.relics.find((rel) => rel.id === id);
            if (!r) return null;
            return {
              id: r.id,
              setId: r.setId,
              setName: r.setId, // 存档中没有 setName，用 setId 代替
              slot: r.slot as 0 | 1 | 2 | 3 | 4 | 5,
              rarity: r.rarity as 3 | 4 | 5,
              mainStat: r.mainStat,
              subStats: r.subStats,
              level: r.level,
              maxLevel: r.rarity === 3 ? 9 : r.rarity === 4 ? 12 : 15,
            };
          })
          .filter((r): r is NonNullable<typeof r> => r != null);
        const relicStats = calcRelicTotalStats(equippedRelics);
        equipAtkBonus += relicStats.atk ?? 0;
        equipAtkBonus += (relicStats.atk_pct ?? 0) * grownStats.atk * 0.01;
        equipCritRateBonus += (relicStats.crit_rate ?? 0) * 0.01;
        equipCritDmgBonus += (relicStats.crit_dmg ?? 0) * 0.01;
      }
    }

    // 行迹加成（攻击 / 暴击率 / 暴击伤害 / 分技能类型增伤）
    let traceBonus: Record<string, number> = {};
    if (saveData) {
      const charSave = saveData.characters.find((c) => c.id === cfg.id);
      if (charSave?.traces?.length) {
        traceBonus = calcTraceBonus(charSave.traces);
      }
    }
    const traceAtkMult = 1 + (traceBonus.atk ?? 0);
    const traceCritRate = traceBonus.critRate ?? 0;
    const traceCritDmg = traceBonus.critDmg ?? 0;
    let traceDmgMult = 1.0;
    if (payload.kind === 'basic1' || payload.kind === 'basic2' || payload.kind === 'basic3') {
      traceDmgMult += traceBonus.basicAtkDmg ?? 0;
    } else if (payload.kind === 'skill1' || payload.kind === 'skill2') {
      traceDmgMult += traceBonus.skillDmg ?? 0;
    } else if (payload.kind === 'ultimate') {
      traceDmgMult += traceBonus.ultDmg ?? 0;
    }

    const totalAtk = (grownStats.atk + equipAtkBonus) * traceAtkMult;
    const baseCritRate = Math.min(1, 0.24 + equipCritRateBonus + traceCritRate);
    const baseCritDmg = 1.5 + equipCritDmgBonus + traceCritDmg;
    const isCrit = payload.isCritGuaranteed || Math.random() < baseCritRate;

    let extraMult = 1.0;
    if (payload.kind === 'ultimate' && cfg.id === 'danheng' && enemy.slowTimer > 0) {
      extraMult = 1.6;
    }

    const rawDamage = Math.round(
      totalAtk * payload.damageMult * extraMult * traceDmgMult * (isCrit ? baseCritDmg : 1.0)
    );
    const knockDir = enemy.worldX >= this.player.worldX ? 1 : -1;
    const fromFront = (this.player.worldX - enemy.worldX) * enemy.facing > 0;
    const isHeavy =
      payload.hitstopTier !== 'light' ||
      payload.kind === 'basic3' ||
      payload.kind === 'launcher' ||
      payload.kind === 'air_slam' ||
      payload.kind === 'skill1' ||
      payload.kind === 'skill2' ||
      payload.kind === 'ultimate';

    this.combo += 1;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    this.comboResetTimer = 3.0;

    const shakeAmp =
      payload.hitstopTier === 'impact' || isCrit
        ? 5.0
        : payload.hitstopTier === 'heavy'
          ? 3.6
          : 2.2;

    const result = enemy.applyDamage(
      rawDamage,
      payload.toughnessDmg,
      knockDir * payload.knockbackX,
      payload.launchZ,
      {
        fromFront,
        isHeavy,
        poiseWeight: payload.poiseWeight,
        comboCount: this.combo,
        causesGroundBounce: payload.causesGroundBounce,
        shakeAmp,
      }
    );

    if (cfg.id === 'danheng' && payload.kind === 'skill1') {
      enemy.applyStatus('slow', 4.5);
    } else if (cfg.id === 'march7th' && payload.kind === 'skill2') {
      enemy.applyStatus('slow', 3.5);
    } else if (cfg.id === 'march7th' && payload.kind === 'ultimate') {
      enemy.applyStatus('frozen', 2.5);
    } else if (cfg.id === 'natasha' && payload.kind === 'skill1') {
      enemy.applyStatus('weaken', 5.0);
    }

    const impactX = (this.player.worldX + enemy.worldX) * 0.5;
    const impactY = enemy.worldY - enemy.worldZ - Math.round(enemy.hurtHeight * 0.55);
    this.vfx?.spawnHitSpark(impactX, impactY, cfg.vfxColor, isCrit || payload.hitstopTier === 'impact');
    this.spawnPixelfxHit(impactX, impactY, payload, isCrit, result.blockedFront, enemy.worldY);

    if (result.blockedFront) {
      this.vfx?.spawnText(
        enemy.worldX,
        enemy.worldY - enemy.hurtHeight - 10,
        `BLOCK ${result.actualDamage}`,
        '#94A3B8',
        10
      );
      AudioManager.playSfx('guard');
    } else {
      this.vfx?.spawnText(
        enemy.worldX,
        enemy.worldY - enemy.worldZ - enemy.hurtHeight - 8,
        isCrit ? `${result.actualDamage}!` : `${result.actualDamage}`,
        isCrit ? '#F2D18B' : '#FFFFFF',
        isCrit ? 15 : 12
      );
      if (isCrit) {
        AudioManager.playSfx('crit');
      } else if (isHeavy) {
        AudioManager.playSfx('hit_heavy');
      } else {
        AudioManager.playSfx('hit');
      }
    }

    if (isCrit || payload.hitstopTier === 'impact') {
      this.triggerCameraShake(5, 4);
    } else if (payload.hitstopTier === 'heavy') {
      this.triggerCameraShake(3, 2.5);
    }

    // 敌人受击打断 / 连续攻击破霸体 / 精力耗尽或高连段进入 WEAK 反馈
    if (result.triggeredWeak) {
      AudioManager.playSfx('break');
      this.hitstopTimer = Math.max(this.hitstopTimer, HITSTOP_IMPACT);
      this.vfx?.spawnBreakBurst(enemy.worldX, enemy.worldY - enemy.hurtHeight * 0.5);
      this.vfx?.spawnText(enemy.worldX, enemy.worldY - enemy.hurtHeight - 26, 'WEAK!', '#F2D18B', 16);
      this.triggerCameraShake(6, 5);
      useGameUIStore.getState().pushCallout('WEAK! 虚弱瘫痪 1.5x 易伤', '#F2D18B');
    } else if (result.staggered) {
      AudioManager.playSfx('stagger');
      this.hitstopTimer = Math.max(this.hitstopTimer, HITSTOP_HEAVY);
      this.vfx?.spawnText(enemy.worldX, enemy.worldY - enemy.hurtHeight - 24, 'STAGGER!', '#48B8B0', 13);
      this.triggerCameraShake(4, 3.5);
    } else if (result.interrupted) {
      this.vfx?.spawnText(enemy.worldX, enemy.worldY - enemy.hurtHeight - 22, 'INTERRUPT!', '#48E5C2', 11);
    }

    if (result.killed) {
      this.gainTeamEnergy(15);
    }
    return result.killed;
  }

  private resolveEnemyAttack(ev: EnemyAttackEvent): void {
    if (!this.player) return;
    const { enemy, kind, damage, rangeX } = ev;
    const levelScale = 1 + (this.stage.enemyLevel - 6) * 0.08;

    if (kind === 'summon_guards') {
      useGameUIStore.getState().pushCallout('银鬃尉官吹哨召唤铁卫援军！', '#F2D18B');
      AudioManager.playSfx('skill');
      for (const offset of [-110, 110]) {
        const guard = new EnemyEntity(
          this.enemyIdCounter++,
          'silvermane_guard',
          Math.max(this.cameraX + 40, Math.min(this.stage.worldWidth - 40, enemy.worldX + offset)),
          enemy.worldY + (offset > 0 ? 18 : -18),
          levelScale
        );
        guard.setGroundBounceCallback((b) => this.handleEnemyGroundBounce(b));
        this.enemies.push(guard);
        this.entityLayer.addChild(guard.container);
      }
      return;
    }

    if (kind === 'summon_pillars') {
      useGameUIStore.getState().pushCallout('可可利亚召唤无尽寒冬冰柱 · 优先击碎！', '#7DD3FC');
      AudioManager.playSfx('skill');
      const positions = [
        { x: enemy.worldX - 130, y: 274 },
        { x: enemy.worldX - 90, y: 350 },
      ];
      for (const pos of positions) {
        const pillar = new EnemyEntity(
          this.enemyIdCounter++,
          'ice_pillar',
          Math.max(this.cameraX + 60, pos.x),
          pos.y,
          levelScale
        );
        this.enemies.push(pillar);
        this.entityLayer.addChild(pillar.container);
      }
      return;
    }

    if (kind === 'summon_hand') {
      if (this.trappedHand && this.trappedHand.isAlive()) return;
      const hand = new EnemyEntity(
        this.enemyIdCounter++,
        'svarog_hand',
        this.player.worldX,
        this.player.worldY,
        levelScale
      );
      this.enemies.push(hand);
      this.entityLayer.addChild(hand.container);
      this.trappedHand = hand;
      this.trappedCharacterId = this.getActiveMember().id;
      this.trapEscapeProgress = 0;
      this.trapDamageTick = 0;
      AudioManager.playSfx('hurt');
      useGameUIStore
        .getState()
        .pushCallout('被机械臂抓捕！狂按方向键挣脱或 Q/E 切人打爆！', '#E65353');
      return;
    }

    if (kind === 'missile_barrage') {
      const baseX = this.player.worldX;
      const baseY = this.player.worldY;
      const targets = [
        { x: baseX, y: baseY },
        { x: baseX + 75, y: Math.max(WALK_MIN_Y + 10, baseY - 32) },
        { x: baseX - 70, y: Math.min(WALK_MAX_Y - 10, baseY + 30) },
      ];
      for (const t of targets) {
        this.spawnHazardCircle(
          t.x,
          t.y,
          36,
          0.95,
          damage,
          enemy.type === 'boss_cocolia' ? 0x38bdf8 : 0xe65353
        );
      }
      return;
    }

    if (kind === 'genesis_blast') {
      this.vfx?.spawnGenesisBlast(this.player.worldX);
      this.triggerCameraShake(8, 6);
      AudioManager.playSfx('break');
      useGameUIStore.getState().pushCallout('创世绝响爆发！', '#E65353');
      this.applyEnemyHitToPlayer(damage, enemy.facing, enemy);
      return;
    }

    // 自爆机器人爆炸
    if (kind === 'explode') {
      this.vfx?.spawnSlamImpact(enemy.worldX, enemy.worldY, 0xFF4500, 100);
      this.triggerCameraShake(6, 4);
      AudioManager.playSfx('break');
      useGameUIStore.getState().pushCallout('自爆机器人爆炸！', '#FF4500');
      // 范围伤害
      const dx = Math.abs(this.player.worldX - enemy.worldX);
      const dy = Math.abs(this.player.worldY - enemy.worldY);
      if (dx < 120 && dy < 60) {
        this.applyEnemyHitToPlayer(damage * 2, enemy.facing, enemy);
      }
      // 自爆后死亡
      enemy.applyDamage(99999, 0, 0, 0);
      return;
    }

    // 治疗者治疗盟友
    if (kind === 'heal_allies') {
      AudioManager.playSfx('skill');
      for (const ally of this.enemies) {
        if (!ally.isAlive() || ally.id === enemy.id) continue;
        const dx = Math.abs(ally.worldX - enemy.worldX);
        if (dx < rangeX) {
          ally.hp = Math.min(ally.maxHp, ally.hp + Math.round(ally.maxHp * 0.15));
          this.vfx?.spawnText(ally.worldX, ally.worldY - 60, '+15%', '#34D399', 10);
        }
      }
      this.vfx?.spawnText(enemy.worldX, enemy.worldY - 60, '治疗脉冲', '#34D399', 11);
      return;
    }

    if (kind === 'projectile') {
      this.spawnProjectile({
        fromPlayer: false,
        worldX: enemy.worldX + enemy.facing * 18,
        worldY: enemy.worldY,
        worldZ: enemy.isFlying ? 32 : 28,
        vx: enemy.facing * 205,
        vy: 0,
        vz: 0,
        gravity: 0,
        damage,
        toughnessDmg: 0,
        poiseWeight: 0,
        color: enemy.type === 'automaton_beetle' ? 0xf59e0b : 0x7dd3fc,
        maxAge: 1.5,
        ownerEnemy: enemy,
      });
      return;
    }

    const depthDiff = Math.abs(enemy.worldY - this.player.worldY);
    if (depthDiff >= HIT_DEPTH_TOLERANCE + 4) return;

    const dx = (this.player.worldX - enemy.worldX) * enemy.facing;
    if (dx < -10 || dx > rangeX) return;

    if (kind === 'beam' && this.player.worldZ > 26) return;

    this.applyEnemyHitToPlayer(damage, enemy.facing, enemy);
  }

  private releaseFromTrap(escapedByStruggle: boolean): void {
    if (this.trappedHand && this.trappedHand.isAlive() && escapedByStruggle) {
      this.trappedHand.applyDamage(99999, 0, 0, 0);
    }
    this.trappedHand = null;
    this.trappedCharacterId = null;
    this.trapEscapeProgress = 0;
    if (this.player) {
      this.player.worldZ = 0;
      this.vfx?.spawnText(this.player.worldX, this.player.worldY - 88, '挣脱成功!', '#48B8B0', 12);
    }
    AudioManager.playSfx('parry');
  }

  private spawnGroundZone(
    kind: 'frost_trap' | 'heal_beacon',
    worldX: number,
    worldY: number,
    radius: number,
    duration: number
  ): void {
    const gfx = new Graphics();
    const color = kind === 'frost_trap' ? 0x7dd3fc : 0x34d399;
    gfx.ellipse(0, 0, radius, radius * 0.36).fill({ color, alpha: 0.22 });
    gfx.ellipse(0, 0, radius, radius * 0.36).stroke({ color, width: 2, alpha: 0.85 });
    gfx.position.set(Math.round(worldX), Math.round(worldY));
    this.groundEffectLayer.addChild(gfx);

    this.groundZones.push({
      kind,
      worldX,
      worldY,
      radius,
      remaining: duration,
      tickTimer: 0,
      gfx,
    });
  }

  private updateGroundZones(dt: number): void {
    for (let i = this.groundZones.length - 1; i >= 0; i -= 1) {
      const z = this.groundZones[i];
      z.remaining -= dt;
      z.tickTimer += dt;
      z.gfx.alpha = z.remaining < 1 ? z.remaining : 1;

      if (z.kind === 'frost_trap') {
        for (const enemy of this.enemies) {
          if (!enemy.isAlive() || enemy.frozenTimer > 0) continue;
          const dx = Math.abs(enemy.worldX - z.worldX);
          const dy = Math.abs(enemy.worldY - z.worldY);
          if (dx <= z.radius && dy <= 24) {
            enemy.applyStatus('frozen', 2.0);
            this.vfx?.spawnText(enemy.worldX, enemy.worldY - enemy.hurtHeight - 10, 'FROZEN!', '#7DD3FC', 11);
            z.remaining = 0;
            break;
          }
        }
      } else if (z.kind === 'heal_beacon' && z.tickTimer >= 0.75 && this.player) {
        z.tickTimer = 0;
        const dx = Math.abs(this.player.worldX - z.worldX);
        const dy = Math.abs(this.player.worldY - z.worldY);
        if (dx <= z.radius + 14 && dy <= 30) {
          const active = this.getActiveMember();
          const heal = Math.round(active.maxHp * 0.08);
          active.hp = Math.min(active.maxHp, active.hp + heal);
          this.vfx?.spawnText(this.player.worldX, this.player.worldY - 88, `+${heal}`, '#34D399', 10);
        }
      }

      if (z.remaining <= 0) {
        this.groundEffectLayer.removeChild(z.gfx);
        z.gfx.destroy();
        this.groundZones.splice(i, 1);
      }
    }
  }

  private spawnHazardCircle(
    worldX: number,
    worldY: number,
    radius: number,
    detonateTime: number,
    damage: number,
    color: number
  ): void {
    const gfx = new Graphics();
    gfx.position.set(Math.round(worldX), Math.round(worldY));
    this.groundEffectLayer.addChild(gfx);
    this.hazards.push({
      worldX,
      worldY,
      radius,
      age: 0,
      detonateTime,
      damage,
      color,
      gfx,
    });
  }

  private updateHazards(dt: number): void {
    for (let i = this.hazards.length - 1; i >= 0; i -= 1) {
      const h = this.hazards[i];
      h.age += dt;
      const p = Math.min(1, h.age / h.detonateTime);
      h.gfx.clear();
      h.gfx.ellipse(0, 0, h.radius, h.radius * 0.38).stroke({ color: h.color, width: 2, alpha: 0.9 });
      h.gfx
        .ellipse(0, 0, h.radius * p, h.radius * 0.38 * p)
        .fill({ color: h.color, alpha: 0.32 });

      if (h.age >= h.detonateTime) {
        this.vfx?.spawnExplosion(h.worldX, h.worldY - 10, h.color, h.radius);
        AudioManager.playSfx('explode');
        if (this.player && this.player.state !== 'DEAD') {
          const dx = Math.abs(this.player.worldX - h.worldX);
          const dy = Math.abs(this.player.worldY - h.worldY);
          if (dx <= h.radius && dy <= 24 && this.player.worldZ < 28) {
            this.applyEnemyHitToPlayer(h.damage, 1);
          }
        }
        this.groundEffectLayer.removeChild(h.gfx);
        h.gfx.destroy();
        this.hazards.splice(i, 1);
      }
    }
  }

  private clearGroundZonesAndHazards(): void {
    for (const z of this.groundZones) {
      this.groundEffectLayer.removeChild(z.gfx);
      z.gfx.destroy();
    }
    this.groundZones = [];
    for (const h of this.hazards) {
      this.groundEffectLayer.removeChild(h.gfx);
      h.gfx.destroy();
    }
    this.hazards = [];
  }

  private applyDirectDamageToActive(amount: number, label: string): void {
    const store = useGameUIStore.getState();
    if (store.devFlags.godMode || this.battleFinished) return;
    const member = this.getActiveMember();
    member.hp = Math.max(0, member.hp - amount);
    if (this.player) {
      this.vfx?.spawnText(this.player.worldX, this.player.worldY - 88, `${label} -${amount}`, '#E65353', 10);
    }
    if (member.hp <= 0) this.handleActiveMemberDeath();
  }

  private applyEnemyHitToPlayer(
    damage: number,
    hitDir: number,
    attacker?: EnemyEntity
  ): void {
    if (!this.player || this.battleFinished) return;
    const store = useGameUIStore.getState();

    // 合并后的完美闪避：冲刺起始 0.15s 窗口内受到攻击 → 免伤 + 回 SP + 回能量 + 顿帧 + 反击削韧
    if (this.player.isInParryWindow()) {
      this.player.triggerParrySuccess();
      this.sp = Math.min(MAX_SP, this.sp + PARRY_SP_REWARD);
      this.gainTeamEnergy(25);
      this.syncHudToStore(true);
      AudioManager.playSfx('parry');
      this.hitstopTimer = HITSTOP_IMPACT;
      this.triggerCameraShake(5, 4);
      this.vfx?.spawnParryRing(this.player.worldX + this.player.facing * 16, this.player.worldY - 40);
      this.vfx?.spawnHitSpark(this.player.worldX, this.player.worldY - 40, 0xF2D18B, true);
      this.vfx?.spawnText(this.player.worldX, this.player.worldY - 96, `PERFECT DODGE +${PARRY_SP_REWARD} SP`, '#F2D18B', 13);
      store.pushCallout('完美闪避 PERFECT DODGE!', '#F2D18B');

      if (attacker && attacker.isAlive()) {
        const res = attacker.applyDamage(Math.round(this.player.config.atk * 0.9), 54, -hitDir * 48, 0, {
          isHeavy: true,
          poiseWeight: 3,
          shakeAmp: 5,
        });
        if (res.triggeredWeak) {
          AudioManager.playSfx('break');
          this.vfx?.spawnBreakBurst(attacker.worldX, attacker.worldY - attacker.hurtHeight * 0.5);
          this.vfx?.spawnText(attacker.worldX, attacker.worldY - attacker.hurtHeight - 24, 'WEAK!', '#F2D18B', 16);
        }
      }
      return;
    }

    if (this.player.isInvulnerable()) return;

    let finalDamage = damage;
    {
      AudioManager.playSfx('hurt');
      this.player.triggerHurt(hitDir * 55);
      this.vfx?.spawnText(this.player.worldX, this.player.worldY - 88, `-${finalDamage}`, '#E65353', 12);
      this.gainTeamEnergy(10);
      this.triggerCameraShake(3, 2.5);
    }

    if (store.devFlags.godMode) return;

    const member = this.getActiveMember();
    if (member.shield > 0) {
      const absorbed = Math.min(member.shield, finalDamage);
      member.shield -= absorbed;
      finalDamage -= absorbed;
      if (attacker && attacker.isAlive() && this.player.characterId === 'march7th') {
        attacker.applyStatus('slow', 3.0);
        attacker.applyDamage(Math.round(this.player.config.atk * 0.45), 10, -hitDir * 16, 0);
      }
    }

    member.hp = Math.max(0, member.hp - finalDamage);
    if (member.hp <= 0) this.handleActiveMemberDeath();
  }

  private handleActiveMemberDeath(): void {
    const member = this.getActiveMember();
    member.alive = false;
    // 开拓者固定上场：主角阵亡直接判定 DEFEAT 战败，不再切到后排角色
    if (this.player) {
      this.player.state = 'DEAD';
      this.battleFinished = true;
      this.syncHudToStore(true);
      useGameUIStore.getState().setModal('DEFEAT');
    }
  }

  private spawnProjectile(config: Omit<Projectile, 'gfx' | 'age'>): void {
    if (!this.projectilePool) return;
    const gfx = this.projectilePool.acquire();
    gfx.clear();
    const isGrenade = (config.explosiveRadius ?? 0) > 0;
    if (isGrenade) {
      gfx.circle(0, 0, 5).fill(config.color);
      gfx.circle(0, 0, 2.5).fill(0xffffff);
    } else {
      gfx.rect(-8, -3, 16, 6).fill(config.color);
      gfx.rect(-4, -2, 8, 4).fill(0xffffff);
    }
    gfx.visible = true;
    gfx.position.set(Math.round(config.worldX), Math.round(config.worldY - config.worldZ));
    gfx.zIndex = Math.round(config.worldY);

    this.projectiles.push({
      ...config,
      gfx,
      age: 0,
    });
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i -= 1) {
      const p = this.projectiles[i];
      p.age += dt;
      p.worldX += p.vx * dt;
      p.worldY += p.vy * dt;
      if (p.gravity !== 0) {
        p.vz -= p.gravity * dt;
      }
      p.worldZ += p.vz * dt;
      p.gfx.position.set(Math.round(p.worldX), Math.round(p.worldY - Math.max(0, p.worldZ)));
      p.gfx.zIndex = Math.round(p.worldY);

      // 抛物线榴弹落地爆炸
      if (p.explosiveRadius && p.worldZ <= 0) {
        p.worldZ = 0;
        this.detonateGrenade(p);
        this.projectilePool?.release(p.gfx);
        this.projectiles.splice(i, 1);
        continue;
      }

      // 普通斜下冰箭触地消失
      if (!p.explosiveRadius && p.worldZ <= 0) {
        this.vfx?.spawnHitParticles(p.worldX, p.worldY, p.color, 4, false);
        this.projectilePool?.release(p.gfx);
        this.projectiles.splice(i, 1);
        continue;
      }

      let destroyProjectile = false;
      if (p.fromPlayer) {
        for (const crate of this.crates) {
          if (crate.broken) continue;
          if (
            Math.abs(p.worldY - crate.worldY) < HIT_DEPTH_TOLERANCE + 6 &&
            Math.abs(p.worldX - crate.worldX) < 20
          ) {
            if (p.explosiveRadius) {
              this.detonateGrenade(p);
              destroyProjectile = true;
            } else {
              if (crate.hit()) this.onCrateDestroyed(crate);
              destroyProjectile = !p.pierce;
            }
            break;
          }
        }
        if (!destroyProjectile) {
          for (const enemy of this.enemies) {
            if (!enemy.isAlive()) continue;
            if (p.hitIds?.has(enemy.id)) continue;
            if (Math.abs(p.worldY - enemy.worldY) >= HIT_DEPTH_TOLERANCE + 4) continue;
            if (Math.abs(p.worldX - enemy.worldX) <= enemy.hurtWidth * 0.5 + 10) {
              if (p.explosiveRadius) {
                this.detonateGrenade(p);
                destroyProjectile = true;
                break;
              }
              if (p.applySlow) enemy.applyStatus('slow', 3.0);
              this.applyPlayerHitToEnemy(enemy, {
                kind: p.pierce ? 'basic3' : 'basic1',
                rangeX: 24,
                offsetX: 0,
                damageMult: p.damage / Math.max(1, this.player?.config.atk ?? 100),
                toughnessDmg: p.toughnessDmg,
                knockbackX: p.pierce ? 32 : 18,
                launchZ: p.launchZ ?? 0,
                hitstopTier: p.pierce ? 'heavy' : 'light',
                poiseWeight: p.poiseWeight,
              });
              this.hitstopTimer = Math.max(
                this.hitstopTimer,
                p.pierce ? HITSTOP_HEAVY * 0.7 : HITSTOP_LIGHT * 0.65
              );
              this.gainTeamEnergy(5);
              this.basicHitCounterForSp += 1;
              if (this.basicHitCounterForSp >= 3) {
                this.basicHitCounterForSp -= 3;
                if (this.sp < MAX_SP) this.sp += 1;
              }
              if (p.pierce && p.hitIds) {
                p.hitIds.add(enemy.id);
              } else {
                destroyProjectile = true;
                break;
              }
            }
          }
        }
      } else if (this.player && this.player.state !== 'DEAD') {
        if (
          Math.abs(p.worldY - this.player.worldY) < HIT_DEPTH_TOLERANCE &&
          Math.abs(p.worldX - this.player.worldX) < 18 &&
          this.player.worldZ < 44
        ) {
          this.applyEnemyHitToPlayer(p.damage, Math.sign(p.vx) || 1, p.ownerEnemy);
          destroyProjectile = true;
        }
      }

      if (destroyProjectile || p.age >= p.maxAge) {
        this.projectilePool?.release(p.gfx);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private clearProjectiles(): void {
    while (this.projectiles.length > 0) {
      const p = this.projectiles.pop()!;
      this.projectilePool?.release(p.gfx);
    }
  }

  private updateWaveProgression(dt: number): void {
    if (this.battleFinished || !this.player) return;

    const currentWave = this.stage.waves[this.waveIndex];
    if (!currentWave) return;

    // 冷却计时
    if (this.spawnCooldown > 0) {
      this.spawnCooldown -= dt;
    }

    const aliveBatches = this.countAliveBatches();
    const allBatchesSpawned = this.currentBatchIndex >= currentWave.batches.length - 1;

    // 补充队列：仅在本波尚未打完、队列空、还有未刷批次、场上未达上限时补一批
    // 关键：waveCleared 之前不补，防止清完最后一帧又插一批导致 GO 延后出现
    if (
      !this.waveCleared &&
      !allBatchesSpawned &&
      this.spawnQueue.length === 0 &&
      aliveBatches < MAX_CONCURRENT_BATCHES
    ) {
      this.currentBatchIndex += 1;
      this.spawnQueue.push(this.currentBatchIndex);
    }

    // 按冷却逐批刷出
    this.flushSpawnQueue(currentWave);

    // wave 完成判定：无存活敌人 + 队列空 + 所有批次已刷完 + 无待落地的预告
    if (
      !this.waveCleared &&
      aliveBatches === 0 &&
      this.spawnQueue.length === 0 &&
      allBatchesSpawned &&
      this.pendingSpawnEffects === 0 &&
      this.isAllBatchesCleared(currentWave)
    ) {
      this.waveCleared = true;
      AudioManager.playSfx('wave_clear');

      if (this.waveIndex >= this.stage.waves.length - 1) {
        this.battleFinished = true;
        this.syncHudToStore(true);
        useGameUIStore.getState().setModal('VICTORY');
        return;
      }
    }

    // 进入下一 wave：本波已清完 + 玩家踏入下一波区域即可开始（不必走到区域中间）
    if (this.waveCleared && this.waveIndex < this.stage.waves.length - 1) {
      const nextWave = this.stage.waves[this.waveIndex + 1];
      if (this.player.worldX >= nextWave.lockMinX + 40) {
        // 切换前清空残留队列与预告计数，避免跨波串刷
        this.spawnQueue = [];
        this.spawnCooldown = 0;
        this.spawnWave(this.waveIndex + 1);
      }
    }
  }

  /** 检查当前 wave 所有批次是否都已刷出并清空 */
  private isAllBatchesCleared(wave: StageWaveDef): boolean {
    for (let i = 0; i < wave.batches.length; i += 1) {
      const hasAlive = this.enemies.some(
        (e) => e.isAlive() && e.waveIndex === this.waveIndex && e.batchIndex === i
      );
      if (hasAlive) return false;
    }
    return true;
  }

  private triggerCameraShake(frames: number, intensity = 3): void {
    this.shakeFrames = Math.max(this.shakeFrames, frames);
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  private updateCamera(minBoundX: number, maxBoundX: number): void {
    if (!this.player) return;

    // 大招特写镜头曲线（总时长 1.6s）：
    // 0.00s~0.18s 快速拉近 1x -> 1.4x；0.18s~1.18s 停留 1.4x 整整 1.0s；1.18s~1.52s 快速拉远 1.4x -> 1x
    const ULT_TOTAL = 1.6;
    const ZOOM_IN_DUR = 0.18;
    const HOLD_END = 1.18;
    const ZOOM_OUT_END = 1.52;
    const PEAK_ZOOM = 1.4;
    const ZOOM_DELTA = PEAK_ZOOM - 1.0;

    if (this.ultCutinTimer > 0) {
      const elapsed = Math.max(0, ULT_TOTAL - this.ultCutinTimer);
      if (elapsed < ZOOM_IN_DUR) {
        const p = elapsed / ZOOM_IN_DUR;
        const ease = 1 - Math.pow(1 - p, 3);
        this.cameraZoom = 1 + ease * ZOOM_DELTA;
      } else if (elapsed < HOLD_END) {
        this.cameraZoom = PEAK_ZOOM;
      } else if (elapsed < ZOOM_OUT_END) {
        const p = (elapsed - HOLD_END) / (ZOOM_OUT_END - HOLD_END);
        const ease = p * p * (3 - 2 * p);
        this.cameraZoom = PEAK_ZOOM - ease * ZOOM_DELTA;
      } else {
        this.cameraZoom = 1.0;
      }
    } else {
      this.cameraZoom += (1 - this.cameraZoom) * 0.25;
      if (Math.abs(this.cameraZoom - 1) < 0.005) this.cameraZoom = 1;
    }

    const viewW = this.viewportWidth;
    const minCamX = Math.max(0, minBoundX);
    const maxCamX = Math.max(minCamX, maxBoundX - viewW);
    const spanWidth = maxBoundX - minBoundX;

    let clampedX: number;
    if (spanWidth < viewW * 2) {
      clampedX = Math.max(minCamX, Math.min(maxCamX, minBoundX + (spanWidth - viewW) / 2));
    } else {
      const desiredCamX = this.player.worldX - this.viewportWidth * 0.36;
      clampedX = Math.max(minCamX, Math.min(maxCamX, desiredCamX));
    }
    this.cameraX += (clampedX - this.cameraX) * 0.14;

    const yRatio = (this.player.worldY - WALK_MIN_Y) / Math.max(1, WALK_MAX_Y - WALK_MIN_Y);
    const desiredCamY = Math.max(
      0,
      Math.min(MAX_CAMERA_Y, yRatio * MAX_CAMERA_Y - this.player.worldZ * 0.22)
    );
    this.cameraY += (desiredCamY - this.cameraY) * 0.12;

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeFrames > 0) {
      this.shakeFrames -= 1;
      shakeX = Math.round((Math.random() * 2 - 1) * this.shakeIntensity);
      shakeY = Math.round((Math.random() * 2 - 1) * this.shakeIntensity);
    }

    // 正常 1x 下 worldContainer 按 cameraX/cameraY 偏移
    this.worldContainer.x = Math.round(-this.cameraX) + shakeX;
    this.worldContainer.y = Math.round(-this.cameraY) + shakeY;
    this.worldContainer.scale.set(1);

    // 统一对 cameraStage（同时包含 background 与 worldContainer）执行 1.4x 缩放，
    // 背景与人物共享同一矩阵绝不错位，且拉近时主角稳稳落在屏幕靠左侧 1/4 处！
    if (this.cameraZoom > 1.001) {
      const t = Math.min(1, Math.max(0, (this.cameraZoom - 1) / ZOOM_DELTA));
      const playerLocalX = this.player.worldX - this.cameraX;
      const playerLocalY = this.player.worldY - this.player.worldZ - 46 - this.cameraY;
      const targetScreenX = playerLocalX + (this.viewportWidth * 0.25 - playerLocalX) * t;
      const targetScreenY = playerLocalY + (BASE_HEIGHT * 0.56 - playerLocalY) * t;

      this.cameraStage.pivot.set(playerLocalX, playerLocalY);
      this.cameraStage.position.set(targetScreenX, targetScreenY);
      this.cameraStage.scale.set(this.cameraZoom);
    } else {
      this.cameraStage.pivot.set(0, 0);
      this.cameraStage.position.set(0, 0);
      this.cameraStage.scale.set(1);
    }
  }

  private drawDebugWalkBounds(show: boolean, minX: number, maxX: number): void {
    this.debugBoundsGfx.clear();
    if (!show) return;
    this.debugBoundsGfx
      .rect(minX, WALK_MIN_Y, maxX - minX, WALK_MAX_Y - WALK_MIN_Y)
      .stroke({ color: 0xf2d18b, width: 1, alpha: 0.9 });
  }

  private buildBossHud(): BossHudState | null {
    const boss = this.enemies.find((e) => e.isBoss && e.isAlive());
    if (!boss) return null;
    return {
      name: boss.displayName,
      hp: boss.hp,
      maxHp: boss.maxHp,
      bars: boss.bossBars,
      toughness: boss.toughness,
      maxToughness: boss.maxToughness,
      isBroken: boss.state === 'BREAK',
      isCharging: boss.isCharging(),
      chargeLabel: boss.chargeLabel,
      chargeProgress: boss.getChargeProgress(),
      phase: boss.bossPhase,
      shieldedByPillars: boss.shieldedByPillars,
    };
  }

  private syncHudToStore(force: boolean): void {
    const store = useGameUIStore.getState();
    if (!force && store.screen !== 'BATTLE') return;
    const active = this.getActiveMember();
    const trapped =
      this.trappedHand !== null &&
      this.trappedHand.isAlive() &&
      this.trappedCharacterId === active.id;

    store.syncBattleHud({
      currentCharacter: active.id,
      activeSquad: this.squad.map((m) => ({
        ...m,
        hp: Math.round(m.hp),
        energy: Math.round(m.energy),
      })),
      battleItems: this.battleItems.map((s) => ({ ...s })),
      sp: this.sp,
      waveIndex: this.waveIndex + 1,
      totalWaves: this.stage.waves.length,
      showGoPrompt: this.waveCleared && this.waveIndex < this.stage.waves.length - 1,
      combo: this.combo,
      maxCombo: this.maxCombo,
      battleElapsedSec: this.battleElapsedSec,
      bossHud: this.buildBossHud(),
      trappedPrompt: trapped ? { active: true, progress: this.trapEscapeProgress } : null,
    });
  }

  private updateDebugGlobal(): void {
    const store = useGameUIStore.getState();
    const active = this.getActiveMember();
    const activeEnemies = this.enemies.filter((e) => e.isAlive()).length;

    window.__GAME_DEBUG__ = Object.freeze({
      screen: store.screen,
      modal: store.modal,
      playerPos: {
        x: Math.round(this.player?.worldX ?? 0),
        y: Math.round(this.player?.worldY ?? 0),
        z: Math.round(this.player?.worldZ ?? 0),
      },
      playerState: this.player?.state ?? 'NONE',
      currentCharacter: active?.id ?? 'trailblazer',
      activeSquad: this.squad.map((m) => ({
        ...m,
        hp: Math.round(m.hp),
        energy: Math.round(m.energy),
      })),
      sp: this.sp,
      energy: Math.round(active?.energy ?? 0),
      waveIndex: this.waveIndex + 1,
      totalWaves: this.stage.waves.length,
      waveCleared: this.waveCleared,
      fps: this.fps,
      activeEnemies,
      combo: this.combo,
      isSystemPaused: this.isSystemPaused,
      worldTimeScale: this.worldTimeScale,
      trappedByHand: this.trappedHand !== null && this.trappedHand.isAlive(),
    });
  }
}

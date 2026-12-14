import { Graphics } from 'pixi.js';
import { TrailblazerSprite } from './TrailblazerSprite';
import {
  AIR_Y_SPEED_RATIO,
  CHARACTERS,
  DASH_Y_SPEED_RATIO,
  JUMP_VELOCITY,
  MOVE_SPEED_MULTIPLIER,
  PARRY_WINDOW_SECONDS,
  SKILL2_COOLDOWN,
  SKILL2_COOLDOWN_DEFAULT,
  SKILL2_SHIELD_RATIO,
  WALK_MAX_Y,
  WALK_MIN_Y,
  WALK_Y_SPEED_RATIO,
} from '../constants';
import type { InputSnapshot } from '../InputManager';
import type { SfxName } from '../AudioManager';
import type { CharacterConfig, CharacterId } from '../types';
import { Entity25D } from './Entity25D';

export type PlayerActionState =
  | 'IDLE'
  | 'MOVE'
  | 'JUMP'
  | 'DASH'
  | 'ATTACK_1'
  | 'ATTACK_2'
  | 'ATTACK_3'
  | 'LAUNCHER'
  | 'DASH_ATTACK'
  | 'AIR_ATTACK_1'
  | 'AIR_ATTACK_2'
  | 'AIR_ATTACK_3'
  | 'AIR_SLAM'
  | 'SKILL_1'
  | 'SKILL_2'
  | 'ULTIMATE'
  | 'HURT'
  | 'DEAD';

export type AttackKind =
  | 'basic1'
  | 'basic2'
  | 'basic3'
  | 'launcher'
  | 'dash_attack'
  | 'air1'
  | 'air2'
  | 'air3'
  | 'air_slam'
  | 'skill1'
  | 'skill2'
  | 'ultimate';

export type HitstopTier = 'light' | 'heavy' | 'impact';

export interface AttackEventPayload {
  kind: AttackKind;
  rangeX: number;
  offsetX: number;
  damageMult: number;
  toughnessDmg: number;
  knockbackX: number;
  launchZ: number;
  hitstopTier: HitstopTier;
  poiseWeight: number; // 对霸体大怪的连续压制权重（轻击 1，重击/挑空/下砸/战技 2）
  causesGroundBounce?: boolean;
  isCritGuaranteed?: boolean;
  isRanged?: boolean;
  rangedStyle?: 'arrow' | 'arrow_pierce' | 'arrow_fan2' | 'arrow_fan3_down' | 'grenade' | 'grenade_heavy' | 'grenade_drop' | 'ice_spike';
}

export interface PlayerCallbacks {
  onHitFrame: (payload: AttackEventPayload) => void;
  onSlamLand: (payload: AttackEventPayload) => void;
  onAfterimage: (x: number, y: number, facing: 1 | -1, color: number) => void;
  onPlaySfx: (name: SfxName) => void;
  canSpendSp: () => boolean;
  spendSp: () => void;
  canUseUltimate: () => boolean;
  consumeUltimate: () => void;
  onGainShield: (amount: number) => void;
  onCallout: (text: string, color?: string) => void;
}

interface AttackSpec {
  duration: number;
  hitFrameTime: number;
  lungeVx?: number;
  airStallVz?: number;
  payload: AttackEventPayload;
}

type AttackStateKey =
  | 'ATTACK_1'
  | 'ATTACK_2'
  | 'ATTACK_3'
  | 'LAUNCHER'
  | 'DASH_ATTACK'
  | 'AIR_ATTACK_1'
  | 'AIR_ATTACK_2'
  | 'AIR_ATTACK_3'
  | 'AIR_SLAM'
  | 'SKILL_1'
  | 'SKILL_2'
  | 'ULTIMATE';

/**
 * 终结技雪碧图两段切换时刻（秒）。
 *
 * 图纸是 8 帧（2 行 × 4 列），但 ULTIMATE 状态的 spec.duration 是 0.72s，
 * 一次性播 8 帧会太快。拆成 ult1（蓄力）/ ult2（砸地）各 4 帧，
 * 在时长一半处切换，让每一段都有充足观赏时间。
 */
const ULT_SEGMENT_SPLIT = 0.36;

/**
 * 按角色与动作状态生成完全差异化的《龙之皇冠》招式参数
 */
function getAttackSpec(charId: CharacterId, state: AttackStateKey): AttackSpec {
  const isDanheng = charId === 'danheng';
  const isMarch = charId === 'march7th';
  const isNatasha = charId === 'natasha';

  switch (state) {
    case 'ATTACK_1':
      return {
        duration: isDanheng ? 0.22 : isNatasha ? 0.34 : 0.27,
        hitFrameTime: isDanheng ? 0.065 : 0.085,
        lungeVx: isMarch || isNatasha ? 0 : isDanheng ? 52 : 34,
        payload: {
          kind: 'basic1',
          rangeX: isDanheng ? 82 : 68,
          offsetX: isDanheng ? 40 : 34,
          damageMult: isDanheng ? 0.88 : 0.92,
          toughnessDmg: 10,
          knockbackX: 18,
          launchZ: 0,
          hitstopTier: 'light',
          poiseWeight: 1,
          isRanged: isMarch || isNatasha,
          rangedStyle: isMarch ? 'arrow' : isNatasha ? 'grenade' : undefined,
        },
      };

    case 'ATTACK_2':
      return {
        duration: isDanheng ? 0.25 : isNatasha ? 0.36 : 0.29,
        hitFrameTime: isDanheng ? 0.08 : 0.1,
        lungeVx: isMarch || isNatasha ? 0 : isDanheng ? 64 : 44,
        payload: {
          kind: 'basic2',
          rangeX: isDanheng ? 88 : 74,
          offsetX: isDanheng ? 44 : 38,
          damageMult: 1.12,
          toughnessDmg: 13,
          knockbackX: 26,
          launchZ: 0,
          hitstopTier: 'light',
          poiseWeight: 1,
          isRanged: isMarch || isNatasha,
          rangedStyle: isMarch ? 'arrow' : isNatasha ? 'grenade' : undefined,
        },
      };

    case 'ATTACK_3':
      return {
        duration: isDanheng ? 0.36 : 0.44,
        hitFrameTime: isDanheng ? 0.12 : 0.16,
        lungeVx: isMarch ? -45 : isNatasha ? -25 : isDanheng ? 80 : 62,
        payload: {
          kind: 'basic3',
          rangeX: isDanheng ? 102 : 92,
          offsetX: isDanheng ? 52 : 46,
          damageMult: isDanheng ? 1.48 : 1.55,
          toughnessDmg: isMarch ? 18 : 24,
          knockbackX: 64,
          launchZ: isMarch ? 80 : 155,
          hitstopTier: 'heavy',
          poiseWeight: 2,
          causesGroundBounce: !isMarch,
          isRanged: isMarch || isNatasha,
          rangedStyle: isMarch ? 'arrow_pierce' : isNatasha ? 'grenade_heavy' : undefined,
        },
      };

    case 'LAUNCHER':
      // 上 + 普攻挑空斩：4 角色差异化挑空手段
      return {
        duration: isDanheng ? 0.36 : 0.42,
        hitFrameTime: 0.11,
        lungeVx: isDanheng ? 78 : isMarch ? 0 : 48,
        payload: {
          kind: 'launcher',
          rangeX: isMarch ? 66 : 82,
          offsetX: isMarch ? 96 : 40,
          damageMult: 1.25,
          toughnessDmg: 22,
          knockbackX: 24,
          launchZ: isDanheng ? 255 : charId === 'trailblazer' ? 275 : 240,
          hitstopTier: 'heavy',
          poiseWeight: 2,
          rangedStyle: isMarch ? 'ice_spike' : undefined,
        },
      };

    case 'DASH_ATTACK':
      return {
        duration: 0.34,
        hitFrameTime: 0.08,
        lungeVx: isMarch ? -115 : isDanheng ? 235 : isNatasha ? 95 : 185,
        payload: {
          kind: 'dash_attack',
          rangeX: isDanheng ? 105 : 80,
          offsetX: isDanheng ? 52 : 38,
          damageMult: 1.22,
          toughnessDmg: 18,
          knockbackX: 54,
          launchZ: 95,
          hitstopTier: 'heavy',
          poiseWeight: 2,
          isRanged: isMarch || isNatasha,
          rangedStyle: isMarch ? 'arrow_fan2' : isNatasha ? 'grenade_heavy' : undefined,
        },
      };

    case 'AIR_ATTACK_1':
      return {
        duration: isDanheng ? 0.22 : 0.28,
        hitFrameTime: 0.075,
        airStallVz: isDanheng ? 120 : 95,
        payload: {
          kind: 'air1',
          rangeX: isDanheng ? 82 : 70,
          offsetX: 36,
          damageMult: 0.95,
          toughnessDmg: 12,
          knockbackX: 18,
          launchZ: 135,
          hitstopTier: 'light',
          poiseWeight: 1,
          isRanged: isMarch || isNatasha,
          rangedStyle: isMarch ? 'arrow' : isNatasha ? 'grenade' : undefined,
        },
      };

    case 'AIR_ATTACK_2':
      return {
        duration: isDanheng ? 0.24 : 0.32,
        hitFrameTime: 0.085,
        airStallVz: isDanheng ? 115 : 80,
        payload: {
          kind: 'air2',
          rangeX: isDanheng ? 88 : 76,
          offsetX: 38,
          damageMult: 1.2,
          toughnessDmg: 16,
          knockbackX: isDanheng ? 22 : 42,
          launchZ: isDanheng ? 130 : 75,
          hitstopTier: isDanheng ? 'light' : 'heavy',
          poiseWeight: isDanheng ? 1 : 2,
          isRanged: isMarch || isNatasha,
          rangedStyle: isMarch ? 'arrow_pierce' : isNatasha ? 'grenade_heavy' : undefined,
        },
      };

    case 'AIR_ATTACK_3':
      // 丹恒独有第 3 段空中疾风终结刺
      return {
        duration: 0.32,
        hitFrameTime: 0.1,
        airStallVz: 70,
        payload: {
          kind: 'air3',
          rangeX: 98,
          offsetX: 46,
          damageMult: 1.5,
          toughnessDmg: 22,
          knockbackX: 65,
          launchZ: 60,
          hitstopTier: 'heavy',
          poiseWeight: 2,
          causesGroundBounce: true,
        },
      };

    case 'AIR_SLAM':
      return {
        duration: isMarch || isNatasha ? 0.34 : 0.85,
        hitFrameTime: 0.09,
        payload: {
          kind: 'air_slam',
          rangeX: charId === 'trailblazer' ? 148 : isDanheng ? 118 : 126,
          offsetX: isDanheng ? 24 : 0,
          damageMult: charId === 'trailblazer' ? 1.85 : 1.65,
          toughnessDmg: charId === 'trailblazer' ? 38 : 30,
          knockbackX: 58,
          launchZ: 175,
          hitstopTier: 'impact',
          poiseWeight: 2,
          causesGroundBounce: true,
          isRanged: isMarch || isNatasha,
          rangedStyle: isMarch ? 'arrow_fan3_down' : isNatasha ? 'grenade_drop' : undefined,
        },
      };

    case 'SKILL_1':
      return {
        duration: 0.44,
        hitFrameTime: 0.13,
        lungeVx: isMarch || isNatasha ? 0 : 105,
        payload: {
          kind: 'skill1',
          rangeX: 118,
          offsetX: 58,
          damageMult: 2.0,
          toughnessDmg: 36,
          knockbackX: 56,
          launchZ: 125,
          hitstopTier: 'heavy',
          poiseWeight: 2,
        },
      };

    case 'SKILL_2':
      return {
        duration: 0.42,
        hitFrameTime: 0.12,
        lungeVx: isMarch || isNatasha ? 0 : 125,
        payload: {
          kind: 'skill2',
          rangeX: 106,
          offsetX: 50,
          damageMult: 1.7,
          toughnessDmg: 30,
          knockbackX: 44,
          launchZ: 210,
          hitstopTier: 'heavy',
          poiseWeight: 2,
        },
      };

    case 'ULTIMATE':
      return {
        duration: 0.72,
        hitFrameTime: 0.28,
        payload: {
          kind: 'ultimate',
          rangeX: 280,
          offsetX: 80,
          damageMult: 4.0,
          toughnessDmg: 78,
          knockbackX: 88,
          launchZ: 225,
          hitstopTier: 'impact',
          poiseWeight: 4,
          causesGroundBounce: true,
          isCritGuaranteed: true,
        },
      };
  }
}

export class PlayerEntity extends Entity25D {
  public characterId: CharacterId = 'trailblazer';
  public config: CharacterConfig = CHARACTERS.trailblazer;
  public state: PlayerActionState = 'IDLE';

  private stateTimer = 0;
  private animTime = 0;
  private hitTriggered = false;
  private launcherJumpCancelReady = false;
  private airSlamDiveActive = false;
  /** 下砸已落地，正在播收招动画（这段时间状态保持 AIR_SLAM） */
  private airSlamLanded = false;

  // 120ms 预输入缓冲（防止顿帧或收招吃键）
  private attackBufferTimer = 0;
  private jumpBufferTimer = 0;
  private dashBufferTimer = 0;

  private dashCooldown = 0;
  /** 第二技能（U 键）剩余冷却（秒） */
  private skill2Cooldown = 0;
  private dashAfterimageTimer = 0;
  private invulnTimer = 0;
  private parryTimer = 0;
  private hurtFlashTimer = 0;
  private landSquashTimer = 0;

  private readonly rigGfx = new Graphics();
  private readonly shieldGfx = new Graphics();
  /** 贴图皮肤（开拓者分件骨骼）；null 时回退到程序化 Graphics 绘制 */
  private spriteSkin: TrailblazerSprite | null = null;
  /** 是否使用贴图皮肤（仅开拓者且资源就绪时生效） */
  private useSpriteSkin = false;

  constructor(initialCharacter: CharacterId) {
    super();
    this.characterId = initialCharacter;
    this.config = CHARACTERS[initialCharacter];
    // 《龙之皇冠》开阔视野比例：360p 下约 78px -> 540px 舞台约 117px (21.7% 舞台高度)
    this.hurtWidth = 34;
    this.hurtHeight = 78;
    this.shadowRadiusX = 20;
    this.shadowRadiusY = 7;
    this.drawShadow();
    this.rigGfx.scale.set(2.05);
    this.shieldGfx.scale.set(2.05);
    this.bodyContainer.addChild(this.rigGfx);
    this.bodyContainer.addChild(this.shieldGfx);
    this.redrawRig();
  }

  public setCharacter(id: CharacterId): void {
    this.characterId = id;
    this.config = CHARACTERS[id];
    this.invulnTimer = Math.max(this.invulnTimer, 0.25);
    if (this.state === 'HURT' || this.state === 'DEAD') {
      this.state = 'IDLE';
      this.stateTimer = 0;
    }
    this.airSlamDiveActive = false;
    this.redrawRig();
  }

  public isInvulnerable(): boolean {
    return this.invulnTimer > 0 || this.state === 'DASH' || this.state === 'ULTIMATE';
  }

  /**
   * 是否处于完美闪避窗口：冲刺起始的短暂无敌帧。
   *
   * 原 GUARD 弹反已并入 DASH —— 冲刺前 0.15s 内被攻击判定命中即算完美闪避，
   * 触发无敌延长 + 回 SP，保留高手向操作深度但不占独立按键。
   */
  public isInParryWindow(): boolean {
    return this.state === 'DASH' && this.parryTimer > 0;
  }

  /** 完美闪避窗口剩余时间（调试/断言用）；>0 表示窗口开启 */
  public getParryTimer(): number {
    return Math.max(0, this.parryTimer);
  }

  /** 当前动作状态（调试/断言用） */
  public getState(): PlayerActionState {
    return this.state;
  }

  /** skill2 剩余冷却（秒）；0 表示可用 */
  public getSkill2Cooldown(): number {
    return Math.max(0, this.skill2Cooldown);
  }

  /** skill2 冷却总时长（秒），用于 HUD 进度条 */
  public getSkill2CooldownMax(): number {
    return SKILL2_COOLDOWN[this.characterId] ?? SKILL2_COOLDOWN_DEFAULT;
  }

  public notifyHitConfirmed(): void {
    if (this.state === 'LAUNCHER') {
      this.launcherJumpCancelReady = true;
    }
  }

  public triggerParrySuccess(): void {
    this.invulnTimer = 0.35;
    this.parryTimer = 0;
    this.state = 'IDLE';
    this.stateTimer = 0;
  }

  public triggerHurt(knockbackX: number): void {
    this.state = 'HURT';
    this.stateTimer = 0;
    this.hurtFlashTimer = 0.22;
    this.invulnTimer = 0.45;
    this.airSlamDiveActive = false;
    this.vx = knockbackX;
    this.vy = 0;
  }

  public triggerUltimateImmediate(callbacks: PlayerCallbacks): boolean {
    if (this.state === 'DEAD') return false;
    if (!callbacks.canUseUltimate()) return false;
    callbacks.consumeUltimate();
    this.startAttackState('ULTIMATE');
    this.invulnTimer = 0.9;
    callbacks.onPlaySfx('ultimate');
    callbacks.onCallout(this.config.ultimateName, '#F2D18B');
    return true;
  }

  public update(
    dt: number,
    input: InputSnapshot,
    minX: number,
    maxX: number,
    callbacks: PlayerCallbacks
  ): void {
    this.animTime += dt;
    if (this.dashCooldown > 0) this.dashCooldown -= dt;
    if (this.skill2Cooldown > 0) this.skill2Cooldown -= dt;
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.parryTimer > 0) this.parryTimer -= dt;
    if (this.hurtFlashTimer > 0) this.hurtFlashTimer -= dt;
    if (this.landSquashTimer > 0) this.landSquashTimer -= dt;

    // 120ms 预输入缓冲更新
    if (input.justPressed.ATTACK) {
      // 空中连段的缓冲要比地面长：AIR_ATTACK_2 的 duration 是 0.32s，
      // 而统一缓冲只有 0.14s，第二段还没播完按键就已过期，第三段永远接不上。
      const airborne = this.worldZ > 1 || this.state.startsWith('AIR_');
      this.attackBufferTimer = airborne ? 0.42 : 0.14;
    } else if (this.attackBufferTimer > 0) this.attackBufferTimer -= dt;

    if (input.justPressed.JUMP) this.jumpBufferTimer = 0.14;
    else if (this.jumpBufferTimer > 0) this.jumpBufferTimer -= dt;

    if (input.justPressed.DASH) this.dashBufferTimer = 0.14;
    else if (this.dashBufferTimer > 0) this.dashBufferTimer -= dt;

    if (this.state === 'DEAD') {
      this.applyGravity(dt);
      this.redrawRig(dt);
      return;
    }

    this.stateTimer += dt;

    // 1. 终结技（最高优先级）
    if (input.justPressed.ULTIMATE && this.state !== 'ULTIMATE' && callbacks.canUseUltimate()) {
      callbacks.consumeUltimate();
      this.startAttackState('ULTIMATE');
      this.invulnTimer = 0.9;
      callbacks.onPlaySfx('ultimate');
      callbacks.onCallout(this.config.ultimateName, '#F2D18B');
    }

    // 2. 冲刺强制取消普攻/挑空/移动/防御后摇
    const canDashCancel =
      this.dashCooldown <= 0 &&
      this.state !== 'DASH' &&
      this.state !== 'ULTIMATE' &&
      this.state !== 'HURT' &&
      this.state !== 'AIR_SLAM';
    if (this.dashBufferTimer > 0 && canDashCancel) {
      this.dashBufferTimer = 0;
      this.state = 'DASH';
      this.stateTimer = 0;
      this.dashCooldown = 0.4;
      this.invulnTimer = Math.max(this.invulnTimer, 0.24);
      // 冲刺起始开放完美闪避窗口：窗口内被攻击判定命中 = 弹反成功
      this.parryTimer = PARRY_WINDOW_SECONDS;
      this.dashAfterimageTimer = 0;
      if (Math.abs(input.moveX) > 0.1) {
        this.facing = input.moveX > 0 ? 1 : -1;
      }
      const dirX = Math.abs(input.moveX) > 0.1 ? Math.sign(input.moveX) : this.facing;
      const dirY = input.moveY * DASH_Y_SPEED_RATIO;
      const mag = Math.hypot(dirX, dirY) || 1;
      this.vx = (dirX / mag) * 345;
      this.vy = (dirY / mag) * 145;
      callbacks.onPlaySfx('dash');
    }

    // 3. 战技1：消耗 SP（原 L 键，保持原样）
    const canSkillCancel =
      this.isGrounded() &&
      (this.state === 'IDLE' ||
        this.state === 'MOVE' ||
        this.state === 'ATTACK_1' ||
        this.state === 'ATTACK_2' ||
        this.state === 'ATTACK_3' ||
        this.state === 'LAUNCHER' ||
        this.state === 'DASH_ATTACK');
    if (input.justPressed.SKILL && canSkillCancel && callbacks.canSpendSp()) {
      callbacks.spendSp();
      if (Math.abs(input.moveX) > 0.15) {
        this.facing = input.moveX > 0 ? 1 : -1;
      }
      this.startAttackState('SKILL_1');
      const spec = getAttackSpec(this.characterId, 'SKILL_1');
      this.vx = this.facing * (spec.lungeVx ?? 95);
      this.vy = 0;
      // 姬子：熔火爆裂 - 范围火焰伤害（在 GameEngine 中处理）
      // 瓦尔特：虚空黑洞 - 聚怪控制（在 GameEngine 中处理）
      if (this.characterId === 'seele') {
        this.vx = this.facing * 200; // 幻影突袭 - 更远位移
      }
      callbacks.onPlaySfx('skill');
      callbacks.onCallout(this.config.skill1Name, '#48B8B0');
    }

    // 4. 第二技能（U 键）：独立冷却，不消耗 SP
    //
    // 原 GUARD 格挡在此被替换。防御价值改为「主动布置护盾」：
    // 开拓者/三月七释放时获得 30% 最大生命护盾，其余角色是纯进攻/控场。
    // 弹反机制并入 DASH 的完美闪避，不再占用独立按键。
    if (this.skill2Cooldown <= 0) {
      // 允许释放的状态：站立/移动/普攻各段/挑空/冲刺攻击/技能1/技能2 自身
      // skill2 允许取消 skill1 与自身后摇，避免按了没反应的操作挫败感
      const canSkill2Cancel =
        this.isGrounded() &&
        (this.state === 'IDLE' ||
          this.state === 'MOVE' ||
          this.state === 'ATTACK_1' ||
          this.state === 'ATTACK_2' ||
          this.state === 'ATTACK_3' ||
          this.state === 'LAUNCHER' ||
          this.state === 'DASH_ATTACK' ||
          this.state === 'SKILL_1' ||
          this.state === 'SKILL_2');
      if (input.justPressed.SKILL2 && canSkill2Cancel) {
        this.skill2Cooldown =
          SKILL2_COOLDOWN[this.characterId] ?? SKILL2_COOLDOWN_DEFAULT;
        if (Math.abs(input.moveX) > 0.15) {
          this.facing = input.moveX > 0 ? 1 : -1;
        }
        this.startAttackState('SKILL_2');
        const spec2 = getAttackSpec(this.characterId, 'SKILL_2');
        this.vx = this.facing * (spec2.lungeVx ?? 95);
        this.vy = 0;
        if (this.characterId === 'trailblazer' || this.characterId === 'march7th') {
          callbacks.onGainShield(Math.round(this.config.maxHp * SKILL2_SHIELD_RATIO));
        }
        callbacks.onPlaySfx('skill');
        callbacks.onCallout(this.config.skill2Name, '#F2D18B');
      }
    }

    // 5. 分状态逻辑
    switch (this.state) {
      case 'IDLE':
      case 'MOVE':
        this.handleLocomotion(input, callbacks);
        break;

      case 'JUMP':
        this.handleAirborne(input, callbacks);
        break;

      case 'DASH':
        this.dashAfterimageTimer += dt;
        if (this.dashAfterimageTimer >= 0.04) {
          this.dashAfterimageTimer = 0;
          callbacks.onAfterimage(
            this.worldX,
            this.worldY - this.worldZ,
            this.facing,
            this.config.vfxColor
          );
        }
        // 冲刺中按 J 派生冲刺攻击（Dash Attack）
        if (this.attackBufferTimer > 0 && this.isGrounded()) {
          this.attackBufferTimer = 0;
          this.startAttackState('DASH_ATTACK');
          const spec = getAttackSpec(this.characterId, 'DASH_ATTACK');
          this.vx = this.facing * (spec.lungeVx ?? 170);
          this.vy = 0;
          callbacks.onPlaySfx('swing');
          break;
        }
        if (this.stateTimer >= 0.2) {
          this.vx = 0;
          this.vy = 0;
          this.state = this.isGrounded() ? 'IDLE' : 'JUMP';
          this.stateTimer = 0;
        }
        break;

      case 'HURT':
        this.vx *= 0.86;
        if (this.stateTimer >= 0.26) {
          this.vx = 0;
          this.state = this.isGrounded() ? 'IDLE' : 'JUMP';
          this.stateTimer = 0;
        }
        break;

      case 'ATTACK_1':
      case 'ATTACK_2':
      case 'ATTACK_3':
      case 'LAUNCHER':
      case 'DASH_ATTACK':
      case 'AIR_ATTACK_1':
      case 'AIR_ATTACK_2':
      case 'AIR_ATTACK_3':
      case 'AIR_SLAM':
      case 'SKILL_1':
      case 'SKILL_2':
      case 'ULTIMATE':
        this.handleAttackState(dt, input, callbacks);
        break;
    }

    // 5. 更新三轴位置与边界约束
    const prevZ = this.worldZ;
    this.worldX += this.vx * dt;
    this.worldY += this.vy * dt;
    this.applyGravity(dt);

    // 空中下砸俯冲落地瞬间触发震地冲击波（开拓者 / 丹恒）
    if (this.airSlamDiveActive && prevZ > 0 && this.worldZ <= 0.01) {
      this.airSlamDiveActive = false;
      this.landSquashTimer = 0.16;
      const slamSpec = getAttackSpec(this.characterId, 'AIR_SLAM');
      callbacks.onSlamLand(slamSpec.payload);
      this.vx = 0;
      this.vy = 0;
      // 不再立刻切 IDLE：之前这里是硬切，俯冲从高处 0.3s 内就落地，
      // 4 帧的下砸动画永远只播到第 0 帧就被打断。改为落地进入「收招」
      // 阶段——状态保持 AIR_SLAM，由 stateTimer 计时到 slamRecover 后
      // 再退出，动画才有机会把压地/起身那几帧放完。
      this.stateTimer = 0;
      this.state = 'AIR_SLAM';
      this.airSlamLanded = true;
    }

    this.worldY = Math.max(WALK_MIN_Y, Math.min(WALK_MAX_Y, this.worldY));
    this.worldX = Math.max(minX + 18, Math.min(maxX - 18, this.worldX));

    this.redrawRig(dt);
  }

  protected override onLand(): void {
    this.landSquashTimer = 0.12;
    if (
      this.state === 'JUMP' ||
      this.state === 'AIR_ATTACK_1' ||
      this.state === 'AIR_ATTACK_2' ||
      this.state === 'AIR_ATTACK_3'
    ) {
      this.state = 'IDLE';
      this.stateTimer = 0;
      this.vx = 0;
      this.vy = 0;
    }
  }

  private handleLocomotion(input: InputSnapshot, callbacks: PlayerCallbacks): void {
    if (this.jumpBufferTimer > 0 && this.isGrounded()) {
      this.jumpBufferTimer = 0;
      this.vz = JUMP_VELOCITY;
      this.worldZ = 1;
      this.state = 'JUMP';
      this.stateTimer = 0;
      callbacks.onPlaySfx('jump');
      return;
    }

    if (this.attackBufferTimer > 0) {
      this.attackBufferTimer = 0;
      if (Math.abs(input.moveX) > 0.1) {
        this.facing = input.moveX > 0 ? 1 : -1;
      }
      // 上 + 普攻（W/↑ + J）触发挑空斩 Launcher
      if (input.moveY < -0.35) {
        this.triggerLauncher(callbacks);
      } else {
        this.startAttackState('ATTACK_1');
        const spec = getAttackSpec(this.characterId, 'ATTACK_1');
        this.vx = this.facing * (spec.lungeVx ?? 30);
        this.vy = 0;
        callbacks.onPlaySfx('swing');
      }
      return;
    }

    // 8 方向自由走位（Y 轴严格按 0.45 透视比例）
    const speedX = this.config.speed * MOVE_SPEED_MULTIPLIER;
    const speedY = this.config.speed * WALK_Y_SPEED_RATIO * MOVE_SPEED_MULTIPLIER;
    this.vx = input.moveX * speedX;
    this.vy = input.moveY * speedY;

    if (Math.abs(input.moveX) > 0.08) {
      this.facing = input.moveX > 0 ? 1 : -1;
    }
    this.state = Math.hypot(input.moveX, input.moveY) > 0.08 ? 'MOVE' : 'IDLE';
  }

  private handleAirborne(input: InputSnapshot, callbacks: PlayerCallbacks): void {
    const speedX = this.config.speed * 0.94 * MOVE_SPEED_MULTIPLIER;
    const speedY = this.config.speed * AIR_Y_SPEED_RATIO * MOVE_SPEED_MULTIPLIER;
    this.vx = input.moveX * speedX;
    this.vy = input.moveY * speedY;
    if (Math.abs(input.moveX) > 0.1) {
      this.facing = input.moveX > 0 ? 1 : -1;
    }

    if (this.attackBufferTimer > 0) {
      this.attackBufferTimer = 0;
      // 空中 下 + 普攻（S/↓ + J）触发空中下砸（Dive Slam / 冰霜散射 / 空投高爆）
      if (input.moveY > 0.35) {
        this.triggerAirSlam(callbacks);
      } else {
        this.startAttackState('AIR_ATTACK_1');
        const spec = getAttackSpec(this.characterId, 'AIR_ATTACK_1');
        if (spec.airStallVz) {
          this.vz = Math.max(this.vz, spec.airStallVz);
        }
        callbacks.onPlaySfx('swing');
      }
    }
  }

  private triggerLauncher(callbacks: PlayerCallbacks): void {
    this.startAttackState('LAUNCHER');
    const spec = getAttackSpec(this.characterId, 'LAUNCHER');
    this.vx = this.facing * (spec.lungeVx ?? 48);
    this.vy = 0;
    // 丹恒苍龙挑枪自带小段升空冲势
    if (this.characterId === 'danheng') {
      this.vz = 150;
      this.worldZ = 2;
    }
    callbacks.onPlaySfx('launch');
  }

  private triggerAirSlam(callbacks: PlayerCallbacks): void {
    this.startAttackState('AIR_SLAM');
    if (this.characterId === 'march7th') {
      // 三月七空中斜下齐射 3 冰箭并后跳滞空
      this.vx = -this.facing * 125;
      this.vz = 160;
      this.airSlamDiveActive = false;
      callbacks.onPlaySfx('swing');
    } else if (this.characterId === 'natasha') {
      // 娜塔莎垂直空投高爆震地榴弹并反冲滞空
      this.vx = -this.facing * 40;
      this.vz = Math.max(this.vz, 95);
      this.airSlamDiveActive = false;
      callbacks.onPlaySfx('swing');
    } else if (this.characterId === 'danheng') {
      // 丹恒斜下 45° 螺旋落枪
      this.vx = this.facing * 230;
      this.vy = 0;
      this.vz = -460;
      this.airSlamDiveActive = true;
      callbacks.onPlaySfx('dash');
    } else {
      // 开拓者陨星重砸垂直高速俯冲
      this.vx = this.facing * 55;
      this.vy = 0;
      this.vz = -490;
      this.airSlamDiveActive = true;
      callbacks.onPlaySfx('dash');
    }
  }

  private startAttackState(next: AttackStateKey): void {
    this.state = next;
    this.stateTimer = 0;
    this.hitTriggered = false;
    this.launcherJumpCancelReady = false;
    this.airSlamLanded = false;
    if (next !== 'AIR_SLAM') {
      this.airSlamDiveActive = false;
    }
  }

  private handleAttackState(
    dt: number,
    input: InputSnapshot,
    callbacks: PlayerCallbacks
  ): void {
    const attackState = this.state as AttackStateKey;
    const spec = getAttackSpec(this.characterId, attackState);

    // 俯冲下砸期间留下残影，直到落地由 update() 触发 onSlamLand
    if (attackState === 'AIR_SLAM' && this.airSlamDiveActive) {
      this.dashAfterimageTimer += dt;
      if (this.dashAfterimageTimer >= 0.04) {
        this.dashAfterimageTimer = 0;
        callbacks.onAfterimage(
          this.worldX,
          this.worldY - this.worldZ,
          this.facing,
          this.config.vfxColor
        );
      }
      return;
    }

    this.vx *= 0.86;
    this.vy *= 0.86;

    // 下砸落地后的收招：保持 AIR_SLAM 把 4 帧播完再退出，
    // 否则落地即硬切 IDLE，压地与起身那几帧永远看不到。
    if (attackState === 'AIR_SLAM' && this.airSlamLanded) {
      const recover = spec.duration;
      if (this.stateTimer >= recover) {
        this.airSlamLanded = false;
        this.state = 'IDLE';
        this.stateTimer = 0;
      }
      return;
    }

    // 挑空斩命中后允许 Jump Cancel（按 K 立即起跳追击空中连段！）
    if (
      attackState === 'LAUNCHER' &&
      this.launcherJumpCancelReady &&
      this.jumpBufferTimer > 0
    ) {
      this.jumpBufferTimer = 0;
      this.vz = JUMP_VELOCITY * 1.04;
      this.worldZ = Math.max(this.worldZ, 2);
      this.state = 'JUMP';
      this.stateTimer = 0;
      callbacks.onPlaySfx('jump');
      return;
    }

    // 空中连段允许随时转 S+J 下砸
    if (
      (attackState === 'AIR_ATTACK_1' || attackState === 'AIR_ATTACK_2') &&
      this.hitTriggered &&
      this.attackBufferTimer > 0 &&
      input.moveY > 0.35
    ) {
      this.attackBufferTimer = 0;
      this.triggerAirSlam(callbacks);
      return;
    }

    // 严格事件帧触发
    if (!this.hitTriggered && this.stateTimer >= spec.hitFrameTime) {
      this.hitTriggered = true;
      callbacks.onHitFrame(spec.payload);
    }

    // 动作结束或衔接下一段连招
    if (this.stateTimer >= spec.duration) {
      if (this.attackBufferTimer > 0) {
        if (Math.abs(input.moveX) > 0.15) {
          this.facing = input.moveX > 0 ? 1 : -1;
        }
        // 普攻 1 / 2 段或冲刺攻击后按 W+J 可直接派生挑空斩！
        if (
          (attackState === 'ATTACK_1' ||
            attackState === 'ATTACK_2' ||
            attackState === 'DASH_ATTACK') &&
          input.moveY < -0.35
        ) {
          this.attackBufferTimer = 0;
          this.triggerLauncher(callbacks);
          return;
        }
        if (attackState === 'ATTACK_1' || attackState === 'DASH_ATTACK') {
          this.attackBufferTimer = 0;
          this.startAttackState('ATTACK_2');
          const nextSpec = getAttackSpec(this.characterId, 'ATTACK_2');
          this.vx = this.facing * (nextSpec.lungeVx ?? 42);
          callbacks.onPlaySfx('swing');
          return;
        }
        if (attackState === 'ATTACK_2') {
          this.attackBufferTimer = 0;
          this.startAttackState('ATTACK_3');
          const nextSpec = getAttackSpec(this.characterId, 'ATTACK_3');
          this.vx = this.facing * (nextSpec.lungeVx ?? 58);
          callbacks.onPlaySfx('swing');
          return;
        }
        // 空中第三段：全角色可用。原先只有丹恒能接，因为丹恒的
        // airStallVz 更高、滞空更久；开拓者 95→80 逐段递减，第二段结束时
        // 人已经落地，!isGrounded() 恒为假，第三段永远用不出来。
        // 现在素材给了 3x4 共 12 帧（三行正好对应三段），第二段改为把人
        // 重新托高，保证第三段有滞空窗口。
        if (
          (attackState === 'AIR_ATTACK_1' || attackState === 'AIR_ATTACK_2') &&
          !this.isGrounded()
        ) {
          this.attackBufferTimer = 0;
          const nextState = attackState === 'AIR_ATTACK_1' ? 'AIR_ATTACK_2' : 'AIR_ATTACK_3';
          this.startAttackState(nextState);
          const nextSpec = getAttackSpec(this.characterId, nextState);
          if (nextSpec.airStallVz) {
            // 至少托到能撑完下一段的滞空高度：vz 折算成秒约 2v/g，
            // 这里直接取下一段基准值并留 15% 余量。
            const need = (nextSpec.airStallVz ?? 80) * 1.15;
            this.vz = Math.max(this.vz, need);
          }
          callbacks.onPlaySfx('swing');
          return;
        }
      }

      this.state = this.isGrounded() ? 'IDLE' : 'JUMP';
      this.stateTimer = 0;
      this.vx = 0;
      this.vy = 0;
    }
  }

  /**
   * 启用贴图皮肤（仅开拓者）。
   *
   * 由 GameEngine 在资源预加载完成后调用。非开拓者角色保持程序化绘制。
   *
   * 采用**雪碧图帧动画**（待机 4 帧 + 走路 4 帧），不再用分件骨骼：
   * 分件图的手臂是下垂姿态而非 T-pose，按骨骼旋转会把手臂甩出身体。
   */
  public async enableSpriteSkin(): Promise<void> {
    if (this.characterId !== 'trailblazer') return;
    if (this.spriteSkin) return;
    try {
      const skin = new TrailblazerSprite();
      await skin.preload();
      // 挂在 bodyContainer 上，放在 rigGfx 之后（覆盖绘制层）
      this.bodyContainer.addChild(skin.root);
      this.spriteSkin = skin;
      this.useSpriteSkin = true;
      this.redrawRig();
    } catch (err) {
      // 资源缺失时静默回退程序化绘制，绝不崩游戏
      console.warn('[TrailblazerSprite] 加载失败，回退程序化绘制', err);
      this.useSpriteSkin = false;
    }
  }

  /** 每帧把动作状态同步到雪碧图皮肤 */
  private syncSpriteSkin(dt: number): void {
    const skin = this.spriteSkin;
    if (!skin) return;

    const clip = this.resolveClip();
    // 没出帧图的状态隐藏贴图，交给程序化绘制
    const covered = clip !== null && skin.hasClip(clip);
    skin.root.visible = covered;
    if (!covered) return;

    // 待机呼吸 / 走路起伏（与程序化绘制的 bob 一致）
    const bobY =
      this.state === 'MOVE'
        ? Math.round(Math.abs(Math.sin(this.animTime * 16)) * 2)
        : Math.round(Math.sin(this.animTime * 4) * 1 + 1);

    skin.sync(clip, dt, bobY, undefined, this.resolveFrameRange(clip));
  }

  /**
   * 同一张图里塞了多段动作时，取当前状态该播的那一段帧区间。
   *
   * dash 图是 2x4：上排 0..3 冲刺、下排 4..7 冲刺攻击。
   * airatk 图是 3x4：三行分别对应空中三连的第一、二、三段。
   */
  private resolveFrameRange(clip: string): [number, number] | undefined {
    if (clip === 'dash') {
      return this.state === 'DASH_ATTACK' ? [4, 7] : [0, 3];
    }
    if (clip === 'airatk') {
      switch (this.state) {
        case 'AIR_ATTACK_1':
          return [0, 3];
        case 'AIR_ATTACK_2':
          return [4, 7];
        case 'AIR_ATTACK_3':
          return [8, 11];
        default:
          return [0, 3];
      }
    }
    return undefined;
  }

  /**
   * 逻辑状态 → 雪碧图动作 id。
   *
   * 返回 null 表示该状态还没出帧图，回退程序化绘制。
   */
  private resolveClip(): string | null {
    switch (this.state) {
      case 'IDLE':
        return 'idle';
      case 'MOVE':
        return Math.abs(this.vx) > 8 ? 'move' : 'idle';
      case 'ATTACK_1':
        return 'attack1';
      case 'ATTACK_2':
        return 'attack2';
      case 'ATTACK_3':
        return 'attack3';
      case 'SKILL_1':
        return 'skill1';
      case 'SKILL_2':
        return 'skill2';
      case 'JUMP':
        // 跳跃是 2x4 共 8 帧的完整循环（起跳→腾空→下落→蹲地→起身），
        // 帧数在 CLIP_FRAMES 里单独配，不走默认的 4 帧
        return 'jump';
      case 'ULTIMATE':
        // 终结技 8 帧拆两段：前 4 帧蓄力砸地、后 4 帧砸地收招
        return this.stateTimer < ULT_SEGMENT_SPLIT ? 'ult1' : 'ult2';
      case 'HURT':
        return 'hurt';
      case 'DEAD':
        return 'dead';
      // 冲刺 / 冲刺攻击共用一张 2x4 图（上排冲刺、下排冲刺攻击）
      case 'DASH':
        return 'dash';
      case 'DASH_ATTACK':
        return 'dash';
      // 挑空 1x4
      case 'LAUNCHER':
        return 'launcher';
      // 空中三连共用一张 3x4 图；按连段序号取对应那一段帧区间
      case 'AIR_ATTACK_1':
        return 'airatk';
      case 'AIR_ATTACK_2':
        return 'airatk';
      case 'AIR_ATTACK_3':
        return 'airatk';
      // 空中下砸 1x4
      case 'AIR_SLAM':
        return 'airslam';
      default:
        return null;
    }
  }

  /** 完美闪避窗口的金色提示环（贴图皮肤下也要画） */
  private drawParryGlow(): void {
    if (!this.isInParryWindow()) return;
    this.shieldGfx
      .circle(0, -this.hurtHeight * 0.5, this.hurtWidth * 0.75)
      .stroke({ color: 0xf2d18b, width: 2, alpha: 0.85 });
  }

  private redrawRig(dt = 0): void {
    // 贴图皮肤优先：开拓者分件骨骼就绪时用它，否则回退程序化绘制
    if (this.useSpriteSkin && this.spriteSkin?.isReady()) {
      this.rigGfx.clear();
      this.rigGfx.visible = false; // 贴图模式下彻底隐藏程序化图形
      this.shieldGfx.clear();
      this.syncSpriteSkin(dt);
      this.drawParryGlow();
      return;
    }

    const g = this.rigGfx;
    g.clear();
    this.shieldGfx.clear();

    const cfg = this.config;
    const flashWhite =
      this.hurtFlashTimer > 0 && Math.floor(this.hurtFlashTimer * 30) % 2 === 0;
    const primary = flashWhite ? 0xffffff : cfg.primaryColor;
    const secondary = flashWhite ? 0xffffff : cfg.secondaryColor;
    const accent = flashWhite ? 0xffffff : cfg.accentColor;

    // 挤压拉伸（Squash & Stretch）
    let squashX = 1;
    let squashY = 1;
    if (this.landSquashTimer > 0) {
      squashX = 1.14;
      squashY = 0.88;
    } else if (this.state === 'JUMP' && this.vz > 120) {
      squashX = 0.92;
      squashY = 1.1;
    } else if (this.airSlamDiveActive) {
      squashX = 0.86;
      squashY = 1.16;
    }
    this.rigGfx.scale.set(2.05 * squashX, 2.05 * squashY);

    const bob =
      this.state === 'MOVE'
        ? Math.round(Math.abs(Math.sin(this.animTime * 16)) * -3)
        : this.state === 'IDLE'
          ? Math.round(Math.sin(this.animTime * 4) * 1)
          : 0;

    const legSwing = this.state === 'MOVE' ? Math.round(Math.sin(this.animTime * 16) * 4) : 0;

    // 三段式动作张力（Anticipation 前摇后仰 → Active 瞬发前倾 → Recovery 收招）
    let leanX = 0;
    let weaponForward = 4;
    let weaponLift = 0;
    const isAttacking =
      this.state.startsWith('ATTACK') ||
      this.state.startsWith('AIR_') ||
      this.state.startsWith('SKILL') ||
      this.state === 'LAUNCHER' ||
      this.state === 'DASH_ATTACK' ||
      this.state === 'ULTIMATE';

    if (this.state === 'DASH') {
      leanX = 5;
    } else if (isAttacking) {
      const spec = getAttackSpec(this.characterId, this.state as AttackStateKey);
      if (this.stateTimer < spec.hitFrameTime) {
        // 前摇蓄力：身形微后仰，武器高举/后拉
        leanX = -3;
        weaponForward = -4;
        weaponLift = -7;
      } else if (this.stateTimer < spec.hitFrameTime + 0.12) {
        // 挥击瞬间：大幅前冲拉伸
        leanX = 6;
        weaponForward = 16;
        weaponLift = this.state === 'LAUNCHER' ? -12 : this.state === 'AIR_SLAM' ? 8 : 0;
      } else {
        // 收招缓冲
        leanX = 2;
        weaponForward = 10;
        weaponLift = this.state === 'LAUNCHER' ? -6 : 2;
      }
    }

    // 双腿
    g.rect(-5 + legSwing, -10, 4, 10).fill(0x1b2029);
    g.rect(1 - legSwing, -10, 4, 10).fill(0x252c38);

    // 披风 / 围巾
    const capeOffset = this.state === 'MOVE' || this.state === 'DASH' ? -5 : -1;
    g.poly([-8 + leanX, -24 + bob, -14 + capeOffset, -9 + bob, -4 + leanX, -10 + bob]).fill(
      secondary
    );

    // 躯干装甲
    g.rect(-7 + leanX, -25 + bob, 14, 15).fill(primary);
    g.rect(-5 + leanX, -23 + bob, 10, 3).fill(secondary);
    g.rect(-2 + leanX, -19 + bob, 4, 5).fill(accent);

    // 头部与发饰
    g.rect(-6 + leanX, -36 + bob, 12, 11).fill(0xf1dec9);
    g.rect(-7 + leanX, -38 + bob, 14, 5).fill(primary);
    g.rect(-7 + leanX, -35 + bob, 3, 7).fill(primary);
    g.rect(1 + leanX, -32 + bob, 4, 2).fill(accent);

    // 专属武器绘制
    const weaponY = -18 + bob + weaponLift;
    if (this.characterId === 'trailblazer') {
      g.rect(4 + leanX, weaponY, Math.max(8, weaponForward + 10), 3).fill(0xc9a66b);
      g.rect(10 + leanX + Math.max(0, weaponForward - 4), weaponY - 1, 8, 5).fill(0x48b8b0);
    } else if (this.characterId === 'danheng') {
      g.rect(2 + leanX, weaponY + 1, Math.max(12, weaponForward + 18), 2).fill(0x2a7b76);
      const tipX = Math.max(14, weaponForward + 18) + leanX;
      g.poly([tipX, weaponY - 2, tipX + 9, weaponY + 2, tipX, weaponY + 6]).fill(0x5eead4);
    } else if (this.characterId === 'march7th') {
      g.rect(8 + leanX, weaponY - 8, 3, 18).fill(0x7dd3fc);
      g.rect(10 + leanX, weaponY - 6, 3, 3).fill(0xf9a8d4);
      g.rect(10 + leanX, weaponY + 5, 3, 3).fill(0xf9a8d4);
    } else {
      g.rect(4 + leanX, weaponY - 2, 16, 6).fill(0x3d354b);
      g.rect(16 + leanX, weaponY - 3, 5, 8).fill(0xc9a66b);
    }

    // 完美闪避窗口提示（原 GUARD 弹反已并入 DASH）：
    // 冲刺起始 0.15s 内亮金色环，玩家可据此判断成功时机
    if (this.isInParryWindow()) {
      this.shieldGfx
        .circle(4, -20 + bob, 22)
        .stroke({ color: 0xf2d18b, width: 2, alpha: 0.85 });
    }
  }
}
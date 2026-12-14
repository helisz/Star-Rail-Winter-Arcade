import { Graphics } from 'pixi.js';
import { PALETTE, WALK_MAX_Y, WALK_MIN_Y, WALK_Y_SPEED_RATIO, MOVE_SPEED_MULTIPLIER } from '../constants';
import type { EnemyType } from '../types';
import { Entity25D } from './Entity25D';
import { EnemySprite, hasEnemySprite } from './EnemySprite';

export type EnemyState =
  | 'IDLE'
  | 'CHASE'
  | 'WINDUP'
  | 'ATTACK'
  | 'HURT'
  | 'STAGGER'
  | 'BREAK'
  | 'DEAD';

export interface EnemyAttackEvent {
  enemy: EnemyEntity;
  kind:
    | 'melee'
    | 'projectile'
    | 'beam'
    | 'missile_barrage'
    | 'summon_hand'
    | 'summon_guards'
    | 'summon_pillars'
    | 'genesis_blast'
    | 'heal_allies'
    | 'explode';
  damage: number;
  rangeX: number;
}

export interface DamageResult {
  actualDamage: number;
  triggeredWeak: boolean;
  staggered: boolean;
  interrupted: boolean;
  killed: boolean;
  blockedFront: boolean;
}

export class EnemyEntity extends Entity25D {
  public readonly id: number;
  public readonly type: EnemyType;
  public readonly displayName: string;
  public readonly isBoss: boolean;
  public readonly isFlying: boolean;
  public readonly isStationary: boolean;
  public readonly bossBars: number;

  public hp: number;
  public maxHp: number;
  public atk: number;
  public moveSpeed: number;

  // 精力/韧性条与 WEAK 虚弱机制
  public toughness: number;
  public maxToughness: number;
  public state: EnemyState = 'IDLE';

  // 霸体连续攻击压制槽（大怪连续受击达标强行打断）
  private poiseHits = 0;
  private poiseResetTimer = 0;

  // 受击顿帧高频震颤（Hit-Shake）与触地弹跳（Ground Bounce）
  private hitShakeTimer = 0;
  private hitShakeAmp = 0;
  private pendingGroundBounce = false;
  private onGroundBounceCb?: (enemy: EnemyEntity) => void;

  // Boss 阶段与特殊技能计时
  public bossPhase = 1;
  public chargeLabel = '';
  public shieldedByPillars = false;

  // 状态异常
  public frozenTimer = 0;
  public slowTimer = 0;
  public weakenTimer = 0;

  private stateTimer = 0;
  private attackCooldown = 0.9;
  private attackTriggered = false;
  private hurtFlashTimer = 0;
  private animTime = 0;
  private currentWindupDuration = 0.5;
  private pendingBossSkill: EnemyAttackEvent['kind'] = 'melee';
  private specialCooldown = 6.5;
  private lieutenantSummonThresholds = [0.7, 0.4];
  private cocoliaSummonedPillars = false;

  private readonly rigGfx = new Graphics();
  private readonly hpBarGfx = new Graphics();
  private readonly telegraphGfx = new Graphics();
  private readonly spriteSkin: EnemySprite | null;
  private lastDt = 0;
  private readonly rigScale: number;
  public batchIndex = 0; // 所属批次索引（用于批次存活统计）
  public waveIndex = 0; // 所属 wave 索引（跨波防串扰）

  constructor(id: number, type: EnemyType, worldX: number, worldY: number, levelScale = 1, batchIndex = 0) {
    super();
    this.id = id;
    this.type = type;
    this.worldX = worldX;
    this.worldY = Math.max(WALK_MIN_Y, Math.min(WALK_MAX_Y, worldY));
    this.batchIndex = batchIndex;

    this.isFlying = type === 'automaton_beetle';
    this.isStationary = type === 'ice_pillar' || type === 'svarog_hand';
    this.bossBars = 1;
    let scale = 2.0;

    switch (type) {
      case 'elite_frostspawn':
        this.displayName = '精英·巨型霜晶造物';
        this.isBoss = true;
        this.bossBars = 3;
        this.maxHp = Math.round(1150 * levelScale);
        this.atk = Math.round(135 * levelScale);
        this.moveSpeed = 52;
        this.maxToughness = 120;
        // 拉远视角大型 Boss：360p 约 122px -> 540px 舞台约 183px (33.9%)
        scale = 2.18;
        this.hurtWidth = 74;
        this.hurtHeight = 122;
        this.shadowRadiusX = 36;
        this.shadowRadiusY = 11;
        break;

      case 'silvermane_guard':
        this.displayName = '银鬃近卫';
        this.isBoss = false;
        this.maxHp = Math.round(360 * levelScale);
        this.atk = Math.round(92 * levelScale);
        this.moveSpeed = 62;
        this.maxToughness = 0;
        scale = 1.9;
        this.hurtWidth = 36;
        this.hurtHeight = 80;
        this.shadowRadiusX = 20;
        this.shadowRadiusY = 7;
        break;

      case 'automaton_hound':
        this.displayName = '自动机兵·齿狼';
        this.isBoss = false;
        this.maxHp = Math.round(280 * levelScale);
        this.atk = Math.round(102 * levelScale);
        this.moveSpeed = 112;
        this.maxToughness = 0;
        scale = 2.05;
        this.hurtWidth = 50;
        this.hurtHeight = 52;
        this.shadowRadiusX = 24;
        this.shadowRadiusY = 7;
        break;

      case 'silvermane_lieutenant':
        this.displayName = '小 Boss · 银鬃尉官';
        this.isBoss = true;
        this.bossBars = 3;
        this.maxHp = Math.round(1450 * levelScale);
        this.atk = Math.round(130 * levelScale);
        this.moveSpeed = 66;
        this.maxToughness = 140;
        scale = 2.1;
        this.hurtWidth = 52;
        this.hurtHeight = 108;
        this.shadowRadiusX = 28;
        this.shadowRadiusY = 9;
        break;

      case 'automaton_beetle':
        this.displayName = '暴走工蜂';
        this.isBoss = false;
        this.maxHp = Math.round(250 * levelScale);
        this.atk = Math.round(88 * levelScale);
        this.moveSpeed = 84;
        this.maxToughness = 0;
        this.worldZ = 42;
        scale = 1.95;
        this.hurtWidth = 42;
        this.hurtHeight = 46;
        this.shadowRadiusX = 18;
        this.shadowRadiusY = 6;
        break;

      case 'automaton_grizzly':
        this.displayName = '自动机兵·灰熊';
        this.isBoss = false;
        this.maxHp = Math.round(620 * levelScale);
        this.atk = Math.round(125 * levelScale);
        this.moveSpeed = 48;
        this.maxToughness = 90;
        scale = 2.12;
        this.hurtWidth = 66;
        this.hurtHeight = 100;
        this.shadowRadiusX = 32;
        this.shadowRadiusY = 10;
        break;

      case 'boss_svarog':
        this.displayName = '史瓦罗 · 聚落守护机甲';
        this.isBoss = true;
        this.bossBars = 4;
        this.maxHp = Math.round(1950 * levelScale);
        this.atk = Math.round(148 * levelScale);
        this.moveSpeed = 54;
        this.maxToughness = 165;
        // 史瓦罗机甲 Boss：360p 约 134px -> 540px 舞台约 201px (37.2%)
        scale = 2.24;
        this.hurtWidth = 82;
        this.hurtHeight = 134;
        this.shadowRadiusX = 40;
        this.shadowRadiusY = 12;
        this.specialCooldown = 8.5;
        break;

      case 'svarog_hand':
        this.displayName = '辅助机械臂';
        this.isBoss = false;
        this.maxHp = Math.round(320 * levelScale);
        this.atk = Math.round(45 * levelScale);
        this.moveSpeed = 0;
        this.maxToughness = 0;
        scale = 1.9;
        this.hurtWidth = 48;
        this.hurtHeight = 64;
        this.shadowRadiusX = 22;
        this.shadowRadiusY = 7;
        break;

      case 'boss_cocolia':
        this.displayName = '「虚妄之母」可可利亚';
        this.isBoss = true;
        this.bossBars = 4;
        this.maxHp = Math.round(2300 * levelScale);
        this.atk = Math.round(160 * levelScale);
        this.moveSpeed = 64;
        this.maxToughness = 180;
        // 可可利亚 Boss：360p 约 126px -> 540px 舞台约 189px (35%)
        scale = 2.18;
        this.hurtWidth = 66;
        this.hurtHeight = 126;
        this.shadowRadiusX = 34;
        this.shadowRadiusY = 10;
        this.specialCooldown = 4.5;
        break;

      case 'ice_pillar':
        this.displayName = '无尽寒冬冰柱';
        this.isBoss = false;
        this.maxHp = Math.round(360 * levelScale);
        this.atk = 0;
        this.moveSpeed = 0;
        this.maxToughness = 0;
        scale = 1.9;
        this.hurtWidth = 44;
        this.hurtHeight = 114;
        this.shadowRadiusX = 24;
        this.shadowRadiusY = 8;
        break;

      case 'exploder_bot':
        this.displayName = '自爆机器人';
        this.isBoss = false;
        this.maxHp = Math.round(200 * levelScale);
        this.atk = Math.round(150 * levelScale); // 自爆伤害
        this.moveSpeed = 120;
        this.maxToughness = 0;
        scale = 1.8;
        this.hurtWidth = 32;
        this.hurtHeight = 40;
        this.shadowRadiusX = 16;
        this.shadowRadiusY = 5;
        break;

      case 'sniper':
        this.displayName = '狙击手';
        this.isBoss = false;
        this.maxHp = Math.round(150 * levelScale);
        this.atk = Math.round(80 * levelScale);
        this.moveSpeed = 60;
        this.maxToughness = 0;
        scale = 1.9;
        this.hurtWidth = 28;
        this.hurtHeight = 72;
        this.shadowRadiusX = 16;
        this.shadowRadiusY = 5;
        break;

      case 'shield_guardian':
        this.displayName = '护盾卫士';
        this.isBoss = false;
        this.maxHp = Math.round(400 * levelScale);
        this.atk = Math.round(60 * levelScale);
        this.moveSpeed = 50;
        this.maxToughness = 80;
        scale = 2.0;
        this.hurtWidth = 40;
        this.hurtHeight = 85;
        this.shadowRadiusX = 22;
        this.shadowRadiusY = 7;
        break;

      case 'healer':
        this.displayName = '治疗者';
        this.isBoss = false;
        this.maxHp = Math.round(180 * levelScale);
        this.atk = Math.round(30 * levelScale);
        this.moveSpeed = 70;
        this.maxToughness = 0;
        scale = 1.85;
        this.hurtWidth = 30;
        this.hurtHeight = 70;
        this.shadowRadiusX = 16;
        this.shadowRadiusY = 5;
        break;

      case 'frostspawn':
        this.displayName = '霜晶造物';
        this.isBoss = false;
        this.maxHp = Math.round(240 * levelScale);
        this.atk = Math.round(75 * levelScale);
        this.moveSpeed = 62;
        this.maxToughness = 0;
        scale = 2.15;
        this.hurtWidth = 38;
        this.hurtHeight = 76;
        this.shadowRadiusX = 20;
        this.shadowRadiusY = 6;
        break;

      default:
        this.displayName = '永冬灾影';
        this.isBoss = false;
        this.maxHp = Math.round(310 * levelScale);
        this.atk = Math.round(88 * levelScale);
        this.moveSpeed = 76;
        this.maxToughness = 0;
        // 普通小怪：360p 约 78px -> 540px 舞台约 117px (21.7%)
        scale = 2.0;
        this.hurtWidth = 36;
        this.hurtHeight = 78;
        this.shadowRadiusX = 20;
        this.shadowRadiusY = 7;
        break;
    }

    // 全体敌人尺寸统一增大 5%
    const ENEMY_SIZE_MULT = 1.05;
    this.rigScale = scale * ENEMY_SIZE_MULT;
    this.hurtWidth = Math.round(this.hurtWidth * ENEMY_SIZE_MULT);
    this.hurtHeight = Math.round(this.hurtHeight * ENEMY_SIZE_MULT);
    this.shadowRadiusX = Math.round(this.shadowRadiusX * ENEMY_SIZE_MULT);
    this.shadowRadiusY = Math.round(this.shadowRadiusY * ENEMY_SIZE_MULT);
    this.rigGfx.scale.set(this.rigScale);
    this.telegraphGfx.scale.set(this.rigScale);

    this.hp = this.maxHp;
    this.toughness = this.maxToughness;

    this.spriteSkin = hasEnemySprite(type) ? new EnemySprite(type, this.hurtHeight) : null;

    this.drawShadow();
    this.bodyContainer.addChild(this.telegraphGfx);
    this.bodyContainer.addChild(this.rigGfx);
    if (this.spriteSkin) {
      this.bodyContainer.addChild(this.spriteSkin.root);
    }
    this.bodyContainer.addChild(this.hpBarGfx);
    this.redraw();
  }

  public isAlive(): boolean {
    return this.state !== 'DEAD' && this.hp > 0;
  }

  public isCharging(): boolean {
    return this.isBoss && this.state === 'WINDUP';
  }

  public getChargeProgress(): number {
    if (!this.isCharging()) return 0;
    return Math.min(1, this.stateTimer / Math.max(0.2, this.currentWindupDuration));
  }

  public setGroundBounceCallback(cb: (enemy: EnemyEntity) => void): void {
    this.onGroundBounceCb = cb;
  }

  /**
   * 顿帧期间按真实 rawDt 驱动受击者局部高频震颤（卡肉感核心）
   */
  public updateHitShake(rawDt: number): void {
    if (this.hitShakeTimer > 0) {
      this.hitShakeTimer -= rawDt;
      const dir = Math.floor(this.hitShakeTimer * 85) % 2 === 0 ? 1 : -1;
      this.rigGfx.x = dir * this.hitShakeAmp;
    } else if (this.rigGfx.x !== 0) {
      this.rigGfx.x = 0;
    }
  }

  public applyStatus(kind: 'frozen' | 'slow' | 'weaken', duration: number): void {
    if (!this.isAlive() || this.isStationary) return;
    if (kind === 'frozen') {
      const d = this.isBoss ? duration * 0.45 : duration;
      this.frozenTimer = Math.max(this.frozenTimer, d);
    } else if (kind === 'slow') {
      this.slowTimer = Math.max(this.slowTimer, duration);
    } else if (kind === 'weaken') {
      this.weakenTimer = Math.max(this.weakenTimer, duration);
    }
  }

  public applyDamage(
    rawDamage: number,
    toughnessDmg: number,
    knockbackX: number,
    launchZ: number,
    options?: {
      fromFront?: boolean;
      isHeavy?: boolean;
      poiseWeight?: number;
      comboCount?: number;
      causesGroundBounce?: boolean;
      shakeAmp?: number;
    }
  ): DamageResult {
    if (!this.isAlive()) {
      return {
        actualDamage: 0,
        triggeredWeak: false,
        staggered: false,
        interrupted: false,
        killed: false,
        blockedFront: false,
      };
    }

    const wasAttacking = this.state === 'WINDUP' || this.state === 'ATTACK';

    // 银鬃近卫正面持盾格挡（非重击/战技时减伤 75%）
    let blockedFront = false;
    let dmg = rawDamage;
    if (
      this.type === 'silvermane_guard' &&
      options?.fromFront &&
      !options?.isHeavy &&
      this.frozenTimer <= 0 &&
      this.state !== 'HURT'
    ) {
      dmg *= 0.25;
      blockedFront = true;
    }

    if (this.type === 'boss_cocolia' && this.shieldedByPillars) {
      dmg *= 0.5;
    }

    // WEAK 虚弱期间承受 1.5x 易伤
    if (this.state === 'BREAK') {
      dmg *= 1.5;
    }

    const actualDamage = Math.max(1, Math.round(dmg));
    this.hp = Math.max(0, this.hp - actualDamage);
    this.hurtFlashTimer = 0.14;
    this.hitShakeTimer = options?.isHeavy ? 0.16 : 0.1;
    this.hitShakeAmp = options?.shakeAmp ?? (options?.isHeavy ? 4.2 : 2.5);

    let triggeredWeak = false;
    let staggered = false;
    let interrupted = false;

    if (this.hp <= 0) {
      this.state = 'DEAD';
      this.stateTimer = 0;
      if (!this.isStationary) {
        this.vx = knockbackX * 1.3;
        this.vz = Math.max(115, launchZ);
      }
      this.redraw();
      return {
        actualDamage,
        triggeredWeak: false,
        staggered: false,
        interrupted: wasAttacking,
        killed: true,
        blockedFront,
      };
    }

    if (this.type === 'boss_cocolia' && this.bossPhase === 1 && this.hp <= this.maxHp * 0.55) {
      this.bossPhase = 2;
      this.specialCooldown = 2.0;
    }

    // 1. 精力条（韧性条）耗尽 或 单次高连段（>= 12 HITS）压制进入 WEAK 虚弱状态
    const highComboWeak =
      this.maxToughness > 0 &&
      this.state !== 'BREAK' &&
      (options?.comboCount ?? 0) >= 12 &&
      this.toughness <= this.maxToughness * 0.65;

    if (this.maxToughness > 0 && this.state !== 'BREAK') {
      this.toughness = Math.max(0, this.toughness - toughnessDmg);
      if (this.toughness <= 0 || highComboWeak) {
        this.toughness = 0;
        this.state = 'BREAK';
        this.stateTimer = 0;
        this.chargeLabel = '';
        this.poiseHits = 0;
        this.vx = this.isStationary ? 0 : knockbackX * 0.65;
        triggeredWeak = true;
        interrupted = wasAttacking;
      }
    }

    // 2. 霸体大怪连续攻击压制强行打断（Poise Stagger）
    const hasSuperArmor =
      this.isStationary ||
      blockedFront ||
      (this.maxToughness > 0 && this.toughness > 0 && this.state !== 'BREAK');

    if (hasSuperArmor && !this.isStationary && !blockedFront && !triggeredWeak) {
      this.poiseHits += options?.poiseWeight ?? 1;
      this.poiseResetTimer = 2.0;
      if (this.poiseHits >= 5) {
        this.poiseHits = 0;
        this.state = 'STAGGER';
        this.stateTimer = 0;
        this.chargeLabel = '';
        this.vx = knockbackX * 0.7;
        staggered = true;
        interrupted = wasAttacking;
      }
    }

    // 3. 普通小怪 或 WEAK 虚弱状态下的大怪：直接受击硬直、打断出招并可被挑空追击
    if (!hasSuperArmor && !triggeredWeak && !staggered) {
      if (wasAttacking) {
        interrupted = true;
      }
      if (this.state !== 'BREAK') {
        this.state = 'HURT';
        this.stateTimer = 0;
      }
      this.vx = knockbackX;
      if (launchZ > 0) {
        // WEAK 期间 Boss 也可被短暂挑起连段
        const zMult = this.isBoss ? 0.55 : 1;
        this.vz = Math.max(this.vz, launchZ * zMult);
        this.worldZ = Math.max(this.worldZ, 1);
        if (options?.causesGroundBounce || launchZ >= 200) {
          this.pendingGroundBounce = true;
        }
      }
    }

    this.redraw();
    return { actualDamage, triggeredWeak, staggered, interrupted, killed: false, blockedFront };
  }

  protected override onLand(): void {
    // 高空重摔或被下砸砸落时触发一次 Ground Bounce 触地弹跳！
    if (this.pendingGroundBounce && this.isAlive() && !this.isFlying && !this.isStationary) {
      this.pendingGroundBounce = false;
      this.vz = 132;
      this.worldZ = 2;
      this.vx *= 0.55;
      this.onGroundBounceCb?.(this);
    }
  }

  public update(
    dt: number,
    playerX: number,
    playerY: number,
    minX: number,
    maxX: number,
    onAttack: (ev: EnemyAttackEvent) => void
  ): void {
    this.lastDt = dt;
    this.animTime += dt;
    if (this.hurtFlashTimer > 0) this.hurtFlashTimer -= dt;
    if (this.slowTimer > 0) this.slowTimer -= dt;
    if (this.weakenTimer > 0) this.weakenTimer -= dt;
    if (this.poiseResetTimer > 0) {
      this.poiseResetTimer -= dt;
      if (this.poiseResetTimer <= 0) this.poiseHits = 0;
    }

    this.stateTimer += dt;

    if (this.state === 'DEAD') {
      if (!this.isStationary) {
        this.worldX += this.vx * dt;
        this.vx *= 0.9;
        this.applyGravity(dt);
      }
      this.bodyContainer.alpha = Math.max(0, 1 - this.stateTimer / 0.45);
      this.redraw();
      return;
    }

    if (this.frozenTimer > 0) {
      this.frozenTimer -= dt;
      this.vx = 0;
      this.vy = 0;
      this.redraw();
      return;
    }

    if (this.isStationary) {
      this.redraw();
      return;
    }

    const speedFactor = this.slowTimer > 0 ? 0.55 : 1;
    const effectiveAtk = Math.round(this.atk * (this.weakenTimer > 0 ? 0.7 : 1));
    if (this.attackCooldown > 0) this.attackCooldown -= dt * speedFactor;
    if (this.specialCooldown > 0) this.specialCooldown -= dt;

    if (this.type === 'silvermane_lieutenant' && this.lieutenantSummonThresholds.length > 0) {
      const ratio = this.hp / this.maxHp;
      if (ratio <= this.lieutenantSummonThresholds[0]) {
        this.lieutenantSummonThresholds.shift();
        onAttack({ enemy: this, kind: 'summon_guards', damage: 0, rangeX: 0 });
      }
    }

    // 自爆机器人：低血量时自爆
    if (this.type === 'exploder_bot' && this.hp / this.maxHp <= 0.3 && this.state !== 'WINDUP' && this.state !== 'ATTACK') {
      this.startWindup('melee', 0.8, '⚠ 自爆机器人即将爆炸！');
    }

    // 治疗者：定期治疗周围敌人
    if (this.type === 'healer' && this.specialCooldown <= 0 && this.state === 'IDLE') {
      this.specialCooldown = 5.0;
      onAttack({ enemy: this, kind: 'heal_allies', damage: 0, rangeX: 150 });
    }

    if (
      this.type === 'boss_cocolia' &&
      !this.cocoliaSummonedPillars &&
      this.specialCooldown <= 0
    ) {
      this.cocoliaSummonedPillars = true;
      this.specialCooldown = 11;
      onAttack({ enemy: this, kind: 'summon_pillars', damage: 0, rangeX: 0 });
    }

    const dx = playerX - this.worldX;
    const dy = playerY - this.worldY;
    const absDx = Math.abs(dx);
    const absDy = Math.abs(dy);

    switch (this.state) {
      case 'BREAK':
        this.vx *= 0.85;
        this.vy = 0;
        // 3.5 秒 WEAK 虚弱瘫痪后恢复精力条
        if (this.stateTimer >= 3.5 && this.isGrounded()) {
          this.toughness = this.maxToughness;
          this.state = 'IDLE';
          this.stateTimer = 0;
          this.attackCooldown = 0.8;
        }
        break;

      case 'STAGGER':
        this.vx *= 0.84;
        this.vy = 0;
        if (this.stateTimer >= 0.55) {
          this.vx = 0;
          this.state = 'IDLE';
          this.stateTimer = 0;
          this.attackCooldown = 0.7;
        }
        break;

      case 'HURT':
        this.vx *= 0.86;
        this.vy = 0;
        if (this.stateTimer >= 0.34 && (this.isGrounded() || this.isFlying)) {
          this.vx = 0;
          this.state = 'IDLE';
          this.stateTimer = 0;
        }
        break;

      case 'IDLE':
      case 'CHASE': {
        this.facing = dx >= 0 ? 1 : -1;

        if (this.type === 'boss_svarog' && this.specialCooldown <= 0) {
          this.specialCooldown = 16;
          this.startWindup('summon_hand', 1.1, '⚠ 史瓦罗发射辅助机械臂！');
          break;
        }
        if (
          this.type === 'boss_cocolia' &&
          this.bossPhase === 2 &&
          this.specialCooldown <= 0
        ) {
          this.specialCooldown = 13.5;
          this.startWindup('genesis_blast', 3.4, '⚠ 创世绝响蓄力中！全速削韧打断！');
          break;
        }

        const desiredRangeX =
          this.type === 'frostspawn' || this.type === 'automaton_beetle'
            ? 145
            : this.type === 'boss_svarog' || this.type === 'boss_cocolia'
              ? 135
              : this.type === 'elite_frostspawn'
                ? 115
                : this.type === 'silvermane_lieutenant'
                  ? 65
                  : this.type === 'sniper'
                    ? 200 // 狙击手保持距离
                    : this.type === 'shield_guardian'
                      ? 40 // 护盾卫士贴近
                      : this.type === 'healer'
                        ? 120 // 治疗者中距离
                        : 46;

        const isRangedEnemy =
          this.type === 'frostspawn' || this.type === 'automaton_beetle' || this.type === 'sniper';
        const inRange = isRangedEnemy
          ? absDx <= 205 && absDx >= 70 && absDy <= 20
          : absDx <= desiredRangeX + 14 && absDy <= 18;

        if (inRange && this.attackCooldown <= 0) {
          this.chooseStandardAttack();
        } else {
          this.state = 'CHASE';
          let moveDirX = 0;
          if (isRangedEnemy && absDx < 70) {
            moveDirX = -Math.sign(dx || 1);
          } else if (this.type === 'sniper' && absDx < 150) {
            // 狙击手保持更远距离
            moveDirX = -Math.sign(dx || 1);
          } else if (absDx > desiredRangeX) {
            moveDirX = Math.sign(dx);
          }
          const moveDirY = absDy > 8 ? Math.sign(dy) : 0;
          this.vx = moveDirX * this.moveSpeed * speedFactor * MOVE_SPEED_MULTIPLIER;
          // 纵深 Y 轴追击速度严格按 0.45 透视比例
          this.vy = moveDirY * this.moveSpeed * WALK_Y_SPEED_RATIO * speedFactor * MOVE_SPEED_MULTIPLIER;
        }
        break;
      }

      case 'WINDUP': {
        this.vx = 0;
        this.vy = 0;
        if (this.stateTimer >= this.currentWindupDuration) {
          this.state = 'ATTACK';
          this.stateTimer = 0;
          this.attackTriggered = false;
        }
        break;
      }

      case 'ATTACK': {
        if (!this.attackTriggered && this.stateTimer >= 0.06) {
          this.attackTriggered = true;
          const rangeX =
            this.pendingBossSkill === 'beam'
              ? 250
              : this.pendingBossSkill === 'melee'
                ? this.type === 'silvermane_lieutenant' || this.type === 'automaton_grizzly'
                  ? 76
                  : 54
                : 320;
          onAttack({
            enemy: this,
            kind: this.pendingBossSkill,
            damage:
              this.pendingBossSkill === 'genesis_blast'
                ? Math.round(effectiveAtk * 2.1)
                : effectiveAtk,
            rangeX,
          });
        }
        const attackDur = this.isBoss ? 0.52 : 0.34;
        if (this.stateTimer >= attackDur) {
          this.state = 'IDLE';
          this.stateTimer = 0;
          this.chargeLabel = '';
          this.attackCooldown = this.isBoss ? 1.45 : this.type === 'automaton_hound' ? 0.85 : 1.15;
        }
        break;
      }
    }

    this.worldX += this.vx * dt;
    this.worldY += this.vy * dt;
    if (this.isFlying) {
      this.worldZ = 40 + Math.sin(this.animTime * 5) * 4;
    } else {
      this.applyGravity(dt);
    }

    this.worldY = Math.max(WALK_MIN_Y, Math.min(WALK_MAX_Y, this.worldY));
    this.worldX = Math.max(minX + 18, Math.min(maxX - 18, this.worldX));

    this.redraw();
  }

  public isReadyToRemove(): boolean {
    return this.state === 'DEAD' && this.stateTimer >= 0.48;
  }

  private startWindup(skill: EnemyAttackEvent['kind'], duration: number, label = ''): void {
    this.state = 'WINDUP';
    this.stateTimer = 0;
    this.attackTriggered = false;
    this.pendingBossSkill = skill;
    this.currentWindupDuration = duration;
    this.chargeLabel = label;
    this.vx = 0;
    this.vy = 0;
  }

  private chooseStandardAttack(): void {
    if (this.type === 'frostspawn' || this.type === 'automaton_beetle') {
      this.startWindup('projectile', 0.55);
    } else if (this.type === 'elite_frostspawn') {
      this.startWindup('beam', 1.35, '⚠ 寒冰吐息蓄力中！跳跃躲避或削韧打断');
    } else if (this.type === 'boss_svarog') {
      if (Math.random() < 0.52) {
        this.startWindup('missile_barrage', 1.25, '⚠ 史瓦罗红圈导弹齐射预警！');
      } else {
        this.startWindup('beam', 1.15, '⚠ 史瓦罗激光扫射！');
      }
    } else if (this.type === 'boss_cocolia') {
      if (Math.random() < 0.5) {
        this.startWindup('missile_barrage', 1.15, '⚠ 冰矛轰炸预警！');
      } else {
        this.startWindup('beam', 1.1, '⚠ 凛冬寒流直刺！');
      }
    } else if (this.type === 'silvermane_lieutenant') {
      this.startWindup('melee', 0.72, '⚠ 扇形穿刺枪阵！');
    } else if (this.type === 'exploder_bot') {
      // 自爆机器人：接近后自爆
      this.startWindup('melee', 0.3, '⚠ 自爆倒计时！');
    } else if (this.type === 'sniper') {
      // 狙击手：远程瞄准射击
      this.startWindup('projectile', 0.8, '⚠ 狙击瞄准中！');
    } else if (this.type === 'shield_guardian') {
      // 护盾卫士：盾击
      this.startWindup('melee', 0.6, '⚠ 盾击！');
    } else if (this.type === 'healer') {
      // 治疗者：无攻击，只逃跑
      this.startWindup('melee', 0.5);
    } else {
      this.startWindup('melee', this.type === 'automaton_grizzly' ? 0.85 : 0.45);
    }
  }

  private redraw(): void {
    const g = this.rigGfx;
    g.clear();
    this.hpBarGfx.clear();
    this.telegraphGfx.clear();

    // 高反差纯白受击闪白（持续 85ms 满白）
    const flash = this.hurtFlashTimer > 0.055;
    const frozen = this.frozenTimer > 0;
    const isWeak = this.state === 'BREAK';
    const bob =
      this.isStationary || isWeak ? (isWeak ? 3 : 0) : Math.round(Math.sin(this.animTime * 6) * 2);

    if (this.state === 'WINDUP') {
      const pulse = 0.45 + 0.45 * Math.sin(this.animTime * 28);
      if (this.pendingBossSkill === 'beam') {
        this.telegraphGfx
          .rect(18, -28, 220, 14)
          .fill({ color: PALETTE.danger, alpha: 0.25 + pulse * 0.25 });
        this.telegraphGfx.rect(18, -22, 220, 2).fill({ color: 0xffffff, alpha: 0.75 });
      } else if (this.pendingBossSkill === 'genesis_blast') {
        const r = 24 + (1 - this.getChargeProgress()) * 42;
        this.telegraphGfx
          .circle(0, -32, r)
          .stroke({ color: PALETTE.danger, width: 3, alpha: 0.9 });
        this.telegraphGfx
          .circle(0, -32, 22)
          .fill({ color: PALETTE.danger, alpha: 0.22 + pulse * 0.25 });
      } else {
        this.telegraphGfx
          .circle(0, -24, this.isBoss ? 24 : 16)
          .stroke({ color: PALETTE.danger, width: 2, alpha: pulse });
      }
    }

    if (
      this.state === 'ATTACK' &&
      this.pendingBossSkill === 'beam' &&
      this.stateTimer < 0.38
    ) {
      const beamColor = this.type === 'boss_svarog' ? 0xf59e0b : 0x7dd3fc;
      this.telegraphGfx.rect(18, -32, 230, 20).fill({ color: beamColor, alpha: 0.85 });
      this.telegraphGfx.rect(18, -26, 230, 8).fill({ color: 0xffffff, alpha: 0.95 });
    }

    // WEAK 虚弱瘫痪金色眩晕星环
    if (isWeak) {
      const orbitX = Math.cos(this.animTime * 9) * 14;
      this.telegraphGfx
        .ellipse(0, -54, 18, 5)
        .stroke({ color: 0xf2d18b, width: 1.5, alpha: 0.85 });
      this.telegraphGfx.circle(orbitX, -54, 3).fill(0xf2d18b);
    }

    const useSprite = Boolean(this.spriteSkin && this.spriteSkin.isReady());
    if (useSprite && this.spriteSkin) {
      this.rigGfx.visible = false;
      const attackDur = this.isBoss ? 0.52 : 0.34;
      this.spriteSkin.sync(this.state, this.lastDt, {
        windupProgress:
          this.state === 'WINDUP'
            ? Math.min(1, this.stateTimer / Math.max(0.15, this.currentWindupDuration))
            : 0,
        attackProgress:
          this.state === 'ATTACK' ? Math.min(1, this.stateTimer / Math.max(0.1, attackDur)) : 0,
        flash,
        frozen,
        isWeak,
        isEliteVariant: this.type === 'elite_frostspawn' || this.type === 'silvermane_lieutenant',
      });
      if (this.type === 'boss_cocolia' && this.shieldedByPillars) {
        this.telegraphGfx.circle(0, -30, 28).stroke({ color: 0x7dd3fc, width: 2, alpha: 0.75 });
      }
      if (frozen) {
        const localW = this.hurtWidth / this.rigScale;
        const localH = this.hurtHeight / this.rigScale;
        this.telegraphGfx
          .rect(-localW * 0.6, -localH - 2, localW * 1.2, localH + 2)
          .fill({ color: 0x7dd3fc, alpha: 0.34 })
          .stroke({ color: 0xe0f2fe, width: 1.5 });
      }
    } else {
      this.rigGfx.visible = true;
      if (this.type === 'boss_svarog') {
      const body = flash ? 0xffffff : isWeak ? 0x64748b : 0x2f3542;
      const coat = flash ? 0xffffff : 0x4b5563;
      g.rect(-18, -58 + bob, 36, 40).fill(body);
      g.rect(-24, -56 + bob, 10, 28).fill(coat);
      g.rect(14, -56 + bob, 10, 28).fill(coat);
      g.rect(-12, -18, 9, 18).fill(0x1f242d);
      g.rect(3, -18, 9, 18).fill(0x1f242d);
      g.rect(-8, -50 + bob, 18, 8).fill(0x111827);
      g.rect(0, -48 + bob, 6, 4).fill(0xff3b3b);
      g.rect(-14, -36 + bob, 28, 4).fill(PALETTE.gold);
    } else if (this.type === 'svarog_hand') {
      g.rect(-12, -32, 24, 24).fill(flash ? 0xffffff : 0x475569);
      g.rect(-15, -24, 6, 16).fill(PALETTE.danger);
      g.rect(9, -24, 6, 16).fill(PALETTE.danger);
      g.rect(-6, -26, 12, 6).fill(0xf59e0b);
    } else if (this.type === 'boss_cocolia') {
      const dress = flash ? 0xffffff : this.bossPhase === 2 ? 0x3b2a54 : 0x243b55;
      const glow = this.bossPhase === 2 ? 0xf59e0b : 0x7dd3fc;
      g.poly([0, -56 + bob, 16, -8, -16, -8]).fill(dress);
      g.poly([-24, -46 + bob, -10, -34 + bob, -18, -18 + bob]).fill(glow);
      g.poly([24, -46 + bob, 10, -34 + bob, 18, -18 + bob]).fill(glow);
      g.rect(-6, -54 + bob, 12, 10).fill(0xf1dec9);
      g.rect(-8, -58 + bob, 16, 5).fill(0xdbeafe);
      g.rect(-3, -40 + bob, 6, 16).fill(PALETTE.goldBright);
      if (this.shieldedByPillars) {
        g.circle(0, -30, 28).stroke({ color: 0x7dd3fc, width: 2, alpha: 0.75 });
      }
    } else if (this.type === 'ice_pillar') {
      g.poly([0, -60, 14, -42, 12, 0, -12, 0, -14, -42]).fill(flash ? 0xffffff : 0x38bdf8);
      g.poly([0, -54, 7, -38, 6, -4, -6, -4, -7, -38]).fill(0xe0f2fe);
    } else if (this.type === 'silvermane_guard' || this.type === 'silvermane_lieutenant') {
      const s = this.type === 'silvermane_lieutenant' ? 1.2 : 1;
      const armor = flash ? 0xffffff : this.type === 'silvermane_lieutenant' ? 0x1e3a5f : 0x2d4361;
      g.rect(-8 * s, -34 * s + bob, 16 * s, 24 * s).fill(armor);
      g.rect(-6 * s, -42 * s + bob, 12 * s, 9 * s).fill(0x94a3b8);
      g.rect(-5 * s, -10 * s, 4 * s, 10 * s).fill(0x1b2029);
      g.rect(1 * s, -10 * s, 4 * s, 10 * s).fill(0x1b2029);
      g.rect(7 * s, -30 * s + bob, 5 * s, 22 * s).fill(PALETTE.gold);
      g.rect(9 * s, -26 * s + bob, 2 * s, 14 * s).fill(0x48b8b0);
    } else if (this.type === 'automaton_hound') {
      g.rect(-14, -20 + bob, 28, 12).fill(flash ? 0xffffff : 0x475569);
      g.rect(8, -24 + bob, 10, 8).fill(0x334155);
      g.rect(13, -22 + bob, 4, 3).fill(PALETTE.danger);
      g.rect(-12, -8, 4, 8).fill(0x1e293b);
      g.rect(8, -8, 4, 8).fill(0x1e293b);
    } else if (this.type === 'automaton_beetle') {
      g.circle(0, -14, 11).fill(flash ? 0xffffff : 0x3b4d6b);
      g.rect(-14, -18, 28, 4).fill(PALETTE.gold);
      g.rect(3, -16, 6, 4).fill(0x48e5c2);
    } else if (this.type === 'automaton_grizzly') {
      g.rect(-16, -46 + bob, 32, 34).fill(flash ? 0xffffff : isWeak ? 0x64748b : 0x4b5563);
      g.rect(-14, -42 + bob, 28, 6).fill(PALETTE.gold);
      g.rect(2, -34 + bob, 8, 5).fill(PALETTE.danger);
      g.rect(-12, -12, 9, 12).fill(0x1f2937);
      g.rect(3, -12, 9, 12).fill(0x1f2937);
    } else if (this.type === 'elite_frostspawn') {
      const bodyColor = flash ? 0xffffff : isWeak ? 0x64748b : 0x2a668a;
      const coreColor = flash ? 0xffffff : this.state === 'WINDUP' ? PALETTE.danger : 0x9ce3f5;
      g.poly([0, -56 + bob, 20, -34 + bob, 14, -4, -14, -4, -20, -34 + bob]).fill(bodyColor);
      g.poly([0, -48 + bob, 10, -30 + bob, 0, -14, -10, -30 + bob]).fill(coreColor);
      g.poly([-26, -38 - bob, -18, -50 - bob, -14, -32 - bob]).fill(0x7dd3fc);
      g.poly([26, -38 - bob, 18, -50 - bob, 14, -32 - bob]).fill(0x7dd3fc);
      g.rect(4, -34 + bob, 8, 5).fill(this.state === 'WINDUP' ? 0xff4d4d : 0xf2d18b);
    } else if (this.type === 'frostspawn') {
      const bodyColor = flash ? 0xffffff : 0x4b8eb2;
      g.poly([0, -34 + bob, 11, -20 + bob, 0, -6 + bob, -11, -20 + bob]).fill(bodyColor);
      g.rect(-4, -24 + bob, 8, 6).fill(flash ? 0xffffff : 0xcffafe);
      g.rect(2, -23 + bob, 4, 3).fill(this.state === 'WINDUP' ? PALETTE.danger : 0x164e63);
    } else if (this.type === 'exploder_bot') {
      // 自爆机器人：圆形身体 + 红色核心
      const bodyColor = flash ? 0xffffff : 0x7f1d1d;
      const coreColor = this.state === 'WINDUP' ? 0xff0000 : 0xdc2626;
      g.circle(0, -20 + bob, 14).fill(bodyColor);
      g.circle(0, -20 + bob, 8).fill(coreColor);
      g.rect(-10, -8, 4, 8).fill(0x1f2937);
      g.rect(6, -8, 4, 8).fill(0x1f2937);
      // 自爆倒计时闪烁
      if (this.state === 'WINDUP') {
        const pulse = 0.5 + 0.5 * Math.sin(this.animTime * 30);
        g.circle(0, -20 + bob, 18).stroke({ color: 0xff0000, width: 2, alpha: pulse });
      }
    } else if (this.type === 'sniper') {
      // 狙击手：瘦长身体 + 狙击枪
      const bodyColor = flash ? 0xffffff : 0x1e3a5f;
      g.rect(-6, -36 + bob, 12, 28).fill(bodyColor);
      g.rect(-4, -44 + bob, 8, 8).fill(0x94a3b8);
      g.rect(6, -32 + bob, 16, 4).fill(0x475569); // 枪管
      g.rect(-4, -8, 4, 8).fill(0x1f2937);
      g.rect(0, -8, 4, 8).fill(0x1f2937);
      // 瞄准红线
      if (this.state === 'WINDUP') {
        this.telegraphGfx.rect(10, -30 + bob, 200, 2).fill({ color: 0xff0000, alpha: 0.6 });
      }
    } else if (this.type === 'shield_guardian') {
      // 护盾卫士：宽厚身体 + 大盾
      const bodyColor = flash ? 0xffffff : 0x2d4361;
      const shieldColor = flash ? 0xffffff : 0x4b5563;
      g.rect(-10, -40 + bob, 20, 32).fill(bodyColor);
      g.rect(-8, -48 + bob, 16, 8).fill(0x94a3b8);
      g.rect(10, -38 + bob, 8, 28).fill(shieldColor); // 盾牌
      g.rect(-8, -8, 6, 8).fill(0x1f2937);
      g.rect(2, -8, 6, 8).fill(0x1f2937);
      // 盾击预警
      if (this.state === 'WINDUP') {
        this.telegraphGfx.rect(14, -36 + bob, 60, 24).fill({ color: PALETTE.danger, alpha: 0.3 });
      }
    } else if (this.type === 'healer') {
      // 治疗者：长袍 + 治疗光环
      const bodyColor = flash ? 0xffffff : 0x166534;
      g.poly([0, -40 + bob, 12, -8, -12, -8]).fill(bodyColor);
      g.rect(-4, -48 + bob, 8, 8).fill(0xf1dec9);
      g.rect(-2, -44 + bob, 4, 4).fill(0x22c55e);
      // 治疗光环
      const healPulse = 0.3 + 0.3 * Math.sin(this.animTime * 4);
      g.circle(0, -24 + bob, 20).stroke({ color: 0x22c55e, width: 1.5, alpha: healPulse });
    } else {
      const bodyColor = flash ? 0xffffff : 0x2d3748;
      const accent = flash ? 0xffffff : 0x63b3ed;
      g.rect(-8, -30 + bob, 16, 20).fill(bodyColor);
      g.rect(-6, -39 + bob, 12, 9).fill(0x1a202c);
      g.rect(1, -36 + bob, 4, 2).fill(this.state === 'WINDUP' ? PALETTE.danger : accent);
      g.rect(-6, -10, 4, 10).fill(0x1a202c);
      g.rect(2, -10, 4, 10).fill(0x1a202c);
      const armX = this.state === 'ATTACK' ? 12 : 6;
      g.rect(armX, -24 + bob, 10, 4).fill(accent);
    }

    if (frozen) {
      const localW = this.hurtWidth / this.rigScale;
      const localH = this.hurtHeight / this.rigScale;
      g.rect(-localW * 0.6, -localH - 2, localW * 1.2, localH + 2)
        .fill({ color: 0x7dd3fc, alpha: 0.42 })
        .stroke({ color: 0xe0f2fe, width: 1.5 });
    }
    }

    if (!this.isBoss && this.isAlive()) {
      const barW = this.type === 'ice_pillar' || this.type === 'svarog_hand' ? 42 : 34;
      const ratio = this.hp / this.maxHp;
      this.hpBarGfx.rect(-barW / 2, -this.hurtHeight - 9, barW, 3).fill(0x111827);
      this.hpBarGfx
        .rect(-barW / 2, -this.hurtHeight - 9, Math.round(barW * ratio), 3)
        .fill(this.type === 'ice_pillar' ? 0x38bdf8 : PALETTE.danger);
      if (this.maxToughness > 0) {
        this.hpBarGfx.rect(-barW / 2, -this.hurtHeight - 5, barW, 2).fill(0x111827);
        this.hpBarGfx
          .rect(
            -barW / 2,
            -this.hurtHeight - 5,
            Math.round(barW * (this.toughness / this.maxToughness)),
            2
          )
          .fill(isWeak ? 0xf2d18b : 0xf8fafc);
      }
    }
  }
}

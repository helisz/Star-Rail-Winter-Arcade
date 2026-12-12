import { Container, Graphics, Text, TextStyle } from 'pixi.js';
import { ObjectPool } from './ObjectPool';

type VfxKind =
  | 'slash'
  | 'spark'
  | 'parry_ring'
  | 'break_burst'
  | 'afterimage'
  | 'ground_wave'
  | 'beam'
  | 'rain'
  | 'particle';

interface ActiveVfx {
  gfx: Graphics;
  kind: VfxKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  color: number;
  facing: number;
  age: number;
  duration: number;
  scaleStart: number;
  scaleEnd: number;
}

interface ActiveFloatingText {
  text: Text;
  x: number;
  y: number;
  vy: number;
  age: number;
  duration: number;
}

/**
 * 纯程序化多层像素打击特效与世界空间伤害飘字管理器：
 * 全部基于 ObjectPool 复用，零 GC，不依赖外部 PixelFX 序列帧即可呈现强烈街机打击感。
 */
export class VfxManager {
  public readonly container = new Container();

  private gfxPool: ObjectPool<Graphics>;
  private textPool: ObjectPool<Text>;
  private activeVfx: ActiveVfx[] = [];
  private activeTexts: ActiveFloatingText[] = [];

  constructor() {
    this.container.zIndex = 9999;

    this.gfxPool = new ObjectPool<Graphics>(
      () => {
        const g = new Graphics();
        g.visible = false;
        this.container.addChild(g);
        return g;
      },
      96,
      (g) => {
        g.clear();
        g.visible = false;
        g.alpha = 1;
        g.scale.set(1);
        g.rotation = 0;
        g.blendMode = 'normal';
      }
    );

    this.textPool = new ObjectPool<Text>(
      () => {
        const t = new Text({
          text: '',
          style: new TextStyle({
            fontFamily: 'monospace',
            fontSize: 12,
            fontWeight: 'bold',
            fill: '#ffffff',
            stroke: { color: '#101318', width: 3 },
          }),
        });
        t.anchor.set(0.5);
        t.visible = false;
        this.container.addChild(t);
        return t;
      },
      32,
      (t) => {
        t.visible = false;
        t.alpha = 1;
        t.scale.set(1);
      }
    );
  }

  public spawnSlash(
    x: number,
    y: number,
    facing: number,
    color: number,
    big = false,
    tilt = 0
  ): void {
    const gfx = this.gfxPool.acquire();
    gfx.clear();
    gfx.blendMode = 'add';
    const r = big ? 44 : 28;
    gfx
      .poly([
        -4, -r * 0.85,
        r * 0.72, -r * 0.5,
        r * 1.18, 0,
        r * 0.72, r * 0.5,
        -4, r * 0.85,
        r * 0.42, 0,
      ])
      .fill({ color, alpha: 0.92 });
    gfx
      .poly([
        r * 0.18, -r * 0.52,
        r * 0.92, 0,
        r * 0.18, r * 0.52,
        r * 0.56, 0,
      ])
      .fill({ color: 0xffffff, alpha: 0.9 });

    gfx.visible = true;
    gfx.position.set(Math.round(x), Math.round(y));
    gfx.scale.set(facing, 1);
    gfx.rotation = tilt * facing;

    this.activeVfx.push({
      gfx,
      kind: 'slash',
      x,
      y,
      vx: facing * 42,
      vy: 0,
      gravity: 0,
      color,
      facing,
      age: 0,
      duration: big ? 0.2 : 0.13,
      scaleStart: 0.85,
      scaleEnd: big ? 1.38 : 1.18,
    });
  }

  /** 上+普攻挑空斩专属上扬月牙弧光 */
  public spawnLauncherArc(x: number, y: number, facing: number, color: number): void {
    const gfx = this.gfxPool.acquire();
    gfx.clear();
    gfx.blendMode = 'add';
    gfx
      .poly([
        -10, 20,
        14, 16,
        36, -6,
        24, -44,
        4, -52,
        18, -14,
        2, 6,
      ])
      .fill({ color, alpha: 0.92 });
    gfx
      .poly([
        0, 14,
        24, -4,
        18, -36,
        12, -10,
      ])
      .fill({ color: 0xffffff, alpha: 0.95 });

    gfx.visible = true;
    gfx.position.set(Math.round(x), Math.round(y));
    gfx.scale.set(facing, 1);

    this.activeVfx.push({
      gfx,
      kind: 'slash',
      x,
      y,
      vx: facing * 24,
      vy: -65,
      gravity: 0,
      color,
      facing,
      age: 0,
      duration: 0.24,
      scaleStart: 0.8,
      scaleEnd: 1.35,
    });
  }

  /** 三月七 W+J 远程升腾冰棱挑空柱 */
  public spawnIceSpike(x: number, y: number): void {
    const gfx = this.gfxPool.acquire();
    gfx.clear();
    gfx.blendMode = 'add';
    gfx.poly([-16, 0, 0, -76, 16, 0]).fill({ color: 0x38bdf8, alpha: 0.9 });
    gfx.poly([-8, 0, 0, -64, 8, 0]).fill({ color: 0xe0f2fe, alpha: 0.95 });
    gfx.poly([-24, 0, -10, -42, 0, 0]).fill({ color: 0x7dd3fc, alpha: 0.8 });
    gfx.poly([24, 0, 10, -42, 0, 0]).fill({ color: 0x7dd3fc, alpha: 0.8 });

    gfx.visible = true;
    gfx.position.set(Math.round(x), Math.round(y));

    this.activeVfx.push({
      gfx,
      kind: 'slash',
      x,
      y,
      vx: 0,
      vy: -12,
      gravity: 0,
      color: 0x7dd3fc,
      facing: 1,
      age: 0,
      duration: 0.34,
      scaleStart: 0.65,
      scaleEnd: 1.15,
    });
    this.spawnHitParticles(x, y - 24, 0x7dd3fc, 8, true);
  }

  /** 物理抛物线火花/雪尘飞溅粒子 */
  public spawnHitParticles(
    x: number,
    y: number,
    color: number,
    count = 8,
    heavy = false
  ): void {
    for (let i = 0; i < count; i += 1) {
      const gfx = this.gfxPool.acquire();
      gfx.clear();
      gfx.blendMode = 'add';
      const sz = heavy ? 3 + Math.floor(Math.random() * 3) : 2 + Math.floor(Math.random() * 2);
      gfx.rect(-sz * 0.5, -sz * 0.5, sz, sz).fill({
        color: i % 3 === 0 ? 0xffffff : color,
        alpha: 0.95,
      });

      const angle = -Math.PI + Math.random() * Math.PI * 1.4;
      const speed = (heavy ? 120 : 85) + Math.random() * (heavy ? 160 : 110);
      gfx.visible = true;
      gfx.position.set(Math.round(x), Math.round(y));

      this.activeVfx.push({
        gfx,
        kind: 'particle',
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 45,
        gravity: 480,
        color,
        facing: 1,
        age: 0,
        duration: 0.24 + Math.random() * 0.2,
        scaleStart: 1.1,
        scaleEnd: 0.25,
      });
    }
  }

  public spawnHitSpark(x: number, y: number, color: number, crit = false): void {
    const gfx = this.gfxPool.acquire();
    gfx.clear();
    gfx.blendMode = 'add';
    const len = crit ? 24 : 15;
    gfx.rect(-len, -2, len * 2, 4).fill({ color, alpha: 0.95 });
    gfx.rect(-2, -len, 4, len * 2).fill({ color, alpha: 0.95 });
    gfx.rect(-6, -6, 12, 12).fill({ color: 0xffffff, alpha: 0.95 });
    gfx.rect(-len + 2, -len + 2, 4, 4).fill({ color, alpha: 0.85 });
    gfx.rect(len - 6, len - 6, 4, 4).fill({ color, alpha: 0.85 });

    gfx.visible = true;
    gfx.position.set(Math.round(x), Math.round(y));

    this.activeVfx.push({
      gfx,
      kind: 'spark',
      x,
      y,
      vx: 0,
      vy: 0,
      gravity: 0,
      color,
      facing: 1,
      age: 0,
      duration: crit ? 0.22 : 0.14,
      scaleStart: 0.75,
      scaleEnd: crit ? 1.75 : 1.35,
    });

    // 每次命中同步喷射物理抛物线火花粒子
    this.spawnHitParticles(x, y, color, crit ? 12 : 7, crit);
  }

  /** 空中下砸落地 / 触地弹跳震地冲击波 + 飞散雪尘 */
  public spawnSlamImpact(x: number, y: number, color: number, radius = 64): void {
    this.spawnGroundWave(x, y, color, radius);
    this.spawnGroundWave(x, y, 0xffffff, radius * 0.55);
    // 向两侧喷射雪尘与碎石粒子
    this.spawnHitParticles(x, y - 4, 0xe6f4ff, 10, true);
    this.spawnHitParticles(x, y - 6, color, 8, true);
  }

  /** 娜塔莎榴弹爆破火球与冲击环 */
  public spawnExplosion(x: number, y: number, color = 0xf59e0b, radius = 48): void {
    const gfx = this.gfxPool.acquire();
    gfx.clear();
    gfx.blendMode = 'add';
    gfx.circle(0, 0, radius * 0.55).fill({ color, alpha: 0.85 });
    gfx.circle(0, 0, radius * 0.3).fill({ color: 0xffffff, alpha: 0.95 });
    gfx.circle(0, 0, radius * 0.75).stroke({ color: 0xf2d18b, width: 3, alpha: 0.9 });
    gfx.visible = true;
    gfx.position.set(Math.round(x), Math.round(y));

    this.activeVfx.push({
      gfx,
      kind: 'break_burst',
      x,
      y,
      vx: 0,
      vy: -8,
      gravity: 0,
      color,
      facing: 1,
      age: 0,
      duration: 0.28,
      scaleStart: 0.5,
      scaleEnd: 1.55,
    });
    this.spawnHitParticles(x, y, color, 11, true);
  }

  public spawnParryRing(x: number, y: number): void {
    const gfx = this.gfxPool.acquire();
    gfx.clear();
    gfx.blendMode = 'add';
    gfx.circle(0, 0, 18).stroke({ color: 0xf2d18b, width: 3 });
    gfx.circle(0, 0, 11).stroke({ color: 0xffffff, width: 2 });
    gfx.visible = true;
    gfx.position.set(Math.round(x), Math.round(y));

    this.activeVfx.push({
      gfx,
      kind: 'parry_ring',
      x,
      y,
      vx: 0,
      vy: 0,
      gravity: 0,
      color: 0xf2d18b,
      facing: 1,
      age: 0,
      duration: 0.26,
      scaleStart: 0.5,
      scaleEnd: 2.5,
    });
    this.spawnHitParticles(x, y, 0xf2d18b, 10, true);
  }

  public spawnBreakBurst(x: number, y: number): void {
    const gfx = this.gfxPool.acquire();
    gfx.clear();
    gfx.blendMode = 'add';
    gfx.circle(0, 0, 24).stroke({ color: 0x48e5c2, width: 4 });
    gfx.rect(-32, -3, 64, 6).fill({ color: 0xf2d18b, alpha: 0.92 });
    gfx.rect(-3, -32, 6, 64).fill({ color: 0xf2d18b, alpha: 0.92 });
    gfx.visible = true;
    gfx.position.set(Math.round(x), Math.round(y));

    this.activeVfx.push({
      gfx,
      kind: 'break_burst',
      x,
      y,
      vx: 0,
      vy: 0,
      gravity: 0,
      color: 0xf2d18b,
      facing: 1,
      age: 0,
      duration: 0.36,
      scaleStart: 0.6,
      scaleEnd: 2.4,
    });
    this.spawnHitParticles(x, y, 0xf2d18b, 14, true);
  }

  public spawnAfterimage(x: number, y: number, facing: number, color: number): void {
    const gfx = this.gfxPool.acquire();
    gfx.clear();
    gfx.blendMode = 'add';
    // 匹配拉远后 22% 舞台高度的冲刺残影
    gfx.rect(-13, -72, 26, 20).fill({ color, alpha: 0.55 });
    gfx.rect(-16, -52, 32, 32).fill({ color, alpha: 0.5 });
    gfx.rect(-13, -20, 10, 20).fill({ color, alpha: 0.45 });
    gfx.rect(3, -20, 10, 20).fill({ color, alpha: 0.45 });
    gfx.visible = true;
    gfx.position.set(Math.round(x), Math.round(y));
    gfx.scale.set(facing, 1);

    this.activeVfx.push({
      gfx,
      kind: 'afterimage',
      x,
      y,
      vx: 0,
      vy: 0,
      gravity: 0,
      color,
      facing,
      age: 0,
      duration: 0.18,
      scaleStart: 1,
      scaleEnd: 1,
    });
  }

  public spawnGroundWave(x: number, y: number, color: number, radius = 48): void {
    const gfx = this.gfxPool.acquire();
    gfx.clear();
    gfx.blendMode = 'add';
    gfx.ellipse(0, 0, radius, radius * 0.34).stroke({ color, width: 3 });
    gfx.ellipse(0, 0, radius * 0.6, radius * 0.2).fill({ color, alpha: 0.26 });
    gfx.visible = true;
    gfx.position.set(Math.round(x), Math.round(y));

    this.activeVfx.push({
      gfx,
      kind: 'ground_wave',
      x,
      y,
      vx: 0,
      vy: 0,
      gravity: 0,
      color,
      facing: 1,
      age: 0,
      duration: 0.34,
      scaleStart: 0.4,
      scaleEnd: 1.55,
    });
  }

  public spawnDragonBeam(x: number, y: number, facing: number): void {
    const gfx = this.gfxPool.acquire();
    gfx.clear();
    gfx.blendMode = 'add';
    gfx.rect(0, -24, 420, 48).fill({ color: 0x2a7b76, alpha: 0.75 });
    gfx.rect(0, -14, 420, 28).fill({ color: 0x48e5c2, alpha: 0.9 });
    gfx.rect(0, -5, 420, 10).fill({ color: 0xffffff, alpha: 0.95 });
    gfx.visible = true;
    gfx.position.set(Math.round(x), Math.round(y));
    gfx.scale.set(facing, 1);

    this.activeVfx.push({
      gfx,
      kind: 'beam',
      x,
      y,
      vx: facing * 60,
      vy: 0,
      gravity: 0,
      color: 0x48e5c2,
      facing,
      age: 0,
      duration: 0.42,
      scaleStart: 1,
      scaleEnd: 1.05,
    });
  }

  public spawnSkyRain(centerX: number, color: number, count = 12): void {
    for (let i = 0; i < count; i += 1) {
      const gfx = this.gfxPool.acquire();
      gfx.clear();
      gfx.blendMode = 'add';
      gfx.rect(-2, -14, 4, 24).fill({ color, alpha: 0.9 });
      gfx.rect(-1, -10, 2, 14).fill({ color: 0xffffff, alpha: 0.9 });
      const rx = centerX + (Math.random() * 440 - 220);
      const ry = 80 + Math.random() * 140;
      gfx.visible = true;
      gfx.position.set(Math.round(rx), Math.round(ry));

      this.activeVfx.push({
        gfx,
        kind: 'rain',
        x: rx,
        y: ry,
        vx: -40,
        vy: 380,
        gravity: 0,
        color,
        facing: 1,
        age: 0,
        duration: 0.45,
        scaleStart: 1,
        scaleEnd: 1,
      });
    }
  }

  public spawnGenesisBlast(centerX: number): void {
    const gfx = this.gfxPool.acquire();
    gfx.clear();
    gfx.blendMode = 'add';
    gfx.rect(-340, -260, 680, 340).fill({ color: 0x38bdf8, alpha: 0.35 });
    gfx.rect(-60, -260, 120, 340).fill({ color: 0xf2d18b, alpha: 0.7 });
    gfx.rect(-24, -260, 48, 340).fill({ color: 0xffffff, alpha: 0.9 });
    gfx.visible = true;
    gfx.position.set(Math.round(centerX), 315);

    this.activeVfx.push({
      gfx,
      kind: 'beam',
      x: centerX,
      y: 315,
      vx: 0,
      vy: 0,
      gravity: 0,
      color: 0x38bdf8,
      facing: 1,
      age: 0,
      duration: 0.55,
      scaleStart: 0.9,
      scaleEnd: 1.2,
    });
  }

  public spawnText(
    x: number,
    y: number,
    content: string,
    color = '#ffffff',
    fontSize = 12
  ): void {
    const t = this.textPool.acquire();
    t.text = content;
    t.style.fill = color;
    t.style.fontSize = fontSize;
    t.visible = true;
    t.position.set(Math.round(x), Math.round(y));

    this.activeTexts.push({
      text: t,
      x,
      y,
      vy: -38,
      age: 0,
      duration: 0.7,
    });
  }

  public update(dt: number): void {
    for (let i = this.activeVfx.length - 1; i >= 0; i -= 1) {
      const item = this.activeVfx[i];
      item.age += dt;
      if (item.age >= item.duration) {
        this.gfxPool.release(item.gfx);
        this.activeVfx.splice(i, 1);
        continue;
      }
      const p = item.age / item.duration;
      if (item.gravity !== 0) {
        item.vy += item.gravity * dt;
        item.vx *= 0.97;
      }
      item.x += item.vx * dt;
      item.y += item.vy * dt;
      const scale = item.scaleStart + (item.scaleEnd - item.scaleStart) * p;
      item.gfx.position.set(Math.round(item.x), Math.round(item.y));
      item.gfx.scale.set(item.facing * scale, scale);
      item.gfx.alpha = 1 - p;
    }

    for (let i = this.activeTexts.length - 1; i >= 0; i -= 1) {
      const item = this.activeTexts[i];
      item.age += dt;
      if (item.age >= item.duration) {
        this.textPool.release(item.text);
        this.activeTexts.splice(i, 1);
        continue;
      }
      const p = item.age / item.duration;
      item.y += item.vy * dt;
      item.vy *= 0.94;
      item.text.position.set(Math.round(item.x), Math.round(item.y));
      item.text.alpha = p < 0.65 ? 1 : 1 - (p - 0.65) / 0.35;
    }
  }

  public clearAll(): void {
    while (this.activeVfx.length > 0) {
      this.gfxPool.release(this.activeVfx.pop()!.gfx);
    }
    while (this.activeTexts.length > 0) {
      this.textPool.release(this.activeTexts.pop()!.text);
    }
  }
}

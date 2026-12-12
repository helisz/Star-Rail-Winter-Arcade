import { Container, Graphics } from 'pixi.js';
import {
  BASE_HEIGHT,
  PALETTE,
  RAILING_Y,
  WALK_MAX_Y,
  WALK_MIN_Y,
  WORLD_HEIGHT,
} from './constants';

interface SnowFlake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
}

/**
 * 雅利洛-VI 赛博像素三段无缝拼接背景（432px 垂直扩展，支持双轴视差滚动）：
 * - 远景雪山、极光星夜与铁卫灯塔（视差 0.22x, 0.35y）
 * - 中景废墟钢构与裂界冰晶（视差 0.58x, 0.68y）
 * - 前景护栏、宽敞雪地路面 (worldY ∈ [248, 376]) 与近景雪坡边缘 (1.0x, 1.0y)
 */
export class BackgroundRenderer {
  public readonly container = new Container();
  private readonly farLayer = new Container();
  private readonly midLayer = new Container();
  private readonly groundLayer = new Container();
  private readonly snowGraphics = new Graphics();

  private readonly worldWidth: number;
  private snowFlakes: SnowFlake[] = [];
  private viewportWidth = 640;

  constructor(worldWidth: number) {
    this.worldWidth = worldWidth;

    this.container.addChild(this.farLayer);
    this.container.addChild(this.midLayer);
    this.container.addChild(this.groundLayer);
    this.container.addChild(this.snowGraphics);

    this.buildFarLayer();
    this.buildMidLayer();
    this.buildGroundLayer();
    this.initSnow();
  }

  public setViewportWidth(width: number): void {
    this.viewportWidth = Math.max(540, width);
  }

  public update(cameraX: number, cameraY: number, dt: number): void {
    // 双轴视差滚动（取整像素防止亚像素抖动）
    this.farLayer.x = Math.round(-cameraX * 0.22);
    this.farLayer.y = Math.round(-cameraY * 0.35);

    this.midLayer.x = Math.round(-cameraX * 0.58);
    this.midLayer.y = Math.round(-cameraY * 0.68);

    this.groundLayer.x = Math.round(-cameraX);
    this.groundLayer.y = Math.round(-cameraY);

    // 飘雪更新
    this.snowGraphics.clear();
    for (let i = 0; i < this.snowFlakes.length; i += 1) {
      const f = this.snowFlakes[i];
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (f.y > BASE_HEIGHT) {
        f.y = -4;
        f.x = Math.random() * (this.viewportWidth + 120);
      }
      if (f.x < -8) {
        f.x = this.viewportWidth + 8;
      }
      this.snowGraphics
        .rect(Math.round(f.x), Math.round(f.y), f.size, f.size)
        .fill({ color: 0xe6f4ff, alpha: f.alpha });
    }
  }

  private buildFarLayer(): void {
    const g = new Graphics();
    const totalW = this.worldWidth + 640;

    // 极夜渐变天空（顶部预留扩展高度，向上滚动时露出更深星空）
    const bands = [
      { y: -36, h: 60, color: 0x0f131b },
      { y: 24, h: 52, color: 0x161c28 },
      { y: 76, h: 52, color: 0x1f2736 },
      { y: 128, h: 56, color: 0x283344 },
      { y: 184, h: 68, color: 0x314052 },
    ];
    for (const b of bands) {
      g.rect(0, b.y, totalW, b.h).fill(b.color);
    }

    // 像素星点
    for (let x = 16; x < totalW; x += 33) {
      const y = -20 + ((x * 23) % 130);
      const size = x % 3 === 0 ? 2 : 1;
      g.rect(x, y, size, size).fill({
        color: x % 5 === 0 ? PALETTE.goldBright : 0xcfe8ff,
        alpha: 0.78,
      });
    }

    // 青玉极光像素带
    for (let x = 0; x < totalW; x += 12) {
      const waveY = 36 + Math.round(Math.sin(x * 0.015) * 16);
      g.rect(x, waveY, 12, 18).fill({ color: PALETTE.jade, alpha: 0.16 });
      g.rect(x, waveY + 5, 12, 6).fill({ color: PALETTE.jadeBright, alpha: 0.14 });
    }

    // 远处永冬雪山剪影
    for (let x = 0; x < totalW; x += 160) {
      g.poly([x, 232, x + 70, 96 + (x % 36), x + 165, 232]).fill(0x232d3b);
      g.poly([x + 70, 96 + (x % 36), x + 96, 138, x + 60, 140]).fill(0x3a4b5e);
    }

    // 远处贝洛伯格铁卫信号塔
    for (let x = 140; x < totalW; x += 340) {
      g.rect(x, 118, 12, 114).fill(0x1f2530);
      g.rect(x - 6, 136, 24, 6).fill(0x2b303a);
      g.rect(x + 4, 112, 4, 6).fill(PALETTE.gold);
      g.rect(x + 2, 124, 8, 3).fill(PALETTE.jadeBright);
    }

    this.farLayer.addChild(g);
  }

  private buildMidLayer(): void {
    const g = new Graphics();
    const totalW = this.worldWidth + 420;

    // 中景雪丘
    g.rect(0, 194, totalW, 60).fill(0x334050);
    for (let x = 0; x < totalW; x += 96) {
      g.rect(x, 188 + ((x / 96) % 2) * 4, 96, 10).fill(0x415266);
    }

    // 赛博工业支柱、旧箱与裂界冰晶
    for (let x = 40; x < totalW; x += 220) {
      g.rect(x, 134, 6, 110).fill(PALETTE.bgPanel);
      g.rect(x - 4, 134, 18, 5).fill(0x3c4452);
      g.rect(x + 8, 139, 8, 3).fill(PALETTE.goldBright);
      g.poly([x + 10, 142, x - 14, 242, x + 38, 242]).fill({ color: PALETTE.gold, alpha: 0.06 });

      const cx = x + 95;
      g.poly([cx, 242, cx + 10, 188, cx + 22, 242]).fill(0x234c5c);
      g.poly([cx + 14, 242, cx + 26, 200, cx + 36, 242]).fill(PALETTE.jade);
      g.rect(cx + 9, 198, 3, 28).fill({ color: PALETTE.iceLight, alpha: 0.55 });

      const bx = x + 148;
      g.rect(bx, 204, 42, 38).fill(0x28303b);
      g.rect(bx + 2, 206, 38, 4).fill(PALETTE.gold);
      g.rect(bx + 6, 218, 30, 3).fill(PALETTE.jade);
    }

    this.midLayer.addChild(g);
  }

  private buildGroundLayer(): void {
    const g = new Graphics();
    const totalW = this.worldWidth + 360;

    // 1. 水平赛博护栏边界（y = 244）
    g.rect(0, RAILING_Y - 14, totalW, 18).fill(0x232833);
    g.rect(0, RAILING_Y - 14, totalW, 3).fill(PALETTE.gold);
    g.rect(0, RAILING_Y - 8, totalW, 2).fill(PALETTE.jadeBright);
    g.rect(0, RAILING_Y, totalW, 4).fill(0x181d25);

    for (let x = 0; x < totalW; x += 64) {
      g.rect(x, RAILING_Y - 18, 6, 22).fill(0x363e4d);
      g.rect(x + 1, RAILING_Y - 17, 4, 3).fill(PALETTE.goldBright);
      g.rect(x + 2, RAILING_Y - 9, 2, 4).fill(PALETTE.jadeBright);
    }

    // 2. 宽敞可行走雪地路面（worldY ∈ [248, 376]）
    const walkH = WALK_MAX_Y - WALK_MIN_Y;
    g.rect(0, WALK_MIN_Y, totalW, walkH).fill(0x526275);
    g.rect(0, WALK_MIN_Y, totalW, 28).fill(0x63768c);
    g.rect(0, WALK_MIN_Y + 28, totalW, 50).fill(0x56687d);
    g.rect(0, WALK_MIN_Y + 78, totalW, walkH - 78).fill(0x47576a);

    // 横向像素砖缝
    for (let y = WALK_MIN_Y + 20; y < WALK_MAX_Y; y += 24) {
      g.rect(0, y, totalW, 2).fill({ color: 0x354252, alpha: 0.55 });
    }

    // 纵向砖缝与积雪斑块
    for (let x = 0; x < totalW; x += 48) {
      g.rect(x, WALK_MIN_Y, 2, walkH).fill({ color: 0x394759, alpha: 0.35 });
      const snowY = WALK_MIN_Y + 10 + ((x * 7) % 90);
      g.rect(x + 8, snowY, 22, 6).fill({ color: PALETTE.snowTop, alpha: 0.25 });
      g.rect(x + 12, snowY + 2, 12, 3).fill({ color: 0xffffff, alpha: 0.2 });
    }

    // 波次区域鎏金警戒线
    for (let seg = 1; seg <= 3; seg += 1) {
      const sx = seg * 640;
      if (sx >= totalW) break;
      g.rect(sx - 4, WALK_MIN_Y, 8, walkH).fill({ color: PALETTE.gold, alpha: 0.28 });
      for (let y = WALK_MIN_Y + 4; y < WALK_MAX_Y - 4; y += 16) {
        g.rect(sx - 2, y, 4, 8).fill({ color: PALETTE.goldBright, alpha: 0.65 });
      }
    }

    // 3. 底部近景雪坡与战壕护边（y = 376 ~ 432，向下滚动时露出清晰空间层次）
    g.rect(0, WALK_MAX_Y, totalW, 3).fill(PALETTE.jade);
    g.rect(0, WALK_MAX_Y + 3, totalW, 10).fill(0x2d3746);
    g.rect(0, WALK_MAX_Y + 13, totalW, WORLD_HEIGHT - WALK_MAX_Y - 13).fill(0x1b212c);

    // 近景低矮界碑与雪堆装饰（增强向下滚动的动态反馈）
    for (let x = 32; x < totalW; x += 128) {
      g.rect(x, WALK_MAX_Y + 8, 28, 12).fill(0x28313f);
      g.rect(x + 2, WALK_MAX_Y + 9, 24, 3).fill(PALETTE.gold);
      g.rect(x + 62, WALK_MAX_Y + 14, 36, 10).fill({ color: PALETTE.snowMid, alpha: 0.28 });
    }

    this.groundLayer.addChild(g);
  }

  private initSnow(): void {
    this.snowFlakes = [];
    for (let i = 0; i < 42; i += 1) {
      this.snowFlakes.push({
        x: Math.random() * 900,
        y: Math.random() * BASE_HEIGHT,
        vx: -18 - Math.random() * 24,
        vy: 22 + Math.random() * 34,
        size: Math.random() > 0.7 ? 2 : 1,
        alpha: 0.35 + Math.random() * 0.45,
      });
    }
  }
}

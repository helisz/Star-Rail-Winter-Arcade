import { Assets, ColorMatrixFilter, Container, Graphics, Sprite, Texture } from 'pixi.js';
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
 * 背景垂直余量（世界像素）。
 *
 * 视差层会随 cameraY 向上位移，最多 -cameraY * parallaxY。
 * cameraY 默认 32，理想情况下只需 32×0.68≈22px；
 * 但 changeStage 会临时把 cameraY 设为 32，且镜头缓动/震动会再抬升十几像素。
 * 实测取 48 时远景仍差 4px 露底，故放到 96 留足安全余量。
 */
const VER_PAD = 96;

/** 单张位图背景层的配置 */
interface ImageLayerSpec {
  /** public 下的资源路径 */
  url: string;
  /** 视差系数（0 = 完全不动，1 = 跟随摄像机） */
  parallaxX: number;
  parallaxY: number;
  /** 绘制在容器内的 Y 偏移（世界坐标） */
  offsetY?: number;
  /** 额外透明度 */
  alpha?: number;
  /** 是否按世界宽度拉伸（false 则保持原始像素比例） */
  stretchToWorld?: boolean;
  /** 关闭垂直余量：需要精确对齐地面高度的图层（地板）使用 */
  noPad?: boolean;
}

/**
 * 单关的背景调性预设。
 *
 * 三张位图在五关复用，靠色调/明度/饱和度的微调区分场景氛围，
 * 而不是五个关卡看起来一模一样。数值都是 PixiJS ColorMatrixFilter 的
 * 可调参数，改动成本低、不会破坏几何比例。
 */
interface StageTint {
  /** 亮度倍率 */
  brightness: number;
  /** 对比度倍率 */
  contrast: number;
  /** 饱和度倍率 */
  saturate: number;
  /** 色相旋转（度） */
  hue: number;
  /** 叠加色调与强度（模拟不同时段光照） */
  tintColor: number;
  tintAlpha: number;
  /** 飘雪密度倍率 */
  snowScale: number;
}

const STAGE_TINTS: Record<string, StageTint> = {
  // 1-1 寒潮雪原：清晨冷灰蓝，原始色调
  '1-1': {
    brightness: 1,
    contrast: 1,
    saturate: 1,
    hue: 0,
    tintColor: 0x000000,
    tintAlpha: 0,
    snowScale: 1,
  },
  // 1-2 银鬃封锁线：更冷的青蓝，风更硬
  '1-2': {
    brightness: 0.94,
    contrast: 1.08,
    saturate: 0.86,
    hue: 3,
    tintColor: 0x2a4a66,
    tintAlpha: 0.14,
    snowScale: 1.35,
  },
  // 1-3 大矿区与机械聚落：烟尘偏暖褐，饱和度略降
  '1-3': {
    brightness: 0.9,
    contrast: 1.12,
    saturate: 0.78,
    hue: -6,
    tintColor: 0x6b4a2e,
    tintAlpha: 0.16,
    snowScale: 0.75,
  },
  // 1-4 永冬岭祭坛：深夜紫蓝，压暗拉高对比
  '1-4': {
    brightness: 0.78,
    contrast: 1.2,
    saturate: 0.9,
    hue: 8,
    tintColor: 0x2a2050,
    tintAlpha: 0.24,
    snowScale: 1.1,
  },
  // 1-5 星核决战：暗红压迫感（星核腐蚀环境的血色天光）
  '1-5': {
    brightness: 0.62,
    contrast: 1.3,
    saturate: 1.15,
    hue: -22,
    tintColor: 0x8a1428,
    tintAlpha: 0.42,
    snowScale: 1.5,
  },
};

/**
 * 雅利洛-VI 三图层背景（位图 + 程序化回退）。
 *
 * 位图分层：
 * - bg1 远景：雪山峡谷工业营地，视差 0.22x / 0.35y
 * - bg2 近景：矿场栈道塔架水晶，视差 0.58x / 0.68y
 * - bg3 地板：铁轨地面带，视差 1.0x / 1.0y，锚定可行走区
 *
 * 五关共用同一组位图，靠 STAGE_TINTS 调色区分氛围。
 * 横向按世界宽度平铺铺满（各关 worldWidth 1920~3840 不同）。
 */
export class BackgroundRenderer {
  public readonly container = new Container();
  private readonly farLayer = new Container();
  private readonly midLayer = new Container();
  private readonly groundLayer = new Container();
  private readonly snowGraphics = new Graphics();

  /** 位图精灵（加载成功后填充） */
  private farImage: Sprite | null = null;
  private midImage: Sprite | null = null;
  private groundImage: Sprite | null = null;

  private readonly worldWidth: number;
  /** 当前关卡 ID，决定调色预设 */
  private readonly stageId: string;
  private tint: StageTint;
  private snowFlakes: SnowFlake[] = [];
  private viewportWidth = 640;
  /** 位图是否就绪；未就绪时用程序化 Graphics 兜底 */
  private bitmapsReady = false;

  /**
   * 位图按**世界高度**缩放（432px），而不是世界宽度。
   * 按宽度缩放会得到 1080px 高的图，地面带直接被推出屏幕。
   * 缩放后宽度 768 < 世界宽 1920，靠横向重复铺满。
   */
  private readonly IMAGE_LAYERS: {
    far: ImageLayerSpec;
    mid: ImageLayerSpec;
    ground: ImageLayerSpec;
  } = {
    far: { url: this.assetUrl('bg1.webp'), parallaxX: 0.22, parallaxY: 0.35 },
    mid: { url: this.assetUrl('bg2.webp'), parallaxX: 0.58, parallaxY: 0.68 },
    // 地板层：地面带从图片 ~45% 开始。缩放到 BASE_HEIGHT(360) 后，
    // 让图片底部对齐世界底部，地面带自然落在可行走区之上。
    ground: { url: this.assetUrl('bg3.webp'), parallaxX: 1.0, parallaxY: 1.0, noPad: true },
  };

  /**
   * 拼接 public 资源 URL。
   *
   * 不能硬编码 `/bg/bg1.webp`：vite 的 base 是 './'（相对路径），
   * GitHub Pages 部署在 /Star-Rail-Winter-Arcade/ 子路径下，
   * 绝对路径会打到域名根目录导致 404。
   * import.meta.env.BASE_URL 在构建时被替换成正确的 base。
   */
  private assetUrl(file: string): string {
    const base = import.meta.env.BASE_URL || './';
    return `${base}bg/${file}`;
  }

  constructor(worldWidth: number, stageId = '1-1') {
    this.worldWidth = worldWidth;
    this.stageId = stageId;
    this.tint = STAGE_TINTS[stageId] ?? STAGE_TINTS['1-1'];

    this.container.addChild(this.farLayer);
    this.container.addChild(this.midLayer);
    this.container.addChild(this.groundLayer);
    this.container.addChild(this.snowGraphics);

    // 先用程序化图形保证首帧就有画面，位图加载完再替换
    this.buildFarLayer();
    this.buildMidLayer();
    this.buildGroundLayer();
    this.initSnow();
    this.applyTint();

    void this.loadBitmaps();
  }

  /**
   * 异步加载三张位图并替换程序化图层。
   *
   * 缩放基准必须是 **BASE_HEIGHT(360)**，即逻辑视口高度，而不是 WORLD_HEIGHT(432)。
   * 用 432 会得到 768×432，与世界坐标 576×360 比例不符（横 1.333 / 纵 1.2），
   * 背景被非等比拉伸，和角色对不上。
   *
   * 用 360 后：2720×1530 → 640×360，与视口 576×360 横向差 11%，
   * 靠横向平铺补足（接缝落在雪地/铁轨等重复结构上）。
   */
  private async loadBitmaps(): Promise<void> {
    const specs = this.IMAGE_LAYERS;

    const load = async (spec: ImageLayerSpec): Promise<Sprite | null> => {
      try {
        const texture = await Assets.load<Texture>(spec.url);
        if (!texture) return null;
        const sp = new Sprite(texture);
        sp.texture.source.scaleMode = 'linear';

        // 缩放基准 = 需要覆盖的垂直高度（WORLD_HEIGHT=432），不是视口高度 BASE_HEIGHT=360。
        //
        // 原因：相机静止时 worldContainer.y = -cameraY(32)，画面顶端对应世界 y≈32；
        // 背景层还有 -cameraY*parallaxY 的视差位移（远景 -11px）。
        // 只按 360 缩放时图片顶部会落在 y≈61，0~61 露出底色 → 顶部黑边。
        //
        // 关键：必须**等比**缩放（宽高同一个 scale），否则图片再次被拉伸。
        // 按 432 覆盖后得到 768×432，比例 1.777 与原始图片一致，不变形；
        // 只是比视口 576×360 整体大 1.2 倍，作为全屏铺底完全合适。
        // 缩放基准 = 需要覆盖的垂直高度（含上下余量）。
        //
        // 相机静止时 worldContainer.y = -cameraY(32)，画面顶端对应世界 y≈32；
        // 视差层还有 -cameraY*parallaxY 的额外位移。若只按 360 或 432 缩放，
        // 顶部会露出底色（黑边）——这是实测到的现象。
        //
        // 因此按「WORLD_HEIGHT + 2×VER_PAD」覆盖，宽高同一个 scale（等比，不变形），
        // 图片自然上下都超出画面，无论镜头怎么动都不会露底。
        // 地板层必须精确对齐地面，用 noPad 单独走 BASE 高度。
        const coverH = spec.noPad ? WORLD_HEIGHT : WORLD_HEIGHT + VER_PAD * 2;
        const scale = coverH / texture.height;
        sp.scale.set(scale);
        sp.anchor.set(0, 0);
        // 让图片垂直居中于世界：上下各溢出 VER_PAD
        sp.y = (WORLD_HEIGHT - texture.height * scale) / 2;
        if (spec.alpha !== undefined) sp.alpha = spec.alpha;
        return sp;
      } catch {
        return null;
      }
    };

    const [far, mid, ground] = await Promise.all([
      load(specs.far),
      load(specs.mid),
      load(specs.ground),
    ]);

    if (!far && !mid && !ground) return; // 全部失败，保留程序化背景

    // 每层横向平铺，铺满「世界宽 + 一屏」以覆盖视差滚动余量
    const tile = (sp: Sprite, layer: Container) => {
      const scaledW = Math.max(1, Math.round(sp.texture.width * sp.scale.x));
      const need = this.worldWidth + this.viewportWidth * 2;
      const count = Math.ceil(need / scaledW) + 1;
      for (let i = 0; i < count; i += 1) {
        const inst = new Sprite(sp.texture);
        inst.texture.source.scaleMode = 'linear';
        inst.scale.copyFrom(sp.scale);
        inst.y = sp.y;
        inst.x = i * scaledW;
        if (sp.alpha !== 1) inst.alpha = sp.alpha;
        layer.addChildAt(inst, i);
      }
    };

    if (far) {
      this.farImage = far;
      tile(far, this.farLayer);
    }
    if (mid) {
      this.midImage = mid;
      tile(mid, this.midLayer);
    }
    if (ground) {
      this.groundImage = ground;
      tile(ground, this.groundLayer);
    }

    // 位图就绪后，隐藏程序化底图（保留护栏等装饰太重，先整体关掉）
    this.proceduralLayersVisible = false;
    this.applyProceduralVisibility();

    this.bitmapsReady = true;
  }

  /** 是否显示程序化 Graphics 层 */
  private proceduralLayersVisible = true;

  private applyProceduralVisibility(): void {
    for (const layer of [this.farLayer, this.midLayer, this.groundLayer]) {
      for (const child of layer.children) {
        if (child instanceof Graphics) child.visible = this.proceduralLayersVisible;
      }
    }
  }

  public setViewportWidth(width: number): void {
    this.viewportWidth = Math.max(540, width);
  }

  public update(cameraX: number, cameraY: number, dt: number): void {
    // 双轴视差滚动（取整像素防止亚像素抖动）
    // 位图比对：图片比世界宽时，偏移后要把左边缘钳到不露白
    this.farLayer.x = Math.round(this.clampLayerX(cameraX * this.IMAGE_LAYERS.far.parallaxX, 'far'));
    this.farLayer.y = Math.round(-cameraY * 0.35);

    this.midLayer.x = Math.round(this.clampLayerX(cameraX * this.IMAGE_LAYERS.mid.parallaxX, 'mid'));
    this.midLayer.y = Math.round(-cameraY * 0.68);

    this.groundLayer.x = Math.round(this.clampLayerX(cameraX * 1.0, 'ground'));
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

  /**
   * 计算图层 X 偏移。
   *
   * 位图已横向平铺铺满「世界宽 + 2×视口」，因此不需要钳制：
   * 允许的最大左移量始终小于铺满宽度。
   */
  private clampLayerX(scroll: number, which: 'far' | 'mid' | 'ground'): number {
    const img = which === 'far' ? this.farImage : which === 'mid' ? this.midImage : this.groundImage;
    if (!img) return -scroll;
    return -scroll;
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

  /**
   * 按关卡预设给三层背景叠加调色滤镜。
   *
   * ColorMatrixFilter 是 GPU 逐像素运算，对精灵本身零成本；
   * 不能用改纹理的方式调色（每关要重新生成纹理，浪费显存）。
   * 色调用一个 tint 矩形叠加实现，比 colorMatrix 的 tint 更可控。
   */
  private applyTint(): void {
    const t = this.tint;

    // 基础色彩矩阵：亮度 / 对比度 / 饱和度 / 色相
    const matrix = new ColorMatrixFilter();
    if (t.brightness !== 1) matrix.brightness(t.brightness, false);
    if (t.contrast !== 1) matrix.contrast(t.contrast, true);
    if (t.saturate !== 1) matrix.saturate(t.saturate, true);
    if (t.hue !== 0) matrix.hue(t.hue, false);

    for (const layer of [this.farLayer, this.midLayer, this.groundLayer]) {
      layer.filters = [matrix];
    }

    // 环境色调叠加：用整屏矩形压色，模拟不同时段的空气色温
    if (t.tintAlpha > 0) {
      const overlay = new Graphics();
      const w = this.worldWidth + this.viewportWidth * 3;
      overlay.rect(-this.viewportWidth, -VER_PAD * 2, w, WORLD_HEIGHT + VER_PAD * 4);
      overlay.fill({ color: t.tintColor, alpha: t.tintAlpha });
      // 最后添加即最上层（container 未启用 sortableChildren，不依赖 zIndex）
      this.container.addChild(overlay);
    }
  }

  private initSnow(): void {
    this.snowFlakes = [];
    // 各关雪量不同：矿区少、决战多
    const count = Math.round(42 * this.tint.snowScale);
    for (let i = 0; i < count; i += 1) {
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

  /** 位图是否已加载（调试用） */
  public get isBitmapMode(): boolean {
    return this.bitmapsReady;
  }

  /** 调试快照：三层位图的实际位置/尺寸/可见性 */
  public debugInfo() {
    const info = (name: string, layer: Container, img: Sprite | null) => ({
      name,
      hasImage: !!img,
      x: Math.round(layer.x),
      y: Math.round(layer.y),
      imgX: img ? Math.round(img.x) : null,
      imgY: img ? Math.round(img.y) : null,
      imgW: img ? Math.round(img.texture.width * img.scale.x) : null,
      imgH: img ? Math.round(img.texture.height * img.scale.y) : null,
      alpha: img ? img.alpha : null,
      visible: layer.visible,
    });
    return {
      bitmapsReady: this.bitmapsReady,
      stageId: this.stageId,
      tint: this.tint,
      worldWidth: this.worldWidth,
      viewportWidth: this.viewportWidth,
      layers: [
        info('far', this.farLayer, this.farImage),
        info('mid', this.midLayer, this.midImage),
        info('ground', this.groundLayer, this.groundImage),
      ],
    };
  }
}

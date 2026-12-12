import { Container, Graphics } from 'pixi.js';
import {
  DEPTH_SCALE_MAX,
  DEPTH_SCALE_MIN,
  GRAVITY,
  WALK_MAX_Y,
  WALK_MIN_Y,
} from '../constants';

/**
 * 2.5D 伪纵深实体基类：
 * - 维护 worldX / worldY / worldZ (>= 0)
 * - 渲染公式：screenX = Math.round(worldX), screenY = Math.round(worldY - worldZ)
 * - 地面独立椭圆影子固定在 (worldX, worldY)，不随 worldZ 变化
 * - 自动根据 worldY 设置 zIndex 与近大远小缩放 (0.90 ~ 1.05)
 */
export abstract class Entity25D {
  public readonly container = new Container();
  public readonly bodyContainer = new Container();
  protected readonly shadowGfx = new Graphics();
  protected readonly hitboxGfx = new Graphics();

  public worldX = 0;
  public worldY = 290;
  public worldZ = 0;

  public vx = 0;
  public vy = 0;
  public vz = 0;

  public facing: 1 | -1 = 1;
  public hurtWidth = 22;
  public hurtHeight = 38;
  public shadowRadiusX = 13;
  public shadowRadiusY = 5;

  constructor() {
    this.container.addChild(this.shadowGfx);
    this.container.addChild(this.bodyContainer);
    this.container.addChild(this.hitboxGfx);
    this.drawShadow();
  }

  protected drawShadow(): void {
    this.shadowGfx.clear();
    this.shadowGfx
      .ellipse(0, 0, this.shadowRadiusX, this.shadowRadiusY)
      .fill({ color: 0x0b0e14, alpha: 0.45 });
  }

  public getDepthScale(): number {
    const t = Math.max(0, Math.min(1, (this.worldY - WALK_MIN_Y) / (WALK_MAX_Y - WALK_MIN_Y)));
    return DEPTH_SCALE_MIN + (DEPTH_SCALE_MAX - DEPTH_SCALE_MIN) * t;
  }

  public isGrounded(): boolean {
    return this.worldZ <= 0.01;
  }

  protected applyGravity(dt: number): void {
    if (this.worldZ > 0 || this.vz > 0) {
      this.vz -= GRAVITY * dt;
      this.worldZ += this.vz * dt;
      if (this.worldZ <= 0) {
        this.worldZ = 0;
        this.vz = 0;
        this.onLand();
      }
    }
  }

  protected onLand(): void {
    // 子类可覆盖落地逻辑
  }

  public syncVisualTransform(showHitboxes = false): void {
    const scale = this.getDepthScale();
    const rx = Math.round(this.worldX);
    const ry = Math.round(this.worldY);

    // 根容器固定在地面投影点 (worldX, worldY)
    this.container.x = rx;
    this.container.y = ry;
    this.container.zIndex = ry;

    // 地面影子固定在 (0, 0)，高度越高略微缩小
    const shadowFactor = Math.max(0.55, 1 - this.worldZ / 160);
    this.shadowGfx.scale.set(scale * shadowFactor, scale * shadowFactor);
    this.shadowGfx.alpha = Math.max(0.2, 0.48 * shadowFactor);

    // 实体本体按 worldZ 垂直抬升：screenY = Math.round(worldY - worldZ)
    this.bodyContainer.x = 0;
    this.bodyContainer.y = -Math.round(this.worldZ);
    this.bodyContainer.scale.set(this.facing * scale, scale);

    // 调试受击框可视化
    this.hitboxGfx.clear();
    if (showHitboxes) {
      this.hitboxGfx
        .rect(
          -this.hurtWidth * 0.5 * scale,
          -Math.round(this.worldZ) - this.hurtHeight * scale,
          this.hurtWidth * scale,
          this.hurtHeight * scale
        )
        .stroke({ color: 0x48e5c2, width: 1 });
    }
  }
}

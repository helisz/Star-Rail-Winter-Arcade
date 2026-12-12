import { Graphics } from 'pixi.js';
import { PALETTE, WALK_MAX_Y, WALK_MIN_Y } from '../constants';
import { Entity25D } from './Entity25D';

export type CrateKind = 'med_crate' | 'energy_canister';

/**
 * 场景破坏物：
 * - med_crate（军需补给箱）：破坏后恢复全队/当前角色 30% HP
 * - energy_canister（地髓能量罐）：破坏后回复 +2 SP 与全队 +30 能量
 */
export class CrateEntity extends Entity25D {
  public readonly kind: CrateKind;
  public hp = 2;
  public broken = false;
  private hitFlash = 0;
  private readonly gfx = new Graphics();

  constructor(kind: CrateKind, worldX: number, worldY: number) {
    super();
    this.kind = kind;
    this.worldX = worldX;
    this.worldY = Math.max(WALK_MIN_Y, Math.min(WALK_MAX_Y, worldY));
    this.hurtWidth = 34;
    this.hurtHeight = 36;
    this.shadowRadiusX = 18;
    this.shadowRadiusY = 6;
    this.drawShadow();
    this.gfx.scale.set(1.45);
    this.bodyContainer.addChild(this.gfx);
    this.redraw();
  }

  public hit(): boolean {
    if (this.broken) return false;
    this.hp -= 1;
    this.hitFlash = 0.12;
    if (this.hp <= 0) {
      this.broken = true;
      this.container.visible = false;
      return true;
    }
    this.redraw();
    return false;
  }

  public update(dt: number): void {
    if (this.hitFlash > 0) {
      this.hitFlash -= dt;
      this.redraw();
    }
  }

  private redraw(): void {
    const g = this.gfx;
    g.clear();
    const flash = this.hitFlash > 0;

    if (this.kind === 'med_crate') {
      // 军需医疗补给木箱
      g.rect(-13, -24, 26, 24).fill(flash ? 0xffffff : 0x5c4738);
      g.rect(-13, -24, 26, 4).fill(flash ? 0xffffff : PALETTE.gold);
      g.rect(-11, -18, 22, 14).fill(flash ? 0xffffff : 0x3b302a);
      // 绿色像素医疗十字
      g.rect(-2, -16, 4, 10).fill(0x34d399);
      g.rect(-5, -13, 10, 4).fill(0x34d399);
    } else {
      // 地髓能量罐
      g.rect(-10, -28, 20, 28).fill(flash ? 0xffffff : 0x2b3440);
      g.rect(-11, -28, 22, 4).fill(PALETTE.gold);
      g.rect(-11, -4, 22, 4).fill(PALETTE.gold);
      g.rect(-7, -21, 14, 14).fill(flash ? 0xffffff : PALETTE.jadeBright);
      g.rect(-3, -19, 6, 10).fill(0xf2d18b);
    }
  }
}

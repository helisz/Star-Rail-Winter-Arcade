/**
 * 开拓者贴图皮肤（分件骨骼绑定）
 *
 * 用 AI 出的分件图替换程序化 Graphics 绘制，复现原 redrawRig 的动作逻辑：
 * 待机呼吸、走路摆腿、跳跃拉伸、落地压扁、三段式攻击。
 *
 * 关键约定（改错就会关节脱离）：
 * - 每个 Sprite 的 anchor 必须落在**关节**上（肩/肘/髋/颈），不是图片中心
 * - 所有部件用**统一 scale**，不能各自 width/height，否则接缝错位
 * - 关节间距 = 上游部件源像素长度 × scale
 *
 * 源图尺寸（2048×2048 分件图）：
 *   head 334×351 / arm_upper 192×408 / arm_fore 136×368
 *   torso 432×560 / skirt 656×600 / leg 304×1032 / bat 96×816
 */

import { Container, Sprite, Texture, Assets } from 'pixi.js';

/** 部件源图路径（走 BASE_URL 兼容 GitHub Pages 子路径） */
const PART_DIR = 'sprites/player';
const PART_NAMES = [
  'head',
  'arm_upper_r',
  'arm_upper_l',
  'arm_fore_r',
  'arm_fore_l',
  'torso',
  'skirt',
  'leg_r',
  'leg_l',
  'bat',
] as const;
export type PartName = (typeof PART_NAMES)[number];

function partUrl(name: string): string {
  return `${import.meta.env.BASE_URL || './'}${PART_DIR}/${name}.png`;
}

/** 源图原始尺寸，用于算关节间距 */
const SRC = {
  head: { w: 334, h: 351 },
  arm_upper: { w: 192, h: 408 },
  arm_fore: { w: 136, h: 368 },
  torso: { w: 432, h: 560 },
  skirt: { w: 656, h: 600 },
  leg: { w: 304, h: 1032 },
  bat: { w: 96, h: 816 },
};

/** 整套角色在 38px 逻辑高度下的缩放（原程序化 38px × 2.05 = 78px 世界高度） */
const BASE_SCALE = 38 / (SRC.leg.h + SRC.torso.h * 0.95 + SRC.head.h * 0.85) * 2.05;

export class TrailblazerSkin {
  public readonly root = new Container();
  /** 整体挤压拉伸（squash & stretch）挂在这一层 */
  private readonly pivot = new Container();
  /** 部件容器，便于统一调 z 序 */
  private readonly parts: Partial<Record<PartName, Sprite>> = {};
  private loaded = false;

  constructor() {
    this.root.addChild(this.pivot);
  }

  /** 预加载所有部件贴图。必须在构造 skin 前 await。 */
  public static async preload(): Promise<void> {
    await Promise.all(PART_NAMES.map((n) => Assets.load(partUrl(n))));
  }

  /** 贴图就绪后构建 Sprite 树 */
  public build(): void {
    if (this.loaded) return;
    this.loaded = true;

    const S = BASE_SCALE;

    const mk = (name: PartName, ax: number, ay: number): Sprite => {
      const sp = new Sprite(Assets.get<Texture>(partUrl(name)));
      sp.anchor.set(ax, ay);
      sp.scale.set(S);
      this.parts[name] = sp;
      return sp;
    };

    // --- 关节间距（源像素 × S） ---
    const legLen = SRC.leg.h * S;
    const torsoLen = SRC.torso.h * S;
    const upperArmLen = SRC.arm_upper.h * S;
    const foreArmLen = SRC.arm_fore.h * S;

    // 髋部位置：脚底在 y=0，髋在 legLen 上方
    const hipY = -legLen;
    // 肩部：髋往上 torsoLen 的一部分（躯干图片含裤腰，重叠一点避免断裂）
    const shoulderY = hipY - torsoLen * 0.72;
    // 肘部
    const elbowY = shoulderY + upperArmLen * 0.92;
    // 腕部
    const wristY = elbowY + foreArmLen * 0.88;
    // 颈部
    const neckY = shoulderY - torsoLen * 0.02;

    // --- 1. 后层：下摆（风衣尾）
    const skirt = mk('skirt', 0.5, 1.0);
    skirt.position.set(0, hipY + SRC.skirt.h * S * 0.06);

    // --- 2. 后臂（角色左臂 = 观察者右，先画在后面）
    const upperL = mk('arm_upper_l', 0.5, 0.0);
    upperL.position.set(-SRC.torso.w * S * 0.30, shoulderY);
    const foreL = mk('arm_fore_l', 0.5, 0.0);
    foreL.position.set(-SRC.torso.w * S * 0.30, elbowY);

    // --- 3. 腿（画在躯干之上，避免被风衣完全遮住）
    const legR = mk('leg_r', 0.5, 0.0);
    legR.position.set(SRC.torso.w * S * 0.13, hipY);
    const legL = mk('leg_l', 0.5, 0.0);
    legL.position.set(-SRC.torso.w * S * 0.13, hipY);

    // --- 4. 躯干
    const torso = mk('torso', 0.5, 1.0);
    torso.position.set(0, shoulderY + torsoLen * 0.02 + torsoLen * 0.98);

    // --- 5. 前臂（角色右臂 = 观察者左，持棒手）
    const upperR = mk('arm_upper_r', 0.5, 0.0);
    upperR.position.set(SRC.torso.w * S * 0.30, shoulderY);
    const foreR = mk('arm_fore_r', 0.5, 0.0);
    foreR.position.set(SRC.torso.w * S * 0.30, elbowY);

    // --- 6. 头（颈部锚点）
    const head = mk('head', 0.5, 1.0);
    head.position.set(0, neckY + SRC.head.h * S * 0.12);

    // --- 7. 球棒：绑右手，斜靠肩上
    const bat = mk('bat', 0.5, 1.0);
    bat.position.set(SRC.torso.w * S * 0.30 + foreArmLen * 0.15, wristY);
    bat.rotation = -0.38;

    // --- 绘制顺序：后 → 前
    this.pivot.addChild(
      skirt,
      upperL,
      foreL,
      legR,
      legL,
      torso,
      upperR,
      foreR,
      bat,
      head
    );

    // 保存关节信息供 sync 使用
    this.joints = {
      hipY,
      shoulderY,
      elbowY: elbowY - shoulderY, // 相对肩
      wristY: wristY - elbowY, // 相对肘
      legLen,
      upperArmLen,
      foreArmLen,
    };
  }

  private joints = {
    hipY: 0,
    shoulderY: 0,
    elbowY: 0,
    wristY: 0,
    legLen: 0,
    upperArmLen: 0,
    foreArmLen: 0,
  };

  /**
   * 每帧同步动作。
   *
   * @param state    当前动作状态
   * @param animTime 动画时间（秒）
   * @param vx       水平速度（判断移动）
   * @param vz       垂直速度（跳跃拉伸）
   * @param squashX  挤压 X 系数
   * @param squashY  挤压 Y 系数
   * @param leanX    前倾偏移（攻击三段式）
   * @param weaponLift 武器抬升
   */
  public sync(
    state: string,
    animTime: number,
    vx: number,
    vz: number,
    squashX: number,
    squashY: number,
    leanX: number,
    weaponLift: number
  ): void {
    if (!this.loaded) return;

    // 挤压拉伸
    this.pivot.scale.set(squashX, squashY);

    // 待机呼吸 / 走路上下颠（vz 用于跳跃顶点判断）
    const bob =
      state === 'MOVE'
        ? Math.abs(Math.sin(animTime * 16)) * -3
        : state === 'IDLE'
          ? Math.sin(animTime * 4) * 1
          : 0;
    const airLift = state === 'JUMP' ? Math.max(0, -vz) * 0.006 : 0;
    // vx 用于判断"确实在移动而非原地摆腿"
    const moving = Math.abs(vx) > 8;
    this.pivot.position.y = bob + airLift;
    if (state === 'MOVE' && !moving) {
      // 未实际位移时不播放摆腿，避免贴墙空踩
      this.pivot.position.y = 0;
    }

    // 走路摆腿（正面视角：两条腿交替抬起/落下，模拟迈步）
    //
    // 78px 角色腿长仅 ~43px，靠左右摆动几乎看不出位移。
    // 正面视角的正确做法是「抬腿」——重心侧的腿伸直、另一侧抬起弯膝。
    const legSwing = state === 'MOVE' ? Math.sin(animTime * 16) : 0;
    const legR = this.parts.leg_r;
    const legL = this.parts.leg_l;
    if (legR && legL) {
      const S = BASE_SCALE;
      const half = SRC.torso.w * S * 0.13;
      const legLenWorld = SRC.leg.h * S; // ~43px

      // 交替抬腿：一条腿抬起（缩短 + 上移），另一条腿伸展
      const liftR = Math.max(0, legSwing);
      const liftL = Math.max(0, -legSwing);
      const LIFT_H = legLenWorld * 0.16; // 抬腿高度约 7px

      legR.position.x = half;
      legL.position.x = -half;
      legR.position.y = this.joints.hipY - liftR * LIFT_H;
      legL.position.y = this.joints.hipY - liftL * LIFT_H;

      // 抬起的腿略微向内收，模拟膝盖弯曲
      legR.rotation = liftR * 0.12;
      legL.rotation = -liftL * 0.12;

      // 抬起腿缩短一点（视觉上像弯膝）
      const squashR = 1 - liftR * 0.12;
      const squashL = 1 - liftL * 0.12;
      legR.scale.set(S * (2 - squashR) * 0.5 + S * 0.5, S * squashR);
      legL.scale.set(S * (2 - squashL) * 0.5 + S * 0.5, S * squashL);
    }

    // 手臂摆动（非攻击时）
    const armSwing = state === 'MOVE' ? -legSwing : 0;
    const upperR = this.parts.arm_upper_r;
    const upperL = this.parts.arm_upper_l;
    const foreR = this.parts.arm_fore_r;
    const foreL = this.parts.arm_fore_l;
    if (upperR && upperL) {
      upperR.rotation = armSwing * 0.35;
      upperL.rotation = -armSwing * 0.35;
    }
    if (foreR && foreL) {
      foreR.rotation = armSwing * 0.25;
      foreL.rotation = -armSwing * 0.25;
    }

    // 攻击/技能：整体前倾 + 武器抬升
    if (leanX !== 0) {
      this.pivot.position.x = leanX * 0.8;
      this.pivot.rotation = leanX * 0.012;
    } else {
      this.pivot.position.x = 0;
      this.pivot.rotation = 0;
    }

    // 球棒跟随攻击抬升与挥砍
    const bat = this.parts.bat;
    if (bat) {
      bat.rotation = -0.38 + weaponLift * 0.02;
    }

    // 冲刺前倾
    if (state === 'DASH') {
      this.pivot.rotation = 0.06;
    }
  }

  /** 受击闪白 */
  public setTint(color: number): void {
    Object.values(this.parts).forEach((sp) => {
      if (sp) sp.tint = color;
    });
  }

  /** 角色是否已就绪 */
  public isReady(): boolean {
    return this.loaded;
  }

  public destroy(): void {
    this.root.destroy({ children: true });
  }
}

// Spine 骨骼动画管理器（占位实现）
// Phase 3 先跑通接口，Phase 4 替换正式 Spine 资源

import { Container, Graphics } from 'pixi.js';
import type { LightConeConfig } from '../lightcone/types';

export interface SpineCharacterConfig {
  characterId: string;
  skeletonPath: string; // .json 骨骼文件
  atlasPath: string; // .atlas 文件
  scale: number;
}

export class SpineManager {
  private characters: Map<string, Container> = new Map();
  private weaponSlots: Map<string, Graphics> = new Map();

  // 加载角色骨骼（占位：用几何体模拟）
  async loadCharacter(config: SpineCharacterConfig): Promise<Container> {
    // TODO: Phase 4 替换为真实 Spine 加载
    // const spine = await Spine.from(config.skeletonPath, config.atlasPath);

    const container = new Container();
    container.label = config.characterId;

    // 占位：绘制简单人形
    const body = new Graphics();
    body.rect(-20, -60, 40, 60);
    body.fill(0x2b303a);
    body.stroke({ width: 2, color: 0xc9a66b });

    const head = new Graphics();
    head.circle(0, -75, 15);
    head.fill(0xffe4c4);
    head.stroke({ width: 2, color: 0xc9a66b });

    // 武器插槽（占位）
    const weaponSlot = new Graphics();
    weaponSlot.rect(20, -50, 30, 8);
    weaponSlot.fill(0xcccccc);
    weaponSlot.label = 'weapon_slot';

    container.addChild(body);
    container.addChild(head);
    container.addChild(weaponSlot);

    this.characters.set(config.characterId, container);
    this.weaponSlots.set(config.characterId, weaponSlot);

    return container;
  }

  // 替换武器贴图（光锥换皮）
  equipLightCone(characterId: string, lightCone: LightConeConfig | null): void {
    const weaponSlot = this.weaponSlots.get(characterId);
    if (!weaponSlot) return;

    // 清除现有武器
    weaponSlot.clear();

    if (!lightCone) {
      // 无装备：显示空手
      weaponSlot.rect(20, -50, 10, 4);
      weaponSlot.fill(0x666666);
      return;
    }

    // 根据光锥稀有度显示不同颜色
    const colors: Record<number, number> = {
      3: 0x7dd3fc, // 蓝
      4: 0xc9a66b, // 紫
      5: 0xf2d18b, // 金
    };

    const color = colors[lightCone.rarity] ?? 0xcccccc;

    // 根据武器类型绘制不同形状
    if (lightCone.id.includes('sword')) {
      // 剑
      weaponSlot.rect(20, -55, 35, 6);
      weaponSlot.fill(color);
      weaponSlot.rect(48, -58, 8, 12);
      weaponSlot.fill(0x8b4513); // 剑柄
    } else if (lightCone.id.includes('bow')) {
      // 弓
      weaponSlot.arc(30, -45, 20, -Math.PI / 2, Math.PI / 2);
      weaponSlot.stroke({ width: 3, color });
    } else if (lightCone.id.includes('gun')) {
      // 枪
      weaponSlot.rect(20, -52, 25, 10);
      weaponSlot.fill(color);
      weaponSlot.rect(40, -50, 15, 4);
      weaponSlot.fill(0x333333);
    } else {
      // 默认
      weaponSlot.rect(20, -50, 30, 8);
      weaponSlot.fill(color);
    }

    // 添加光效（5★ 专属）
    if (lightCone.rarity === 5) {
      weaponSlot.circle(35, -50, 12);
      weaponSlot.fill({ color: lightCone.vfxColor, alpha: 0.3 });
    }
  }

  // 播放动作动画（占位）
  playAnimation(characterId: string, animationName: string, loop = false): void {
    const character = this.characters.get(characterId);
    if (!character) return;

    // TODO: Phase 4 替换为真实 Spine 动画
    // character.state.setAnimation(0, animationName, loop);

    console.log(`[SpineManager] Play animation: ${characterId} -> ${animationName} (loop: ${loop})`);

    // 占位：简单缩放动画模拟动作
    if (animationName === 'attack') {
      character.scale.x = 1.2;
      setTimeout(() => {
        character.scale.x = 1.0;
      }, 100);
    } else if (animationName === 'jump') {
      character.y -= 20;
      setTimeout(() => {
        character.y += 20;
      }, 200);
    }
  }

  // 获取角色容器
  getCharacter(characterId: string): Container | undefined {
    return this.characters.get(characterId);
  }

  // 销毁
  destroy(): void {
    this.characters.clear();
    this.weaponSlots.clear();
  }
}

export const spineManager = new SpineManager();

import { useEffect, useRef, useState } from 'react';
import nipplejs from 'nipplejs';
import type { InputManager } from '../game/InputManager';
import type { InputAction } from '../game/types';

interface TouchControlsProps {
  inputManager: InputManager | null;
}

// ==================== 几何常量 ====================
const D0 = 96;           // 主攻击键直径
const D1 = 54;           // 技能键直径
const D2 = 46;           // 辅助键直径

const R0 = D0 / 2;       // 48

// 轨道半径（修正后确保无重叠）
const ORBIT_R1 = 110;    // 内环轨道半径
const ORBIT_R2 = 170;    // 外环轨道半径

// ==================== 极坐标计算 ====================
interface PolarPosition {
  angle: number;         // 角度（度）
  radius: number;        // 轨道半径
}

function polarToCartesian(polar: PolarPosition): { dx: number; dy: number } {
  const rad = (polar.angle * Math.PI) / 180;
  return {
    dx: polar.radius * Math.cos(rad),
    dy: -polar.radius * Math.sin(rad), // 屏幕 Y 轴向下，向上取负
  };
}

// ==================== 技能配置 ====================
interface SkillConfig {
  action: InputAction;
  label: string;
  sub: string;
  color: string;
  bgColor: string;
  borderColor: string;
  charges: number;       // 充能次数
  cooldown: number;      // 冷却时间（秒），0=无冷却
  polar: PolarPosition;
}

const SKILLS: SkillConfig[] = [
  {
    action: 'SKILL',
    label: '战技',
    sub: '-1SP',
    color: '#48B8B0',
    bgColor: '#1d4c49',
    borderColor: '#2a7b76',
    charges: 3,
    cooldown: 0,
    polar: { angle: 180, radius: ORBIT_R1 },
  },
  {
    action: 'DASH',
    label: '冲刺',
    sub: 'DSH',
    color: '#48B8B0',
    bgColor: '#25323d',
    borderColor: '#2a7b76',
    charges: 2,
    cooldown: 3,
    polar: { angle: 150, radius: ORBIT_R1 },
  },
  {
    action: 'JUMP',
    label: '跳跃',
    sub: 'JMP',
    color: '#C9A66B',
    bgColor: '#382f24',
    borderColor: '#8b6914',
    charges: 1,
    cooldown: 0,
    polar: { angle: 120, radius: ORBIT_R1 },
  },
  {
    action: 'GUARD',
    label: '弹反',
    sub: 'GRD',
    color: '#F2D18B',
    bgColor: '#2B303A',
    borderColor: '#c89b3c',
    charges: 1,
    cooldown: 5,
    polar: { angle: 90, radius: ORBIT_R1 },
  },
];

const POTION: SkillConfig = {
  action: 'ITEM_1' as InputAction, // 血瓶
  label: '血瓶',
  sub: 'HP',
  color: '#ef4444',
  bgColor: '#450a0a',
  borderColor: '#b91c1c',
  charges: 3,
  cooldown: 0,
  polar: { angle: 90, radius: ORBIT_R1 + D1 + 10 }, // 弹反正上方
};

// ==================== 组件 ====================
export function TouchControls({ inputManager }: TouchControlsProps) {
  const zoneRef = useRef<HTMLDivElement | null>(null);
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  useEffect(() => {
    const check = () => {
      const coarse =
        window.matchMedia('(pointer: coarse)').matches ||
        'ontouchstart' in window ||
        navigator.maxTouchPoints > 0;
      setIsTouchDevice(coarse);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  useEffect(() => {
    if (!isTouchDevice || !inputManager || !zoneRef.current) return;

    const manager = nipplejs.create({
      zone: zoneRef.current,
      mode: 'dynamic',
      threshold: 0.15,
      multitouch: true,
      color: '#48B8B0',
      size: 110,
    });

    manager.on('move', (_evt, data) => {
      if (!data.vector) return;
      inputManager.setVirtualMove(data.vector.x, -data.vector.y);
    });

    manager.on('end', () => {
      inputManager.setVirtualMove(0, 0);
    });

    return () => {
      inputManager.setVirtualMove(0, 0);
      manager.destroy();
    };
  }, [isTouchDevice, inputManager]);

  if (!isTouchDevice || !inputManager) {
    return null;
  }

  const bindBtn = (action: InputAction) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      inputManager.setVirtualAction(action, true);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      inputManager.setVirtualAction(action, false);
    },
    onPointerCancel: () => {
      inputManager.setVirtualAction(action, false);
    },
  });

  // 渲染技能按钮
  const renderSkillButton = (skill: SkillConfig) => {
    const { dx, dy } = polarToCartesian(skill.polar);
    const size = skill.polar.radius === ORBIT_R2 ? D2 : D1;
    const radius = size / 2;

    // 主按钮中心在容器中的位置：right = R0, bottom = R0
    // 技能按钮中心 = 主按钮中心 + (dx, dy)
    // 技能按钮定位：right = R0 - dx - radius, bottom = R0 + dy - radius
    const cssRight = R0 - dx - radius;
    const cssBottom = R0 + dy - radius;

    return (
      <div
        key={skill.action}
        className="absolute pointer-events-auto"
        style={{
          right: cssRight,
          bottom: cssBottom,
          width: size,
          height: size,
        }}
      >
        <button
          type="button"
          {...bindBtn(skill.action)}
          className="relative w-full h-full rounded-full flex flex-col items-center justify-center select-none touch-none active:scale-95 transition-transform"
          style={{
            aspectRatio: '1 / 1',
            borderRadius: '50%',
            flexShrink: 0,
            border: `2px solid ${skill.borderColor}`,
            backgroundColor: skill.bgColor,
            boxShadow: `
              inset 0 0 10px rgba(0,0,0,0.8),
              0 4px 10px rgba(0,0,0,0.6),
              0 0 15px ${skill.color}30
            `,
          }}
        >
          {/* 技能名称 */}
          <span
            className="text-xs font-bold leading-none"
            style={{ color: skill.color }}
          >
            {skill.label}
          </span>
          <span
            className="text-[9px] opacity-75 mt-0.5"
            style={{ color: skill.color }}
          >
            {skill.sub}
          </span>

          {/* 内圈金属高光 */}
          <div
            className="absolute rounded-full pointer-events-none"
            style={{
              inset: 3,
              background: `radial-gradient(circle at 30% 30%, ${skill.color}40, transparent)`,
              borderRadius: '50%',
            }}
          />

          {/* 充能次数角标 */}
          {skill.charges > 0 && (
            <div
              className="absolute flex items-center justify-center rounded-full font-bold"
              style={{
                right: -2,
                bottom: -2,
                width: 20,
                height: 20,
                fontSize: 13,
                color: '#ffffff',
                backgroundColor: skill.borderColor,
                border: '1px solid rgba(0,0,0,0.5)',
                textShadow: '0 1px 2px rgba(0,0,0,0.8)',
                boxShadow: '0 2px 4px rgba(0,0,0,0.4)',
              }}
            >
              {skill.charges}
            </div>
          )}

          {/* 冷却遮罩（预留） */}
          {skill.cooldown > 0 && (
            <div
              className="absolute inset-0 rounded-full pointer-events-none"
              style={{
                background: `conic-gradient(rgba(0,0,0,0.7) 0deg, transparent 0deg)`,
                borderRadius: '50%',
              }}
            />
          )}
        </button>
      </div>
    );
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-25 safe-x">
      {/* 左半屏 nipplejs 动态浮动摇杆热区 */}
      <div
        ref={zoneRef}
        className="pointer-events-auto absolute left-0 bottom-0 w-[45%] h-[75%] touch-none"
      />

      {/* 右下角 ARPG 扇形轮盘技能栏 */}
      <div
        className="pointer-events-none absolute"
        style={{
          right: 24,
          bottom: 24,
          width: D0,
          height: D0,
        }}
      >
        {/* 主攻击键（极坐标原点，锚定在容器右下角） */}
        <div
          className="absolute pointer-events-auto"
          style={{
            right: 0,
            bottom: 0,
            width: D0,
            height: D0,
          }}
        >
          <button
            type="button"
            {...bindBtn('ATTACK')}
            className="relative w-full h-full rounded-full flex flex-col items-center justify-center select-none touch-none active:scale-95 transition-transform"
            style={{
              aspectRatio: '1 / 1',
              borderRadius: '50%',
              flexShrink: 0,
              border: '3px solid #c89b3c',
              backgroundColor: '#2B303A',
              boxShadow: `
                inset 0 0 15px rgba(0,0,0,0.8),
                0 5px 15px rgba(0,0,0,0.6),
                0 0 25px rgba(200,155,60,0.4)
              `,
            }}
          >
            <span className="text-lg font-bold text-[#F2D18B] leading-none">普攻</span>
            <span className="text-xs text-[#F2D18B]/70 mt-1">ATK</span>

            {/* 外圈金属环 */}
            <div
              className="absolute rounded-full pointer-events-none"
              style={{
                inset: -4,
                border: '2px solid #c89b3c',
                borderRadius: '50%',
                opacity: 0.6,
              }}
            />

            {/* 内圈高光 */}
            <div
              className="absolute rounded-full pointer-events-none"
              style={{
                inset: 4,
                background: 'radial-gradient(circle at 30% 30%, rgba(242,209,139,0.3), transparent)',
                borderRadius: '50%',
              }}
            />
          </button>
        </div>

        {/* 内环 4 个主动技能 */}
        {SKILLS.map(renderSkillButton)}

        {/* 外环辅助键（血瓶） */}
        {renderSkillButton(POTION)}
      </div>
    </div>
  );
}

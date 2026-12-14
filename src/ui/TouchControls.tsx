import { useEffect, useRef, useState } from 'react';
import nipplejs from 'nipplejs';
import type { InputManager } from '../game/InputManager';
import type { InputAction } from '../game/types';

interface TouchControlsProps {
  inputManager: InputManager | null;
}

// ==================== 几何常量 ====================
const D0 = 63;           // 主攻击键直径（45 * 1.4）
const D1 = 45;           // 技能键直径（65%）

// 轨道半径（外圈靠近攻击按钮 1 个半径）
const ORBIT_R1 = 80; // 110 - 30（约 1 个按钮半径）

// ==================== 极坐标计算 ====================
interface PolarPosition {
  angle: number;
  radius: number;
}

function polarToCartesian(polar: PolarPosition): { dx: number; dy: number } {
  const rad = (polar.angle * Math.PI) / 180;
  return {
    dx: polar.radius * Math.cos(rad),
    dy: -polar.radius * Math.sin(rad),
  };
}

// ==================== SVG 图标 ====================
const AttackIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M14.5 17.5L3 6V3h3l11.5 11.5" />
    <path d="M13 19l6-6" />
    <path d="M16 16l4 4" />
    <path d="M19 21l2-2" />
  </svg>
);

const SkillIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M12 2L2 7l10 5 10-5-10-5z" />
    <path d="M2 17l10 5 10-5" />
    <path d="M2 12l10 5 10-5" />
  </svg>
);

const DashIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M5 12h14" />
    <path d="M12 5l7 7-7 7" />
  </svg>
);

const JumpIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M12 19V5" />
    <path d="M5 12l7-7 7 7" />
  </svg>
);

const GuardIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
  </svg>
);

// ==================== 技能配置 ====================
interface SkillConfig {
  action: InputAction;
  icon: React.ReactNode;
  color: string;
  bgColor: string;
  borderColor: string;
  charges: number;
  cooldown: number;
  polar: PolarPosition;
}

const SKILLS: SkillConfig[] = [
  {
    action: 'SKILL',
    icon: <SkillIcon />,
    color: '#48B8B0',
    bgColor: '#1d4c49',
    borderColor: '#2a7b76',
    charges: 3,
    cooldown: 0,
    polar: { angle: 180, radius: ORBIT_R1 },
  },
  {
    action: 'DASH',
    icon: <DashIcon />,
    color: '#48B8B0',
    bgColor: '#25323d',
    borderColor: '#2a7b76',
    charges: 2,
    cooldown: 3,
    polar: { angle: 150, radius: ORBIT_R1 },
  },
  {
    action: 'JUMP',
    icon: <JumpIcon />,
    color: '#C9A66B',
    bgColor: '#382f24',
    borderColor: '#8b6914',
    charges: 1,
    cooldown: 0,
    polar: { angle: 120, radius: ORBIT_R1 },
  },
  {
    action: 'SKILL2',
    icon: <GuardIcon />,
    color: '#F2D18B',
    bgColor: '#2B303A',
    borderColor: '#c89b3c',
    charges: 1,
    cooldown: 0, // 冷却由 PlayerEntity.skill2Cooldown 驱动，这里不硬编码
    polar: { angle: 90, radius: ORBIT_R1 },
  },
];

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

  // 渲染技能按钮（统一 65% 尺寸 + SVG 图标）
  const renderSkillButton = (skill: SkillConfig) => {
    const { dx, dy } = polarToCartesian(skill.polar);
    const size = D1;

    return (
      <div
        key={skill.action}
        className="absolute pointer-events-auto"
        style={{
          right: D0 / 2,
          bottom: D0 / 2,
          width: size,
          height: size,
          marginRight: -size / 2,
          marginBottom: -size / 2,
          transform: `translate(${dx}px, ${dy}px)`,
        }}
      >
        <button
          type="button"
          {...bindBtn(skill.action)}
          className="relative w-full h-full rounded-full flex items-center justify-center select-none touch-none active:scale-95 transition-transform"
          style={{
            aspectRatio: '1 / 1',
            borderRadius: '50%',
            flexShrink: 0,
            border: `2px solid ${skill.borderColor}`,
            backgroundColor: `${skill.bgColor}CC`,
            boxShadow: `
              inset 0 0 10px rgba(0,0,0,0.8),
              0 4px 10px rgba(0,0,0,0.6),
              0 0 15px ${skill.color}30
            `,
            color: skill.color,
          }}
        >
          {skill.icon}

          {/* 充能次数角标 */}
          {skill.charges > 0 && (
            <div
              className="absolute flex items-center justify-center rounded-full font-bold"
              style={{
                right: -2,
                bottom: -2,
                width: 16,
                height: 16,
                fontSize: 11,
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
        </button>
      </div>
    );
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-25 safe-x">
      {/* 左半屏 nipplejs 动态浮动摇杆热区（避开左上角头像区域，z-index 低于头像） */}
      <div
        ref={zoneRef}
        className="pointer-events-auto absolute left-0 bottom-0 w-[45%] h-[50%] touch-none z-15"
        style={{ top: '50%' }} // 从 50% 开始，完全避开左上角头像
      />

      {/* 右下角 ARPG 扇形轮盘技能栏（整体下移靠近底部边框） */}
      <div
        className="pointer-events-none absolute"
        style={{
          right: 24 + D0 / 2,  // 往左移动半径
          bottom: 8,           // 靠近底部边框（原 24 + D0/2）
          width: D0,
          height: D0,
        }}
      >
        {/* 主攻击键（与其他按钮同尺寸） */}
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
            className="relative w-full h-full rounded-full flex items-center justify-center select-none touch-none active:scale-95 transition-transform"
            style={{
              aspectRatio: '1 / 1',
              borderRadius: '50%',
              flexShrink: 0,
              border: '2px solid #c89b3c',
              backgroundColor: '#2B303ACC',
              boxShadow: `
                inset 0 0 15px rgba(0,0,0,0.8),
                0 5px 15px rgba(0,0,0,0.6),
                0 0 25px rgba(200,155,60,0.4)
              `,
              color: '#F2D18B',
            }}
          >
            <AttackIcon />

            {/* 外圈金属环 */}
            <div
              className="absolute rounded-full pointer-events-none"
              style={{
                inset: -3,
                border: '2px solid #c89b3c',
                borderRadius: '50%',
                opacity: 0.6,
              }}
            />
          </button>
        </div>

        {/* 内环 4 个主动技能 */}
        {SKILLS.map(renderSkillButton)}
      </div>
    </div>
  );
}

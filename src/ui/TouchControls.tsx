import { useEffect, useRef, useState } from 'react';
import nipplejs from 'nipplejs';
import type { InputManager } from '../game/InputManager';
import type { InputAction } from '../game/types';

interface TouchControlsProps {
  inputManager: InputManager | null;
}

interface SkillButton {
  action: InputAction;
  label: string;
  sub: string;
  color: string;
  bgColor: string;
  size: number;
  angle: number; // 角度（0=正右，90=正上，180=正左）
}

// 暗黑破坏神不朽风格：等距扇形排列
// 主按钮（普攻）在右下角，4 个技能按钮围绕主按钮呈 120° 扇形等距分布
const MAIN_BUTTON_SIZE = 120;
const SKILL_BUTTON_SIZE = 70;
const FAN_RADIUS = 105; // 扇形半径（主按钮中心到技能按钮中心的距离）

const SKILL_BUTTONS: SkillButton[] = [
  {
    action: 'SKILL',
    label: '战技',
    sub: '-1SP',
    color: '#48B8B0',
    bgColor: '#1d4c49',
    size: SKILL_BUTTON_SIZE,
    angle: 150, // 左上
  },
  {
    action: 'DASH',
    label: '冲刺',
    sub: 'DSH',
    color: '#48B8B0',
    bgColor: '#25323d',
    size: SKILL_BUTTON_SIZE,
    angle: 110, // 正上偏左
  },
  {
    action: 'JUMP',
    label: '跳跃',
    sub: 'JMP',
    color: '#C9A66B',
    bgColor: '#382f24',
    size: SKILL_BUTTON_SIZE,
    angle: 70, // 正上偏右
  },
  {
    action: 'GUARD',
    label: '弹反',
    sub: 'GRD',
    color: '#F2D18B',
    bgColor: '#2B303A',
    size: SKILL_BUTTON_SIZE,
    angle: 30, // 右上
  },
];

/**
 * 暗黑破坏神不朽风格触屏控制：
 * - 左半屏：nipplejs 虚拟摇杆
 * - 右下角：大圆形普攻按钮 + 等距扇形排列的 4 个技能按钮
 * - 技能按钮围绕主按钮呈 120° 扇形，等距分布
 */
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

  // 计算技能按钮位置（等距扇形排列）
  const getSkillButtonPosition = (angle: number) => {
    const rad = (angle * Math.PI) / 180;
    // 主按钮中心在容器右下角
    const mainCenterX = 0;
    const mainCenterY = 0;
    // 技能按钮中心 = 主按钮中心 + 扇形半径 * (cos, sin)
    const x = mainCenterX + FAN_RADIUS * Math.cos(rad);
    const y = mainCenterY + FAN_RADIUS * Math.sin(rad);
    return { x, y };
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-25 safe-x">
      {/* 左半屏 nipplejs 动态浮动摇杆热区 */}
      <div
        ref={zoneRef}
        className="pointer-events-auto absolute left-0 bottom-0 w-[45%] h-[75%] touch-none"
      />

      {/* 右下角 暗黑破坏神风格按钮群 */}
      <div className="pointer-events-auto absolute right-4 bottom-4">
        {/* 主按钮：普攻（右下角最大圆） */}
        <div className="relative">
          <button
            type="button"
            {...bindBtn('ATTACK')}
            className="relative rounded-full border-4 border-[#F2D18B] bg-gradient-to-br from-[#2B303A] to-[#1a1d24] shadow-[0_5px_0_#101318,0_0_25px_rgba(242,209,139,0.4)] active:translate-y-1 active:shadow-[0_2px_0_#101318] select-none touch-none flex flex-col items-center justify-center"
            style={{ width: MAIN_BUTTON_SIZE, height: MAIN_BUTTON_SIZE }}
          >
            <span className="text-xl font-bold text-[#F2D18B] leading-none">普攻</span>
            <span className="text-xs text-[#F2D18B]/70 mt-1">ATK</span>
            {/* 外圈光环 */}
            <div className="absolute inset-[-6px] rounded-full border-2 border-[#F2D18B]/40 animate-pulse" />
            {/* 内圈高光 */}
            <div className="absolute inset-2 rounded-full bg-gradient-to-br from-[#F2D18B]/20 to-transparent" />
          </button>

          {/* 技能按钮群（等距扇形排列在主按钮周围） */}
          {SKILL_BUTTONS.map((btn) => {
            const pos = getSkillButtonPosition(btn.angle);
            return (
              <div
                key={btn.action}
                className="absolute"
                style={{
                  left: pos.x - btn.size / 2,
                  top: -pos.y - btn.size / 2, // 负值因为屏幕坐标 Y 向下
                }}
              >
                <button
                  type="button"
                  {...bindBtn(btn.action)}
                  className="relative rounded-full border-3 shadow-[0_4px_0_#101318] active:translate-y-0.5 active:shadow-[0_2px_0_#101318] select-none touch-none flex flex-col items-center justify-center"
                  style={{
                    width: btn.size,
                    height: btn.size,
                    borderColor: btn.color,
                    backgroundColor: btn.bgColor,
                  }}
                >
                  <span
                    className="text-sm font-bold leading-none"
                    style={{ color: btn.color }}
                  >
                    {btn.label}
                  </span>
                  <span
                    className="text-[10px] opacity-75 mt-0.5"
                    style={{ color: btn.color }}
                  >
                    {btn.sub}
                  </span>
                  {/* 内圈高光 */}
                  <div
                    className="absolute rounded-full opacity-25"
                    style={{
                      inset: 3,
                      background: `radial-gradient(circle at 35% 35%, ${btn.color}, transparent)`,
                    }}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

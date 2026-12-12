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
  size: 'large' | 'medium' | 'small';
  position: { angle: number; distance: number }; // 角度和距离（相对于主按钮）
}

// 王者荣耀风格布局：主按钮（跳跃）在中心，周围环绕技能按钮
const SKILL_BUTTONS: SkillButton[] = [
  {
    action: 'ATTACK',
    label: '普攻',
    sub: 'ATK',
    color: '#F2D18B',
    bgColor: '#2B303A',
    size: 'large',
    position: { angle: 225, distance: 85 }, // 左下
  },
  {
    action: 'SKILL',
    label: '战技',
    sub: '-1SP',
    color: '#48B8B0',
    bgColor: '#1d4c49',
    size: 'medium',
    position: { angle: 180, distance: 75 }, // 正左
  },
  {
    action: 'DASH',
    label: '冲刺',
    sub: 'DSH',
    color: '#48B8B0',
    bgColor: '#25323d',
    size: 'medium',
    position: { angle: 270, distance: 75 }, // 正下
  },
  {
    action: 'GUARD',
    label: '弹反',
    sub: 'GRD',
    color: '#C9A66B',
    bgColor: '#382f24',
    size: 'small',
    position: { angle: 135, distance: 70 }, // 左上
  },
];

const SIZE_MAP = {
  large: { outer: 80, inner: 64, fontSize: 'text-sm', subSize: 'text-[10px]' },
  medium: { outer: 64, inner: 52, fontSize: 'text-xs', subSize: 'text-[9px]' },
  small: { outer: 52, inner: 42, fontSize: 'text-[11px]', subSize: 'text-[8px]' },
};

/**
 * 王者荣耀风格触屏控制：
 * - 左半屏：nipplejs 虚拟摇杆
 * - 右半屏：大圆形主按钮（跳跃）+ 周围环绕小圆形技能按钮
 * - 整体占屏幕约一半高度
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
      size: 100,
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

  // 计算按钮位置（相对于主按钮中心）
  const getButtonStyle = (btn: SkillButton) => {
    const { angle, distance } = btn.position;
    const rad = (angle * Math.PI) / 180;
    const x = Math.cos(rad) * distance;
    const y = Math.sin(rad) * distance;
    const size = SIZE_MAP[btn.size];

    return {
      transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`,
      width: size.outer,
      height: size.outer,
    };
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-25 safe-x">
      {/* 左半屏 nipplejs 动态浮动摇杆热区 */}
      <div
        ref={zoneRef}
        className="pointer-events-auto absolute left-0 bottom-0 w-[45%] h-[70%] touch-none"
      />

      {/* 右半屏 王者荣耀风格按钮群 */}
      <div className="pointer-events-auto absolute right-4 bottom-4 w-[280px] h-[280px]">
        {/* 主按钮：跳跃（中心大圆） */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <button
            type="button"
            {...bindBtn('JUMP')}
            className="relative w-[100px] h-[100px] rounded-full border-4 border-slate-300 bg-gradient-to-br from-[#2B303A] to-[#1a1d24] shadow-[0_4px_0_#101318,0_0_20px_rgba(72,184,176,0.3)] active:translate-y-1 active:shadow-[0_2px_0_#101318] select-none touch-none flex flex-col items-center justify-center"
          >
            <span className="text-lg font-bold text-slate-100 leading-none">跳跃</span>
            <span className="text-[11px] text-slate-400 mt-1">JMP</span>
            {/* 外圈光环 */}
            <div className="absolute inset-[-4px] rounded-full border-2 border-[#48B8B0]/30 animate-pulse" />
          </button>
        </div>

        {/* 周围技能按钮 */}
        {SKILL_BUTTONS.map((btn) => {
          const size = SIZE_MAP[btn.size];
          return (
            <div
              key={btn.action}
              className="absolute left-1/2 top-1/2"
              style={getButtonStyle(btn)}
            >
              <button
                type="button"
                {...bindBtn(btn.action)}
                className="relative w-full h-full rounded-full border-3 shadow-[0_3px_0_#101318] active:translate-y-0.5 active:shadow-[0_1px_0_#101318] select-none touch-none flex flex-col items-center justify-center"
                style={{
                  borderColor: btn.color,
                  backgroundColor: btn.bgColor,
                }}
              >
                <span
                  className={`${size.fontSize} font-bold leading-none`}
                  style={{ color: btn.color }}
                >
                  {btn.label}
                </span>
                <span
                  className={`${size.subSize} opacity-75 mt-0.5`}
                  style={{ color: btn.color }}
                >
                  {btn.sub}
                </span>
                {/* 内圈高光 */}
                <div
                  className="absolute rounded-full opacity-20"
                  style={{
                    inset: 4,
                    background: `radial-gradient(circle at 30% 30%, ${btn.color}, transparent)`,
                  }}
                />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

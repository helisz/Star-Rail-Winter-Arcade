import { useEffect, useRef, useState } from 'react';
import nipplejs from 'nipplejs';
import type { InputManager } from '../game/InputManager';
import type { InputAction } from '../game/types';

interface TouchControlsProps {
  inputManager: InputManager | null;
}

const ACTION_BUTTONS: {
  action: InputAction;
  label: string;
  sub: string;
  className: string;
}[] = [
  {
    action: 'ATTACK',
    label: '普攻',
    sub: 'ATK',
    className: 'w-16 h-16 border-[#C9A66B] bg-[#2B303A]/90 text-[#F2D18B]',
  },
  {
    action: 'SKILL',
    label: '战技',
    sub: '-1SP',
    className: 'w-14 h-14 border-[#48B8B0] bg-[#1d4c49]/90 text-white',
  },
  {
    action: 'JUMP',
    label: '跳跃',
    sub: 'JMP',
    className: 'w-13 h-13 border-slate-400 bg-[#2B303A]/85 text-slate-100',
  },
  {
    action: 'DASH',
    label: '冲刺',
    sub: 'DSH',
    className: 'w-13 h-13 border-[#48B8B0] bg-[#25323d]/85 text-[#48B8B0]',
  },
  {
    action: 'GUARD',
    label: '弹反',
    sub: 'GRD',
    className: 'w-13 h-13 border-[#C9A66B] bg-[#382f24]/85 text-[#F2D18B]',
  },
];

/**
 * 移动端双端触控层：
 * - PC 端自动隐藏虚拟按键
 * - 左半屏挂载 nipplejs (mode: 'dynamic', threshold: 0.15, multitouch: true)
 * - 右半屏精简分布 5 个核心赛博像素按钮，遵循对称安全边距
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
      size: 96,
    });

    manager.on('move', (_evt, data) => {
      if (!data.vector) return;
      // nipplejs 的 vector.y 向上为正，游戏坐标系 worldY 向下为正，需要取反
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

  return (
    <div className="pointer-events-none absolute inset-0 z-25 flex items-end justify-between safe-x pb-4">
      {/* 左半屏 nipplejs 动态浮动摇杆热区 */}
      <div
        ref={zoneRef}
        className="pointer-events-auto relative w-[44%] h-[68%] touch-none"
      />

      {/* 右半屏 5 个核心赛博像素按钮 */}
      <div className="pointer-events-auto flex flex-col items-end gap-2">
        <div className="flex items-center gap-2">
          {ACTION_BUTTONS.slice(2).map((btn) => (
            <button
              key={btn.action}
              type="button"
              {...bindBtn(btn.action)}
              className={`border-2 flex flex-col items-center justify-center font-bold shadow-[0_3px_0_#101318] active:translate-y-0.5 select-none touch-none ${btn.className}`}
            >
              <span className="text-xs leading-none">{btn.label}</span>
              <span className="text-[9px] opacity-75 mt-0.5">{btn.sub}</span>
            </button>
          ))}
        </div>
        <div className="flex items-end gap-2.5">
          {ACTION_BUTTONS.slice(0, 2).map((btn) => (
            <button
              key={btn.action}
              type="button"
              {...bindBtn(btn.action)}
              className={`border-2 flex flex-col items-center justify-center font-bold shadow-[0_3px_0_#101318] active:translate-y-0.5 select-none touch-none ${btn.className}`}
            >
              <span className="text-sm leading-none">{btn.label}</span>
              <span className="text-[9px] opacity-80 mt-0.5">{btn.sub}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import nipplejs from 'nipplejs';
import type { InputManager } from '../game/InputManager';
import type { InputAction } from '../game/types';
import { uiAssetUrl } from './StageMapScreen';

interface TouchControlsProps {
  inputManager: InputManager | null;
}

/**
 * 严格遵循「右下角战斗操作按钮布局与顺序严格规范（拇指扇形弧线 Thumb-Arc）」：
 * - 单一右下角锚定容器，1 主键 + 4 副键（0.73x 尺寸）纯图标，禁止文字/字母叠加
 * - 底部水平三键自左向右：[防御/盾牌] → [冲刺/奔跑] → [普攻/剑]
 * - 中上内弧位：[战技/扇形爆发]（位于冲刺右上方、普攻左上方 45° 内圈）
 * - 右侧最上方：[终结技/球棒重击]（位于普攻正上方略微左偏）
 * - 按下反馈：放大 1.12x + 亮度提升 1.32x + 金色辉光
 */
const MAIN_SIZE = 58; // 主按钮直径（640x360 舞台基准）
const SUB_SIZE = Math.round(MAIN_SIZE * 0.73); // 42px（72%~75%）
const GAP = 10; // 相邻按钮清晰间隙

interface ThumbArcButtonDef {
  action: InputAction;
  iconFile: string;
  size: number;
  /** 相对于右下角容器的 right / bottom 像素偏移 */
  right: number;
  bottom: number;
  ariaLabel: string;
}

const THUMB_ARC_BUTTONS: ThumbArcButtonDef[] = [
  // 主按钮 · 右下角核心位（1.0x）：普攻 / 剑图标
  {
    action: 'ATTACK',
    iconFile: 'btn_attack.png',
    size: MAIN_SIZE,
    right: 0,
    bottom: 0,
    ariaLabel: 'Attack',
  },
  // 副按钮 2 · 底部中间位（0.73x）：冲刺 / 奔跑小人
  {
    action: 'DASH',
    iconFile: 'btn_dash.png',
    size: SUB_SIZE,
    right: MAIN_SIZE + GAP,
    bottom: 2,
    ariaLabel: 'Dash',
  },
  // 副按钮 1 · 底部最左侧（0.73x）：防御 / 盾牌（对应第二技护盾 SKILL2）
  {
    action: 'SKILL2',
    iconFile: 'btn_guard.png',
    size: SUB_SIZE,
    right: MAIN_SIZE + SUB_SIZE + GAP * 2,
    bottom: 2,
    ariaLabel: 'Guard Skill',
  },
  // 副按钮 3 · 中上内弧位（0.73x）：战技 / 扇形爆发（冲刺右上方、普攻左上方 45°）
  {
    action: 'SKILL',
    iconFile: 'btn_skill.png',
    size: SUB_SIZE,
    right: Math.round(MAIN_SIZE * 0.86),
    bottom: Math.round(MAIN_SIZE * 0.88),
    ariaLabel: 'Skill',
  },
  // 副按钮 4 · 右侧最上方（0.73x）：终结技 / 球棒重击（主普攻正上方略微左偏）
  {
    action: 'ULTIMATE',
    iconFile: 'btn_ultimate.png',
    size: SUB_SIZE,
    right: 6,
    bottom: MAIN_SIZE + GAP + 2,
    ariaLabel: 'Ultimate',
  },
];

export function TouchControls({ inputManager }: TouchControlsProps) {
  const zoneRef = useRef<HTMLDivElement | null>(null);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [pressedMap, setPressedMap] = useState<Partial<Record<InputAction, boolean>>>({});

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
      color: '#a855f7',
      size: 92,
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

  const setPressed = (action: InputAction, down: boolean) => {
    setPressedMap((prev) => (prev[action] === down ? prev : { ...prev, [action]: down }));
    inputManager.setVirtualAction(action, down);
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-25">
      {/* 左下半屏 nipplejs 动态浮动摇杆热区 + 静态摇杆底盘视觉指引 */}
      <div
        ref={zoneRef}
        className="pointer-events-auto absolute left-0 bottom-0 w-[44%] h-[54%] touch-none"
      >
        <img
          src={uiAssetUrl('battle/joystick_base.png')}
          alt=""
          draggable={false}
          className="pointer-events-none absolute left-8 bottom-6 w-[74px] h-[74px] object-contain opacity-65"
        />
      </div>

      {/* 右下角单一锚定容器：1 主键 + 4 副键拇指扇形弧线（纯图标，无文字/字母） */}
      <div
        className="pointer-events-none absolute"
        style={{
          right: 16,
          bottom: 14,
          width: MAIN_SIZE + SUB_SIZE * 2 + GAP * 2,
          height: MAIN_SIZE + SUB_SIZE + GAP + 4,
        }}
      >
        {THUMB_ARC_BUTTONS.map((btn) => {
          const isPressed = !!pressedMap[btn.action];
          return (
            <button
              key={btn.action}
              type="button"
              aria-label={btn.ariaLabel}
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                setPressed(btn.action, true);
              }}
              onPointerUp={(e) => {
                e.preventDefault();
                setPressed(btn.action, false);
              }}
              onPointerCancel={() => setPressed(btn.action, false)}
              className="pointer-events-auto absolute rounded-full select-none touch-none cursor-pointer"
              style={{
                right: btn.right,
                bottom: btn.bottom,
                width: btn.size,
                height: btn.size,
                padding: 0,
                border: 'none',
                background: 'transparent',
                transform: isPressed ? 'scale(1.13)' : 'scale(1)',
                filter: isPressed
                  ? 'brightness(1.32) drop-shadow(0 0 10px rgba(242,209,139,0.95))'
                  : 'drop-shadow(0 3px 6px rgba(0,0,0,0.65))',
                transition: 'transform 70ms ease-out, filter 70ms ease-out',
              }}
            >
              <img
                src={uiAssetUrl(`battle/${btn.iconFile}`)}
                alt=""
                draggable={false}
                className="w-full h-full object-contain pointer-events-none"
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}

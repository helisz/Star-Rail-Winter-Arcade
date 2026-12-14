import { useEffect, useRef, useState } from 'react';
import nipplejs from 'nipplejs';
import type { InputManager } from '../game/InputManager';
import type { InputAction } from '../game/types';
import { useGameUIStore } from '../store/useGameUIStore';
import { uiAssetUrl } from './StageMapScreen';

interface TouchControlsProps {
  inputManager: InputManager | null;
  skill2Cooldown?: number;
  skill2CooldownMax?: number;
}

/**
 * 右下角战斗操作按钮布局（拇指扇形弧线 Thumb-Arc）：
 * - 单一右下角锚定容器，整体放大 1.2x（origin-bottom-right 保持离右/下屏幕边框距离不变）
 * - 底部水平三键自左向右：[防御/盾牌(含冷却环与冷却黑白)] → [冲刺/奔跑] → [普攻/剑]
 * - 中上内弧位：[战技/扇形爆发(底部显示当前 SP 可用次数)]
 * - 右侧最上方：[跳跃(新图标 btn_jump.png)]
 * - 按下反馈：放大 1.13x + 亮度提升 1.32x + 金色辉光
 */
const MAIN_SIZE = 58; // 主按钮直径（基准）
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
  // 副按钮 1 · 底部最左侧（0.73x）：防御 / 盾牌（对应护盾 SKILL2，带冷却环与冷却期黑白）
  {
    action: 'SKILL2',
    iconFile: 'btn_guard.png',
    size: SUB_SIZE,
    right: MAIN_SIZE + SUB_SIZE + GAP * 2,
    bottom: 2,
    ariaLabel: 'Guard Skill',
  },
  // 副按钮 3 · 中上内弧位（0.73x）：战技 / 扇形爆发（底部显示 SP 可用次数）
  {
    action: 'SKILL',
    iconFile: 'btn_skill.png',
    size: SUB_SIZE,
    right: Math.round(MAIN_SIZE * 0.86),
    bottom: Math.round(MAIN_SIZE * 0.88),
    ariaLabel: 'Skill',
  },
  // 副按钮 4 · 右侧最上方（0.73x）：跳跃（主普攻正上方略微左偏）
  {
    action: 'JUMP',
    iconFile: 'btn_jump.png',
    size: SUB_SIZE,
    right: 6,
    bottom: MAIN_SIZE + GAP + 2,
    ariaLabel: 'Jump',
  },
];

export function TouchControls({
  inputManager,
  skill2Cooldown = 0,
  skill2CooldownMax = 3.2,
}: TouchControlsProps) {
  const zoneRef = useRef<HTMLDivElement | null>(null);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [pressedMap, setPressedMap] = useState<Partial<Record<InputAction, boolean>>>({});
  const sp = useGameUIStore((s) => s.sp);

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
      color: '#2A7B76', // 主色调深绿色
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

  const shieldOnCd = skill2Cooldown > 0.05;
  const shieldCdRatio =
    shieldOnCd && skill2CooldownMax > 0
      ? Math.max(0, Math.min(1, skill2Cooldown / skill2CooldownMax))
      : 0;
  // 冷却完成度（0 -> 100%，冷却环顺时针填满）
  const shieldReadyPct = (1 - shieldCdRatio) * 100;

  return (
    <div className="pointer-events-none absolute inset-0 z-25">
      {/* 左下半屏 nipplejs 深绿色动态浮动摇杆热区 + 主色调深绿摇杆底盘指引 */}
      <div
        ref={zoneRef}
        className="pointer-events-auto absolute left-0 bottom-0 w-[44%] h-[54%] touch-none"
      >
        <div
          className="pointer-events-none absolute left-8 bottom-6 w-[74px] h-[74px] rounded-full flex items-center justify-center"
          style={{
            background: 'radial-gradient(circle, rgba(42,123,118,0.28) 0%, rgba(20,58,56,0.45) 100%)',
            border: '2px solid rgba(72,184,176,0.65)',
            boxShadow: 'inset 0 0 10px rgba(42,123,118,0.45), 0 2px 8px rgba(0,0,0,0.45)',
          }}
        >
          <div
            className="w-[28px] h-[28px] rounded-full"
            style={{
              background: 'radial-gradient(circle at 35% 35%, #48B8B0, #1f5c58)',
              border: '2px solid rgba(201,166,107,0.75)',
              boxShadow: '0 2px 4px rgba(0,0,0,0.55)',
            }}
          />
        </div>
      </div>

      {/* 右下角单一锚定容器：整体放大 20%（scale 1.2），origin-bottom-right 保持离右/下屏幕边框距离不变 */}
      <div
        className="pointer-events-none absolute"
        style={{
          right: 16,
          bottom: 14,
          width: MAIN_SIZE + SUB_SIZE * 2 + GAP * 2,
          height: MAIN_SIZE + SUB_SIZE + GAP + 4,
          transform: 'scale(1.2)',
          transformOrigin: 'bottom right',
        }}
      >
        {THUMB_ARC_BUTTONS.map((btn) => {
          const isPressed = !!pressedMap[btn.action];
          const isShield = btn.action === 'SKILL2';
          const isSpSkill = btn.action === 'SKILL';
          const isShieldGray = isShield && shieldOnCd;
          const isSkillEmpty = isSpSkill && sp <= 0;

          let filterValue = 'drop-shadow(0 3px 6px rgba(0,0,0,0.65))';
          if (isShieldGray) {
            filterValue = 'grayscale(1) brightness(0.72) drop-shadow(0 2px 4px rgba(0,0,0,0.6))';
          } else if (isPressed) {
            filterValue = 'brightness(1.32) drop-shadow(0 0 10px rgba(242,209,139,0.95))';
          } else if (isSkillEmpty) {
            filterValue = 'brightness(0.68) drop-shadow(0 2px 4px rgba(0,0,0,0.6))';
          }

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
                transition: 'transform 70ms ease-out',
              }}
            >
              <img
                src={uiAssetUrl(`battle/${btn.iconFile}`)}
                alt=""
                draggable={false}
                className="w-full h-full object-contain pointer-events-none"
                style={{
                  filter: filterValue,
                  transition: 'filter 70ms ease-out',
                }}
              />

              {/* 盾牌冷却环（冷却期间外圈环状进度 + 居中倒计时） */}
              {isShield && shieldOnCd && (
                <div
                  className="pointer-events-none absolute -inset-[2px] rounded-full flex items-center justify-center"
                  style={{
                    background: `conic-gradient(rgba(72,184,176,0.95) ${shieldReadyPct * 3.6}deg, rgba(12,16,24,0.45) 0deg)`,
                    WebkitMaskImage:
                      'radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2px))',
                    maskImage:
                      'radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2px))',
                  }}
                />
              )}

              {/* SP 战技底部可用次数角标 */}
              {isSpSkill && (
                <div
                  className={`pointer-events-none absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 min-w-[16px] h-[13px] flex items-center justify-center text-[8px] font-black leading-none border ${
                    sp > 0
                      ? 'bg-[#14232a]/95 border-[#48B8B0] text-[#F2D18B]'
                      : 'bg-[#14171f]/90 border-slate-600 text-slate-400'
                  }`}
                  style={{ boxShadow: '0 1px 2px rgba(0,0,0,0.85)' }}
                >
                  {sp}
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

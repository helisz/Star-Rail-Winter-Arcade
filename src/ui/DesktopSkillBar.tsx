/**
 * 桌面端技能栏（非触屏）
 *
 * 与 TouchControls 的 ARPG 扇形轮盘不同：桌面鼠标操作不需要拇指热区，
 * 改成底部一排正方形技能格，每格右下角放粗体按键提示。
 *
 * 风格对齐现有 UI：深底 #2B303A + 金色描边 #c89b3c + 青色强调 #48B8B0。
 */

import { MAX_ENERGY } from '../game/constants';
import type { InputManager } from '../game/InputManager';
import type { InputAction } from '../game/types';
import { useGameUIStore } from '../store/useGameUIStore';

interface DesktopSkillBarProps {
  /** 主动技能槽（不含普攻） */
  skills: DesktopSkillSlot[];
  inputManager: InputManager | null;
  /** skill2 剩余冷却（秒），0 表示可用 */
  skill2Cooldown?: number;
  /** skill2 冷却总时长（秒） */
  skill2CooldownMax?: number;
}

export interface DesktopSkillSlot {
  action: InputAction;
  /** 按键提示，如 "L"、"Shift"、"U" */
  keyLabel: string;
  /** 中文名，如 "战技" */
  name: string;
  icon: React.ReactNode;
  /** 主色（图标 + 辉光） */
  color: string;
  /** 底色 */
  bgColor: string;
  /** 描边色 */
  borderColor: string;
  /** 充能/次数角标；0 或 undefined 不显示 */
  charges?: number;
  /** 冷却进度 0~1（1 = 刚触发） */
  cooldownRatio?: number;
}

// ==================== 图标 ====================
const AttackIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M14.5 17.5L3 6V3h3l11.5 11.5" />
    <path d="M13 19l6-6" />
    <path d="M16 16l4 4" />
    <path d="M19 21l2-2" />
  </svg>
);

const SkillIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M12 2L2 7l10 5 10-5-10-5z" />
    <path d="M2 17l10 5 10-5" />
    <path d="M2 12l10 5 10-5" />
  </svg>
);

const DashIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M5 12h14" />
    <path d="M12 5l7 7-7 7" />
  </svg>
);

const JumpIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M12 19V5" />
    <path d="M5 12l7-7 7 7" />
  </svg>
);

const GuardIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
  </svg>
);

const UltimateIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M12 2v6" />
    <path d="M12 22v-6" />
    <path d="M2 12h6" />
    <path d="M22 12h-6" />
    <circle cx="12" cy="12" r="4" />
  </svg>
);

// ==================== 默认槽位配置 ====================
export function buildDefaultSkillSlots(): DesktopSkillSlot[] {
  return [
    {
      action: 'ATTACK',
      keyLabel: 'J',
      name: '普攻',
      icon: <AttackIcon />,
      color: '#F2D18B',
      bgColor: '#2B303A',
      borderColor: '#c89b3c',
    },
    {
      action: 'SKILL',
      keyLabel: 'L',
      name: '战技',
      icon: <SkillIcon />,
      color: '#48B8B0',
      bgColor: '#1d4c49',
      borderColor: '#2a7b76',
    },
    {
      action: 'SKILL2',
      keyLabel: 'U',
      name: '第二技',
      icon: <GuardIcon />,
      color: '#F2D18B',
      bgColor: '#2B303A',
      borderColor: '#c89b3c',
    },
    {
      action: 'DASH',
      keyLabel: '⇧',
      name: '冲刺',
      icon: <DashIcon />,
      color: '#48B8B0',
      bgColor: '#25323d',
      borderColor: '#2a7b76',
    },
    {
      action: 'JUMP',
      keyLabel: 'K',
      name: '跳跃',
      icon: <JumpIcon />,
      color: '#C9A66B',
      bgColor: '#382f24',
      borderColor: '#8b6914',
    },
    {
      action: 'ULTIMATE',
      keyLabel: 'R',
      name: '终结技',
      icon: <UltimateIcon />,
      color: '#E6A5C9',
      bgColor: '#38232f',
      borderColor: '#a45c85',
    },
  ];
}

// 缩到原尺寸的 60%（54 → 32）。重算尺寸而非 CSS scale：
// scale 会改变包围盒中心点，指针命中区与角标定位全都要跟着偏移。
const CELL = 32;
const GAP = 5;

export function DesktopSkillBar({
  skills,
  inputManager,
  skill2Cooldown = 0,
  skill2CooldownMax = 1,
}: DesktopSkillBarProps) {
  const sp = useGameUIStore((s) => s.sp);
  const currentCharacter = useGameUIStore((s) => s.currentCharacter);
  const activeSquad = useGameUIStore((s) => s.activeSquad);
  const infiniteResources = useGameUIStore((s) => s.devFlags.infiniteResources);
  const activeMember = activeSquad.find((m) => m.id === currentCharacter) ?? activeSquad[0];
  const ultReady =
    infiniteResources || ((activeMember?.alive ?? false) && (activeMember?.energy ?? 0) >= MAX_ENERGY);

  const press = (action: InputAction, down: boolean) => {
    inputManager?.setVirtualAction(action, down);
  };

  return (
    <div
      className="pointer-events-none absolute z-25 flex items-end"
      style={{ right: 24, bottom: 24, gap: GAP }}
    >
      {skills.map((slot) => {
        const liveRatio =
          slot.action === 'SKILL2' && skill2CooldownMax > 0
            ? Math.max(0, Math.min(1, skill2Cooldown / skill2CooldownMax))
            : (slot.cooldownRatio ?? 0);
        const onCooldown = liveRatio > 0.001;
        const cdSeconds =
          slot.action === 'SKILL2' && onCooldown ? Math.ceil(skill2Cooldown) : 0;
        const isSkillUnavailable = slot.action === 'SKILL' && !infiniteResources && sp < 1;
        const isUltUnavailable = slot.action === 'ULTIMATE' && !ultReady;
        const isDisabledVisual = onCooldown || isSkillUnavailable || isUltUnavailable;
        const liveCharges = slot.action === 'SKILL' ? sp : slot.charges;

        return (
          <div key={slot.action} className="relative pointer-events-auto select-none">
            <button
              type="button"
              aria-label={`${slot.name} (${slot.keyLabel})`}
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                press(slot.action, true);
              }}
              onPointerUp={(e) => {
                e.preventDefault();
                press(slot.action, false);
              }}
              onPointerCancel={() => press(slot.action, false)}
              className={`relative flex items-center justify-center transition-all active:scale-110 active:brightness-125 ${
                slot.action === 'ULTIMATE' && ultReady ? 'animate-pulse' : ''
              }`}
              style={{
                width: CELL,
                height: CELL,
                borderRadius: 0,
                border: `2px solid ${isDisabledVisual ? '#4a4f5a' : slot.borderColor}`,
                background: `linear-gradient(160deg, ${slot.bgColor}CC, rgba(22,25,32,0.82))`,
                boxShadow: isDisabledVisual
                  ? 'inset 0 0 8px rgba(0,0,0,0.8)'
                  : `inset 0 0 0 1px rgba(201,166,107,0.3), 0 3px 0 #101318, 0 0 10px ${slot.color}28`,
                color: isDisabledVisual ? '#5b6270' : slot.color,
                filter: isDisabledVisual ? 'grayscale(0.8)' : 'none',
              }}
            >
              {/* 冷却扫描遮罩（直角） */}
              {onCooldown && (
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ borderRadius: 0 }}
                >
                  <div
                    className="absolute inset-x-0 bottom-0"
                    style={{
                      height: `${liveRatio * 100}%`,
                      background: 'rgba(10,12,18,0.72)',
                      transition: 'height 80ms linear',
                    }}
                  />
                </div>
              )}

              {/* 图标按格子缩小，角标字号保持原样 */}
              <span className="relative" style={{ fontSize: 13 }}>
                {slot.icon}
              </span>

              {/* 冷却秒数 */}
              {cdSeconds > 0 && (
                <span
                  className="absolute inset-0 flex items-center justify-center font-black"
                  style={{
                    fontSize: 11,
                    color: '#F2D18B',
                    textShadow: '0 1px 3px rgba(0,0,0,0.95)',
                  }}
                >
                  {cdSeconds}
                </span>
              )}

              {/* 实时 SP 充能角标（直角） */}
              {!!liveCharges && liveCharges > 0 && !onCooldown && (
                <div
                  className="absolute flex items-center justify-center font-bold"
                  style={{
                    top: -6,
                    left: -6,
                    width: 16,
                    height: 16,
                    borderRadius: 0,
                    fontSize: 10,
                    color: '#ffffff',
                    backgroundColor: slot.borderColor,
                    border: '1px solid rgba(0,0,0,0.75)',
                    textShadow: '0 1px 2px rgba(0,0,0,0.85)',
                    boxShadow: '0 2px 0 rgba(0,0,0,0.65)',
                  }}
                >
                  {liveCharges}
                </div>
              )}

              {/* 右下角粗体按键提示（直角） */}
              <kbd
                className="absolute font-black leading-none"
                style={{
                  right: -5,
                  bottom: -6,
                  padding: '2px 4px',
                  minWidth: 18,
                  textAlign: 'center',
                  fontSize: 11,
                  letterSpacing: '0.02em',
                  color: '#0d1117',
                  background: `linear-gradient(180deg, #f5e5c0, ${slot.color})`,
                  border: '1px solid rgba(0,0,0,0.75)',
                  borderRadius: 0,
                  boxShadow: '0 2px 0 rgba(0,0,0,0.75)',
                  fontFamily:
                    'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                }}
              >
                {slot.keyLabel}
              </kbd>
            </button>
          </div>
        );
      })}
    </div>
  );
}

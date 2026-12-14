import type { BattleItemId, InputAction } from './types';

export interface InputSnapshot {
  moveX: number;
  moveY: number;
  held: Record<InputAction, boolean>;
  justPressed: Record<InputAction, boolean>;
}

const ALL_ACTIONS: InputAction[] = [
  'ATTACK',
  'JUMP',
  'SKILL',
  'ULTIMATE',
  'DASH',
  'SKILL2',
  'SWITCH_PREV',
  'SWITCH_NEXT',
];

const KEY_TO_ACTION: Record<string, InputAction> = {
  KeyJ: 'ATTACK',
  KeyK: 'JUMP',
  KeyL: 'SKILL',
  KeyR: 'ULTIMATE',
  ShiftLeft: 'DASH',
  ShiftRight: 'DASH',
  Space: 'DASH',
  KeyU: 'SKILL2',
  // Q/E 切人已停用：开拓者固定上场，其余两名队员不可操作
};

/** 战前道具快捷键：Z / X / C（原 1/2/3 已让给三人大招） */
const KEY_TO_ITEM: Record<string, BattleItemId> = {
  KeyZ: 'heal_spray',
  KeyX: 'thaw_agent',
  KeyC: 'energy_drink',
};

/** 数字键 1 / 2 / 3 → 队伍槽位索引，用于瞬发对应角色大招 */
const KEY_TO_ULT_SLOT: Record<string, number> = {
  Digit1: 0,
  Digit2: 1,
  Digit3: 2,
};

function createEmptyActionMap(): Record<InputAction, boolean> {
  return {
    ATTACK: false,
    JUMP: false,
    SKILL: false,
    ULTIMATE: false,
    DASH: false,
    SKILL2: false,
    SWITCH_PREV: false,
    SWITCH_NEXT: false,
  };
}

/**
 * 统一输入管理器：
 * 屏蔽底层键盘与移动端 nipplejs / 虚拟按键差异，
 * 业务层严禁直接监听 keydown / touchstart，只读取 InputManager 输出。
 */
export class InputManager {
  private keysDown = new Set<string>();
  private virtualVector = { x: 0, y: 0 };
  private virtualActionsHeld = createEmptyActionMap();
  private prevHeld = createEmptyActionMap();
  private bufferedJustPressed = createEmptyActionMap();
  private onPauseToggle?: () => void;
  private onItemShortcut?: (itemId: BattleItemId) => void;
  private onUltimateShortcut?: (slotIndex: number) => void;
  private onDirectionTap?: () => void;

  // 双击方向键冲刺检测
  private lastTapDir: { key: string; time: number } | null = null;
  private mounted = false;

  constructor(
    onPauseToggle?: () => void,
    onItemShortcut?: (itemId: BattleItemId) => void,
    onDirectionTap?: () => void,
    onUltimateShortcut?: (slotIndex: number) => void
  ) {
    this.onPauseToggle = onPauseToggle;
    this.onItemShortcut = onItemShortcut;
    this.onDirectionTap = onDirectionTap;
    this.onUltimateShortcut = onUltimateShortcut;
  }

  public mount(): void {
    if (this.mounted) return;
    this.mounted = true;
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
  }

  public unmount(): void {
    if (!this.mounted) return;
    this.mounted = false;
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.reset();
  }

  public reset(): void {
    this.keysDown.clear();
    this.virtualVector = { x: 0, y: 0 };
    this.virtualActionsHeld = createEmptyActionMap();
    this.prevHeld = createEmptyActionMap();
    this.bufferedJustPressed = createEmptyActionMap();
  }

  public setVirtualMove(x: number, y: number): void {
    const mag = Math.hypot(x, y);
    if (mag > 1) {
      this.virtualVector.x = x / mag;
      this.virtualVector.y = y / mag;
    } else {
      this.virtualVector.x = x;
      this.virtualVector.y = y;
    }
  }

  public setVirtualAction(action: InputAction, pressed: boolean): void {
    if (pressed && !this.virtualActionsHeld[action]) {
      this.bufferedJustPressed[action] = true;
    }
    this.virtualActionsHeld[action] = pressed;
  }

  public sample(): InputSnapshot {
    let kbX = 0;
    let kbY = 0;
    if (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft')) kbX -= 1;
    if (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight')) kbX += 1;
    if (this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp')) kbY -= 1;
    if (this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown')) kbY += 1;

    if (kbX !== 0 && kbY !== 0) {
      const inv = 1 / Math.SQRT2;
      kbX *= inv;
      kbY *= inv;
    }

    const useVirtual = Math.hypot(this.virtualVector.x, this.virtualVector.y) > 0.05;
    const moveX = useVirtual ? this.virtualVector.x : kbX;
    const moveY = useVirtual ? this.virtualVector.y : kbY;

    const held = createEmptyActionMap();
    const justPressed = createEmptyActionMap();

    for (const action of ALL_ACTIONS) {
      const kbHeld = this.isKeyboardActionHeld(action);
      const isHeld = kbHeld || this.virtualActionsHeld[action];
      held[action] = isHeld;
      justPressed[action] =
        this.bufferedJustPressed[action] || (isHeld && !this.prevHeld[action]);
      this.prevHeld[action] = isHeld;
      this.bufferedJustPressed[action] = false;
    }

    return { moveX, moveY, held, justPressed };
  }

  private isKeyboardActionHeld(action: InputAction): boolean {
    for (const [code, mapped] of Object.entries(KEY_TO_ACTION)) {
      if (mapped === action && this.keysDown.has(code)) {
        return true;
      }
    }
    return false;
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.code === 'Escape') {
      if (!e.repeat && this.onPauseToggle) {
        this.onPauseToggle();
      }
      return;
    }

    if (
      e.code === 'Space' ||
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    if (!e.repeat) {
      // 三人大招快捷键 1 / 2 / 3（瞬发，不切人）
      const ultSlot = KEY_TO_ULT_SLOT[e.code];
      if (ultSlot !== undefined) {
        e.preventDefault();
        this.onUltimateShortcut?.(ultSlot);
        return;
      }

      // 战前道具快捷键 Z / X / C
      const itemId = KEY_TO_ITEM[e.code];
      if (itemId && this.onItemShortcut) {
        this.onItemShortcut(itemId);
        return;
      }

      // 方向键点按回调（用于史瓦罗机械臂抓捕挣脱）
      if (
        e.code === 'KeyA' ||
        e.code === 'KeyD' ||
        e.code === 'KeyW' ||
        e.code === 'KeyS' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown'
      ) {
        this.onDirectionTap?.();
      }

      // 双击 A/D 或左右方向键触发冲刺
      if (
        e.code === 'KeyA' ||
        e.code === 'KeyD' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        const now = performance.now();
        if (this.lastTapDir && this.lastTapDir.key === e.code && now - this.lastTapDir.time < 220) {
          this.bufferedJustPressed.DASH = true;
          this.lastTapDir = null;
        } else {
          this.lastTapDir = { key: e.code, time: now };
        }
      }

      const action = KEY_TO_ACTION[e.code];
      if (action) {
        this.bufferedJustPressed[action] = true;
      }
    }

    this.keysDown.add(e.code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysDown.delete(e.code);
  };

  private handleBlur = (): void => {
    this.reset();
  };
}

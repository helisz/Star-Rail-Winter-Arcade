import type { CSSProperties } from 'react';

export function kitUrl(file: string): string {
  return `${import.meta.env.BASE_URL || './'}ui/kit/${file}`;
}

/** 华丽金青菱形顶饰大面板（9-slice，适配任意尺寸弹窗与信息面板） */
export function kitOrnatePanelStyle(): CSSProperties {
  return {
    borderStyle: 'solid',
    borderWidth: '18px 12px 13px 12px',
    borderImageSource: `url("${kitUrl('panel_ornate.png')}")`,
    borderImageSlice: '36 24 26 24 fill',
    borderImageRepeat: 'stretch',
    imageRendering: 'pixelated',
    backgroundColor: 'transparent',
  };
}

/** 竖向卡牌底板（9-slice，适合图鉴卡片、角色卡、抽卡结果卡） */
export function kitCardStyle(): CSSProperties {
  return {
    borderStyle: 'solid',
    borderWidth: '8px 7px',
    borderImageSource: `url("${kitUrl('card_portrait.png')}")`,
    borderImageSlice: '16 14 16 14 fill',
    borderImageRepeat: 'stretch',
    imageRendering: 'pixelated',
    backgroundColor: 'transparent',
  };
}

/** 通用像素按钮（9-slice：gold / teal / dark） */
export function kitBtnStyle(variant: 'gold' | 'teal' | 'dark'): CSSProperties {
  const file =
    variant === 'gold' ? 'btn_gold.png' : variant === 'teal' ? 'btn_teal.png' : 'btn_dark.png';
  return {
    borderStyle: 'solid',
    borderWidth: '5px 8px',
    borderImageSource: `url("${kitUrl(file)}")`,
    borderImageSlice: '8 10 8 10 fill',
    borderImageRepeat: 'stretch',
    imageRendering: 'pixelated',
    backgroundColor: 'transparent',
  };
}

/** 顶部青金菱形丝带标题栏 */
export function kitHeaderRibbonStyle(): CSSProperties {
  return {
    backgroundImage: `url("${kitUrl('header_ribbon.png')}")`,
    backgroundSize: '100% 100%',
    backgroundRepeat: 'no-repeat',
    imageRendering: 'pixelated',
  };
}

/** 顶部深青灰长条状态/货币底板（9-slice） */
export function kitTopBarStyle(): CSSProperties {
  return {
    borderStyle: 'solid',
    borderWidth: '5px 10px',
    borderImageSource: `url("${kitUrl('top_bar_dark.png')}")`,
    borderImageSlice: '10 14 10 14 fill',
    borderImageRepeat: 'stretch',
    imageRendering: 'pixelated',
    backgroundColor: 'transparent',
  };
}

/** 主菜单宽条按钮（active 金光箭头 / idle 深青框） */
export function kitMenuBarStyle(active: boolean): CSSProperties {
  const file = active ? 'menu_bar_active.png' : 'menu_bar_idle.png';
  return {
    backgroundImage: `url("${kitUrl(file)}")`,
    backgroundSize: '100% 100%',
    backgroundRepeat: 'no-repeat',
    imageRendering: 'pixelated',
  };
}

/** 方形物品/角色槽位（selected 发光 / gold 金角 / dark 普通） */
export function kitSlotStyle(variant: 'selected' | 'gold' | 'dark'): CSSProperties {
  const file =
    variant === 'selected'
      ? 'slot_selected.png'
      : variant === 'gold'
        ? 'slot_gold.png'
        : 'slot_dark.png';
  return {
    backgroundImage: `url("${kitUrl(file)}")`,
    backgroundSize: '100% 100%',
    backgroundRepeat: 'no-repeat',
    imageRendering: 'pixelated',
  };
}

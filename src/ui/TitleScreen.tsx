import type { CSSProperties } from 'react';
import { AudioManager } from '../game/AudioManager';
import { useGameUIStore } from '../store/useGameUIStore';
import { SharedAvatar, uiAssetUrl } from './StageMapScreen';

function titleAssetUrl(rel: string): string {
  return `${import.meta.env.BASE_URL || './'}ui/title/${rel}`;
}

/** 九宫格金色主按钮（开始征战专用，不含外部三角形） */
function goldButton9SliceStyle(): CSSProperties {
  return {
    borderStyle: 'solid',
    borderWidth: '9px 11px',
    borderImageSource: `url("${titleAssetUrl('btn_title_gold_9s.png')}")`,
    borderImageSlice: '22 24 22 24 fill',
    borderImageRepeat: 'stretch',
    imageRendering: 'pixelated',
    backgroundColor: 'transparent',
  };
}

/** 九宫格深蓝青按钮（整备/角色成长/光锥跃迁/成就/图鉴 统一样式） */
function blueButton9SliceStyle(): CSSProperties {
  return {
    borderStyle: 'solid',
    borderWidth: '9px 11px',
    borderImageSource: `url("${titleAssetUrl('btn_title_blue_9s.png')}")`,
    borderImageSlice: '22 24 22 24 fill',
    borderImageRepeat: 'stretch',
    imageRendering: 'pixelated',
    backgroundColor: 'transparent',
  };
}

/** 右侧金青大框（9-slice） */
function menuPanel9SliceStyle(): CSSProperties {
  return {
    borderStyle: 'solid',
    borderWidth: '22px 13px 14px 13px',
    borderImageSource: `url("${titleAssetUrl('menu_panel.png')}")`,
    borderImageSlice: '36 24 26 24 fill',
    borderImageRepeat: 'stretch',
    imageRendering: 'pixelated',
    backgroundColor: 'transparent',
  };
}

/** 按钮内左侧统一尺寸图标框 */
function MenuIconSlot({
  iconFile,
  gold = false,
  compact = false,
}: {
  iconFile: string;
  gold?: boolean;
  compact?: boolean;
}) {
  const boxSize = compact ? 26 : 34;
  return (
    <div
      className={`shrink-0 flex items-center justify-center border ${
        gold
          ? 'bg-[#2a2315]/85 border-[#F2D18B]/80'
          : 'bg-[#17212c]/90 border-[#3d7c80]/80'
      }`}
      style={{ width: boxSize, height: boxSize }}
    >
      <img
        src={titleAssetUrl(`icons/${iconFile}`)}
        alt=""
        draggable={false}
        className="w-[88%] h-[88%] object-contain"
        style={{ imageRendering: 'pixelated' }}
      />
    </div>
  );
}

export function TitleScreen() {
  const setScreen = useGameUIStore((s) => s.setScreen);
  const setModal = useGameUIStore((s) => s.setModal);
  const isDevEnabled = useGameUIStore((s) => s.isDevEnabled);
  const muted = useGameUIStore((s) => s.muted);
  const toggleMute = useGameUIStore((s) => s.toggleMute);
  const saveData = useGameUIStore((s) => s.saveData);

  const currency = saveData?.currency ?? { stellarJade: 0, credits: 0 };
  const tbChar = saveData?.characters.find((c) => c.id === 'trailblazer');
  const tbLevel = tbChar?.level ?? 1;

  const handleAction = (fn: () => void) => {
    AudioManager.unlock();
    AudioManager.playSfx('ui_click');
    fn();
  };

  return (
    <div className="absolute inset-0 z-30 overflow-hidden bg-[#131822]">
      {/* 全屏营地雪夜像素背景图（图 2） */}
      <img
        src={titleAssetUrl('bg_camp.jpg')}
        alt=""
        draggable={false}
        className="pointer-events-none absolute inset-0 w-full h-full object-cover"
        style={{ imageRendering: 'auto' }}
      />
      {/* 轻微暗角与底部文字可读性渐变 */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/20" />

      {/* 左上角 Logo（图 1，位置参考图 5） */}
      <div className="pointer-events-none absolute top-4 left-5 z-10 w-[34%] max-w-[330px]">
        <img
          src={titleAssetUrl('logo.png')}
          alt="星穹战纪 · 寒潮破阵"
          draggable={false}
          className="w-full h-auto drop-shadow-[0_4px_10px_rgba(0,0,0,0.75)]"
          style={{ imageRendering: 'pixelated' }}
        />
      </div>

      {/* 右上角角色与货币状态栏：采用与光锥跃迁一致的蓝色九宫格按钮样式，整体缩小至 75% */}
      <div
        className="absolute top-3 right-4 z-20 flex items-center gap-3 px-2 py-0.5 text-xs origin-top-right"
        style={{
          ...blueButton9SliceStyle(),
          transform: 'scale(0.75)',
        }}
      >
        <div className="flex items-center gap-1.5 pr-1 border-r border-slate-600/60">
          <SharedAvatar id="trailblazer" size={24} />
          <div className="leading-tight">
            <div className="text-[10px] font-bold text-[#F2D18B]">开拓者 Lv.{tbLevel}</div>
          </div>
        </div>

        <div className="flex items-center gap-1 text-[11px] font-bold text-[#F2D18B]">
          <img
            src={uiAssetUrl('icons/stellar_jade.png')}
            alt=""
            className="w-4 h-4 object-contain"
            style={{ imageRendering: 'pixelated' }}
          />
          <span>{currency.stellarJade.toLocaleString()}</span>
        </div>

        <div className="flex items-center gap-1 text-[11px] font-bold text-[#C9A66B]">
          <img
            src={uiAssetUrl('icons/credits.png')}
            alt=""
            className="w-4 h-4 object-contain"
            style={{ imageRendering: 'pixelated' }}
          />
          <span>{currency.credits.toLocaleString()}</span>
        </div>

        <div className="flex items-center gap-1 pl-1 border-l border-slate-600/60">
          <button
            type="button"
            onClick={() => {
              AudioManager.unlock();
              toggleMute();
              AudioManager.setMuted(!muted);
            }}
            title={muted ? '取消静音' : '静音'}
            className="w-6 h-6 flex items-center justify-center text-xs text-[#F2D18B] hover:brightness-125 cursor-pointer"
          >
            {muted ? '🔇' : '🔊'}
          </button>
          {isDevEnabled && (
            <button
              type="button"
              onClick={() => handleAction(() => setModal('DEV_TOOLS'))}
              title="DEV 调试面板"
              className="px-1.5 h-6 flex items-center justify-center text-[10px] font-bold text-rose-300 border border-rose-400/50 bg-rose-950/50 hover:brightness-125 cursor-pointer"
            >
              DEV
            </button>
          )}
        </div>
      </div>

      {/* 右侧主菜单大框：宽度增宽 25%（380px）后整体尺寸缩小至 75%，靠右对齐 */}
      <div
        className="absolute right-4 top-1/2 z-20 w-[40%] max-w-[380px] min-w-[322px] px-2.5 pt-2 pb-3 flex flex-col gap-2 origin-right"
        style={{
          ...menuPanel9SliceStyle(),
          transform: 'translateY(-46%) scale(0.75)',
        }}
      >
        {/* 1. 开始征战（金色九宫格按钮 + 外部左侧三角形 + icon1） */}
        <div className="relative">
          <img
            src={titleAssetUrl('gold_arrow.png')}
            alt=""
            draggable={false}
            className="pointer-events-none absolute -left-[22px] top-1/2 -translate-y-1/2 w-[16px] h-auto drop-shadow-[0_0_6px_rgba(242,209,139,0.9)]"
            style={{ imageRendering: 'pixelated' }}
          />
          <button
            type="button"
            data-testid="btn-start-campaign"
            onClick={() => handleAction(() => setScreen('STAGE_MAP'))}
            className="w-full px-1.5 py-1 text-left cursor-pointer flex items-center gap-2.5 active:scale-[1.03] active:brightness-125 hover:brightness-110 transition-all"
            style={goldButton9SliceStyle()}
          >
            <MenuIconSlot iconFile="icon_campaign.png" gold />
            <div className="flex-1 min-w-0 leading-tight">
              <div className="text-[15px] font-black tracking-wider text-[#FFF7E0] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                开始征战
              </div>
              <div className="text-[8px] font-bold tracking-widest text-[#F2D18B]/90">
                START EXPEDITION
              </div>
            </div>
            <span className="text-[9px] font-black text-[#F2D18B] leading-tight text-right pr-0.5">
              PRESS
              <br />
              START
            </span>
          </button>
        </div>

        {/* 2 & 3. 整备 + 角色成长（蓝色九宫格按钮，同一行，依次放 icon2 & icon3） */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => handleAction(() => setScreen('ARMORY'))}
            className="w-full px-1 py-1 text-left cursor-pointer flex items-center gap-1.5 active:scale-[1.03] active:brightness-125 hover:brightness-110 transition-all"
            style={blueButton9SliceStyle()}
          >
            <MenuIconSlot iconFile="icon_armory.png" compact />
            <span className="text-[12px] font-extrabold text-white tracking-wide truncate drop-shadow-[0_1px_1px_#000]">
              整备
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleAction(() => setScreen('GROWTH'))}
            className="w-full px-1 py-1 text-left cursor-pointer flex items-center gap-1.5 active:scale-[1.03] active:brightness-125 hover:brightness-110 transition-all"
            style={blueButton9SliceStyle()}
          >
            <MenuIconSlot iconFile="icon_growth.png" compact />
            <span className="text-[12px] font-extrabold text-white tracking-wide truncate drop-shadow-[0_1px_1px_#000]">
              角色成长
            </span>
          </button>
        </div>

        {/* 4. 光锥跃迁（蓝色九宫格按钮，独立一行，放 icon4） */}
        <button
          type="button"
          onClick={() => handleAction(() => setScreen('GACHA'))}
          className="w-full px-1.5 py-1 text-left cursor-pointer flex items-center gap-2.5 active:scale-[1.03] active:brightness-125 hover:brightness-110 transition-all"
          style={blueButton9SliceStyle()}
        >
          <MenuIconSlot iconFile="icon_gacha.png" />
          <div className="flex-1 min-w-0 leading-tight">
            <div className="text-[13px] font-extrabold tracking-wider text-white drop-shadow-[0_1px_1px_#000]">
              光锥跃迁
            </div>
            <div className="text-[8px] font-bold tracking-widest text-[#7dd3fc]/80">
              LIGHT CONE WARP
            </div>
          </div>
        </button>

        {/* 5 & 6. 成就 + 图鉴（蓝色九宫格按钮，同一行，依次放 icon5 & icon6） */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => handleAction(() => setScreen('ACHIEVEMENT'))}
            className="w-full px-1 py-1 text-left cursor-pointer flex items-center gap-1.5 active:scale-[1.03] active:brightness-125 hover:brightness-110 transition-all"
            style={blueButton9SliceStyle()}
          >
            <MenuIconSlot iconFile="icon_achievement.png" compact />
            <span className="text-[12px] font-extrabold text-white tracking-wide truncate drop-shadow-[0_1px_1px_#000]">
              成就
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleAction(() => setScreen('GALLERY'))}
            className="w-full px-1 py-1 text-left cursor-pointer flex items-center gap-1.5 active:scale-[1.03] active:brightness-125 hover:brightness-110 transition-all"
            style={blueButton9SliceStyle()}
          >
            <MenuIconSlot iconFile="icon_gallery.png" compact />
            <span className="text-[12px] font-extrabold text-white tracking-wide truncate drop-shadow-[0_1px_1px_#000]">
              图鉴
            </span>
          </button>
        </div>
      </div>

      {/* 底部单行英文版权信息（已去除小字按键提示） */}
      <div className="pointer-events-none absolute bottom-1.5 inset-x-0 z-20 flex justify-center">
        <div className="px-4 py-0.5 text-[9px] text-slate-300/90 whitespace-nowrap bg-black/45 tracking-wide">
          © 2026 Star Rail Knights Project · Beat &apos;em Up Arcade · Jarilo-VI Chapter
        </div>
      </div>
    </div>
  );
}

import { AudioManager } from '../game/AudioManager';
import { useGameUIStore } from '../store/useGameUIStore';

export function TitleScreen() {
  const setScreen = useGameUIStore((s) => s.setScreen);
  const setModal = useGameUIStore((s) => s.setModal);
  const isDevEnabled = useGameUIStore((s) => s.isDevEnabled);
  const muted = useGameUIStore((s) => s.muted);
  const toggleMute = useGameUIStore((s) => s.toggleMute);

  const handleAction = (fn: () => void) => {
    AudioManager.unlock();
    AudioManager.playSfx('ui_click');
    fn();
  };

  return (
    <div className="absolute inset-0 z-30 flex flex-col justify-between overflow-hidden bg-gradient-to-b from-[#131822] via-[#1f2937] to-[#2B303A] safe-x py-5">
      {/* 赛博雪原装饰层 */}
      <div className="pointer-events-none absolute inset-0 opacity-35">
        <div className="absolute top-12 left-[10%] h-24 w-24 border border-[#2A7B76]/50 rotate-45" />
        <div className="absolute bottom-16 right-[12%] h-32 w-32 border border-[#C9A66B]/40 rotate-12" />
        <div className="absolute inset-x-0 bottom-[28%] h-[2px] bg-gradient-to-r from-transparent via-[#48B8B0] to-transparent" />
      </div>

      {/* 顶部栏 */}
      <div className="relative z-10 flex items-center justify-between">
        <div className="pixel-panel px-3 py-1 text-xs text-[#48B8B0] tracking-widest">
          PHASE 1 · ARCADE PROTOTYPE
        </div>
        <button
          type="button"
          onClick={() => {
            AudioManager.unlock();
            toggleMute();
            AudioManager.setMuted(!muted);
          }}
          className="pixel-btn px-3 py-1 text-xs text-[#F2D18B] cursor-pointer"
        >
          {muted ? '🔇 静音' : '🔊 音效'}
        </button>
      </div>

      {/* 中央标题与主菜单 */}
      <div className="relative z-10 flex flex-col items-center text-center my-auto">
        <p className="text-xs tracking-[0.3em] text-[#48B8B0] uppercase mb-1">
          Star Rail Knights: Winter Arcade
        </p>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-widest text-[#F2D18B] drop-shadow-[0_4px_0_#101318] mb-2">
          星穹战纪：寒潮破阵
        </h1>
        <p className="text-xs sm:text-sm text-slate-300 mb-6 max-w-lg">
          雅利洛-VI · 2.5D 像素横版清版动作 × 3 人小队连携切换
        </p>

        <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3 w-full max-w-xl">
          <button
            type="button"
            data-testid="btn-start-campaign"
            onClick={() => handleAction(() => setScreen('STAGE_MAP'))}
            className="pixel-btn-jade px-7 py-3 text-base font-bold tracking-wider text-white cursor-pointer w-56 sm:w-auto"
          >
            ⚔ 开始征战
          </button>

          <button
            type="button"
            onClick={() => handleAction(() => setScreen('ARMORY'))}
            className="pixel-btn px-5 py-3 text-sm font-bold text-[#F2D18B] cursor-pointer w-56 sm:w-auto"
          >
            🛡 武器库整备
          </button>

          <button
            type="button"
            onClick={() => handleAction(() => setScreen('GACHA'))}
            className="pixel-btn px-5 py-3 text-sm font-bold text-[#F2D18B] cursor-pointer w-56 sm:w-auto"
          >
            ✦ 光锥跃迁
          </button>

          <button
            type="button"
            onClick={() => handleAction(() => setScreen('GROWTH'))}
            className="pixel-btn px-5 py-3 text-sm font-bold text-[#F2D18B] cursor-pointer w-56 sm:w-auto"
          >
            📈 角色成长
          </button>

          {isDevEnabled && (
            <button
              type="button"
              onClick={() => handleAction(() => setModal('DEV_TOOLS'))}
              className="pixel-btn px-4 py-3 text-sm font-bold text-rose-300 cursor-pointer w-56 sm:w-auto"
            >
              ⚙ DEV 调试
            </button>
          )}
        </div>
      </div>

      {/* 底部键位速览 */}
      <div className="relative z-10 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-slate-300/90">
        <span>[WASD] 2.5D移动</span>
        <span>[J] 三连击</span>
        <span>[K] 跳跃</span>
        <span>[L] 战技(-1SP)</span>
        <span>[Shift/Space] 冲刺取消</span>
        <span>[U] 防御/精准弹反</span>
        <span>[R] 终结技</span>
        <span>[Q/E] 切换队友</span>
      </div>
    </div>
  );
}

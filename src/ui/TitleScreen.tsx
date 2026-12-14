import { AudioManager } from '../game/AudioManager';
import { useGameUIStore } from '../store/useGameUIStore';

export function TitleScreen() {
  const setScreen = useGameUIStore((s) => s.setScreen);
  const setModal = useGameUIStore((s) => s.setModal);
  const isDevEnabled = useGameUIStore((s) => s.isDevEnabled);
  const muted = useGameUIStore((s) => s.muted);
  const toggleMute = useGameUIStore((s) => s.toggleMute);
  const saveData = useGameUIStore((s) => s.saveData);

  const currency = saveData?.currency ?? { stellarJade: 0, credits: 0 };

  const handleAction = (fn: () => void) => {
    AudioManager.unlock();
    AudioManager.playSfx('ui_click');
    fn();
  };

  return (
    <div className="absolute inset-0 z-30 flex overflow-hidden bg-gradient-to-b from-[#131822] via-[#1f2937] to-[#2B303A] safe-x">
      {/* 动态背景层 */}
      <div className="pointer-events-none absolute inset-0 opacity-40">
        <div className="absolute top-0 left-0 right-0 h-24 bg-gradient-to-b from-[#2A7B76]/20 to-transparent" />
        {Array.from({ length: 20 }).map((_, i) => (
          <div
            key={i}
            className="absolute w-0.5 h-0.5 bg-white rounded-full animate-pulse"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              animationDelay: `${Math.random() * 2}s`,
              opacity: 0.3 + Math.random() * 0.4,
            }}
          />
        ))}
        <div className="absolute bottom-16 left-3 w-20 h-10 bg-[#1a202a] rounded-t-lg border border-[#2A7B76]/30" />
        <div className="absolute bottom-12 left-1/2 -translate-x-1/2 w-6 h-6 bg-[#C9A66B]/30 rounded-full animate-pulse" />
        <div className="absolute bottom-20 right-6 w-12 h-8 bg-[#1a202a] border border-[#2A7B76]/20" style={{ clipPath: 'polygon(50% 0%, 0% 100%, 100% 100%)' }} />
      </div>

      {/* 左侧：Logo 区域（占 1/3，80% 尺寸） */}
      <div className="relative z-10 w-1/3 flex flex-col items-center justify-center">
        <div className="text-center">
          <div className="text-2xl sm:text-3xl font-extrabold tracking-widest text-[#F2D18B] drop-shadow-[0_4px_0_#101318] leading-tight">
            星穹战纪
          </div>
          <div className="inline-block bg-red-600 text-white text-xs px-2 py-0.5 rounded mt-1.5">
            寒潮破阵
          </div>
          <div className="text-[7px] text-slate-500 mt-1.5 tracking-wider">
            STAR RAIL KNIGHTS: WINTER ARCADE
          </div>
          <div className="text-[6px] text-slate-600 mt-0.5">v1.0 ARCADE EDITION</div>
        </div>
      </div>

      {/* 右侧：主菜单区域（占 2/3，80% 尺寸） */}
      <div className="relative z-10 w-2/3 flex flex-col">
        {/* 顶部：货币和选项（80% 尺寸） */}
        <div className="flex items-center justify-end gap-2 p-2">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-[#F2D18B]">✦ {currency.stellarJade}</span>
            <span className="text-[#C9A66B]">◈ {currency.credits}</span>
          </div>

          <div className="flex gap-0.5">
            <button
              type="button"
              onClick={() => {
                AudioManager.unlock();
                toggleMute();
                AudioManager.setMuted(!muted);
              }}
              className="w-8 h-8 rounded bg-[#1b2029] border border-[#2A7B76]/50 flex items-center justify-center text-xs text-[#F2D18B]"
            >
              {muted ? '🔇' : '🔊'}
            </button>
            <button
              type="button"
              onClick={() => alert('设置功能开发中')}
              className="w-8 h-8 rounded bg-[#1b2029] border border-[#2A7B76]/50 flex items-center justify-center text-xs text-[#F2D18B]"
            >
              ⚙
            </button>
          </div>
        </div>

        {/* 中央：主菜单按钮（80% 尺寸） */}
        <div className="flex-1 flex flex-col items-center justify-center gap-2 px-4">
          {/* 开始征战 */}
          <button
            type="button"
            data-testid="btn-start-campaign"
            onClick={() => handleAction(() => setScreen('STAGE_MAP'))}
            className="pixel-btn-jade w-full max-w-sm px-4 py-4 text-base font-bold tracking-wider text-white cursor-pointer flex items-center justify-center gap-2 relative"
          >
            <div className="absolute -left-2 top-1/2 -translate-y-1/2 w-0 h-0 border-t-[6px] border-t-transparent border-b-[6px] border-b-transparent border-l-[8px] border-l-[#C9A66B]" />
            <span className="text-xl">⚔</span>
            <span>开始征战</span>
            <span className="text-[10px] bg-[#F2D18B] text-black px-1.5 py-0.5 rounded ml-1">START</span>
          </button>

          {/* 武器库 + 角色成长（同一行，各 1/2 宽） */}
          <div className="flex gap-2 w-full max-w-sm">
            <button
              type="button"
              onClick={() => handleAction(() => setScreen('ARMORY'))}
              className="pixel-btn flex-1 px-3 py-3 text-sm font-bold text-[#F2D18B] cursor-pointer flex items-center justify-center gap-1.5"
            >
              <span className="text-lg">🛡</span>
              <span>武器库整备</span>
            </button>

            <button
              type="button"
              onClick={() => handleAction(() => setScreen('GROWTH'))}
              className="pixel-btn flex-1 px-3 py-3 text-sm font-bold text-[#F2D18B] cursor-pointer flex items-center justify-center gap-1.5"
            >
              <span className="text-lg">📈</span>
              <span>角色成长</span>
            </button>
          </div>

          {/* 光锥跃迁 */}
          <button
            type="button"
            onClick={() => handleAction(() => setScreen('GACHA'))}
            className="pixel-btn w-full max-w-sm px-4 py-3 text-sm font-bold text-[#F2D18B] cursor-pointer flex items-center justify-center gap-1.5"
          >
            <span className="text-lg">✦</span>
            <span>光锥跃迁</span>
          </button>

          {/* DEV + 成就（同一行） */}
          <div className="flex gap-2 w-full max-w-sm">
            {isDevEnabled && (
              <button
                type="button"
                onClick={() => handleAction(() => setModal('DEV_TOOLS'))}
                className="pixel-btn flex-1 px-3 py-2 text-xs font-bold text-rose-300 cursor-pointer flex items-center justify-center gap-1.5"
              >
                <span>⚙</span>
                <span>DEV调试</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleAction(() => setScreen('ACHIEVEMENT'))}
              className="pixel-btn flex-1 px-3 py-2 text-xs font-bold text-[#F2D18B] cursor-pointer flex items-center justify-center gap-1.5"
            >
              <span>🏆</span>
              <span>成就</span>
            </button>

            <button
              type="button"
              onClick={() => handleAction(() => setScreen('GALLERY'))}
              className="pixel-btn flex-1 px-3 py-2 text-xs font-bold text-[#48B8B0] cursor-pointer flex items-center justify-center gap-1.5"
            >
              <span>📖</span>
              <span>图鉴</span>
            </button>
          </div>
        </div>

        {/* 底部信息栏（80% 尺寸） */}
        <div className="flex items-center justify-between px-2 py-1.5 text-[7px] text-slate-500 border-t border-slate-800">
          <div>© 2026 Star Rail Knights Project · Beat 'em Up Arcade · Jarilo-VI Chapter</div>
          <div className="text-slate-600">[W/S] 选择 [J] 确定 [ESC] 返回</div>
        </div>
      </div>
    </div>
  );
}

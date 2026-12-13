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
        {/* 极光 */}
        <div className="absolute top-0 left-0 right-0 h-32 bg-gradient-to-b from-[#2A7B76]/20 to-transparent" />
        {/* 雪花粒子 */}
        {Array.from({ length: 20 }).map((_, i) => (
          <div
            key={i}
            className="absolute w-1 h-1 bg-white rounded-full animate-pulse"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              animationDelay: `${Math.random() * 2}s`,
              opacity: 0.3 + Math.random() * 0.4,
            }}
          />
        ))}
        {/* 星穹列车剪影 */}
        <div className="absolute bottom-20 left-4 w-24 h-12 bg-[#1a202a] rounded-t-lg border border-[#2A7B76]/30" />
        {/* 篝火 */}
        <div className="absolute bottom-16 left-1/2 -translate-x-1/2 w-8 h-8 bg-[#C9A66B]/30 rounded-full animate-pulse" />
        {/* 帐篷 */}
        <div className="absolute bottom-24 right-8 w-16 h-10 bg-[#1a202a] border border-[#2A7B76]/20" style={{ clipPath: 'polygon(50% 0%, 0% 100%, 100% 100%)' }} />
      </div>

      {/* 左侧：Logo 区域（占 1/3） */}
      <div className="relative z-10 w-1/3 flex flex-col items-center justify-center">
        <div className="text-center">
          <div className="text-3xl sm:text-4xl font-extrabold tracking-widest text-[#F2D18B] drop-shadow-[0_4px_0_#101318] leading-tight">
            星穹战纪
          </div>
          <div className="inline-block bg-red-600 text-white text-sm px-3 py-1 rounded mt-2">
            寒潮破阵
          </div>
          <div className="text-[9px] text-slate-500 mt-2 tracking-wider">
            STAR RAIL KNIGHTS: WINTER ARCADE
          </div>
          <div className="text-[8px] text-slate-600 mt-1">v1.0 ARCADE EDITION</div>
        </div>
      </div>

      {/* 右侧：主菜单区域（占 2/3） */}
      <div className="relative z-10 w-2/3 flex flex-col">
        {/* 顶部：货币和选项（同一行） */}
        <div className="flex items-center justify-end gap-3 p-3">
          {/* 货币 */}
          <div className="flex items-center gap-3 text-sm">
            <span className="text-[#F2D18B]">✦ {currency.stellarJade}</span>
            <span className="text-[#C9A66B]">◈ {currency.credits}</span>
          </div>

          {/* 系统按钮 */}
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => {
                AudioManager.unlock();
                toggleMute();
                AudioManager.setMuted(!muted);
              }}
              className="w-10 h-10 rounded bg-[#1b2029] border border-[#2A7B76]/50 flex items-center justify-center text-sm text-[#F2D18B]"
            >
              {muted ? '🔇' : '🔊'}
            </button>
            <button
              type="button"
              onClick={() => alert('设置功能开发中')}
              className="w-10 h-10 rounded bg-[#1b2029] border border-[#2A7B76]/50 flex items-center justify-center text-sm text-[#F2D18B]"
            >
              ⚙
            </button>
          </div>
        </div>

        {/* 中央：主菜单按钮 */}
        <div className="flex-1 flex flex-col items-center justify-center gap-3 px-6">
          {/* 开始征战（大按钮） */}
          <button
            type="button"
            data-testid="btn-start-campaign"
            onClick={() => handleAction(() => setScreen('STAGE_MAP'))}
            className="pixel-btn-jade w-full max-w-md px-6 py-5 text-lg font-bold tracking-wider text-white cursor-pointer flex items-center justify-center gap-3 relative"
          >
            <div className="absolute -left-3 top-1/2 -translate-y-1/2 w-0 h-0 border-t-[8px] border-t-transparent border-b-[8px] border-b-transparent border-l-[12px] border-l-[#C9A66B]" />
            <span className="text-2xl">⚔</span>
            <span>开始征战</span>
            <span className="text-xs bg-[#F2D18B] text-black px-2 py-0.5 rounded ml-2">START</span>
          </button>

          {/* 武器库 + 角色成长（同一行，各 1/2 宽） */}
          <div className="flex gap-3 w-full max-w-md">
            <button
              type="button"
              onClick={() => handleAction(() => setScreen('ARMORY'))}
              className="pixel-btn flex-1 px-4 py-4 text-base font-bold text-[#F2D18B] cursor-pointer flex items-center justify-center gap-2"
            >
              <span className="text-xl">🛡</span>
              <span>武器库整备</span>
            </button>

            <button
              type="button"
              onClick={() => handleAction(() => setScreen('GROWTH'))}
              className="pixel-btn flex-1 px-4 py-4 text-base font-bold text-[#F2D18B] cursor-pointer flex items-center justify-center gap-2"
            >
              <span className="text-xl">📈</span>
              <span>角色成长</span>
            </button>
          </div>

          {/* 光锥跃迁 */}
          <button
            type="button"
            onClick={() => handleAction(() => setScreen('GACHA'))}
            className="pixel-btn w-full max-w-md px-6 py-4 text-base font-bold text-[#F2D18B] cursor-pointer flex items-center justify-center gap-2"
          >
            <span className="text-xl">✦</span>
            <span>光锥跃迁</span>
          </button>

          {/* DEV + 成就（同一行） */}
          <div className="flex gap-3 w-full max-w-md">
            {isDevEnabled && (
              <button
                type="button"
                onClick={() => handleAction(() => setModal('DEV_TOOLS'))}
                className="pixel-btn flex-1 px-4 py-3 text-sm font-bold text-rose-300 cursor-pointer flex items-center justify-center gap-2"
              >
                <span>⚙</span>
                <span>DEV调试</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => alert('成就与图鉴功能开发中')}
              className={`pixel-btn px-4 py-3 text-sm font-bold text-slate-400 cursor-pointer flex items-center justify-center gap-2 ${isDevEnabled ? 'flex-1' : 'w-full'}`}
            >
              <span>🏆</span>
              <span>成就与图鉴</span>
            </button>
          </div>
        </div>

        {/* 底部信息栏 */}
        <div className="flex items-center justify-between px-3 py-2 text-[8px] text-slate-500 border-t border-slate-800">
          <div>© 2026 Star Rail Knights Project · Beat 'em Up Arcade · Jarilo-VI Chapter</div>
          <div className="text-slate-600">[W/S] 选择 [J] 确定 [ESC] 返回</div>
        </div>
      </div>
    </div>
  );
}

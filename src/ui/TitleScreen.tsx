import { AudioManager } from '../game/AudioManager';
import { useGameUIStore } from '../store/useGameUIStore';
import { CHARACTERS } from '../game/constants';

export function TitleScreen() {
  const setScreen = useGameUIStore((s) => s.setScreen);
  const setModal = useGameUIStore((s) => s.setModal);
  const isDevEnabled = useGameUIStore((s) => s.isDevEnabled);
  const muted = useGameUIStore((s) => s.muted);
  const toggleMute = useGameUIStore((s) => s.toggleMute);
  const saveData = useGameUIStore((s) => s.saveData);
  const selectedSquadIds = useGameUIStore((s) => s.selectedSquadIds);

  const currency = saveData?.currency ?? { stellarJade: 0, credits: 0 };
  const playerExp = saveData?.playerExp ?? 0;
  const currentCharId = selectedSquadIds[0] ?? 'trailblazer';
  const currentChar = CHARACTERS[currentCharId];
  const currentCharSave = saveData?.characters.find((c) => c.id === currentCharId);

  const handleAction = (fn: () => void) => {
    AudioManager.unlock();
    AudioManager.playSfx('ui_click');
    fn();
  };

  return (
    <div className="absolute inset-0 z-30 flex flex-col overflow-hidden bg-gradient-to-b from-[#131822] via-[#1f2937] to-[#2B303A] safe-x">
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
        {/* 角色剪影 */}
        <div className="absolute bottom-14 left-1/4 w-4 h-6 bg-[#2B303A] rounded-t-full" />
        <div className="absolute bottom-14 left-1/3 w-4 h-6 bg-[#2B303A] rounded-t-full" />
        <div className="absolute bottom-14 right-1/4 w-4 h-6 bg-[#2B303A] rounded-t-full" />
      </div>

      {/* 顶部栏 */}
      <div className="relative z-10 flex items-start justify-between p-2">
        {/* 左上角：标题 */}
        <div className="shrink-0">
          <div className="text-xl sm:text-2xl font-extrabold tracking-widest text-[#F2D18B] drop-shadow-[0_4px_0_#101318] leading-tight">
            星穹战纪
          </div>
          <div className="inline-block bg-red-600 text-white text-[10px] px-1.5 py-0.5 rounded mt-0.5">
            寒潮破阵
          </div>
          <div className="text-[7px] text-slate-500 mt-0.5 tracking-wider">
            STAR RAIL KNIGHTS: WINTER ARCADE
          </div>
          <div className="text-[6px] text-slate-600">v1.0 ARCADE EDITION</div>
        </div>

        {/* 右上角：玩家状态 */}
        <div className="flex flex-col items-end gap-1 shrink-0">
          {/* 玩家卡片 */}
          <div className="flex items-center gap-1.5 bg-[#1b2029]/80 rounded-lg p-1.5 border border-[#2A7B76]/50">
            <div
              className="w-8 h-8 rounded-full border-2 flex items-center justify-center text-xs font-bold"
              style={{ borderColor: currentChar?.hexAccent, backgroundColor: currentChar?.hexPrimary }}
            >
              {currentChar?.name?.[0]}
            </div>
            <div>
              <div className="text-[10px] font-bold text-white">{currentChar?.name}</div>
              <div className="text-[8px] text-slate-400">Lv.{currentCharSave?.level ?? 1}</div>
              <div className="w-12 h-1 bg-[#1b2029] rounded-full overflow-hidden mt-0.5">
                <div
                  className="h-full bg-[#48B8B0]"
                  style={{ width: `${Math.min(100, (playerExp / 1000) * 100)}%` }}
                />
              </div>
            </div>
          </div>

          {/* 货币 */}
          <div className="flex items-center gap-1.5 text-[9px]">
            <span className="text-[#F2D18B]">✦ {currency.stellarJade}</span>
            <span className="text-[#C9A66B]">◈ {currency.credits}</span>
          </div>

          {/* 系统按钮 */}
          <div className="flex gap-0.5">
            <button
              type="button"
              onClick={() => {
                AudioManager.unlock();
                toggleMute();
                AudioManager.setMuted(!muted);
              }}
              className="w-7 h-7 rounded bg-[#1b2029] border border-[#2A7B76]/50 flex items-center justify-center text-[10px] text-[#F2D18B]"
            >
              {muted ? '🔇' : '🔊'}
            </button>
            <button
              type="button"
              onClick={() => alert('设置功能开发中')}
              className="w-7 h-7 rounded bg-[#1b2029] border border-[#2A7B76]/50 flex items-center justify-center text-[10px] text-[#F2D18B]"
            >
              ⚙
            </button>
          </div>
        </div>
      </div>

      {/* 中央主菜单（右侧） */}
      <div className="relative z-10 flex-1 flex items-center justify-end pr-4">
        <div className="flex flex-col gap-1.5 w-48">
          <button
            type="button"
            data-testid="btn-start-campaign"
            onClick={() => handleAction(() => setScreen('STAGE_MAP'))}
            className="pixel-btn-jade px-4 py-3 text-sm font-bold tracking-wider text-white cursor-pointer flex items-center justify-center gap-2 relative"
          >
            <div className="absolute -left-2 top-1/2 -translate-y-1/2 w-0 h-0 border-t-[6px] border-t-transparent border-b-[6px] border-b-transparent border-l-[8px] border-l-[#C9A66B]" />
            <span>⚔</span>
            <span>开始征战</span>
            <span className="text-[8px] bg-[#F2D18B] text-black px-1 rounded ml-1">START</span>
          </button>

          <button
            type="button"
            onClick={() => handleAction(() => setScreen('ARMORY'))}
            className="pixel-btn px-4 py-2.5 text-xs font-bold text-[#F2D18B] cursor-pointer flex items-center justify-center gap-2"
          >
            <span>🛡</span>
            <span>武器库整备</span>
          </button>

          <button
            type="button"
            onClick={() => handleAction(() => setScreen('GACHA'))}
            className="pixel-btn px-4 py-2.5 text-xs font-bold text-[#F2D18B] cursor-pointer flex items-center justify-center gap-2"
          >
            <span>✦</span>
            <span>光锥跃迁</span>
          </button>

          <button
            type="button"
            onClick={() => handleAction(() => setScreen('GROWTH'))}
            className="pixel-btn px-4 py-2.5 text-xs font-bold text-[#F2D18B] cursor-pointer flex items-center justify-center gap-2"
          >
            <span>📈</span>
            <span>角色成长</span>
          </button>

          {isDevEnabled && (
            <button
              type="button"
              onClick={() => handleAction(() => setModal('DEV_TOOLS'))}
              className="pixel-btn px-4 py-2.5 text-xs font-bold text-rose-300 cursor-pointer flex items-center justify-center gap-2"
            >
              <span>⚙</span>
              <span>DEV调试模式</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => alert('成就与图鉴功能开发中')}
            className="pixel-btn px-4 py-2.5 text-xs font-bold text-slate-400 cursor-pointer flex items-center justify-center gap-2"
          >
            <span>🏆</span>
            <span>成就与图鉴</span>
          </button>
        </div>
      </div>

      {/* 左下角：出战小队预览 */}
      <div className="relative z-10 p-2">
        <button
          type="button"
          onClick={() => handleAction(() => setScreen('STAGE_MAP'))}
          className="bg-[#1b2029]/80 rounded-lg p-1.5 border border-[#2A7B76]/50 text-left"
        >
          <div className="text-[9px] text-slate-400 mb-0.5">
            出战小队: {selectedSquadIds.map((id) => CHARACTERS[id]?.name).join(' · ')}
          </div>
          <div className="flex gap-1">
            {selectedSquadIds.map((id) => {
              const char = CHARACTERS[id];
              const charSave = saveData?.characters.find((c) => c.id === id);
              return (
                <div
                  key={id}
                  className="w-8 h-8 rounded border-2 flex items-center justify-center text-[10px] font-bold relative"
                  style={{ borderColor: char?.hexAccent, backgroundColor: char?.hexPrimary }}
                >
                  {char?.name?.[0]}
                  <div className="absolute -bottom-0.5 -right-0.5 bg-[#1b2029] text-[6px] px-0.5 rounded text-white">
                    {charSave?.level ?? 1}
                  </div>
                </div>
              );
            })}
          </div>
        </button>
      </div>

      {/* 底部信息栏 */}
      <div className="relative z-10 flex items-center justify-between px-2 py-1.5 text-[7px] text-slate-500 border-t border-slate-800">
        <div>© 2026 Star Rail Knights Project · Beat 'em Up Arcade · Jarilo-VI Chapter</div>
        <div className="text-slate-600">[W/S] 选择 [J] 确定 [ESC] 返回</div>
      </div>
    </div>
  );
}

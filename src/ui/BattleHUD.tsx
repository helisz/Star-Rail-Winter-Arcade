import { useEffect, useState } from 'react';
import { AudioManager } from '../game/AudioManager';
import { BATTLE_ITEMS, CHARACTERS, MAX_ENERGY, MAX_SP } from '../game/constants';
import { useGameUIStore } from '../store/useGameUIStore';

export function BattleHUD() {
  const currentCharacter = useGameUIStore((s) => s.currentCharacter);
  const activeSquad = useGameUIStore((s) => s.activeSquad);
  const battleItems = useGameUIStore((s) => s.battleItems);
  const sp = useGameUIStore((s) => s.sp);
  const waveIndex = useGameUIStore((s) => s.waveIndex);
  const totalWaves = useGameUIStore((s) => s.totalWaves);
  const showGoPrompt = useGameUIStore((s) => s.showGoPrompt);
  const combo = useGameUIStore((s) => s.combo);
  const bossHud = useGameUIStore((s) => s.bossHud);
  const ultimateCutin = useGameUIStore((s) => s.ultimateCutin);
  const trappedPrompt = useGameUIStore((s) => s.trappedPrompt);
  const lastCallout = useGameUIStore((s) => s.lastCallout);
  const muted = useGameUIStore((s) => s.muted);
  const isDevEnabled = useGameUIStore((s) => s.isDevEnabled);

  const toggleMute = useGameUIStore((s) => s.toggleMute);
  const setModal = useGameUIStore((s) => s.setModal);
  const requestSwitchCharacter = useGameUIStore((s) => s.requestSwitchCharacter);
  const requestUseBattleItem = useGameUIStore((s) => s.requestUseBattleItem);

  const activeMember =
    activeSquad.find((m) => m.id === currentCharacter) ?? activeSquad[0];

  const activeHpPct = activeMember
    ? Math.max(0, Math.min(100, (activeMember.hp / activeMember.maxHp) * 100))
    : 0;

  // 街机延迟扣血红条过渡
  const [delayedHpPct, setDelayedHpPct] = useState(activeHpPct);
  useEffect(() => {
    if (activeHpPct > delayedHpPct) {
      setDelayedHpPct(activeHpPct);
      return;
    }
    const timer = window.setTimeout(() => {
      setDelayedHpPct(activeHpPct);
    }, 260);
    return () => window.clearTimeout(timer);
  }, [activeHpPct, delayedHpPct]);

  // Boss 多管血条计算
  let bossCurrentBar = 1;
  let bossBarPct = 0;
  if (bossHud && bossHud.maxHp > 0) {
    const perBar = bossHud.maxHp / bossHud.bars;
    bossCurrentBar = Math.max(1, Math.ceil(bossHud.hp / perBar));
    const remainder = bossHud.hp - (bossCurrentBar - 1) * perBar;
    bossBarPct = Math.max(0, Math.min(100, (remainder / perBar) * 100));
  }

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between px-3 py-2">
      {/* 终结技全屏时停特写（对角线切屏 + 右侧立绘 + 底部铭牌） */}
      {ultimateCutin && (
        <div className="pointer-events-none absolute inset-0 z-35 overflow-hidden">
          {/* 对角线能量切屏遮罩（左下到右上） */}
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(135deg, transparent 40%, ${ultimateCutin.hexPrimary}80 50%, transparent 60%)`,
              animation: 'ultDiagonal 1s ease-out forwards',
            }}
          />

          {/* 右侧角色立绘（从下方微距浮现渐入） */}
          <div
            className="absolute right-8 top-1/2 -translate-y-1/2"
            style={{
              animation: 'ultPortrait 0.2s cubic-bezier(0.22, 1, 0.36, 1) forwards',
            }}
          >
            {/* 简单轮廓立绘 */}
            <div
              className="w-40 h-56 flex items-end justify-center"
              style={{
                background: `linear-gradient(180deg, ${ultimateCutin.hexPrimary}40 0%, ${ultimateCutin.hexPrimary}80 100%)`,
                clipPath: 'polygon(50% 0%, 80% 20%, 100% 60%, 90% 100%, 10% 100%, 0% 60%, 20% 20%)',
                border: `2px solid ${ultimateCutin.hexAccent}`,
              }}
            >
              <div
                className="text-6xl font-bold mb-4"
                style={{ color: ultimateCutin.hexAccent }}
              >
                {ultimateCutin.characterName.slice(0, 1)}
              </div>
            </div>
            {/* 角色名 */}
            <div
              className="text-center mt-2 text-sm font-bold tracking-widest"
              style={{ color: ultimateCutin.hexAccent }}
            >
              {ultimateCutin.characterName}
            </div>
          </div>

          {/* 底部终结技铭牌（垂直滑入） */}
          <div
            className="absolute bottom-8 left-1/2 -translate-x-1/2"
            style={{
              animation: 'ultNameplate 0.2s ease-out forwards',
            }}
          >
            <div
              className="px-8 py-3 text-center"
              style={{
                background: '#2B303A',
                border: '2px solid #C9A66B',
                boxShadow: 'inset 0 0 0 2px rgba(42, 123, 118, 0.45), 0 4px 0 rgba(10, 12, 16, 0.85)',
              }}
            >
              <div className="text-[10px] tracking-[0.3em] text-[#48B8B0] font-bold mb-1">
                终结技
              </div>
              <div
                className="text-2xl font-black tracking-widest"
                style={{ color: ultimateCutin.hexAccent }}
              >
                {ultimateCutin.ultimateName}
              </div>
              {/* 台词 */}
              <div className="text-sm text-slate-300 italic mt-2">
                "{ultimateCutin.quote}"
              </div>
            </div>
          </div>

          {/* 粒子光效 */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: `radial-gradient(circle at 70% 50%, ${ultimateCutin.hexAccent}20 0%, transparent 50%)`,
              animation: 'ultParticles 1s ease-out forwards',
            }}
          />
        </div>
      )}

      {/* 顶部三列布局（80% 尺寸重绘） */}
      <div className="flex items-start gap-3 w-full">
        {/* 左列：3 角色垂直排列（当前角色置顶，85% 尺寸，紧凑间距） */}
        <div
          data-testid="hud-left"
          className="pointer-events-auto w-[28%] shrink-0 flex flex-col gap-1"
        >
          {activeSquad
            .slice()
            .sort((a, b) => {
              // 当前角色置顶
              if (a.id === currentCharacter) return -1;
              if (b.id === currentCharacter) return 1;
              return 0;
            })
            .map((member, index) => {
              const cfg = CHARACTERS[member.id];
              const isActive = member.id === currentCharacter;
              const isBench = index > 0;
              const hpPct = Math.max(0, Math.min(100, (member.hp / member.maxHp) * 100));
              const enPct = Math.max(0, Math.min(100, (member.energy / MAX_ENERGY) * 100));
              const ultReady = member.alive && member.energy >= MAX_ENERGY;

            return (
              <div
                key={member.id}
                className={`flex items-center gap-1 ${isBench ? 'scale-75 origin-left' : ''}`}
              >
                {/* 角色卡片（头像 + 血条）85% 尺寸 */}
                <button
                  type="button"
                  disabled={!member.alive}
                  onClick={() => requestSwitchCharacter(member.id, false)}
                  className={`flex items-center gap-1.5 p-1.5 cursor-pointer transition-all active:scale-95 flex-1 ${
                    isActive ? 'bg-[#2A7B76]/30 ring-1 ring-[#48B8B0]' : 'bg-[#1b2029]/60'
                  } ${!member.alive ? 'opacity-40 grayscale' : ''}`}
                  style={{ borderRadius: 0 }}
                >
                  {/* 头像 85% */}
                  <div
                    className="w-10 h-10 flex items-center justify-center text-sm font-bold text-white shrink-0"
                    style={{ backgroundColor: cfg.hexPrimary, borderRadius: 0 }}
                  >
                    {member.name.slice(0, 1)}
                  </div>

                  {/* 血条 + 能量条 85% */}
                  <div className="flex-1 min-w-0">
                    <div className="text-[10px] font-bold text-white truncate mb-0.5 text-left">
                      {member.name}
                    </div>
                    <div className="h-3 w-full bg-[#0a0d12] overflow-hidden mb-0.5" style={{ borderRadius: 0 }}>
                      <div
                        className="h-full bg-gradient-to-r from-emerald-500 to-emerald-400 transition-all"
                        style={{ width: `${hpPct}%` }}
                      />
                    </div>
                    <div className="h-2 w-full bg-[#0a0d12] overflow-hidden" style={{ borderRadius: 0 }}>
                      <div
                        className="h-full bg-gradient-to-r from-[#C9A66B] to-[#F2D18B] transition-all"
                        style={{ width: `${enPct}%` }}
                      />
                    </div>
                  </div>
                </button>

                {/* 大招按钮（圆形，贴在血条右侧） */}
                <button
                  type="button"
                  disabled={!ultReady}
                  onClick={() => requestSwitchCharacter(member.id, true)}
                  className={`w-9 h-9 rounded-full flex flex-col items-center justify-center text-[9px] font-bold cursor-pointer transition-all active:scale-90 shrink-0 ml-1 ${
                    ultReady
                      ? 'bg-[#C9A66B] text-black shadow-[0_0_12px_#F2D18B] animate-pulse'
                      : 'bg-[#1b2029]/60 text-slate-500'
                  } ${!member.alive ? 'opacity-30' : ''}`}
                >
                  <span>{Math.round(enPct)}%</span>
                  <span className="text-[7px]">大招</span>
                </button>
              </div>
            );
          })}
        </div>

        {/* 中列：Boss 血条 / Wave 信息（80% 尺寸） */}
        <div
          data-testid="hud-center"
          className="flex-1 min-w-0 flex flex-col items-center"
        >
          {bossHud ? (
            <div data-testid="boss-top-bar" className="pixel-panel-gold w-full px-2 py-1.5">
              <div className="flex items-center justify-between text-[10px] mb-1 gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-bold text-[#F2D18B] truncate">{bossHud.name}</span>
                  {bossHud.phase && bossHud.phase > 1 && (
                    <span className="text-[8px] px-1 bg-rose-600 text-white font-bold shrink-0">
                      P{bossHud.phase}
                    </span>
                  )}
                  {bossHud.shieldedByPillars && (
                    <span className="text-[8px] px-1 bg-sky-700 text-sky-100 font-bold shrink-0">
                      冰柱减伤
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-bold text-white shrink-0">
                  HP ×{bossCurrentBar}
                </span>
              </div>

              <div className="h-2.5 w-full bg-[#12161e] border border-slate-600 overflow-hidden mb-1">
                <div
                  className="h-full bg-gradient-to-r from-rose-600 via-amber-500 to-rose-400 transition-all duration-100"
                  style={{ width: `${bossBarPct}%` }}
                />
              </div>

              <div className="flex items-center gap-2">
                <div className="h-1 flex-1 bg-[#12161e] border border-slate-500 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-100 ${
                      bossHud.isBroken ? 'bg-slate-600' : 'bg-slate-100'
                    }`}
                    style={{
                      width: `${
                        bossHud.maxToughness > 0
                          ? (bossHud.toughness / bossHud.maxToughness) * 100
                          : 0
                      }%`,
                    }}
                  />
                </div>
                {bossHud.isBroken && (
                  <span className="text-[9px] font-bold text-[#F2D18B] animate-pulse shrink-0">
                    WEAK! 1.5x
                  </span>
                )}
                {bossHud.isCharging && (
                  <div className="w-16 h-1 bg-[#12161e] border border-rose-500 overflow-hidden shrink-0">
                    <div
                      className="h-full bg-rose-500"
                      style={{ width: `${Math.round(bossHud.chargeProgress * 100)}%` }}
                    />
                  </div>
                )}
              </div>

              {bossHud.isCharging && bossHud.chargeLabel && (
                <div className="text-[9px] font-bold text-rose-400 animate-pulse mt-1 text-center truncate">
                  {bossHud.chargeLabel}
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <div className="px-3 py-1 text-center">
                <div className="text-[9px] tracking-[0.25em] text-[#48B8B0] font-bold">
                  SECTOR PROGRESS
                </div>
                <div className="text-xs font-black tracking-widest text-[#F2D18B]">
                  WAVE {waveIndex} / {totalWaves}
                </div>
              </div>
              {showGoPrompt && (
                <div className="absolute right-0 top-1/2 -translate-y-1/2 animate-go text-3xl font-black tracking-widest text-[#F2D18B] drop-shadow-[0_0_10px_rgba(242,209,139,0.8)]">
                  GO ➔
                </div>
              )}
            </div>
          )}

          {lastCallout && !ultimateCutin && (
            <div
              key={lastCallout.id}
              className="mt-1 pixel-panel px-2 py-0.5 text-[10px] font-bold tracking-wider"
              style={{ color: lastCallout.color }}
            >
              {lastCallout.text}
            </div>
          )}
        </div>

        {/* 右列：SP + 道具 + 连击（80% 尺寸） */}
        <div
          data-testid="hud-right"
          className="pointer-events-auto w-[24%] shrink-0 flex flex-col items-end gap-1"
        >
          {/* 系统按钮 */}
          <div className="flex items-center justify-end gap-1 w-full">
            <button
              type="button"
              onClick={() => {
                AudioManager.unlock();
                toggleMute();
                AudioManager.setMuted(!muted);
              }}
              className="pixel-btn px-1.5 py-0.5 text-[10px] text-slate-200 cursor-pointer"
              title="静音切换"
            >
              {muted ? '🔇' : '🔊'}
            </button>

            {isDevEnabled && (
              <button
                type="button"
                onClick={() => setModal('DEV_TOOLS')}
                className="pixel-btn px-1.5 py-0.5 text-[10px] text-rose-300 font-bold cursor-pointer"
              >
                DEV
              </button>
            )}

            <button
              type="button"
              data-testid="btn-pause"
              onClick={() => {
                AudioManager.playSfx('ui_click');
                setModal('PAUSE');
              }}
              className="pixel-btn px-2 py-0.5 text-[10px] font-bold text-[#F2D18B] cursor-pointer"
            >
              ⏸ 暂停
            </button>
          </div>

          {/* SP */}
          <div className="pixel-panel px-2 py-0.5 flex items-center justify-between w-full">
            <span className="text-[9px] font-bold text-[#F2D18B] tracking-wider">SP</span>
            <div className="flex items-center gap-1">
              {Array.from({ length: MAX_SP }).map((_, idx) => {
                const filled = idx < sp;
                return (
                  <div
                    key={idx}
                    className={`w-2 h-2 rotate-45 border ${
                      filled
                        ? 'bg-[#48B8B0] border-[#F2D18B] shadow-[0_0_5px_#48B8B0]'
                        : 'bg-[#161a22] border-slate-600'
                    }`}
                  />
                );
              })}
            </div>
            <span className="text-[9px] font-bold text-[#48B8B0]">
              {sp}/{MAX_SP}
            </span>
          </div>

          {/* 道具（SVG 图标 + 长方形边框） */}
          <div className="flex items-center justify-end gap-1.5 w-full">
            {battleItems.map((slot, idx) => {
              const cfg = BATTLE_ITEMS[slot.id];
              return (
                <button
                  key={slot.id}
                  type="button"
                  disabled={slot.count <= 0}
                  onClick={() => requestUseBattleItem(slot.id)}
                  title={`${cfg.name} (${idx + 1}): ${cfg.description}`}
                  className={`relative w-10 h-8 flex items-center justify-center cursor-pointer transition-all active:scale-90 border ${
                    slot.count <= 0 ? 'opacity-35 cursor-not-allowed border-slate-600' : 'hover:brightness-110 border-[#2A7B76]'
                  }`}
                  style={{ color: cfg.color, backgroundColor: '#1b2029' }}
                >
                  {/* SVG 图标 */}
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    {slot.id === 'heal_spray' && (
                      <>
                        <rect x="3" y="3" width="18" height="18" rx="2" />
                        <path d="M12 8v8M8 12h8" />
                      </>
                    )}
                    {slot.id === 'thaw_agent' && (
                      <>
                        <path d="M12 2v20M2 12h20M6 6l12 12M6 18L18 6" />
                      </>
                    )}
                    {slot.id === 'energy_drink' && (
                      <>
                        <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
                      </>
                    )}
                  </svg>
                  {/* 右下角数量气泡 */}
                  <span className="absolute -bottom-1 -right-1 bg-[#1b2029] text-[9px] font-bold px-0.5 min-w-[14px] text-center border border-slate-600">
                    {slot.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 连击 */}
          {combo >= 2 && (
            <div className="pixel-panel-gold px-2 py-0.5 flex items-baseline gap-1">
              <span className="text-lg font-black italic text-[#F2D18B] leading-none">
                {combo}
              </span>
              <span className="text-[9px] tracking-widest text-[#48B8B0] font-bold">
                HITS!
              </span>
            </div>
          )}
        </div>
      </div>

      {/* 中部：史瓦罗机械臂抓捕挣脱提示条 */}
      <div className="relative flex-1">
        {trappedPrompt?.active && (
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pixel-panel !border-rose-500 px-3 py-2 text-center w-64">
            <div className="text-[10px] font-bold text-rose-300 animate-pulse mb-1">
              ⚠ 被辅助机械臂抓捕！
            </div>
            <div className="text-[9px] text-slate-200 mb-1.5">
              狂按方向键挣脱 或 按 Q/E 切队友打爆机械臂
            </div>
            <div className="h-2 w-full bg-[#12161e] border border-rose-400">
              <div
                className="h-full bg-[#F2D18B] transition-all duration-75"
                style={{ width: `${trappedPrompt.progress}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* 底部：键位提示（仅 PC 显示，mobile 隐藏） */}
      {!window.matchMedia('(pointer: coarse)').matches && (
        <div className="flex justify-center">
          <div className="flex items-center gap-2 text-[9px] text-slate-200/80 bg-[#161a22]/65 px-2 py-0.5 border border-[#2A7B76]/45">
            <span>WASD 移动</span>
            <span>J 三连</span>
            <span>W+J 挑空</span>
            <span>K 跳/空连</span>
            <span>空中S+J 下砸</span>
            <span>L/S+L 战技</span>
            <span>Shift 冲刺(+J)</span>
            <span>U 弹反</span>
            <span>R 终结技</span>
            <span>Q/E 切人</span>
          </div>
        </div>
      )}
    </div>
  );
}

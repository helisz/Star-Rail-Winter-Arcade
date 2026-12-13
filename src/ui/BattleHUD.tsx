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
  const benchMembers = activeSquad.filter((m) => m.id !== currentCharacter);

  const activeCfg = activeMember ? CHARACTERS[activeMember.id] : CHARACTERS.trailblazer;
  const activeHpPct = activeMember
    ? Math.max(0, Math.min(100, (activeMember.hp / activeMember.maxHp) * 100))
    : 0;
  const activeEnergyPct = activeMember
    ? Math.max(0, Math.min(100, (activeMember.energy / MAX_ENERGY) * 100))
    : 0;
  const activeUltReady = (activeMember?.energy ?? 0) >= MAX_ENERGY;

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
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between px-4 py-3">
      {/* 终结技全屏时停特写横幅（严格处于 #game-stage 内部） */}
      {ultimateCutin && (
        <div className="pointer-events-none absolute inset-0 z-35 flex items-center justify-center bg-black/50">
          <div
            className="w-full py-5 px-8 border-y-4 shadow-[0_0_32px_rgba(0,0,0,0.9)] flex flex-col items-center text-center"
            style={{
              backgroundColor: `${ultimateCutin.hexPrimary}ee`,
              borderColor: ultimateCutin.hexAccent,
            }}
          >
            <div className="text-xs tracking-[0.4em] text-[#48B8B0] font-bold mb-1">
              ULTIMATE // {ultimateCutin.characterName}
            </div>
            <div
              className="text-3xl font-black tracking-widest drop-shadow-[0_3px_0_#101318]"
              style={{ color: ultimateCutin.hexAccent }}
            >
              {ultimateCutin.ultimateName}
            </div>
            <div className="text-sm text-slate-100 mt-1 italic">
              “{ultimateCutin.quote}”
            </div>
          </div>
        </div>
      )}

      {/* 顶部三列严格防重叠 Flex 布局（gap: 16px，左 28% / 中 flex-1 ≈ 40% / 右 26%） */}
      <div className="flex items-start gap-4 w-full">
        {/* 左列（固定 28%）：主角头像 + 血条 + 能量环 + 下方待命队友小头像 */}
        <div
          data-testid="hud-left"
          className="pointer-events-auto w-[28%] shrink-0 flex flex-col gap-1.5"
        >
          {activeMember && (
            <div className="pixel-panel flex items-center gap-2 px-2 py-1.5 w-full">
              {/* 金色能量环包裹主角头像 */}
              <button
                type="button"
                onClick={() => {
                  if (activeUltReady) {
                    requestSwitchCharacter(activeMember.id, true);
                  }
                }}
                title={activeUltReady ? '点击释放终结技 (R)' : activeMember.name}
                className={`relative w-11 h-11 shrink-0 rounded-full p-[2px] cursor-pointer ${
                  activeUltReady ? 'shadow-[0_0_12px_#F2D18B] animate-pulse' : ''
                }`}
                style={{
                  background: `conic-gradient(#F2D18B ${activeEnergyPct * 3.6}deg, #1e2530 0deg)`,
                }}
              >
                <div
                  className="w-full h-full rounded-full flex flex-col items-center justify-center border border-[#141820]"
                  style={{ backgroundColor: activeCfg.hexPrimary }}
                >
                  <span className="text-[11px] font-bold text-white leading-none">
                    {activeMember.name.slice(0, 2)}
                  </span>
                  <span className="text-[9px] text-[#F2D18B] leading-none mt-0.5">
                    {Math.round(activeEnergyPct)}%
                  </span>
                </div>
              </button>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between text-[11px] leading-none mb-1">
                  <span className="font-bold text-[#F2D18B] truncate">{activeMember.name}</span>
                  <span className="text-[10px] text-slate-200 shrink-0 ml-1">
                    {activeMember.hp}/{activeMember.maxHp}
                  </span>
                </div>
                {/* 绿色血条 + 红色延迟扣血缓冲条 + 护盾条 */}
                <div className="h-2.5 w-full bg-[#141820] border border-slate-600 relative overflow-hidden mb-1">
                  <div
                    className="absolute inset-y-0 left-0 bg-rose-500 transition-all duration-300"
                    style={{ width: `${delayedHpPct}%` }}
                  />
                  <div
                    className="absolute inset-y-0 left-0 bg-emerald-500 transition-all duration-75"
                    style={{ width: `${activeHpPct}%` }}
                  />
                  {activeMember.shield > 0 && (
                    <div
                      className="absolute inset-y-0 right-0 bg-sky-300/80"
                      style={{
                        width: `${Math.min(100, (activeMember.shield / activeMember.maxHp) * 100)}%`,
                      }}
                    />
                  )}
                </div>
                <div className="h-1.5 w-full bg-[#141820] border border-[#C9A66B]/60 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#C9A66B] to-[#F2D18B] transition-all duration-100"
                    style={{ width: `${activeEnergyPct}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* 下方小尺寸 2 名待命队友切换头像 */}
          <div className="grid grid-cols-2 gap-1.5">
            {benchMembers.map((member) => {
              const cfg = CHARACTERS[member.id];
              const hpPct = Math.max(0, Math.min(100, (member.hp / member.maxHp) * 100));
              const enPct = Math.max(0, Math.min(100, (member.energy / MAX_ENERGY) * 100));
              const ultReady = member.alive && member.energy >= MAX_ENERGY;

              return (
                <button
                  key={member.id}
                  type="button"
                  disabled={!member.alive}
                  onClick={() => requestSwitchCharacter(member.id, ultReady)}
                  className={`pixel-panel px-1.5 py-1 flex items-center gap-1.5 cursor-pointer transition-transform active:scale-95 min-w-0 ${
                    !member.alive ? 'opacity-40 grayscale cursor-not-allowed' : ''
                  } ${ultReady ? '!border-[#F2D18B] shadow-[0_0_8px_#F2D18B]' : ''}`}
                >
                  <div
                    className="w-6 h-6 shrink-0 border border-white/50 flex items-center justify-center text-[10px] font-bold text-white"
                    style={{ backgroundColor: cfg.hexPrimary }}
                  >
                    {member.name.slice(0, 1)}
                  </div>
                  <div className="flex-1 min-w-0 text-left">
                    <div className="flex items-center justify-between text-[9px] leading-none mb-0.5">
                      <span className="text-slate-200 truncate">{member.name}</span>
                      {ultReady && <span className="text-[#F2D18B] font-bold">ULT</span>}
                    </div>
                    <div className="h-1.5 w-full bg-[#11151c] mb-0.5">
                      <div className="h-full bg-emerald-400" style={{ width: `${hpPct}%` }} />
                    </div>
                    <div className="h-1 w-full bg-[#11151c]">
                      <div className="h-full bg-[#F2D18B]" style={{ width: `${enPct}%` }} />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 中列（居中弹性区约 40%）：Boss 战时置顶显示 Boss 多管血条与韧性条；非 Boss 战显示波次与 GO ➔ */}
        <div
          data-testid="hud-center"
          className="flex-1 min-w-0 flex flex-col items-center"
        >
          {bossHud ? (
            <div data-testid="boss-top-bar" className="pixel-panel-gold w-full px-3 py-2">
              <div className="flex items-center justify-between text-xs mb-1 gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-bold text-[#F2D18B] truncate">{bossHud.name}</span>
                  {bossHud.phase && bossHud.phase > 1 && (
                    <span className="text-[9px] px-1 bg-rose-600 text-white font-bold shrink-0">
                      P{bossHud.phase}
                    </span>
                  )}
                  {bossHud.shieldedByPillars && (
                    <span className="text-[9px] px-1 bg-sky-700 text-sky-100 font-bold shrink-0">
                      冰柱减伤
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-bold text-white shrink-0">
                  HP ×{bossCurrentBar}
                </span>
              </div>

              {/* 多管彩色血条 */}
              <div className="h-3 w-full bg-[#12161e] border border-slate-600 overflow-hidden mb-1">
                <div
                  className="h-full bg-gradient-to-r from-rose-600 via-amber-500 to-rose-400 transition-all duration-100"
                  style={{ width: `${bossBarPct}%` }}
                />
              </div>

              {/* 白色韧性条 + 蓄力预警 */}
              <div className="flex items-center gap-2">
                <div className="h-1.5 flex-1 bg-[#12161e] border border-slate-500 overflow-hidden">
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
                  <span className="text-[10px] font-bold text-[#F2D18B] animate-pulse shrink-0">
                    WEAK! 1.5x
                  </span>
                )}
                {bossHud.isCharging && (
                  <div className="w-20 h-1.5 bg-[#12161e] border border-rose-500 overflow-hidden shrink-0">
                    <div
                      className="h-full bg-rose-500"
                      style={{ width: `${Math.round(bossHud.chargeProgress * 100)}%` }}
                    />
                  </div>
                )}
              </div>

              {bossHud.isCharging && bossHud.chargeLabel && (
                <div className="text-[10px] font-bold text-rose-400 animate-pulse mt-1 text-center truncate">
                  {bossHud.chargeLabel}
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <div className="pixel-panel px-4 py-1.5 text-center">
                <div className="text-[10px] tracking-[0.25em] text-[#48B8B0] font-bold">
                  SECTOR PROGRESS
                </div>
                <div className="text-sm font-black tracking-widest text-[#F2D18B]">
                  WAVE {waveIndex} / {totalWaves}
                </div>
              </div>
              {showGoPrompt && (
                <div className="absolute right-4 top-20 animate-go pixel-panel-gold px-3 py-1.5 text-base font-black tracking-widest text-[#F2D18B]">
                  GO ➔
                </div>
              )}
            </div>
          )}

          {/* 招式/状态播报（位于中列下方，绝不遮挡血条） */}
          {lastCallout && !ultimateCutin && (
            <div
              key={lastCallout.id}
              className="mt-1.5 pixel-panel px-3 py-0.5 text-[11px] font-bold tracking-wider"
              style={{ color: lastCallout.color }}
            >
              {lastCallout.text}
            </div>
          )}
        </div>

        {/* 右列（固定 26%）：5 颗菱形共享 SP + 连击计数器 + 暂停/静音/DEV + 道具快捷栏 */}
        <div
          data-testid="hud-right"
          className="pointer-events-auto w-[26%] shrink-0 flex flex-col items-end gap-1.5"
        >
          {/* 第一行：系统按钮（静音 / DEV / 暂停） */}
          <div className="flex items-center justify-end gap-1.5 w-full">
            <button
              type="button"
              onClick={() => {
                AudioManager.unlock();
                toggleMute();
                AudioManager.setMuted(!muted);
              }}
              className="pixel-btn px-2 py-1 text-xs text-slate-200 cursor-pointer"
              title="静音切换"
            >
              {muted ? '🔇' : '🔊'}
            </button>

            {isDevEnabled && (
              <button
                type="button"
                onClick={() => setModal('DEV_TOOLS')}
                className="pixel-btn px-2 py-1 text-xs text-rose-300 font-bold cursor-pointer"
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
              className="pixel-btn px-2.5 py-1 text-xs font-bold text-[#F2D18B] cursor-pointer"
            >
              ⏸ 暂停
            </button>
          </div>

          {/* 第二行：5 颗菱形共享战技点（SP） */}
          <div className="pixel-panel px-2.5 py-1 flex items-center justify-between w-full">
            <span className="text-[10px] font-bold text-[#F2D18B] tracking-wider">SP</span>
            <div className="flex items-center gap-1.5">
              {Array.from({ length: MAX_SP }).map((_, idx) => {
                const filled = idx < sp;
                return (
                  <div
                    key={idx}
                    className={`w-2.5 h-2.5 rotate-45 border ${
                      filled
                        ? 'bg-[#48B8B0] border-[#F2D18B] shadow-[0_0_5px_#48B8B0]'
                        : 'bg-[#161a22] border-slate-600'
                    }`}
                  />
                );
              })}
            </div>
            <span className="text-[10px] font-bold text-[#48B8B0]">
              {sp}/{MAX_SP}
            </span>
          </div>

          {/* 第三行：战前携带道具快捷栏 */}
          <div className="flex items-center justify-end gap-1 w-full">
            {battleItems.map((slot, idx) => {
              const cfg = BATTLE_ITEMS[slot.id];
              return (
                <button
                  key={slot.id}
                  type="button"
                  disabled={slot.count <= 0}
                  onClick={() => requestUseBattleItem(slot.id)}
                  title={`${cfg.name} (${idx + 1}): ${cfg.description}`}
                  className={`pixel-panel px-1.5 py-0.5 text-[10px] font-bold cursor-pointer transition-opacity ${
                    slot.count <= 0 ? 'opacity-35 cursor-not-allowed' : 'hover:brightness-110'
                  }`}
                  style={{ color: cfg.color }}
                >
                  [{idx + 1}]{cfg.shortName}×{slot.count}
                </button>
              );
            })}
          </div>

          {/* 第四行：街机连击计数器（HITS） */}
          {combo >= 2 && (
            <div className="pixel-panel-gold px-2.5 py-1 flex items-baseline gap-1.5">
              <span className="text-xl font-black italic text-[#F2D18B] leading-none">
                {combo}
              </span>
              <span className="text-[10px] tracking-widest text-[#48B8B0] font-bold">
                HITS!
              </span>
            </div>
          )}
        </div>
      </div>

      {/* 中部：史瓦罗机械臂抓捕挣脱提示条 */}
      <div className="relative flex-1">
        {trappedPrompt?.active && (
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pixel-panel !border-rose-500 px-4 py-2.5 text-center w-72">
            <div className="text-xs font-bold text-rose-300 animate-pulse mb-1">
              ⚠ 被辅助机械臂抓捕！
            </div>
            <div className="text-[10px] text-slate-200 mb-1.5">
              狂按方向键挣脱 或 按 Q/E 切队友打爆机械臂
            </div>
            <div className="h-2.5 w-full bg-[#12161e] border border-rose-400">
              <div
                className="h-full bg-[#F2D18B] transition-all duration-75"
                style={{ width: `${trappedPrompt.progress}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* 底部：极简半透明键位提示（严禁在底部放置 Boss 血条） */}
      <div className="flex justify-center">
        <div className="flex items-center gap-2.5 text-[10px] text-slate-200/80 bg-[#161a22]/65 px-3 py-0.5 border border-[#2A7B76]/45">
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
    </div>
  );
}

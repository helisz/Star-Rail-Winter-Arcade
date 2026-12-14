import { useEffect, useState } from 'react';
import { AudioManager } from '../game/AudioManager';
import { BATTLE_ITEMS, CHARACTERS, MAX_ENERGY, MAX_SP } from '../game/constants';
import type { BattleItemId } from '../game/types';
import { useGameUIStore } from '../store/useGameUIStore';
import { SharedAvatar, uiAssetUrl } from './StageMapScreen';
import { UltimateArt } from './UltimateArt';

const ITEM_ICON_FILE: Record<BattleItemId, string> = {
  heal_spray: 'heal_spray.png',
  thaw_agent: 'thaw_agent.png',
  energy_drink: 'energy_drink.png',
};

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
      {/* 终结技全屏立绘 */}
      {ultimateCutin && (
        <UltimateArt
          characterId={ultimateCutin.characterId}
          seq={ultimateCutin.id ?? 0}
        />
      )}

      {/* ==================== 顶部三列 HUD ==================== */}
      <div className="flex items-start gap-3 w-full">
        {/* 左列：复用选关界面的 SharedAvatar 通用头像框 + 立体像素风血条/能量条 */}
        <div
          data-testid="hud-left"
          className="pointer-events-auto w-[31%] shrink-0 flex flex-col gap-1.5"
        >
          {activeSquad.map((member, slotIndex) => {
            const cfg = CHARACTERS[member.id];
            const isActive = member.id === currentCharacter;
            const hpPct = Math.max(0, Math.min(100, (member.hp / member.maxHp) * 100));
            const shieldPct = Math.max(0, Math.min(100, (member.shield / member.maxHp) * 100));
            const enPct = Math.max(0, Math.min(100, (member.energy / MAX_ENERGY) * 100));
            const ultReady = member.alive && member.energy >= MAX_ENERGY;

            if (isActive) {
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => {
                    if (ultReady) requestSwitchCharacter(member.id, true);
                  }}
                  title={`${cfg.name} · ${cfg.ultimateName} (按键 ${slotIndex + 1} / R)`}
                  className={`flex items-center gap-1.5 shrink-0 text-left transition-all ${
                    ultReady
                      ? 'cursor-pointer active:scale-105 active:brightness-125 drop-shadow-[0_0_8px_rgba(242,209,139,0.75)]'
                      : 'cursor-default'
                  }`}
                >
                  {/* 复用通用选择界面头像框 */}
                  <SharedAvatar
                    id={member.id}
                    size={42}
                    className={
                      ultReady
                        ? 'border-[#F2D18B] shadow-[0_0_0_1px_#0b0e14,2px_2px_0_#0b0e14]'
                        : 'shadow-[0_0_0_1px_#0b0e14,2px_2px_0_#0b0e14]'
                    }
                  />

                  {/* 立体像素风血条与能量条底板 */}
                  <div
                    className="flex flex-col justify-between px-2 py-1 bg-[#181f2b]/95 border-2 border-[#C9A66B]"
                    style={{
                      width: 112,
                      height: 42,
                      boxShadow:
                        'inset 0 1px 0 rgba(255,255,255,0.16), inset 0 -2px 0 rgba(0,0,0,0.55), 2px 2px 0 #0b0e14',
                    }}
                  >
                    <div className="flex items-center justify-between text-[8px] leading-none">
                      <span className="font-bold text-[#F2D18B] truncate">{member.name}</span>
                      <span className="text-[7px] text-slate-200 font-bold">{member.hp}</span>
                    </div>

                    {/* 3D 立体像素风血条 */}
                    <div
                      className="relative w-full h-[9px] bg-[#0c1017] border border-[#475569] overflow-hidden"
                      style={{
                        boxShadow:
                          'inset 0 2px 0 rgba(0,0,0,0.75), 0 1px 0 rgba(255,255,255,0.12)',
                      }}
                    >
                      <div
                        className="absolute inset-y-0 left-0 bg-rose-500 transition-all duration-300"
                        style={{ width: `${delayedHpPct}%` }}
                      />
                      <div
                        className="absolute inset-y-0 left-0 bg-gradient-to-b from-emerald-400 via-emerald-500 to-emerald-700 transition-all duration-75"
                        style={{ width: `${hpPct}%` }}
                      >
                        <div className="w-full h-[2px] bg-emerald-200/80" />
                      </div>
                      {shieldPct > 0 && (
                        <div
                          className="absolute inset-y-0 right-0 bg-gradient-to-b from-sky-200 via-sky-400 to-sky-600/90"
                          style={{ width: `${shieldPct}%` }}
                        />
                      )}
                    </div>

                    {/* 3D 立体像素风能量条 */}
                    <div
                      className="relative w-full h-[6px] bg-[#0c1017] border border-[#475569] overflow-hidden"
                      style={{
                        boxShadow: 'inset 0 1px 0 rgba(0,0,0,0.8)',
                      }}
                    >
                      <div
                        className="h-full bg-gradient-to-b from-[#F9E3A8] via-[#E5BA63] to-[#9E7532] transition-all"
                        style={{ width: `${enPct}%` }}
                      >
                        <div className="w-full h-[1px] bg-white/60" />
                      </div>
                    </div>
                  </div>

                  {/* 右侧立体金色大招能量环 */}
                  <div
                    className={`rounded-full flex items-center justify-center shrink-0 border-2 border-[#0b0e14] ${
                      ultReady ? 'animate-pulse' : ''
                    }`}
                    style={{
                      width: 36,
                      height: 36,
                      background: `conic-gradient(rgba(242,209,139,0.96) ${enPct * 3.6}deg, rgba(16,20,28,0.9) 0deg)`,
                      boxShadow: '0 2px 0 #0b0e14, inset 0 1px 0 rgba(255,255,255,0.25)',
                    }}
                  >
                    <div className="w-[26px] h-[26px] rounded-full bg-[#1a222d] border border-[#48B8B0]/60 flex flex-col items-center justify-center leading-none">
                      <span className="text-[7px] font-black text-[#F2D18B]">
                        {ultReady ? 'ULT' : `${Math.round(enPct)}%`}
                      </span>
                      <span className="text-[6px] text-[#48B8B0] font-bold">
                        {slotIndex + 1}
                      </span>
                    </div>
                  </div>
                </button>
              );
            }

            // 第 2、3 名非战斗支援槽：复用 SharedAvatar 通用头像框 + 能量环，不显示名字，点击即放大招
            return (
              <button
                key={member.id}
                type="button"
                onClick={() => {
                  if (ultReady) requestSwitchCharacter(member.id, true);
                }}
                title={`${cfg.name} · ${cfg.ultimateName} (按键 ${slotIndex + 1})`}
                className={`flex items-center gap-1.5 w-fit shrink-0 transition-all ${
                  ultReady
                    ? 'cursor-pointer active:scale-110 active:brightness-125 drop-shadow-[0_0_8px_rgba(242,209,139,0.85)]'
                    : 'cursor-default'
                } ${!member.alive ? 'opacity-40 grayscale' : ''}`}
              >
                <SharedAvatar
                  id={member.id}
                  size={32}
                  className={
                    ultReady
                      ? 'border-[#F2D18B] shadow-[0_0_0_1px_#0b0e14,2px_2px_0_#0b0e14]'
                      : 'border-[#48B8B0] shadow-[0_0_0_1px_#0b0e14,2px_2px_0_#0b0e14]'
                  }
                />

                <div
                  className={`rounded-full flex items-center justify-center shrink-0 border-2 border-[#0b0e14] ${
                    ultReady ? 'animate-pulse' : ''
                  }`}
                  style={{
                    width: 28,
                    height: 28,
                    background: `conic-gradient(rgba(242,209,139,0.95) ${enPct * 3.6}deg, rgba(16,20,28,0.9) 0deg)`,
                    boxShadow: '0 2px 0 #0b0e14',
                  }}
                >
                  <div className="w-[20px] h-[20px] rounded-full bg-[#18202b] border border-[#48B8B0]/50 flex flex-col items-center justify-center leading-none">
                    <span className="text-[6px] font-black text-[#F2D18B]">
                      {ultReady ? 'ULT' : `${Math.round(enPct)}%`}
                    </span>
                    <span className="text-[6px] text-[#48B8B0] font-bold">{slotIndex + 1}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* 中列：带边框立体像素风 Boss 多管血条 或 波次与加粗斜体 GO ➔ */}
        <div
          data-testid="hud-center"
          className="flex-1 min-w-0 flex flex-col items-center"
        >
          {bossHud ? (
            <div data-testid="boss-top-bar" className="w-full flex flex-col items-center">
              <div className="flex items-center justify-between w-[92%] text-[9px] mb-1 gap-2">
                <div className="flex items-center gap-1 min-w-0">
                  <span className="font-bold text-[#F2D18B] truncate drop-shadow-[0_1px_2px_#000]">
                    {bossHud.name}
                  </span>
                  {bossHud.phase && bossHud.phase > 1 && (
                    <span className="text-[8px] px-1 bg-rose-600 text-white font-bold shrink-0 border border-rose-300/60">
                      P{bossHud.phase}
                    </span>
                  )}
                  {bossHud.shieldedByPillars && (
                    <span className="text-[8px] px-1 bg-sky-700 text-sky-100 font-bold shrink-0 border border-sky-300/60">
                      冰柱减伤
                    </span>
                  )}
                </div>
                <span className="text-[9px] font-black text-white shrink-0 drop-shadow-[0_1px_2px_#000]">
                  HP ×{bossCurrentBar}
                </span>
              </div>

              {/* 立体像素风带边框 Boss 多管血条 */}
              <div
                className="relative w-[92%] bg-[#19212e] border-2 border-[#C9A66B] p-[3px]"
                style={{
                  boxShadow:
                    'inset 0 1px 0 rgba(242,209,139,0.45), inset 0 -2px 0 rgba(0,0,0,0.65), 0 0 0 1px #0b0e14, 0 3px 0 #0b0e14',
                }}
              >
                {/* 四角像素金属铆钉 */}
                <span className="absolute -top-[1px] -left-[1px] w-[3px] h-[3px] bg-[#F2D18B]" />
                <span className="absolute -top-[1px] -right-[1px] w-[3px] h-[3px] bg-[#F2D18B]" />
                <span className="absolute -bottom-[1px] -left-[1px] w-[3px] h-[3px] bg-[#F2D18B]" />
                <span className="absolute -bottom-[1px] -right-[1px] w-[3px] h-[3px] bg-[#F2D18B]" />

                <div
                  className="relative w-full h-[12px] bg-[#0c1017] border border-[#3a4556] overflow-hidden"
                  style={{ boxShadow: 'inset 0 2px 0 rgba(0,0,0,0.82)' }}
                >
                  {/* 下一管底色（多管血条街机层次感） */}
                  {bossCurrentBar > 1 && (
                    <div
                      className={`absolute inset-0 ${
                        bossCurrentBar === 2
                          ? 'bg-rose-900/80'
                          : bossCurrentBar === 3
                            ? 'bg-amber-800/80'
                            : 'bg-purple-900/80'
                      }`}
                    />
                  )}
                  {/* 当前管立体渐变血条 + 顶部高光棱线 */}
                  <div
                    className={`relative h-full transition-all duration-100 ${
                      bossCurrentBar >= 4
                        ? 'bg-gradient-to-b from-fuchsia-400 via-purple-500 to-purple-800'
                        : bossCurrentBar === 3
                          ? 'bg-gradient-to-b from-amber-300 via-orange-500 to-orange-800'
                          : bossCurrentBar === 2
                            ? 'bg-gradient-to-b from-orange-400 via-rose-500 to-rose-800'
                            : 'bg-gradient-to-b from-rose-400 via-red-600 to-red-900'
                    }`}
                    style={{ width: `${bossBarPct}%` }}
                  >
                    <div className="w-full h-[2px] bg-white/45" />
                    <div className="absolute inset-x-0 bottom-0 h-[2px] bg-black/35" />
                  </div>
                  {/* 5 等分像素刻度线 */}
                  <div className="pointer-events-none absolute inset-0 flex">
                    <div className="flex-1 border-r border-black/30" />
                    <div className="flex-1 border-r border-black/30" />
                    <div className="flex-1 border-r border-black/30" />
                    <div className="flex-1 border-r border-black/30" />
                    <div className="flex-1" />
                  </div>
                </div>
              </div>

              {/* 下方立体像素风白色韧性条 + WEAK / 蓄力预警 */}
              <div className="w-[84%] mt-1 flex items-center gap-1.5">
                <div
                  className="h-[7px] flex-1 bg-[#0c1017] border border-[#64748b] overflow-hidden"
                  style={{
                    boxShadow: 'inset 0 1px 0 rgba(0,0,0,0.8), 0 1px 0 #0b0e14',
                  }}
                >
                  <div
                    className={`h-full transition-all duration-100 ${
                      bossHud.isBroken
                        ? 'bg-slate-600'
                        : 'bg-gradient-to-b from-white via-slate-100 to-slate-400'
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
                  <span className="text-[8px] font-black italic text-[#F2D18B] animate-pulse shrink-0">
                    WEAK! 1.5x
                  </span>
                )}
                {bossHud.isCharging && (
                  <div className="w-14 h-[7px] bg-[#0c1017] border border-rose-500 overflow-hidden shrink-0">
                    <div
                      className="h-full bg-gradient-to-b from-rose-300 to-rose-600"
                      style={{ width: `${Math.round(bossHud.chargeProgress * 100)}%` }}
                    />
                  </div>
                )}
              </div>

              {bossHud.isCharging && bossHud.chargeLabel && (
                <div className="text-[9px] font-bold text-rose-400 animate-pulse mt-0.5 text-center truncate">
                  {bossHud.chargeLabel}
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <div className="px-3 py-0.5 text-center">
                <div className="text-[8px] tracking-[0.25em] text-[#48B8B0] font-bold">
                  SECTOR PROGRESS
                </div>
                <div className="text-xs font-black tracking-widest text-[#F2D18B]">
                  WAVE {waveIndex} / {totalWaves}
                </div>
              </div>
              {showGoPrompt && (
                <div
                  className="absolute right-4 top-1/2 -translate-y-1/2 animate-go text-3xl font-black italic tracking-widest text-[#F2D18B]"
                  style={{
                    textShadow: '2px 2px 0 #101318, 0 0 12px rgba(242,209,139,0.85)',
                  }}
                >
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

        {/* 右列：附图 sp_bar_frame.png + top_btn_1.png 系统按钮 + 战前道具 + 连击计数 */}
        <div
          data-testid="hud-right"
          className="pointer-events-auto w-[29%] shrink-0 flex flex-col items-end gap-1"
        >
          {/* 第一行：SP 贴图槽 + 静音/暂停贴图按钮 */}
          <div className="flex items-center justify-end gap-1 w-full">
            {/* SP 槽套用 sp_bar_frame.png */}
            <div
              className="relative flex items-center justify-center gap-1.5"
              style={{ width: 96, height: 24 }}
              title={`共享战技点 SP ${sp}/${MAX_SP}`}
            >
              <img
                src={uiAssetUrl('battle/sp_bar_frame.png')}
                alt=""
                draggable={false}
                className="absolute inset-0 w-full h-full object-fill pointer-events-none"
                style={{ imageRendering: 'pixelated' }}
              />
              {/* 用深色底条覆盖原图静态菱形，再叠加实时动态 5 颗菱形 */}
              <div className="relative z-10 flex items-center justify-center gap-1.5 bg-[#1b2430] px-2 py-0.5">
                {Array.from({ length: MAX_SP }).map((_, idx) => {
                  const filled = idx < sp;
                  return (
                    <div
                      key={idx}
                      className={`w-2 h-2 rotate-45 border ${
                        filled
                          ? 'bg-[#5eead4] border-[#c8fff4] shadow-[0_0_5px_#48B8B0]'
                          : 'bg-[#12161e] border-slate-600'
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            {/* 静音按钮套用 top_btn_1.png */}
            <button
              type="button"
              onClick={() => {
                AudioManager.unlock();
                toggleMute();
                AudioManager.setMuted(!muted);
              }}
              style={{
                width: 30,
                height: 24,
                backgroundImage: `url(${uiAssetUrl('battle/top_btn_1.png')})`,
                backgroundSize: '100% 100%',
              }}
              className="flex items-center justify-center text-[10px] text-slate-100 active:scale-110 active:brightness-125 transition-all cursor-pointer"
              title="静音切换"
            >
              {muted ? '🔇' : '🔊'}
            </button>

            {isDevEnabled && (
              <button
                type="button"
                onClick={() => setModal('DEV_TOOLS')}
                style={{
                  width: 30,
                  height: 24,
                  backgroundImage: `url(${uiAssetUrl('battle/top_btn_1.png')})`,
                  backgroundSize: '100% 100%',
                }}
                className="flex items-center justify-center text-[8px] text-rose-300 font-black active:scale-110 active:brightness-125 cursor-pointer"
              >
                DEV
              </button>
            )}

            {/* 暂停按钮套用 top_btn_1.png */}
            <button
              type="button"
              data-testid="btn-pause"
              onClick={() => {
                AudioManager.playSfx('ui_click');
                setModal('PAUSE');
              }}
              style={{
                width: 30,
                height: 24,
                backgroundImage: `url(${uiAssetUrl('battle/top_btn_1.png')})`,
                backgroundSize: '100% 100%',
              }}
              className="flex items-center justify-center text-[10px] font-bold text-[#F2D18B] active:scale-110 active:brightness-125 transition-all cursor-pointer"
              title="暂停 (ESC)"
            >
              ⏸
            </button>
          </div>

          {/* 第二行：战前携带道具快捷栏（真实图标 PNG，快捷键 Z/X/C） */}
          <div className="flex items-center justify-end gap-1">
            {battleItems.map((slot, idx) => {
              const cfg = BATTLE_ITEMS[slot.id];
              const keyHint = ['Z', 'X', 'C'][idx] ?? '';
              return (
                <button
                  key={slot.id}
                  type="button"
                  disabled={slot.count <= 0}
                  onClick={() => requestUseBattleItem(slot.id)}
                  title={`${cfg.name} (${keyHint}): ${cfg.description}`}
                  className={`relative h-6 px-1.5 border border-[#2A7B76]/80 bg-[#1a222d]/90 flex items-center gap-0.5 cursor-pointer transition-all active:scale-110 active:brightness-125 ${
                    slot.count <= 0 ? 'opacity-35 cursor-not-allowed' : ''
                  }`}
                >
                  <img
                    src={uiAssetUrl(`icons/${ITEM_ICON_FILE[slot.id]}`)}
                    alt={cfg.shortName}
                    className="w-3.5 h-3.5 object-contain"
                    style={{ imageRendering: 'pixelated' }}
                  />
                  <span className="text-[8px] font-bold text-white">×{slot.count}</span>
                </button>
              );
            })}
          </div>

          {/* 连击计数器 */}
          {combo >= 2 && (
            <div className="pixel-panel-gold px-2 py-0.5 flex items-baseline gap-1 mt-0.5">
              <span className="text-lg font-black italic text-[#F2D18B] leading-none">
                {combo}
              </span>
              <span className="text-[8px] tracking-widest text-[#48B8B0] font-bold">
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
            <div className="text-[10px] font-bold text-rose-300 animate-pulse mb-0.5">
              ⚠ 被辅助机械臂抓捕！
            </div>
            <div className="text-[9px] text-slate-200 mb-1">
              狂按方向键挣脱 或 使用解冻剂解除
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
    </div>
  );
}

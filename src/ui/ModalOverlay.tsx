import { AudioManager } from '../game/AudioManager';
import { useGameUIStore } from '../store/useGameUIStore';
import { kitBtnStyle, kitOrnatePanelStyle } from './uiKit';

function computeGrade(maxCombo: number, elapsedSec: number): 'S' | 'A' | 'B' {
  if (maxCombo >= 12 && elapsedSec <= 95) return 'S';
  if (maxCombo >= 5 || elapsedSec <= 130) return 'A';
  return 'B';
}

export function ModalOverlay() {
  const modal = useGameUIStore((s) => s.modal);
  const selectedStageId = useGameUIStore((s) => s.selectedStageId);
  const maxCombo = useGameUIStore((s) => s.maxCombo);
  const battleElapsedSec = useGameUIStore((s) => s.battleElapsedSec);
  const devFlags = useGameUIStore((s) => s.devFlags);

  const setModal = useGameUIStore((s) => s.setModal);
  const restartBattle = useGameUIStore((s) => s.restartBattle);
  const exitBattleToMap = useGameUIStore((s) => s.exitBattleToMap);
  const setDevFlag = useGameUIStore((s) => s.setDevFlag);
  const requestClearCurrentWave = useGameUIStore((s) => s.requestClearCurrentWave);

  if (modal === 'NONE') return null;

  const grade = computeGrade(maxCombo, battleElapsedSec);
  const isFinalStage = selectedStageId === '1-4';

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/65 backdrop-blur-[1px] safe-x">
      {modal === 'PAUSE' && (
        <div
          className="w-full max-w-sm p-5 text-center"
          style={kitOrnatePanelStyle()}
        >
          <div className="text-[11px] tracking-[0.25em] text-[#48B8B0] mb-1">SYSTEM PAUSED</div>
          <h3 className="text-2xl font-bold text-[#F2D18B] mb-5">战斗已暂停</h3>
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              data-testid="btn-resume"
              onClick={() => {
                AudioManager.playSfx('ui_click');
                setModal('NONE');
              }}
              className="py-2 text-sm font-bold text-white cursor-pointer active:scale-[1.03] active:brightness-125 transition-transform"
              style={kitBtnStyle('teal')}
            >
              ▶ 继续战斗
            </button>
            <button
              type="button"
              onClick={() => {
                AudioManager.playSfx('ui_click');
                restartBattle();
              }}
              className="py-2 text-sm font-bold text-[#1a1408] cursor-pointer active:scale-[1.03] active:brightness-125 transition-transform"
              style={kitBtnStyle('gold')}
            >
              ↻ 重新挑战
            </button>
            <button
              type="button"
              onClick={() => {
                AudioManager.playSfx('ui_click');
                exitBattleToMap();
              }}
              className="py-2 text-sm font-bold text-slate-200 cursor-pointer active:scale-[1.03] active:brightness-125 transition-transform"
              style={kitBtnStyle('dark')}
            >
              ← 返回大地图
            </button>
          </div>
        </div>
      )}

      {modal === 'VICTORY' && (
        <div
          className="w-full max-w-md p-5 text-center"
          style={kitOrnatePanelStyle()}
        >
          <div className="text-xs tracking-[0.3em] text-[#48B8B0] mb-1">
            {isFinalStage ? 'CHAPTER 1 FINALE · BELOBOG DAWN' : 'STAGE CLEARED'}
          </div>
          <h3 className="text-2xl font-black text-[#F2D18B] mb-3">
            {isFinalStage ? '寒潮退散 · 贝洛伯格的黎明' : '寒潮破阵 · 胜利'}
          </h3>
          {isFinalStage && (
            <p className="text-xs text-sky-200 bg-[#1a2533] border border-[#48B8B0]/60 px-3 py-2 mb-3">
              星核的冰封已被击碎，第一缕阳光照耀在永冬岭之上。感谢体验第一章终局决战！
            </p>
          )}
          <div className="grid grid-cols-3 gap-2 mb-5 bg-[#1b2029]/90 p-3 border border-[#2A7B76]">
            <div>
              <div className="text-[10px] text-slate-400">街机评分</div>
              <div className="text-3xl font-black text-[#F2D18B]">{grade}</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400">最大连击</div>
              <div className="text-xl font-bold text-[#48B8B0] mt-1">{maxCombo}</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400">通关用时</div>
              <div className="text-xl font-bold text-white mt-1">
                {Math.round(battleElapsedSec)}s
              </div>
            </div>
          </div>
          <div className="flex gap-3 justify-center">
            <button
              type="button"
              onClick={() => {
                AudioManager.playSfx('ui_click');
                restartBattle();
              }}
              className="px-5 py-2 text-sm font-bold text-white cursor-pointer active:scale-[1.03] active:brightness-125 transition-transform"
              style={kitBtnStyle('teal')}
            >
              ↻ 再次挑战
            </button>
            <button
              type="button"
              onClick={() => {
                AudioManager.playSfx('ui_click');
                exitBattleToMap();
              }}
              className="px-5 py-2 text-sm font-bold text-[#1a1408] cursor-pointer active:scale-[1.03] active:brightness-125 transition-transform"
              style={kitBtnStyle('gold')}
            >
              返回选关
            </button>
          </div>
        </div>
      )}

      {modal === 'DEFEAT' && (
        <div
          className="w-full max-w-sm p-5 text-center"
          style={kitOrnatePanelStyle()}
        >
          <div className="text-xs tracking-[0.3em] text-rose-400 mb-1">SQUAD DOWN</div>
          <h3 className="text-2xl font-black text-rose-300 mb-3">全员阵亡</h3>
          <p className="text-xs text-slate-300 mb-5">
            利用 Shift 冲刺触发完美闪避回 SP，或在敌人红光预警时及时规避！
          </p>
          <div className="flex gap-3 justify-center">
            <button
              type="button"
              onClick={() => {
                AudioManager.playSfx('ui_click');
                restartBattle();
              }}
              className="px-5 py-2 text-sm font-bold text-white cursor-pointer active:scale-[1.03] active:brightness-125 transition-transform"
              style={kitBtnStyle('teal')}
            >
              ↻ 重新挑战
            </button>
            <button
              type="button"
              onClick={() => {
                AudioManager.playSfx('ui_click');
                exitBattleToMap();
              }}
              className="px-5 py-2 text-sm font-bold text-slate-200 cursor-pointer active:scale-[1.03] active:brightness-125 transition-transform"
              style={kitBtnStyle('dark')}
            >
              返回大地图
            </button>
          </div>
        </div>
      )}

      {modal === 'DEV_TOOLS' && (
        <div className="w-full max-w-md p-4" style={kitOrnatePanelStyle()}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-[#F2D18B]">⚙ DEV 调试面板</h3>
            <button
              type="button"
              onClick={() => setModal('NONE')}
              className="px-2.5 py-0.5 text-xs text-slate-200 cursor-pointer"
              style={kitBtnStyle('dark')}
            >
              ✕ 关闭
            </button>
          </div>
          <div className="flex flex-col gap-2.5 text-xs">
            <label className="flex items-center justify-between bg-[#1b2029]/90 px-3 py-2 border border-[#2A7B76]/60 cursor-pointer">
              <span>满血无敌模式（God Mode）</span>
              <input
                type="checkbox"
                checked={devFlags.godMode}
                onChange={(e) => setDevFlag('godMode', e.target.checked)}
              />
            </label>
            <label className="flex items-center justify-between bg-[#1b2029]/90 px-3 py-2 border border-[#2A7B76]/60 cursor-pointer">
              <span>无限 SP 与终结技能量</span>
              <input
                type="checkbox"
                checked={devFlags.infiniteResources}
                onChange={(e) => setDevFlag('infiniteResources', e.target.checked)}
              />
            </label>
            <label className="flex items-center justify-between bg-[#1b2029]/90 px-3 py-2 border border-[#2A7B76]/60 cursor-pointer">
              <span>显示碰撞盒与 WALK_BOUNDS 线框</span>
              <input
                type="checkbox"
                checked={devFlags.showHitboxes}
                onChange={(e) => setDevFlag('showHitboxes', e.target.checked)}
              />
            </label>
            <button
              type="button"
              onClick={() => {
                requestClearCurrentWave();
                setModal('NONE');
              }}
              className="py-1.5 font-bold text-white cursor-pointer mt-1"
              style={kitBtnStyle('teal')}
            >
              ⚡ 一键清空当前波次敌人
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

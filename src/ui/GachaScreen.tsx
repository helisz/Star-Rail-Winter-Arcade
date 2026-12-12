import { useState } from 'react';
import { AudioManager } from '../game/AudioManager';
import { useGameUIStore } from '../store/useGameUIStore';
import { LIGHT_CONES } from '../game/lightcone/types';
import type { GachaResult } from '../game/gacha/GachaSystem';

export function GachaScreen() {
  const setScreen = useGameUIStore((s) => s.setScreen);
  const saveData = useGameUIStore((s) => s.saveData);
  const performGacha = useGameUIStore((s) => s.performGacha);
  const [results, setResults] = useState<GachaResult[]>([]);
  const [isAnimating, setIsAnimating] = useState(false);
  const [showResults, setShowResults] = useState(false);

  const stellarJade = saveData?.currency.stellarJade ?? 0;
  const pity5Star = saveData?.gacha.pity5Star ?? 0;
  const pity4Star = saveData?.gacha.pity4Star ?? 0;

  const handlePull = async (count: number) => {
    if (stellarJade < count * 160) {
      alert('星琼不足！');
      return;
    }

    AudioManager.playSfx('ui_click');
    setIsAnimating(true);
    setShowResults(false);

    // 模拟抽卡动画延迟
    await new Promise((r) => setTimeout(r, 800));

    try {
      const pullResults = await performGacha(count);
      setResults(pullResults);
      setShowResults(true);
      AudioManager.playSfx('wave_clear');
    } catch (err) {
      console.error('Gacha failed:', err);
      alert('抽卡失败：' + (err as Error).message);
    } finally {
      setIsAnimating(false);
    }
  };

  const getRarityColor = (rarity: number) => {
    switch (rarity) {
      case 5: return 'text-[#F2D18B] border-[#F2D18B]';
      case 4: return 'text-[#C9A66B] border-[#C9A66B]';
      default: return 'text-[#7DD3FC] border-[#7DD3FC]';
    }
  };

  const getRarityBg = (rarity: number) => {
    switch (rarity) {
      case 5: return 'bg-gradient-to-br from-[#F2D18B]/20 to-[#F2D18B]/5';
      case 4: return 'bg-gradient-to-br from-[#C9A66B]/20 to-[#C9A66B]/5';
      default: return 'bg-gradient-to-br from-[#7DD3FC]/20 to-[#7DD3FC]/5';
    }
  };

  return (
    <div className="absolute inset-0 z-30 flex flex-col bg-[#181d26] safe-x overflow-hidden">
      {/* 顶部栏 */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700">
        <button
          type="button"
          onClick={() => {
            AudioManager.playSfx('ui_click');
            setScreen('TITLE');
          }}
          className="pixel-btn-jade px-4 py-1.5 text-xs font-bold text-white"
        >
          返回
        </button>
        <div className="text-sm font-bold text-[#F2D18B]">星琼跃迁</div>
        <div className="flex items-center gap-2 text-xs">
          <span className="text-[#7DD3FC]">💎 {stellarJade}</span>
        </div>
      </div>

      {/* 保底信息 */}
      <div className="flex justify-center gap-6 py-2 text-[10px] text-slate-400 border-b border-slate-800">
        <span>5★ 保底: {50 - pity5Star} 抽内</span>
        <span>4★ 保底: {10 - pity4Star} 抽内</span>
      </div>

      {/* 抽卡结果展示 */}
      {showResults && results.length > 0 ? (
        <div className="flex-1 overflow-y-auto p-4">
          <div className="text-center text-sm text-[#48B8B0] mb-4">跃迁结果</div>
          <div className="grid grid-cols-2 gap-3 max-w-md mx-auto">
            {results.map((result, idx) => {
              const lc = LIGHT_CONES[result.item.id];
              if (!lc) return null;
              return (
                <div
                  key={idx}
                  className={`relative border-2 rounded-lg p-3 text-center ${getRarityColor(lc.rarity)} ${getRarityBg(lc.rarity)}`}
                >
                  {result.isNew && (
                    <div className="absolute -top-2 -right-2 bg-red-500 text-white text-[8px] px-1.5 py-0.5 rounded">
                      NEW
                    </div>
                  )}
                  <div className="text-2xl mb-1">
                    {lc.rarity === 5 ? '🌟' : lc.rarity === 4 ? '✨' : '⚔️'}
                  </div>
                  <div className="text-xs font-bold">{lc.name}</div>
                  <div className="text-[10px] opacity-75">{lc.rarity}★ 光锥</div>
                  <div className="text-[9px] mt-1 text-slate-400">
                    ATK+{lc.baseAtk} HP+{lc.baseHp}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex justify-center gap-3 mt-6">
            <button
              type="button"
              onClick={() => setShowResults(false)}
              className="pixel-btn-jade px-6 py-2 text-xs font-bold text-white"
            >
              继续跃迁
            </button>
            <button
              type="button"
              onClick={() => {
                setShowResults(false);
                setScreen('TITLE');
              }}
              className="pixel-btn-jade px-6 py-2 text-xs font-bold text-white"
            >
              返回主界面
            </button>
          </div>
        </div>
      ) : (
        /* 抽卡主界面 */
        <div className="flex-1 flex flex-col items-center justify-center p-4">
          {/* 卡池展示 */}
          <div className="pixel-panel-gold max-w-sm w-full p-6 text-center mb-6">
            <div className="text-xs tracking-[0.25em] text-[#48B8B0] mb-2">STANDARD WARP</div>
            <h2 className="text-xl font-bold text-[#F2D18B] mb-2">群星跃迁</h2>
            <p className="text-xs text-slate-300 leading-relaxed mb-4">
              消耗星琼抽取光锥，强化你的角色
            </p>
            <div className="flex justify-center gap-4 text-[10px] text-slate-400">
              <span>5★ 基础概率 0.6%</span>
              <span>4★ 基础概率 5.1%</span>
            </div>
          </div>

          {/* 抽卡按钮 */}
          <div className="flex gap-4">
            <button
              type="button"
              disabled={isAnimating || stellarJade < 160}
              onClick={() => handlePull(1)}
              className="pixel-btn-jade px-6 py-3 text-sm font-bold text-white disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isAnimating ? '跃迁中...' : '单抽 ×160'}
            </button>
            <button
              type="button"
              disabled={isAnimating || stellarJade < 1600}
              onClick={() => handlePull(10)}
              className="pixel-btn-jade px-6 py-3 text-sm font-bold text-white disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isAnimating ? '跃迁中...' : '十连 ×1600'}
            </button>
          </div>

          {/* 光锥预览 */}
          <div className="mt-8 w-full max-w-md">
            <div className="text-xs text-[#48B8B0] mb-2 text-center">可能获得的光锥</div>
            <div className="grid grid-cols-3 gap-2">
              {Object.values(LIGHT_CONES).slice(0, 6).map((lc) => (
                <div
                  key={lc.id}
                  className={`border rounded p-2 text-center ${getRarityColor(lc.rarity)} ${getRarityBg(lc.rarity)}`}
                >
                  <div className="text-lg">{lc.rarity === 5 ? '🌟' : lc.rarity === 4 ? '✨' : '⚔️'}</div>
                  <div className="text-[10px] font-bold truncate">{lc.name}</div>
                  <div className="text-[9px] opacity-75">{lc.rarity}★</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 抽卡动画遮罩 */}
      {isAnimating && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80">
          <div className="text-center">
            <div className="text-4xl mb-4 animate-bounce">🌠</div>
            <div className="text-lg text-[#F2D18B] font-bold">跃迁中...</div>
          </div>
        </div>
      )}
    </div>
  );
}

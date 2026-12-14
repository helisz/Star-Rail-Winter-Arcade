import { useState } from 'react';
import { AudioManager } from '../game/AudioManager';
import { useGameUIStore } from '../store/useGameUIStore';
import { LIGHT_CONES } from '../game/lightcone/types';
import type { GachaResult } from '../game/gacha/GachaSystem';
import { kitBtnStyle, kitCardStyle, kitHeaderRibbonStyle, kitOrnatePanelStyle, kitTopBarStyle } from './uiKit';

type BannerType = 'limited' | 'standard' | 'beginner' | 'history';

export function GachaScreen() {
  const setScreen = useGameUIStore((s) => s.setScreen);
  const saveData = useGameUIStore((s) => s.saveData);
  const performGacha = useGameUIStore((s) => s.performGacha);
  const [results, setResults] = useState<GachaResult[]>([]);
  const [isAnimating, setIsAnimating] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [activeBanner, setActiveBanner] = useState<BannerType>('limited');
  const [showHistory, setShowHistory] = useState(false);

  const stellarJade = saveData?.currency.stellarJade ?? 0;
  const credits = saveData?.currency.credits ?? 0;
  const pity5Star = saveData?.gacha.pity5Star ?? 0;
  const pity4Star = saveData?.gacha.pity4Star ?? 0;
  const gachaHistory = saveData?.gacha.history ?? [];

  // 新手池是否已抽完
  const beginnerUsed = gachaHistory.filter((h) => h.itemType === 'lightcone').length >= 10;

  const handlePull = async (count: number) => {
    const cost = activeBanner === 'beginner' && count === 10 ? 1280 : count * 160;
    if (stellarJade < cost) {
      alert('星琼不足！');
      return;
    }

    AudioManager.playSfx('ui_click');
    setIsAnimating(true);
    setShowResults(false);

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
      case 5: return 'bg-gradient-to-br from-[#F2D18B]/30 to-[#F2D18B]/5';
      case 4: return 'bg-gradient-to-br from-[#C9A66B]/20 to-[#C9A66B]/5';
      default: return 'bg-gradient-to-br from-[#7DD3FC]/20 to-[#7DD3FC]/5';
    }
  };

  const getRarityGlow = (rarity: number) => {
    switch (rarity) {
      case 5: return 'shadow-[0_0_20px_rgba(242,209,139,0.5)]';
      case 4: return 'shadow-[0_0_15px_rgba(201,166,107,0.4)]';
      default: return '';
    }
  };

  // UP 光锥
  const up5Star = LIGHT_CONES['lc_5star_night'];
  const up4Stars = [LIGHT_CONES['lc_4star_silence'], LIGHT_CONES['lc_4star_hunt'], LIGHT_CONES['lc_3star_sword']];

  return (
    <div className="absolute inset-0 z-30 flex flex-col bg-[#181d26] safe-x overflow-hidden">
      {/* 顶部栏 */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-slate-700">
        <button
          type="button"
          onClick={() => {
            AudioManager.playSfx('ui_click');
            setScreen('TITLE');
          }}
          className="px-3 py-1 text-xs font-bold text-white cursor-pointer active:scale-105 active:brightness-125"
          style={kitBtnStyle('teal')}
        >
          ← 返回
        </button>
        <div
          className="px-10 py-1 text-sm font-bold text-[#F2D18B] tracking-widest"
          style={kitHeaderRibbonStyle()}
        >
          光锥跃迁
        </div>
        <div className="flex items-center gap-2 text-[10px] px-2 py-0.5" style={kitTopBarStyle()}>
          <span className="text-[#F2D18B] font-bold">✦ {stellarJade}</span>
          <span className="text-[#C9A66B] font-bold">◈ {credits}</span>
        </div>
      </div>

      {/* 主内容区 */}
      <div className="flex-1 flex overflow-hidden">
        {/* 左侧卡池切换 */}
        <div className="w-22 flex flex-col gap-1.5 p-1.5 border-r border-slate-700">
          {(['limited', 'standard', 'beginner', 'history'] as BannerType[]).map((banner) => {
            if (banner === 'beginner' && beginnerUsed) return null;
            const isActive = activeBanner === banner;
            const labels: Record<BannerType, string> = {
              limited: '限定',
              standard: '常驻',
              beginner: '新手',
              history: '历史',
            };
            return (
              <button
                key={banner}
                type="button"
                onClick={() => {
                  AudioManager.playSfx('ui_click');
                  if (banner === 'history') {
                    setShowHistory(true);
                  } else {
                    setActiveBanner(banner);
                  }
                }}
                className={`relative py-1.5 px-1 text-[10px] font-bold cursor-pointer ${
                  isActive ? 'text-[#1a1408]' : 'text-slate-200'
                }`}
                style={kitBtnStyle(isActive ? 'gold' : 'dark')}
              >
                {labels[banner]}
                {banner === 'limited' && (
                  <div className="absolute -top-1 -right-1 bg-red-500 text-white text-[6px] px-0.5 rounded">
                    UP
                  </div>
                )}
                {banner === 'beginner' && (
                  <div className="absolute -top-1 -right-1 bg-green-500 text-white text-[6px] px-0.5 rounded">
                    8折
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* 中央卡池展示 */}
        <div className="flex-1 flex flex-col p-2 overflow-y-auto">
          {showResults && results.length > 0 ? (
            /* 抽卡结果 */
            <div className="flex-1 flex flex-col">
              <div className="text-center text-sm text-[#48B8B0] mb-2">
                {results.length === 1 ? '单次跃迁' : '十连跃迁'} · 结果
              </div>
              <div className={`grid gap-2 flex-1 content-center ${
                results.length === 1 ? 'grid-cols-1 max-w-[200px] mx-auto' : 'grid-cols-5'
              }`}>
                {results.map((result, idx) => {
                  const lc = LIGHT_CONES[result.item.id];
                  if (!lc) return null;
                  return (
                    <div
                      key={idx}
                      className={`relative p-2 text-center ${getRarityColor(lc.rarity)} ${getRarityGlow(lc.rarity)}`}
                      style={kitCardStyle()}
                    >
                      {result.isNew && (
                        <div className="absolute -top-1.5 -right-1.5 bg-red-500 text-white text-[7px] px-1 py-0.5 rounded font-bold">
                          NEW!
                        </div>
                      )}
                      <div className="text-2xl mb-1">
                        {lc.rarity === 5 ? '🌟' : lc.rarity === 4 ? '✨' : '⚔️'}
                      </div>
                      <div className="text-[10px] font-bold truncate">{lc.name}</div>
                      <div className="text-[8px] opacity-75">{lc.rarity}★</div>
                      <div className="flex justify-center gap-0.5 mt-0.5">
                        {Array.from({ length: lc.rarity }).map((_, i) => (
                          <span key={i} className="text-[6px] text-[#F2D18B]">★</span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="text-center text-[10px] text-slate-400 mt-2">
                已自动存入武器库背包
              </div>
              <div className="flex justify-center gap-2 mt-3">
                <button
                  type="button"
                  onClick={() => handlePull(results.length === 1 ? 1 : 10)}
                  disabled={isAnimating || stellarJade < (results.length === 1 ? 160 : 1600)}
                  className="px-4 py-1.5 text-xs font-bold text-[#1a1408] disabled:opacity-50 cursor-pointer"
                  style={kitBtnStyle('gold')}
                >
                  再跃迁{results.length === 1 ? '1' : '10'}次
                </button>
                <button
                  type="button"
                  onClick={() => setShowResults(false)}
                  className="px-4 py-1.5 text-xs font-bold text-slate-200 cursor-pointer"
                  style={kitBtnStyle('dark')}
                >
                  确认返回
                </button>
              </div>
            </div>
          ) : (
            /* 卡池主界面 */
            <>
              {/* 卡池标题 */}
              <div className="text-center mb-2">
                <div className="inline-flex items-center gap-1 bg-red-600 text-white text-[8px] px-2 py-0.5 rounded mb-1">
                  概率UP!
                </div>
                <h2 className="text-lg font-bold text-[#F2D18B]">
                  {activeBanner === 'limited' ? '夜色破晓时分' : activeBanner === 'standard' ? '群星跃迁' : '新手优惠跃迁'}
                </h2>
                <p className="text-[10px] text-slate-400">
                  {activeBanner === 'limited' ? '限定光锥跃迁' : activeBanner === 'standard' ? '常驻光锥跃迁' : '首十连仅需1280星琼'}
                </p>
              </div>

              {/* UP 光锥预览 */}
              <div className="flex gap-2 mb-3">
                {/* 5★ UP */}
                <div className={`flex-1 border-2 rounded-lg p-2 text-center ${getRarityColor(5)} ${getRarityBg(5)} ${getRarityGlow(5)}`}>
                  <div className="text-3xl mb-1">🌟</div>
                  <div className="text-xs font-bold">{up5Star.name}</div>
                  <div className="text-[9px] opacity-75">5★ UP</div>
                  <div className="flex justify-center gap-0.5 mt-0.5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <span key={i} className="text-[8px] text-[#F2D18B]">★</span>
                    ))}
                  </div>
                </div>

                {/* 4★ UP */}
                <div className="flex-1 flex flex-col gap-1">
                  {up4Stars.map((lc) => (
                    <div
                      key={lc.id}
                      className={`flex-1 border rounded p-1 text-center ${getRarityColor(lc.rarity)} ${getRarityBg(lc.rarity)}`}
                    >
                      <div className="text-[10px] font-bold truncate">{lc.name}</div>
                      <div className="text-[8px] opacity-75">{lc.rarity}★</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 武器主视觉 */}
              <div className="flex-1 flex items-center justify-center bg-gradient-to-br from-[#1a1f2a] to-[#2B303A] rounded border border-[#2A7B76]/30 mb-2 min-h-[100px]">
                <div className="text-center">
                  <div className="text-6xl mb-2">⚔️</div>
                  <div className="text-xs text-[#F2D18B]">{up5Star.name}</div>
                  <div className="text-[9px] text-slate-400">{up5Star.passiveName}</div>
                </div>
              </div>

              {/* 保底信息 */}
              <div className="p-2 mb-2" style={kitTopBarStyle()}>
                <div className="text-[9px] text-slate-300 space-y-0.5">
                  <div>◆ 50次内必出5★（当前: {pity5Star}/50）</div>
                  <div>◆ 10次内必出4★或以上（当前: {pity4Star}/10）</div>
                  <div>◆ 星琼不足时可通过通关关卡获取</div>
                </div>
              </div>

              {/* 抽卡按钮 */}
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={isAnimating || stellarJade < 160}
                  onClick={() => handlePull(1)}
                  className="flex-1 py-2 text-white text-xs font-bold disabled:opacity-50 cursor-pointer active:scale-[1.02] active:brightness-125"
                  style={kitBtnStyle('teal')}
                >
                  跃迁 1次
                  <div className="text-[9px] opacity-85">160 星琼</div>
                </button>
                <button
                  type="button"
                  disabled={isAnimating || stellarJade < (activeBanner === 'beginner' ? 1280 : 1600)}
                  onClick={() => handlePull(10)}
                  className="flex-1 py-2 text-[#1a1408] text-xs font-bold disabled:opacity-50 relative cursor-pointer active:scale-[1.02] active:brightness-125"
                  style={kitBtnStyle('gold')}
                >
                  <div className="absolute -top-2 left-1/2 -translate-x-1/2 bg-[#F2D18B] text-black text-[7px] px-1 font-black">
                    必出4★+
                  </div>
                  跃迁 10次
                  <div className="text-[9px] opacity-85">
                    {activeBanner === 'beginner' ? '1280' : '1600'} 星琼
                  </div>
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* 抽卡动画遮罩 */}
      {isAnimating && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/90">
          <div className="text-center">
            <div className="text-5xl mb-3 animate-pulse">🌠</div>
            <div className="text-lg text-[#F2D18B] font-bold">跃迁中...</div>
            <div className="text-xs text-slate-400 mt-1">星轨划过夜空</div>
          </div>
        </div>
      )}

      {/* 历史记录弹窗 */}
      {showHistory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="p-4 max-w-sm w-full max-h-[70vh] overflow-y-auto" style={kitOrnatePanelStyle()}>
            <div className="flex justify-between items-center mb-3">
              <h3 className="text-sm font-bold text-[#F2D18B]">跃迁历史</h3>
              <button
                type="button"
                onClick={() => setShowHistory(false)}
                className="text-slate-400 text-lg"
              >
                ×
              </button>
            </div>
            <div className="space-y-1">
              {gachaHistory.slice(-20).reverse().map((record, idx) => {
                const lc = LIGHT_CONES[record.itemId];
                return (
                  <div key={idx} className="flex items-center justify-between text-[10px] p-1.5 bg-[#1f242e] rounded">
                    <span className="text-slate-300">{lc?.name ?? record.itemId}</span>
                    <span className={record.rarity === 5 ? 'text-[#F2D18B]' : record.rarity === 4 ? 'text-[#C9A66B]' : 'text-[#7DD3FC]'}>
                      {record.rarity}★
                    </span>
                    <span className="text-slate-500 text-[8px]">
                      {new Date(record.timestamp).toLocaleDateString()}
                    </span>
                  </div>
                );
              })}
              {gachaHistory.length === 0 && (
                <div className="text-center text-slate-400 text-xs py-4">暂无记录</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

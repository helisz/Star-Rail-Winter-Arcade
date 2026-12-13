import { useState } from 'react';
import { AudioManager } from '../game/AudioManager';
import { useGameUIStore } from '../store/useGameUIStore';
import { CHARACTERS, MATERIALS, ELEMENT_TO_MATERIAL, ASCENSION_REQUIREMENTS, getMaxLevel, getExpNeeded, calcCharacterStats } from '../game/constants';
import type { CharacterId } from '../game/types';
import { TraceScreen } from './TraceScreen';

export function CharacterGrowthScreen() {
  const setScreen = useGameUIStore((s) => s.setScreen);
  const saveData = useGameUIStore((s) => s.saveData);
  const [selectedChar, setSelectedChar] = useState<CharacterId>('trailblazer');
  const [activeTab, setActiveTab] = useState<'level' | 'trace'>('level');

  const characters = saveData?.characters ?? [];
  const currentChar = characters.find((c) => c.id === selectedChar);
  const cfg = CHARACTERS[selectedChar];

  if (!currentChar || !cfg) {
    return (
      <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#181d26]">
        <div className="text-white">加载中...</div>
      </div>
    );
  }

  const maxLevel = getMaxLevel(currentChar.ascension);
  const expNeeded = getExpNeeded(currentChar.level);
  const expPercent = Math.min(100, (currentChar.exp / expNeeded) * 100);
  const stats = calcCharacterStats(cfg, currentChar.level, currentChar.ascension);

  // 突破材料
  const materialId = ELEMENT_TO_MATERIAL[cfg.element];
  const material = MATERIALS[materialId];
  const materialCount = saveData?.inventory.materials[materialId] ?? 0;
  const nextAscension = ASCENSION_REQUIREMENTS[currentChar.ascension + 1];
  const canAscend = nextAscension && currentChar.level >= maxLevel && materialCount >= nextAscension.materialCount && (saveData?.currency.credits ?? 0) >= nextAscension.credits;

  const handleLevelUp = () => {
    if (!saveData) return;
    const newData = { ...saveData };
    const char = newData.characters.find((c) => c.id === selectedChar);
    if (!char) return;

    // 消耗信用点升级（简化：每次升级消耗 1000 信用点）
    const cost = 1000;
    if (newData.currency.credits < cost) {
      alert('信用点不足！');
      return;
    }
    if (char.level >= maxLevel) {
      alert('已达到当前突破等级上限，请先突破！');
      return;
    }

    newData.currency.credits -= cost;
    char.level += 1;
    char.exp = 0;
    useGameUIStore.setState({ saveData: newData });
    AudioManager.playSfx('ui_click');
  };

  const handleAscend = () => {
    if (!saveData || !nextAscension || !canAscend) return;
    const newData = { ...saveData };
    const char = newData.characters.find((c) => c.id === selectedChar);
    if (!char) return;

    // 消耗材料和信用点
    newData.inventory.materials[materialId] -= nextAscension.materialCount;
    newData.currency.credits -= nextAscension.credits;
    char.ascension += 1;

    useGameUIStore.setState({ saveData: newData });
    AudioManager.playSfx('wave_clear');
    alert(`${cfg.name} 突破成功！等级上限提升至 Lv.${nextAscension.maxLevel}`);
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
        <div className="text-sm font-bold text-[#F2D18B]">角色成长</div>
        <div className="w-16" />
      </div>

      {/* 角色选择 */}
      <div className="flex gap-2 px-4 py-2 border-b border-slate-800 overflow-x-auto">
        {characters.map((char) => {
          const charCfg = CHARACTERS[char.id as CharacterId];
          return (
            <button
              key={char.id}
              type="button"
              onClick={() => setSelectedChar(char.id as CharacterId)}
              className={`px-3 py-1.5 text-xs font-bold rounded whitespace-nowrap ${
                selectedChar === char.id
                  ? 'bg-[#C9A66B] text-black'
                  : 'bg-slate-700 text-slate-300'
              }`}
            >
              {charCfg?.name ?? char.id}
            </button>
          );
        })}
      </div>

      {/* 页签 */}
      <div className="flex border-b border-slate-800">
        <button
          type="button"
          onClick={() => setActiveTab('level')}
          className={`flex-1 py-2 text-xs font-bold ${
            activeTab === 'level' ? 'bg-[#2A7B76] text-white' : 'bg-slate-800 text-slate-400'
          }`}
        >
          升级突破
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('trace')}
          className={`flex-1 py-2 text-xs font-bold ${
            activeTab === 'trace' ? 'bg-[#2A7B76] text-white' : 'bg-slate-800 text-slate-400'
          }`}
        >
          行迹
        </button>
      </div>

      {/* 内容区 */}
      <div className="flex-1 overflow-y-auto p-4">
        {activeTab === 'trace' ? (
          <TraceScreen characterId={selectedChar} onClose={() => setActiveTab('level')} />
        ) : (
        <div className="max-w-md mx-auto space-y-4">
          {/* 角色信息卡片 */}
          <div className="pixel-panel-gold p-4">
            <div className="flex items-center gap-3 mb-3">
              <div
                className="w-16 h-16 rounded-full border-2 flex items-center justify-center text-2xl"
                style={{ borderColor: cfg.hexAccent, backgroundColor: cfg.hexPrimary }}
              >
                {cfg.name[0]}
              </div>
              <div>
                <div className="text-lg font-bold text-[#F2D18B]">{cfg.name}</div>
                <div className="text-xs text-slate-400">{cfg.title}</div>
                <div className="text-xs text-[#48B8B0]">{cfg.weaponType}</div>
              </div>
            </div>

            {/* 等级和经验 */}
            <div className="mb-3">
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">等级</span>
                <span className="text-[#F2D18B] font-bold">
                  Lv.{currentChar.level} / Lv.{maxLevel}
                </span>
              </div>
              <div className="w-full h-3 bg-[#1b2029] rounded-full overflow-hidden border border-[#2A7B76]">
                <div
                  className="h-full bg-gradient-to-r from-[#48B8B0] to-[#2A7B76] transition-all"
                  style={{ width: `${expPercent}%` }}
                />
              </div>
              <div className="flex justify-between text-[10px] text-slate-400 mt-0.5">
                <span>经验: {currentChar.exp} / {expNeeded}</span>
                <span>{expPercent.toFixed(1)}%</span>
              </div>
            </div>

            {/* 属性展示 */}
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="bg-[#1b2029] p-2 rounded border border-[#2A7B76]/50">
                <div className="text-[10px] text-slate-400">生命值</div>
                <div className="text-sm font-bold text-[#F2D18B]">{stats.hp}</div>
              </div>
              <div className="bg-[#1b2029] p-2 rounded border border-[#2A7B76]/50">
                <div className="text-[10px] text-slate-400">攻击力</div>
                <div className="text-sm font-bold text-[#F2D18B]">{stats.atk}</div>
              </div>
              <div className="bg-[#1b2029] p-2 rounded border border-[#2A7B76]/50">
                <div className="text-[10px] text-slate-400">速度</div>
                <div className="text-sm font-bold text-[#F2D18B]">{stats.speed}</div>
              </div>
            </div>
          </div>

          {/* 升级按钮 */}
          <button
            type="button"
            onClick={handleLevelUp}
            disabled={currentChar.level >= maxLevel}
            className={`w-full py-3 text-sm font-bold rounded ${
              currentChar.level >= maxLevel
                ? 'bg-slate-600 text-slate-400 cursor-not-allowed'
                : 'bg-[#2A7B76] text-white active:scale-95'
            }`}
          >
            {currentChar.level >= maxLevel ? '已达等级上限' : '升级 (消耗 1000 信用点)'}
          </button>

          {/* 突破面板 */}
          <div className="pixel-panel p-4">
            <div className="text-sm font-bold text-[#F2D18B] mb-2">突破</div>
            <div className="text-xs text-slate-300 mb-2">
              当前突破阶段: {currentChar.ascension} / 5
            </div>

            {nextAscension ? (
              <>
                <div className="text-xs text-slate-400 mb-2">
                  突破后等级上限: Lv.{nextAscension.maxLevel}
                </div>

                {/* 材料需求 */}
                <div className="bg-[#1b2029] p-2 rounded border border-[#2A7B76]/50 mb-2">
                  <div className="text-[10px] text-slate-400 mb-1">所需材料:</div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300">
                      {material.name} × {nextAscension.materialCount}
                    </span>
                    <span className={materialCount >= nextAscension.materialCount ? 'text-[#48B8B0]' : 'text-red-400'}>
                      拥有: {materialCount}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs mt-1">
                    <span className="text-slate-300">信用点 × {nextAscension.credits}</span>
                    <span className={(saveData?.currency.credits ?? 0) >= nextAscension.credits ? 'text-[#48B8B0]' : 'text-red-400'}>
                      拥有: {saveData?.currency.credits ?? 0}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleAscend}
                  disabled={!canAscend}
                  className={`w-full py-2.5 text-sm font-bold rounded ${
                    canAscend
                      ? 'bg-[#C9A66B] text-black active:scale-95'
                      : 'bg-slate-600 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {canAscend ? '突破！' : '材料不足'}
                </button>
              </>
            ) : (
              <div className="text-xs text-slate-400 text-center py-2">已达到最大突破阶段</div>
            )}
          </div>

          {/* 材料获取提示 */}
          <div className="text-[10px] text-slate-500 text-center">
            突破材料掉落: {material.sourceStage} 关卡
          </div>
        </div>
        )}
      </div>
    </div>
  );
}

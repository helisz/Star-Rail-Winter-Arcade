import { useState } from 'react';
import { AudioManager } from '../game/AudioManager';
import { useGameUIStore } from '../store/useGameUIStore';
import { LIGHT_CONES, calcLightConeStats } from '../game/lightcone/types';
import { RELIC_SLOT_NAMES, type RelicSlot } from '../game/relic/types';
import { CHARACTERS } from '../game/constants';

type TabType = 'lightcone' | 'relic';

export function ArmoryScreen() {
  const setScreen = useGameUIStore((s) => s.setScreen);
  const saveData = useGameUIStore((s) => s.saveData);
  const equipLightCone = useGameUIStore((s) => s.equipLightCone);
  const equipRelic = useGameUIStore((s) => s.equipRelic);
  const [activeTab, setActiveTab] = useState<TabType>('lightcone');
  const [selectedChar, setSelectedChar] = useState<string>('trailblazer');

  const characters = saveData?.characters ?? [];
  const lightCones = saveData?.inventory.lightCones ?? [];
  const relics = saveData?.inventory.relics ?? [];

  const currentChar = characters.find((c) => c.id === selectedChar);
  const equippedLcId = currentChar?.equippedLightCone;
  const equippedRelics = currentChar?.equippedRelics ?? [null, null, null, null, null, null];

  const handleEquipLc = (lcId: string | null) => {
    AudioManager.playSfx('ui_click');
    equipLightCone(selectedChar, lcId);
  };

  const handleEquipRelic = (slot: number, relicId: string | null) => {
    AudioManager.playSfx('ui_click');
    equipRelic(selectedChar, slot, relicId);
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

  const getSlotName = (slot: number) => {
    return RELIC_SLOT_NAMES[slot as RelicSlot] ?? `部位${slot}`;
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
        <div className="text-sm font-bold text-[#F2D18B]">武器库整备</div>
        <div className="w-16" />
      </div>

      {/* 角色选择 */}
      <div className="flex gap-2 px-4 py-2 border-b border-slate-800 overflow-x-auto">
        {characters.map((char) => {
          const cfg = CHARACTERS[char.id as keyof typeof CHARACTERS];
          return (
            <button
              key={char.id}
              type="button"
              onClick={() => setSelectedChar(char.id)}
              className={`px-3 py-1.5 text-xs font-bold rounded whitespace-nowrap ${
                selectedChar === char.id
                  ? 'bg-[#C9A66B] text-black'
                  : 'bg-slate-700 text-slate-300'
              }`}
            >
              {cfg?.name ?? char.id}
            </button>
          );
        })}
      </div>

      {/* 标签页 */}
      <div className="flex border-b border-slate-700">
        <button
          type="button"
          onClick={() => setActiveTab('lightcone')}
          className={`flex-1 py-2 text-xs font-bold ${
            activeTab === 'lightcone'
              ? 'text-[#F2D18B] border-b-2 border-[#F2D18B]'
              : 'text-slate-400'
          }`}
        >
          光锥
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('relic')}
          className={`flex-1 py-2 text-xs font-bold ${
            activeTab === 'relic'
              ? 'text-[#F2D18B] border-b-2 border-[#F2D18B]'
              : 'text-slate-400'
          }`}
        >
          遗器
        </button>
      </div>

      {/* 内容区 */}
      <div className="flex-1 overflow-y-auto p-4">
        {activeTab === 'lightcone' ? (
          /* 光锥装备 */
          <div className="space-y-4">
            {/* 当前装备 */}
            <div className="pixel-panel-gold p-4">
              <div className="text-xs text-[#48B8B0] mb-2">当前装备</div>
              {equippedLcId ? (
                (() => {
                  const lc = LIGHT_CONES[equippedLcId];
                  const saveLc = lightCones.find((l) => l.id === equippedLcId);
                  if (!lc) return <div className="text-xs text-slate-400">未知光锥</div>;
                  const stats = calcLightConeStats(lc, saveLc?.level ?? 1, saveLc?.ascension ?? 0);
                  return (
                    <div className={`border-2 rounded-lg p-3 ${getRarityColor(lc.rarity)} ${getRarityBg(lc.rarity)}`}>
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="text-sm font-bold">{lc.name}</div>
                          <div className="text-[10px] opacity-75">{lc.rarity}★ · Lv.{saveLc?.level ?? 1}</div>
                          <div className="text-[10px] mt-1">
                            HP+{stats.hp} ATK+{stats.atk} DEF+{stats.def}
                          </div>
                          <div className="text-[9px] mt-1 text-slate-400">{lc.passiveDesc}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleEquipLc(null)}
                          className="px-2 py-1 bg-red-600 text-white text-[10px] rounded"
                        >
                          卸下
                        </button>
                      </div>
                    </div>
                  );
                })()
              ) : (
                <div className="text-xs text-slate-400 text-center py-4">未装备光锥</div>
              )}
            </div>

            {/* 光锥列表 */}
            <div>
              <div className="text-xs text-[#48B8B0] mb-2">拥有光锥 ({lightCones.length})</div>
              <div className="grid grid-cols-2 gap-2">
                {lightCones.map((saveLc) => {
                  const lc = LIGHT_CONES[saveLc.id];
                  if (!lc) return null;
                  const isEquipped = saveLc.id === equippedLcId;
                  const stats = calcLightConeStats(lc, saveLc.level, saveLc.ascension);
                  return (
                    <button
                      key={saveLc.id}
                      type="button"
                      disabled={isEquipped}
                      onClick={() => handleEquipLc(saveLc.id)}
                      className={`border-2 rounded-lg p-2 text-left ${getRarityColor(lc.rarity)} ${getRarityBg(lc.rarity)} ${
                        isEquipped ? 'opacity-50' : 'active:scale-95'
                      }`}
                    >
                      <div className="text-xs font-bold">{lc.name}</div>
                      <div className="text-[9px] opacity-75">
                        {lc.rarity}★ · Lv.{saveLc.level} · 叠影{saveLc.superimposition}
                      </div>
                      <div className="text-[9px] mt-0.5">
                        ATK+{stats.atk} HP+{stats.hp}
                      </div>
                      {isEquipped && (
                        <div className="text-[8px] text-[#48B8B0] mt-1">已装备</div>
                      )}
                    </button>
                  );
                })}
                {lightCones.length === 0 && (
                  <div className="col-span-2 text-center text-xs text-slate-400 py-4">
                    暂无光锥，请前往跃迁获取
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* 遗器装备 */
          <div className="space-y-4">
            {/* 当前装备 */}
            <div className="pixel-panel-gold p-4">
              <div className="text-xs text-[#48B8B0] mb-2">已装备遗器</div>
              <div className="grid grid-cols-3 gap-2">
                {equippedRelics.map((relicId, slot) => {
                  const relic = relics.find((r) => r.id === relicId);
                  return (
                    <div
                      key={slot}
                      className={`border rounded p-2 text-center ${
                        relic
                          ? `${getRarityColor(relic.rarity)} ${getRarityBg(relic.rarity)}`
                          : 'border-slate-600 bg-slate-800/50'
                      }`}
                    >
                      <div className="text-[9px] text-slate-400">{getSlotName(slot)}</div>
                      {relic ? (
                        <>
                          <div className="text-xs font-bold">{relic.rarity}★</div>
                          <div className="text-[8px]">Lv.{relic.level}</div>
                          <button
                            type="button"
                            onClick={() => handleEquipRelic(slot, null)}
                            className="mt-1 px-1.5 py-0.5 bg-red-600 text-white text-[8px] rounded"
                          >
                            卸下
                          </button>
                        </>
                      ) : (
                        <div className="text-xs text-slate-500 py-1">空</div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 遗器列表 */}
            <div>
              <div className="text-xs text-[#48B8B0] mb-2">拥有遗器 ({relics.length})</div>
              <div className="space-y-2">
                {relics.map((relic) => {
                  const isEquipped = equippedRelics.includes(relic.id);
                  return (
                    <button
                      key={relic.id}
                      type="button"
                      disabled={isEquipped}
                      onClick={() => {
                        // 找到第一个空槽位装备
                        const emptySlot = equippedRelics.findIndex((r) => r === null);
                        if (emptySlot >= 0) {
                          handleEquipRelic(emptySlot, relic.id);
                        } else {
                          alert('遗器栏已满，请先卸下一件');
                        }
                      }}
                      className={`w-full border-2 rounded-lg p-2 text-left ${getRarityColor(relic.rarity)} ${getRarityBg(relic.rarity)} ${
                        isEquipped ? 'opacity-50' : 'active:scale-95'
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="text-xs font-bold">
                            {getSlotName(relic.slot)} · {relic.rarity}★ · Lv.{relic.level}
                          </div>
                          <div className="text-[9px] opacity-75">{relic.setId}</div>
                          <div className="text-[9px] mt-0.5">
                            主属性: {relic.mainStat.type} +{relic.mainStat.value}
                          </div>
                          {relic.subStats.length > 0 && (
                            <div className="text-[8px] text-slate-400">
                              副属性: {relic.subStats.map((s) => `${s.type}+${s.value}`).join(', ')}
                            </div>
                          )}
                        </div>
                        {isEquipped && (
                          <div className="text-[8px] text-[#48B8B0]">已装备</div>
                        )}
                      </div>
                    </button>
                  );
                })}
                {relics.length === 0 && (
                  <div className="text-center text-xs text-slate-400 py-4">
                    暂无遗器，请前往关卡获取
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

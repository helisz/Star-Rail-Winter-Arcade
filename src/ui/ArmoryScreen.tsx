import { useEffect, useState } from 'react';
import { AudioManager } from '../game/AudioManager';
import { useGameUIStore } from '../store/useGameUIStore';
import { LIGHT_CONES, calcLightConeStats } from '../game/lightcone/types';
import { RELIC_SLOT_NAMES, type RelicSlot } from '../game/relic/types';
import { CHARACTERS, getMaxLevel, getExpNeeded, calcCharacterStats, MATERIALS, ELEMENT_TO_MATERIAL, ASCENSION_REQUIREMENTS } from '../game/constants';
import type { CharacterId } from '../game/types';
import { kitBtnStyle, kitSlotStyle, kitTopBarStyle } from './uiKit';

type TabType = 'lightcone' | 'relic';
type RelicFilter = 'all' | RelicSlot;

export function ArmoryScreen() {
  const setScreen = useGameUIStore((s) => s.setScreen);
  const saveData = useGameUIStore((s) => s.saveData);
  const equipLightCone = useGameUIStore((s) => s.equipLightCone);
  const equipRelic = useGameUIStore((s) => s.equipRelic);
  const toggleSquadMember = useGameUIStore((s) => s.toggleSquadMember);
  const selectedSquadIds = useGameUIStore((s) => s.selectedSquadIds);
  const upgradeLightCone = useGameUIStore((s) => s.upgradeLightCone);
  const upgradeRelic = useGameUIStore((s) => s.upgradeRelic);
  const dismantleLightCone = useGameUIStore((s) => s.dismantleLightCone);
  const dismantleRelic = useGameUIStore((s) => s.dismantleRelic);
  const superimposeLightCone = useGameUIStore((s) => s.superimposeLightCone);
  const washRelic = useGameUIStore((s) => s.washRelic);

  const [activeTab, setActiveTab] = useState<TabType>('lightcone');
  const [selectedChar, setSelectedChar] = useState<CharacterId>('trailblazer');
  const [relicFilter, setRelicFilter] = useState<RelicFilter>('all');
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [equipToast, setEquipToast] = useState<string | null>(null);
  const [showItemDetail, setShowItemDetail] = useState<{ type: 'lightcone' | 'relic'; id: string } | null>(null);

  // 3 秒后自动清除提示
  useEffect(() => {
    if (!equipToast) return;
    const t = setTimeout(() => setEquipToast(null), 3000);
    return () => clearTimeout(t);
  }, [equipToast]);

  const characters = saveData?.characters ?? [];
  const lightCones = saveData?.inventory.lightCones ?? [];
  const relics = saveData?.inventory.relics ?? [];
  const materials = saveData?.inventory.materials ?? {};
  const currency = saveData?.currency ?? { stellarJade: 0, credits: 0 };

  const currentChar = characters.find((c) => c.id === selectedChar);
  const cfg = CHARACTERS[selectedChar];
  const equippedLcId = currentChar?.equippedLightCone;
  const equippedRelics = currentChar?.equippedRelics ?? [null, null, null, null, null, null];
  const isInSquad = selectedSquadIds.includes(selectedChar);

  const maxLevel = currentChar ? getMaxLevel(currentChar.ascension) : 20;
  const expNeeded = currentChar ? getExpNeeded(currentChar.level) : 100;
  const expPercent = currentChar ? Math.min(100, (currentChar.exp / expNeeded) * 100) : 0;
  const stats = currentChar && cfg ? calcCharacterStats(cfg, currentChar.level, currentChar.ascension) : { hp: 0, atk: 0, speed: 0 };

  const handleEquipLc = (lcId: string | null) => {
    AudioManager.playSfx('ui_click');
    equipLightCone(selectedChar, lcId);
    setShowItemDetail(null);
  };

  const handleEquipRelic = (slot: number, relicId: string | null) => {
    AudioManager.playSfx('ui_click');
    equipRelic(selectedChar, slot, relicId);
    setShowItemDetail(null);
  };

  const handleToggleSquad = () => {
    AudioManager.playSfx('ui_click');
    toggleSquadMember(selectedChar);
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

  // 升级角色
  const handleLevelUp = (count: number = 1) => {
    if (!saveData || !currentChar) return;
    const newData = { ...saveData };
    const char = newData.characters.find((c) => c.id === selectedChar);
    if (!char) return;

    let upgraded = 0;
    for (let i = 0; i < count; i++) {
      if (char.level >= maxLevel) break;
      const cost = 1000;
      if (newData.currency.credits < cost) break;
      newData.currency.credits -= cost;
      char.level += 1;
      upgraded++;
    }

    if (upgraded > 0) {
      useGameUIStore.setState({ saveData: newData });
      AudioManager.playSfx('ui_click');
    }
  };

  // 突破角色
  const handleAscend = () => {
    if (!saveData || !currentChar || !cfg) return;
    const nextAsc = ASCENSION_REQUIREMENTS[currentChar.ascension + 1];
    if (!nextAsc) return;

    const materialId = ELEMENT_TO_MATERIAL[cfg.element];
    const materialCount = materials[materialId] ?? 0;

    if (currentChar.level < maxLevel) {
      alert('请先达到当前等级上限！');
      return;
    }
    if (materialCount < nextAsc.materialCount) {
      alert(`材料不足！需要 ${MATERIALS[materialId].name} ×${nextAsc.materialCount}`);
      return;
    }
    if (currency.credits < nextAsc.credits) {
      alert(`信用点不足！需要 ${nextAsc.credits}`);
      return;
    }

    const newData = { ...saveData };
    const char = newData.characters.find((c) => c.id === selectedChar);
    if (!char) return;

    newData.inventory.materials[materialId] -= nextAsc.materialCount;
    newData.currency.credits -= nextAsc.credits;
    char.ascension += 1;

    useGameUIStore.setState({ saveData: newData });
    AudioManager.playSfx('wave_clear');
    setShowUpgradeModal(false);
  };

  // 强化装备
  // 强化（消耗对应稀有度的经验材料 + 信用点）
  const handleUpgradeEquip = (type: 'lightcone' | 'relic', id: string) => {
    const result =
      type === 'lightcone' ? upgradeLightCone(id) : upgradeRelic(id);
    AudioManager.playSfx(result.ok ? 'ui_click' : 'ui_click');
    setEquipToast(result.message);
  };

  // 分解（产出经验材料，5★ 遗器额外产出洗练石）
  const handleSalvage = (type: 'lightcone' | 'relic', id: string) => {
    const result =
      type === 'lightcone' ? dismantleLightCone(id) : dismantleRelic(id);
    AudioManager.playSfx('ui_click');
    setEquipToast(result.message);
    setShowItemDetail(null);
  };

  // 洗练遗器副属性
  const handleWashRelic = (id: string) => {
    const result = washRelic(id);
    AudioManager.playSfx(result.ok ? 'ui_click' : 'ui_click');
    setEquipToast(result.message);
  };

  // 叠影（消耗背包中同名光锥）
  const handleSuperimpose = (id: string) => {
    const dup = lightCones.find((l) => l.id === id && l !== lightCones.find((x) => x.id === id));
    const sameIdDuplicates = lightCones.filter((l) => l.id === id);
    const target = sameIdDuplicates[0];
    const material = lightCones.find((l) => l.id === id && l !== target);
    if (!target || !material) {
      setEquipToast('需要 2 张同名光锥才能叠影');
      return;
    }
    const result = superimposeLightCone(target.id, material.id);
    AudioManager.playSfx('ui_click');
    setEquipToast(result.message);
    void dup;
  };

  // 过滤遗器
  const filteredRelics = relicFilter === 'all'
    ? relics
    : relics.filter((r) => r.slot === relicFilter);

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
        <div className="text-lg font-black tracking-widest text-[#F2D18B] drop-shadow-[0_2px_0_#0b0e14]">
          整备
        </div>
        <div className="flex items-center gap-2 text-[10px] px-2 py-0.5" style={kitTopBarStyle()}>
          <span className="text-[#F2D18B] font-bold">✦ {currency.stellarJade}</span>
          <span className="text-[#C9A66B] font-bold">◈ {currency.credits}</span>
        </div>
      </div>

      {/* 三栏布局 */}
      <div className="flex-1 flex overflow-hidden">
        {/* 左栏：角色列表 + 展示 */}
        <div className="w-[34%] flex border-r border-slate-700">
          {/* 角色选择条 */}
          <div className="w-16 flex flex-col gap-1 p-1 overflow-y-auto border-r border-slate-800">
            {characters.map((char) => {
              const charCfg = CHARACTERS[char.id as CharacterId];
              const isSelected = selectedChar === char.id;
              const inSquad = selectedSquadIds.includes(char.id as CharacterId);
              return (
                <button
                  key={char.id}
                  type="button"
                  onClick={() => {
                    AudioManager.playSfx('ui_click');
                    setSelectedChar(char.id as CharacterId);
                  }}
                  className={`relative p-1.5 transition-all cursor-pointer ${
                    isSelected ? '' : 'opacity-75'
                  }`}
                  style={kitSlotStyle(isSelected ? 'selected' : 'dark')}
                >
                  <div
                    className="w-10 h-10 rounded-full mx-auto flex items-center justify-center text-sm font-bold"
                    style={{ backgroundColor: charCfg?.hexPrimary, color: charCfg?.hexAccent }}
                  >
                    {charCfg?.name?.[0] ?? '?'}
                  </div>
                  <div className="text-[8px] text-center text-white mt-0.5 truncate">
                    {charCfg?.name}
                  </div>
                  <div className="text-[7px] text-center text-slate-400">
                    Lv.{char.level}
                  </div>
                  {inSquad && (
                    <div className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-[#48B8B0] rounded-full border border-white" />
                  )}
                </button>
              );
            })}
          </div>

          {/* 角色展示与属性 */}
          <div className="flex-1 flex flex-col p-2">
            {/* 立绘区域 */}
            <div className="flex-1 flex items-center justify-center bg-[#1a1f2a] rounded border border-[#2A7B76]/30 mb-2 min-h-[120px]">
              <div
                className="w-20 h-20 rounded-full border-4 flex items-center justify-center text-3xl"
                style={{ borderColor: cfg?.hexAccent, backgroundColor: cfg?.hexPrimary }}
              >
                {cfg?.name?.[0]}
              </div>
            </div>

            {/* 角色信息 */}
            <div className="text-center mb-2">
              <div className="text-sm font-bold text-[#F2D18B]">{cfg?.name}</div>
              <div className="text-[10px] text-slate-400">{cfg?.title}</div>
              <div className="text-[10px] text-[#48B8B0]">{cfg?.weaponType}</div>
            </div>

            {/* 等级与经验 */}
            <div className="mb-2">
              <div className="flex justify-between text-[10px] mb-0.5">
                <span className="text-slate-300">Lv.{currentChar?.level} / {maxLevel}</span>
                <span className="text-slate-400">{currentChar?.exp}/{expNeeded}</span>
              </div>
              <div className="w-full h-2 bg-[#1b2029] rounded-full overflow-hidden border border-[#2A7B76]">
                <div
                  className="h-full bg-gradient-to-r from-[#48B8B0] to-[#2A7B76]"
                  style={{ width: `${expPercent}%` }}
                />
              </div>
            </div>

            {/* 属性 */}
            <div className="grid grid-cols-3 gap-1 mb-2">
              <div className="p-1 text-center" style={kitTopBarStyle()}>
                <div className="text-[8px] text-slate-400">生命</div>
                <div className="text-xs font-bold text-[#F2D18B]">{stats.hp}</div>
              </div>
              <div className="p-1 text-center" style={kitTopBarStyle()}>
                <div className="text-[8px] text-slate-400">攻击</div>
                <div className="text-xs font-bold text-[#F2D18B]">{stats.atk}</div>
              </div>
              <div className="p-1 text-center" style={kitTopBarStyle()}>
                <div className="text-[8px] text-slate-400">速度</div>
                <div className="text-xs font-bold text-[#F2D18B]">{stats.speed}</div>
              </div>
            </div>

            {/* 双按钮 */}
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => setShowUpgradeModal(true)}
                className="flex-1 py-2 bg-[#C9A66B] text-black text-xs font-bold rounded active:scale-95"
              >
                升级
              </button>
              <button
                type="button"
                onClick={handleToggleSquad}
                className={`flex-1 py-2 text-xs font-bold rounded active:scale-95 ${
                  isInSquad
                    ? 'bg-[#48B8B0] text-white'
                    : 'bg-[#2A7B76] text-white'
                }`}
              >
                {isInSquad ? '出战中' : '选择出战'}
              </button>
            </div>
          </div>
        </div>

        {/* 中栏：装备盘 */}
        <div className="w-[34%] flex flex-col p-2 border-r border-slate-700">
          {/* 光锥槽位 */}
          <button
            type="button"
            onClick={() => {
              setActiveTab('lightcone');
              if (equippedLcId) {
                setShowItemDetail({ type: 'lightcone', id: equippedLcId });
              }
            }}
            className={`w-full p-2 rounded border-2 mb-2 text-left ${
              equippedLcId
                ? `${getRarityColor(LIGHT_CONES[equippedLcId]?.rarity ?? 3)} ${getRarityBg(LIGHT_CONES[equippedLcId]?.rarity ?? 3)}`
                : 'border-slate-600 bg-slate-800/50'
            }`}
          >
            <div className="text-[10px] text-slate-400 mb-0.5">光锥</div>
            {equippedLcId ? (
              <>
                <div className="text-xs font-bold">{LIGHT_CONES[equippedLcId]?.name}</div>
                <div className="text-[9px] opacity-75">
                  {LIGHT_CONES[equippedLcId]?.rarity}★ · Lv.{lightCones.find((l) => l.id === equippedLcId)?.level ?? 1}
                </div>
              </>
            ) : (
              <div className="text-xs text-slate-500">未装备</div>
            )}
          </button>

          {/* 遗器星盘 */}
          <div className="flex-1 grid grid-cols-3 gap-1 content-center">
            {equippedRelics.map((relicId, slot) => {
              const relic = relics.find((r) => r.id === relicId);
              return (
                <button
                  key={slot}
                  type="button"
                  onClick={() => {
                    setActiveTab('relic');
                    setRelicFilter(slot as RelicSlot);
                    if (relicId) {
                      setShowItemDetail({ type: 'relic', id: relicId });
                    }
                  }}
                  className={`aspect-square rounded border-2 flex flex-col items-center justify-center p-1 ${
                    relic
                      ? `${getRarityColor(relic.rarity)} ${getRarityBg(relic.rarity)}`
                      : 'border-slate-600 bg-slate-800/50'
                  }`}
                >
                  <div className="text-[8px] text-slate-400">{getSlotName(slot)}</div>
                  {relic ? (
                    <>
                      <div className="text-xs font-bold">{relic.rarity}★</div>
                      <div className="text-[8px]">+{relic.level}</div>
                    </>
                  ) : (
                    <div className="text-xs text-slate-500">空</div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* 右栏：背包 */}
        <div className="w-[32%] flex flex-col relative">
          {/* 页签 */}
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

          {/* 遗器筛选 */}
          {activeTab === 'relic' && (
            <div className="flex gap-0.5 p-1 overflow-x-auto border-b border-slate-800">
              {(['all', 0, 1, 2, 3, 4, 5] as RelicFilter[]).map((filter) => (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setRelicFilter(filter)}
                  className={`px-1.5 py-0.5 text-[9px] rounded whitespace-nowrap ${
                    relicFilter === filter
                      ? 'bg-[#C9A66B] text-black'
                      : 'bg-slate-700 text-slate-300'
                  }`}
                >
                  {filter === 'all' ? '全部' : getSlotName(filter)}
                </button>
              ))}
            </div>
          )}

          {/* 背包网格 */}
          <div className="flex-1 overflow-y-auto p-1">
            <div className="grid grid-cols-4 gap-1">
              {activeTab === 'lightcone' ? (
                lightCones.map((saveLc) => {
                  const lc = LIGHT_CONES[saveLc.id];
                  if (!lc) return null;
                  const isEquipped = saveLc.id === equippedLcId;
                  return (
                    <button
                      key={saveLc.id}
                      type="button"
                      onClick={() => setShowItemDetail({ type: 'lightcone', id: saveLc.id })}
                      className={`aspect-square rounded border-2 p-1 flex flex-col items-center justify-center ${getRarityColor(lc.rarity)} ${getRarityBg(lc.rarity)} ${
                        isEquipped ? 'ring-1 ring-[#48B8B0]' : ''
                      }`}
                    >
                      <div className="text-[9px] font-bold truncate w-full text-center">{lc.name}</div>
                      <div className="text-[8px]">{lc.rarity}★</div>
                      <div className="text-[7px]">Lv.{saveLc.level}</div>
                      {isEquipped && (
                        <div className="text-[6px] text-[#48B8B0]">已装备</div>
                      )}
                    </button>
                  );
                })
              ) : (
                filteredRelics.map((relic) => {
                  const isEquipped = equippedRelics.includes(relic.id);
                  return (
                    <button
                      key={relic.id}
                      type="button"
                      onClick={() => setShowItemDetail({ type: 'relic', id: relic.id })}
                      className={`aspect-square rounded border-2 p-1 flex flex-col items-center justify-center ${getRarityColor(relic.rarity)} ${getRarityBg(relic.rarity)} ${
                        isEquipped ? 'ring-1 ring-[#48B8B0]' : ''
                      }`}
                    >
                      <div className="text-[8px]">{getSlotName(relic.slot)}</div>
                      <div className="text-[9px] font-bold">{relic.rarity}★</div>
                      <div className="text-[7px]">+{relic.level}</div>
                      {isEquipped && (
                        <div className="text-[6px] text-[#48B8B0]">已装备</div>
                      )}
                    </button>
                  );
                })
              )}
            </div>
            {activeTab === 'lightcone' && lightCones.length === 0 && (
              <div className="text-center text-xs text-slate-400 py-4">暂无光锥</div>
            )}
            {activeTab === 'relic' && filteredRelics.length === 0 && (
              <div className="text-center text-xs text-slate-400 py-4">暂无遗器</div>
            )}
          </div>

          {/* 底部功能 */}
          <div className="p-1 border-t border-slate-700">
            <button
              type="button"
              onClick={() => {
                // 一键分解低星装备
                if (!saveData) return;
                const newData = { ...saveData };
                let count = 0;
                let credits = 0;

                // 分解 3 星光锥
                newData.inventory.lightCones = newData.inventory.lightCones.filter((lc) => {
                  const lcConfig = LIGHT_CONES[lc.id];
                  if (lcConfig && lcConfig.rarity === 3 && lc.id !== equippedLcId) {
                    credits += 500;
                    count++;
                    return false;
                  }
                  return true;
                });

                // 分解 3 星遗器
                newData.inventory.relics = newData.inventory.relics.filter((r) => {
                  if (r.rarity === 3 && !equippedRelics.includes(r.id)) {
                    credits += 500;
                    count++;
                    return false;
                  }
                  return true;
                });

                if (count > 0) {
                  newData.currency.credits += credits;
                  useGameUIStore.setState({ saveData: newData });
                  alert(`分解了 ${count} 件装备，获得 ${credits} 信用点`);
                } else {
                  alert('没有可分解的装备');
                }
              }}
              className="w-full py-1.5 bg-[#7f1d1d] text-white text-[10px] rounded"
            >
              一键分解 3★ 装备
            </button>
          </div>

          {/* 物品详情弹窗（位于右栏左侧） */}
          {showItemDetail && (
            <div className="absolute right-full top-0 bottom-0 w-48 bg-[#1b2029] border-2 border-[#C9A66B] rounded-l-lg p-2 overflow-y-auto z-10">
              <div className="flex justify-between items-center mb-2">
                <div className="text-xs font-bold text-[#F2D18B]">详情</div>
                <button
                  type="button"
                  onClick={() => setShowItemDetail(null)}
                  className="text-slate-400 text-xs"
                >
                  ×
                </button>
              </div>

              {showItemDetail.type === 'lightcone' ? (
                (() => {
                  const saveLc = lightCones.find((l) => l.id === showItemDetail.id);
                  const lc = LIGHT_CONES[showItemDetail.id];
                  if (!lc || !saveLc) return null;
                  const stats = calcLightConeStats(lc, saveLc.level, saveLc.ascension);
                  const isEquipped = saveLc.id === equippedLcId;
                  return (
                    <div className="space-y-2">
                      <div className={`text-center p-2 rounded ${getRarityBg(lc.rarity)}`}>
                        <div className="text-sm font-bold">{lc.name}</div>
                        <div className="text-[10px]">{lc.rarity}★ · Lv.{saveLc.level}</div>
                      </div>
                      <div className="text-[10px] space-y-0.5">
                        <div>HP +{stats.hp}</div>
                        <div>ATK +{stats.atk}</div>
                        <div>DEF +{stats.def}</div>
                      </div>
                      <div className="text-[9px] text-slate-400">{lc.passiveDesc}</div>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => handleUpgradeEquip('lightcone', saveLc.id)}
                          className="flex-1 py-1 bg-[#2A7B76] text-white text-[10px] rounded"
                        >
                          强化
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEquipLc(isEquipped ? null : saveLc.id)}
                          className={`flex-1 py-1 text-[10px] rounded ${
                            isEquipped ? 'bg-red-600 text-white' : 'bg-[#C9A66B] text-black'
                          }`}
                        >
                          {isEquipped ? '卸下' : '装备'}
                        </button>
                      </div>
                      {lightCones.filter((l) => l.id === saveLc.id).length >= 2 && (
                        <button
                          type="button"
                          onClick={() => handleSuperimpose(saveLc.id)}
                          className="w-full py-1 bg-[#6b21a8] text-white text-[10px] rounded"
                        >
                          叠影 {saveLc.superimposition}/5
                        </button>
                      )}
                      {!isEquipped && (
                        <button
                          type="button"
                          onClick={() => handleSalvage('lightcone', saveLc.id)}
                          className="w-full py-1 bg-[#7f1d1d] text-white text-[10px] rounded"
                        >
                          分解
                        </button>
                      )}
                    </div>
                  );
                })()
              ) : (
                (() => {
                  const relic = relics.find((r) => r.id === showItemDetail.id);
                  if (!relic) return null;
                  const isEquipped = equippedRelics.includes(relic.id);
                  return (
                    <div className="space-y-2">
                      <div className={`text-center p-2 rounded ${getRarityBg(relic.rarity)}`}>
                        <div className="text-sm font-bold">{getSlotName(relic.slot)}</div>
                        <div className="text-[10px]">{relic.rarity}★ · +{relic.level}</div>
                      </div>
                      <div className="text-[10px]">
                        <div>主属性: {relic.mainStat.type} +{relic.mainStat.value}</div>
                        {relic.subStats.map((s, i) => (
                          <div key={i} className="text-slate-400">{s.type} +{s.value}</div>
                        ))}
                      </div>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => handleUpgradeEquip('relic', relic.id)}
                          className="flex-1 py-1 bg-[#2A7B76] text-white text-[10px] rounded"
                        >
                          强化
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (isEquipped) {
                              handleEquipRelic(relic.slot, null);
                            } else {
                              const emptySlot = equippedRelics.findIndex((r) => r === null);
                              if (emptySlot >= 0) {
                                handleEquipRelic(emptySlot, relic.id);
                              } else {
                                handleEquipRelic(relic.slot, relic.id);
                              }
                            }
                          }}
                          className={`flex-1 py-1 text-[10px] rounded ${
                            isEquipped ? 'bg-red-600 text-white' : 'bg-[#C9A66B] text-black'
                          }`}
                        >
                          {isEquipped ? '卸下' : '装备'}
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleWashRelic(relic.id)}
                        className="w-full py-1 bg-[#0e7490] text-white text-[10px] rounded"
                      >
                        洗练（洗练石 ×{materials.mat_relic_wash_stone ?? 0}）
                      </button>
                      {!isEquipped && (
                        <button
                          type="button"
                          onClick={() => handleSalvage('relic', relic.id)}
                          className="w-full py-1 bg-[#7f1d1d] text-white text-[10px] rounded"
                        >
                          分解
                        </button>
                      )}
                    </div>
                  );
                })()
              )}
            </div>
          )}
        </div>
      </div>

      {/* 操作结果提示 */}
      {equipToast && (
        <div className="pointer-events-none fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] px-4 py-2 bg-[#1b2029] border border-[#C9A66B] rounded text-xs text-[#F2D18B] shadow-lg">
          {equipToast}
        </div>
      )}

      {/* 升级/突破弹窗 */}
      {showUpgradeModal && currentChar && cfg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="bg-[#1b2029] border-2 border-[#C9A66B] rounded-lg p-4 max-w-sm w-full">
            <div className="flex justify-between items-center mb-3">
              <h3 className="text-sm font-bold text-[#F2D18B]">
                {currentChar.level >= maxLevel ? '角色突破' : '角色升级'}
              </h3>
              <button
                type="button"
                onClick={() => setShowUpgradeModal(false)}
                className="text-slate-400 text-lg"
              >
                ×
              </button>
            </div>

            {currentChar.level < maxLevel ? (
              /* 升级模式 */
              <div className="space-y-3">
                <div className="text-center">
                  <div className="text-lg font-bold text-white">
                    Lv.{currentChar.level} → Lv.{currentChar.level + 1}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1">
                    消耗: 1000 信用点/级
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="bg-[#1b2029] p-2 rounded">
                    <div className="text-slate-400">生命</div>
                    <div className="text-[#F2D18B] font-bold">
                      {stats.hp} → {calcCharacterStats(cfg, currentChar.level + 1, currentChar.ascension).hp}
                    </div>
                  </div>
                  <div className="bg-[#1b2029] p-2 rounded">
                    <div className="text-slate-400">攻击</div>
                    <div className="text-[#F2D18B] font-bold">
                      {stats.atk} → {calcCharacterStats(cfg, currentChar.level + 1, currentChar.ascension).atk}
                    </div>
                  </div>
                  <div className="bg-[#1b2029] p-2 rounded">
                    <div className="text-slate-400">速度</div>
                    <div className="text-[#F2D18B] font-bold">
                      {stats.speed} → {calcCharacterStats(cfg, currentChar.level + 1, currentChar.ascension).speed}
                    </div>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleLevelUp(1)}
                    className="flex-1 py-2 bg-[#2A7B76] text-white text-xs font-bold rounded"
                  >
                    升级 1 级
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLevelUp(maxLevel - currentChar.level)}
                    className="flex-1 py-2 bg-[#C9A66B] text-black text-xs font-bold rounded"
                  >
                    一键升满
                  </button>
                </div>
              </div>
            ) : (
              /* 突破模式 */
              <div className="space-y-3">
                <div className="text-center">
                  <div className="text-lg font-bold text-white">
                    等级上限 {maxLevel} → {ASCENSION_REQUIREMENTS[currentChar.ascension + 1]?.maxLevel}
                  </div>
                </div>

                {(() => {
                  const nextAsc = ASCENSION_REQUIREMENTS[currentChar.ascension + 1];
                  if (!nextAsc) return <div className="text-center text-slate-400">已达最大突破</div>;
                  const materialId = ELEMENT_TO_MATERIAL[cfg.element];
                  const material = MATERIALS[materialId];
                  const materialCount = materials[materialId] ?? 0;
                  const canAscend = materialCount >= nextAsc.materialCount && currency.credits >= nextAsc.credits;

                  return (
                    <>
                      <div className="bg-[#1b2029] p-2 rounded text-xs space-y-1">
                        <div className="flex justify-between">
                          <span className="text-slate-300">{material.name} ×{nextAsc.materialCount}</span>
                          <span className={materialCount >= nextAsc.materialCount ? 'text-[#48B8B0]' : 'text-red-400'}>
                            拥有: {materialCount}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-300">信用点 ×{nextAsc.credits}</span>
                          <span className={currency.credits >= nextAsc.credits ? 'text-[#48B8B0]' : 'text-red-400'}>
                            拥有: {currency.credits}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleAscend}
                        disabled={!canAscend}
                        className={`w-full py-2 text-xs font-bold rounded ${
                          canAscend
                            ? 'bg-[#C9A66B] text-black'
                            : 'bg-slate-600 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        {canAscend ? '突破！' : '材料不足'}
                      </button>
                    </>
                  );
                })()}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

import { useState } from 'react';
import { useGameUIStore } from '../store/useGameUIStore';
import { LIGHT_CONES } from '../game/lightcone/types';
import { generateRelic, type RelicSlot } from '../game/relic/types';
import { ALL_CHARACTER_IDS, getMaxLevel, ASCENSION_REQUIREMENTS } from '../game/constants';

// 角色适配光锥映射
const CHARACTER_LIGHT_CONE_MAP: Record<string, string> = {
  trailblazer: 'lc_5star_night',    // 开拓者：于夜色中（暴击伤害）
  danheng: 'lc_4star_silence',      // 丹恒：唯有沉默（暴击率）
  march7th: 'lc_4star_hunt',        // 三月七：星海巡航（对低血增伤）
  natasha: 'lc_5star_battle',       // 娜塔莎：但战斗还未结束（生命+护盾）
  himeko: 'lc_5star_night',         // 姬子：于夜色中（暴击伤害）
  welt: 'lc_4star_silence',         // 瓦尔特：唯有沉默（暴击率）
  seele: 'lc_5star_night',          // 希儿：于夜色中（暴击伤害）
};

// 角色适配遗器套装映射
const CHARACTER_RELIC_SET_MAP: Record<string, string> = {
  trailblazer: 'set_physical',      // 开拓者：街头拳王（物理）
  danheng: 'set_wind',              // 丹恒：晨昏交界（风）
  march7th: 'set_ice',              // 三月七：冰风迷途（冰）
  natasha: 'set_heal',              // 娜塔莎：云无留迹（治疗）
  himeko: 'set_snow',               // 姬子：雪原猎手（火，用雪原代替）
  welt: 'set_def',                  // 瓦尔特：净庭教宗（防御/控制）
  seele: 'set_physical',            // 希儿：街头拳王（量子，用物理代替）
};

export function DevPanel() {
  const [isOpen, setIsOpen] = useState(false);
  const devFlags = useGameUIStore((s) => s.devFlags);
  const setDevFlag = useGameUIStore((s) => s.setDevFlag);
  const saveData = useGameUIStore((s) => s.saveData);
  const updateCurrency = useGameUIStore((s) => s.updateCurrency);
  const addLightCone = useGameUIStore((s) => s.addLightCone);
  const addRelic = useGameUIStore((s) => s.addRelic);
  const resetSave = useGameUIStore((s) => s.resetSave);
  const recordStageClear = useGameUIStore((s) => s.recordStageClear);
  const equipLightCone = useGameUIStore((s) => s.equipLightCone);
  const equipRelic = useGameUIStore((s) => s.equipRelic);
  const [targetLevel, setTargetLevel] = useState(20);

  // 一键设置所有角色等级
  const setAllCharacterLevels = (level: number) => {
    if (!saveData) return;
    const newData = { ...saveData };
    for (const char of newData.characters) {
      char.level = level;
      // 根据等级自动设置突破阶段
      for (let i = ASCENSION_REQUIREMENTS.length - 1; i >= 0; i--) {
        if (level <= ASCENSION_REQUIREMENTS[i].maxLevel) {
          char.ascension = i;
          break;
        }
      }
    }
    useGameUIStore.setState({ saveData: newData });
    alert(`已将所有角色设置为 Lv.${level}！`);
  };

  // 一键为所有角色装备适配的光锥和遗器（按角色等级）
  const equipAllCharacters = () => {
    if (!saveData) return;

    for (const charId of ALL_CHARACTER_IDS) {
      const charSave = saveData.characters.find((c) => c.id === charId);
      const charLevel = charSave?.level ?? 1;
      const charAscension = charSave?.ascension ?? 0;
      const maxEquipLevel = getMaxLevel(charAscension);

      const lightConeId = CHARACTER_LIGHT_CONE_MAP[charId];
      const relicSetId = CHARACTER_RELIC_SET_MAP[charId];

      // 添加并装备光锥（等级 = min(角色等级, 装备上限)）
      const lcLevel = Math.min(charLevel, maxEquipLevel);
      addLightCone(lightConeId);
      // 更新光锥等级
      const newData = useGameUIStore.getState().saveData;
      if (newData) {
        const lc = newData.inventory.lightCones.find((l) => l.id === lightConeId);
        if (lc) {
          lc.level = lcLevel;
          lc.ascension = charAscension;
        }
        useGameUIStore.setState({ saveData: newData });
      }
      equipLightCone(charId, lightConeId);

      // 添加并装备 6 件遗器（等级 = min(角色等级, 装备上限)）
      for (let slot = 0; slot < 6; slot++) {
        const relic = generateRelic(slot as RelicSlot, 5, relicSetId);
        relic.level = Math.min(charLevel, relic.maxLevel);
        addRelic(relic);
        equipRelic(charId, slot, relic.id);
      }
    }

    alert(`已为所有角色装备 Lv.${targetLevel} 适配的光锥和遗器！`);
  };

  if (!isOpen) {
    return (
      <button
        className="fixed z-50 px-2 py-1 bg-red-600 text-white text-[10px] rounded opacity-50 hover:opacity-100"
        style={{
          // 全屏按钮宽 44，右移让它保持在全屏键右侧，且避开圆角安全区
          left: 'calc(env(safe-area-inset-left, 0px) + 64px)',
          bottom: 'calc(env(safe-area-inset-bottom, 0px) + 20px)',
        }}
        onClick={() => setIsOpen(true)}
      >
        DEV
      </button>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2"
      style={{
        paddingTop: 'calc(env(safe-area-inset-top, 0px) + 8px)',
        paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 8px)',
        paddingLeft: 'calc(env(safe-area-inset-left, 0px) + 8px)',
        paddingRight: 'calc(env(safe-area-inset-right, 0px) + 8px)',
      }}
      onClick={() => setIsOpen(false)}
    >
      {/* 三段式：标题栏固定 / 正文滚动 / 底栏固定，横屏小屏也不会丢关闭键 */}
      <div
        className="bg-[#1b2029] border-2 border-[#c9a66b] rounded-lg flex flex-col w-full max-w-md overflow-hidden max-h-full"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 固定标题栏 */}
        <div className="flex justify-between items-center px-3 py-2 border-b border-[#c9a66b]/40 shrink-0">
          <h2 className="text-sm font-bold text-[#f2d18b]">DEV 调试面板</h2>
          <button
            className="px-3 py-1 bg-red-600 text-white text-[11px] rounded"
            onClick={() => setIsOpen(false)}
          >
            关闭
          </button>
        </div>

        {/* 正文滚动区 */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 py-2 text-xs">
        {/* 作弊开关 */}
        <section className="mb-3">
          <h3 className="text-xs font-bold text-[#48b8b0] mb-1">作弊开关</h3>
          <div className="grid grid-cols-3 gap-1">
            <label className="flex items-center gap-1 text-[10px] text-slate-300">
              <input
                type="checkbox"
                checked={devFlags.godMode}
                onChange={(e) => setDevFlag('godMode', e.target.checked)}
                className="accent-[#c9a66b] w-3 h-3"
              />
              无敌
            </label>
            <label className="flex items-center gap-1 text-[10px] text-slate-300">
              <input
                type="checkbox"
                checked={devFlags.infiniteResources}
                onChange={(e) => setDevFlag('infiniteResources', e.target.checked)}
                className="accent-[#c9a66b] w-3 h-3"
              />
              无限资源
            </label>
            <label className="flex items-center gap-1 text-[10px] text-slate-300">
              <input
                type="checkbox"
                checked={devFlags.showHitboxes}
                onChange={(e) => setDevFlag('showHitboxes', e.target.checked)}
                className="accent-[#c9a66b] w-3 h-3"
              />
              碰撞盒
            </label>
          </div>
        </section>

        {/* 货币修改 */}
        <section className="mb-3">
          <h3 className="text-xs font-bold text-[#48b8b0] mb-1">货币</h3>
          <div className="flex gap-1 flex-wrap">
            <button
              className="px-2 py-0.5 bg-[#2a7b76] text-white text-[10px] rounded"
              onClick={() => updateCurrency(1600, 0)}
            >
              +1600 星琼
            </button>
            <button
              className="px-2 py-0.5 bg-[#2a7b76] text-white text-[10px] rounded"
              onClick={() => updateCurrency(0, 10000)}
            >
              +10000 信用点
            </button>
            <button
              className="px-2 py-0.5 bg-[#2a7b76] text-white text-[10px] rounded"
              onClick={() => updateCurrency(16000, 100000)}
            >
              大量货币
            </button>
          </div>
          {saveData && (
            <div className="mt-1 text-[10px] text-slate-400">
              当前: 星琼 {saveData.currency.stellarJade} | 信用点 {saveData.currency.credits}
            </div>
          )}
        </section>

        {/* 一键等级设置 */}
        <section className="mb-3">
          <h3 className="text-xs font-bold text-[#48b8b0] mb-1">角色等级</h3>
          <div className="flex gap-1 items-center mb-1">
            <input
              type="number"
              min={1}
              max={70}
              value={targetLevel}
              onChange={(e) => setTargetLevel(Math.max(1, Math.min(70, parseInt(e.target.value) || 1)))}
              className="w-16 px-1 py-0.5 bg-[#1b2029] border border-[#2A7B76] text-white text-[10px] rounded"
            />
            <button
              className="px-2 py-0.5 bg-[#2a7b76] text-white text-[10px] rounded"
              onClick={() => setAllCharacterLevels(targetLevel)}
            >
              设置所有角色等级
            </button>
          </div>
          <div className="flex gap-1 flex-wrap">
            {[1, 10, 20, 30, 40, 50, 60, 70].map((lv) => (
              <button
                key={lv}
                className="px-1.5 py-0.5 bg-[#1f242e] border border-[#333c4a] text-[10px] text-slate-300 rounded"
                onClick={() => {
                  setTargetLevel(lv);
                  setAllCharacterLevels(lv);
                }}
              >
                Lv.{lv}
              </button>
            ))}
          </div>
        </section>

        {/* 一键装备 */}
        <section className="mb-3">
          <h3 className="text-xs font-bold text-[#48b8b0] mb-1">一键装备</h3>
          <button
            className="w-full px-3 py-1.5 bg-[#c9a66b] text-black text-xs font-bold rounded"
            onClick={equipAllCharacters}
          >
            为所有角色装备适配光锥+遗器
          </button>
          <div className="mt-1 text-[9px] text-slate-500">
            根据角色当前等级自动匹配装备等级和属性
          </div>
        </section>

        {/* 光锥管理 */}
        <section className="mb-3">
          <h3 className="text-xs font-bold text-[#48b8b0] mb-1">光锥</h3>
          <div className="flex gap-1 flex-wrap">
            {Object.values(LIGHT_CONES).map((lc) => (
              <button
                key={lc.id}
                className={`px-2 py-0.5 text-[10px] rounded ${
                  lc.rarity === 5 ? 'bg-[#f2d18b] text-black' : lc.rarity === 4 ? 'bg-[#c9a66b]' : 'bg-[#7dd3fc] text-black'
                }`}
                onClick={() => addLightCone(lc.id)}
              >
                +{lc.name} ({lc.rarity}★)
              </button>
            ))}
          </div>
          {saveData && (
            <div className="mt-1 text-[10px] text-slate-400">
              已拥有: {saveData.inventory.lightCones.length} 个光锥
            </div>
          )}
        </section>

        {/* 遗器管理 */}
        <section className="mb-3">
          <h3 className="text-xs font-bold text-[#48b8b0] mb-1">遗器</h3>
          <div className="flex gap-1 flex-wrap">
            {[3, 4, 5].map((rarity) => (
              <button
                key={rarity}
                className={`px-2 py-0.5 text-[10px] rounded ${
                  rarity === 5 ? 'bg-[#f2d18b] text-black' : rarity === 4 ? 'bg-[#c9a66b]' : 'bg-[#7dd3fc] text-black'
                }`}
                onClick={() => {
                  const slot = Math.floor(Math.random() * 6) as RelicSlot;
                  const relic = generateRelic(slot, rarity as 3 | 4 | 5, 'set_snow');
                  addRelic(relic);
                }}
              >
                +随机 {rarity}★ 遗器
              </button>
            ))}
          </div>
          {saveData && (
            <div className="mt-1 text-[10px] text-slate-400">
              已拥有: {saveData.inventory.relics.length} 件遗器
            </div>
          )}
        </section>

        {/* 关卡解锁 */}
        <section className="mb-3">
          <h3 className="text-xs font-bold text-[#48b8b0] mb-1">关卡</h3>
          <div className="flex gap-1 flex-wrap">
            {['1-1', '1-2', '1-3', '1-4', '2-1', '2-2', '2-3'].map((stageId) => (
              <button
                key={stageId}
                className="px-2 py-0.5 bg-[#2a7b76] text-white text-[10px] rounded"
                onClick={() => recordStageClear(stageId, 120, 50, 'S')}
              >
                通关 {stageId}
              </button>
            ))}
          </div>
          {saveData && (
            <div className="mt-1 text-[10px] text-slate-400">
              已通关: {saveData.stages.filter((s) => s.cleared).map((s) => s.stageId).join(', ') || '无'}
            </div>
          )}
        </section>

        {/* 危险操作 */}
        <section className="mb-2">
          <h3 className="text-xs font-bold text-red-500 mb-1">危险操作</h3>
          <button
            className="px-3 py-1 bg-red-600 text-white text-[10px] rounded"
            onClick={() => {
              if (confirm('确定要重置存档吗？所有数据将丢失！')) {
                resetSave();
              }
            }}
          >
            重置存档
          </button>
        </section>

        {/* 存档信息 */}
        {saveData && (
          <section className="text-[9px] text-slate-500">
            <div>存档版本: {saveData.version}</div>
            <div>总抽数: {saveData.gacha.totalPulls}</div>
            <div>5★ 保底: {50 - saveData.gacha.pity5Star} 抽内</div>
            <div>4★ 保底: {10 - saveData.gacha.pity4Star} 抽内</div>
          </section>
        )}
        </div>

        {/* 固定底栏：横屏小屏也能随时关掉 */}
        <div className="shrink-0 px-3 py-2 border-t border-[#c9a66b]/40">
          <button
            className="w-full py-2 bg-[#333c4a] text-white text-xs font-bold rounded"
            onClick={() => setIsOpen(false)}
          >
            关闭面板
          </button>
        </div>
      </div>
    </div>
  );
}

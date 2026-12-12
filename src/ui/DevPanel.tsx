import { useState } from 'react';
import { useGameUIStore } from '../store/useGameUIStore';
import { LIGHT_CONES } from '../game/lightcone/types';
import { generateRelic, type RelicSlot } from '../game/relic/types';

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

  if (!isOpen) {
    return (
      <button
        className="fixed bottom-4 right-4 z-50 px-3 py-1 bg-red-600 text-white text-xs rounded opacity-50 hover:opacity-100"
        onClick={() => setIsOpen(true)}
      >
        DEV
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80">
      <div className="bg-[#1b2029] border-2 border-[#c9a66b] rounded-lg p-6 max-w-2xl w-full max-h-[80vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold text-[#f2d18b]">DEV 调试面板</h2>
          <button
            className="px-3 py-1 bg-red-600 text-white text-sm rounded"
            onClick={() => setIsOpen(false)}
          >
            关闭
          </button>
        </div>

        {/* 作弊开关 */}
        <section className="mb-6">
          <h3 className="text-lg font-bold text-[#48b8b0] mb-2">作弊开关</h3>
          <div className="grid grid-cols-3 gap-2">
            <label className="flex items-center gap-2 text-sm text-slate-300">
              <input
                type="checkbox"
                checked={devFlags.godMode}
                onChange={(e) => setDevFlag('godMode', e.target.checked)}
                className="accent-[#c9a66b]"
              />
              无敌模式
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-300">
              <input
                type="checkbox"
                checked={devFlags.infiniteResources}
                onChange={(e) => setDevFlag('infiniteResources', e.target.checked)}
                className="accent-[#c9a66b]"
              />
              无限资源
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-300">
              <input
                type="checkbox"
                checked={devFlags.showHitboxes}
                onChange={(e) => setDevFlag('showHitboxes', e.target.checked)}
                className="accent-[#c9a66b]"
              />
              显示碰撞盒
            </label>
          </div>
        </section>

        {/* 货币修改 */}
        <section className="mb-6">
          <h3 className="text-lg font-bold text-[#48b8b0] mb-2">货币</h3>
          <div className="flex gap-2 flex-wrap">
            <button
              className="px-3 py-1 bg-[#2a7b76] text-white text-sm rounded"
              onClick={() => updateCurrency(1600, 0)}
            >
              +1600 星琼
            </button>
            <button
              className="px-3 py-1 bg-[#2a7b76] text-white text-sm rounded"
              onClick={() => updateCurrency(0, 10000)}
            >
              +10000 信用点
            </button>
            <button
              className="px-3 py-1 bg-[#2a7b76] text-white text-sm rounded"
              onClick={() => updateCurrency(16000, 100000)}
            >
              大量货币
            </button>
          </div>
          {saveData && (
            <div className="mt-2 text-sm text-slate-400">
              当前: 星琼 {saveData.currency.stellarJade} | 信用点 {saveData.currency.credits}
            </div>
          )}
        </section>

        {/* 光锥管理 */}
        <section className="mb-6">
          <h3 className="text-lg font-bold text-[#48b8b0] mb-2">光锥</h3>
          <div className="flex gap-2 flex-wrap">
            {Object.values(LIGHT_CONES).map((lc) => (
              <button
                key={lc.id}
                className={`px-3 py-1 text-white text-sm rounded ${
                  lc.rarity === 5 ? 'bg-[#f2d18b] text-black' : lc.rarity === 4 ? 'bg-[#c9a66b]' : 'bg-[#7dd3fc] text-black'
                }`}
                onClick={() => addLightCone(lc.id)}
              >
                +{lc.name} ({lc.rarity}★)
              </button>
            ))}
          </div>
          {saveData && (
            <div className="mt-2 text-sm text-slate-400">
              已拥有: {saveData.inventory.lightCones.length} 个光锥
            </div>
          )}
        </section>

        {/* 遗器管理 */}
        <section className="mb-6">
          <h3 className="text-lg font-bold text-[#48b8b0] mb-2">遗器</h3>
          <div className="flex gap-2 flex-wrap">
            {[3, 4, 5].map((rarity) => (
              <button
                key={rarity}
                className={`px-3 py-1 text-white text-sm rounded ${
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
            <div className="mt-2 text-sm text-slate-400">
              已拥有: {saveData.inventory.relics.length} 件遗器
            </div>
          )}
        </section>

        {/* 关卡解锁 */}
        <section className="mb-6">
          <h3 className="text-lg font-bold text-[#48b8b0] mb-2">关卡</h3>
          <div className="flex gap-2 flex-wrap">
            {['1-1', '1-2', '1-3', '1-4'].map((stageId) => (
              <button
                key={stageId}
                className="px-3 py-1 bg-[#2a7b76] text-white text-sm rounded"
                onClick={() => recordStageClear(stageId, 120, 50, 'S')}
              >
                通关 {stageId}
              </button>
            ))}
          </div>
          {saveData && (
            <div className="mt-2 text-sm text-slate-400">
              已通关: {saveData.stages.filter((s) => s.cleared).map((s) => s.stageId).join(', ') || '无'}
            </div>
          )}
        </section>

        {/* 危险操作 */}
        <section className="mb-4">
          <h3 className="text-lg font-bold text-red-500 mb-2">危险操作</h3>
          <button
            className="px-4 py-2 bg-red-600 text-white text-sm rounded"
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
          <section className="text-xs text-slate-500 border-t border-slate-700 pt-2">
            <div>存档版本: {saveData.version}</div>
            <div>总抽数: {saveData.gacha.totalPulls}</div>
            <div>5★ 保底: {50 - saveData.gacha.pity5Star} 抽内</div>
            <div>4★ 保底: {10 - saveData.gacha.pity4Star} 抽内</div>
          </section>
        )}
      </div>
    </div>
  );
}

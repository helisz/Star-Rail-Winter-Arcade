import React, { useState } from 'react';
import { useGameUIStore } from '../store/useGameUIStore';
import { CHARACTERS, STAGES } from '../game/constants';
import { LIGHT_CONES } from '../game/lightcone/types';
import { kitBtnStyle, kitCardStyle, kitHeaderRibbonStyle, kitOrnatePanelStyle, kitSlotStyle } from './uiKit';

type GalleryTab = 'characters' | 'enemies' | 'lightcones' | 'story';

// 敌人数据（简化，从关卡配置提取）
const ENEMY_LIST = [
  { id: 'winter_shadow', name: '永冬灾影', maxHp: 500 },
  { id: 'frost_construct', name: '霜晶造物', maxHp: 600 },
  { id: 'silvermane_guard', name: '银鬃近卫', maxHp: 800 },
  { id: 'automaton_direwolf', name: '自动机兵·齿狼', maxHp: 700 },
  { id: 'automaton_drone', name: '自动机兵·工蜂', maxHp: 400 },
  { id: 'automaton_grizzly', name: '自动机兵·灰熊', maxHp: 1200 },
  { id: 'exploder_bot', name: '自爆机器人', maxHp: 300 },
  { id: 'sniper', name: '狙击手', maxHp: 450 },
  { id: 'shield_guardian', name: '护盾卫士', maxHp: 900 },
  { id: 'healer', name: '治疗者', maxHp: 550 },
];

export const GalleryScreen: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { saveData } = useGameUIStore();
  const [activeTab, setActiveTab] = useState<GalleryTab>('characters');

  const unlockedChars = saveData?.characters.map((c) => c.id) || [];
  const unlockedLightCones = saveData?.inventory.lightCones.map((lc) => lc.id) || [];

  // 已通关关卡中的敌人视为已击败
  const clearedStageIds = new Set(
    (saveData?.stages ?? []).filter((s) => s.cleared).map((s) => s.stageId)
  );
  const defeatedEnemies = Array.from(
    new Set(
      STAGES.filter((st) => clearedStageIds.has(st.id))
        .flatMap((st) => st.waves)
        .flatMap((w) => w.batches)
        .flatMap((b) => b.enemies.map((e) => e.type as string))
    )
  );

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80">
      <div className="w-[90%] h-[85%] flex flex-col" style={kitOrnatePanelStyle()}>
        {/* 头部 */}
        <div className="flex items-center justify-between p-3 border-b border-[#C9A66B]/30">
          <button
            onClick={onClose}
            className="px-4 py-1 text-white text-xs font-bold cursor-pointer active:scale-105 active:brightness-125 transition-transform"
            style={kitBtnStyle('teal')}
          >
            ← 返回
          </button>
          <div
            className="px-10 py-1 text-base font-bold text-[#F2D18B] tracking-widest"
            style={kitHeaderRibbonStyle()}
          >
            星轨图鉴
          </div>
          <div className="w-16" />
        </div>

        {/* 页签 */}
        <div className="flex gap-1.5 px-3 py-2 border-b border-[#C9A66B]/20">
          {(['characters', 'enemies', 'lightcones', 'story'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex-1 py-1 text-xs font-bold cursor-pointer active:brightness-125 ${
                activeTab === tab ? 'text-white' : 'text-slate-300'
              }`}
              style={kitBtnStyle(activeTab === tab ? 'teal' : 'dark')}
            >
              {tab === 'characters' ? '角色' : tab === 'enemies' ? '敌人' : tab === 'lightcones' ? '光锥' : '剧情'}
            </button>
          ))}
        </div>

        {/* 内容 */}
        <div className="flex-1 overflow-y-auto p-4">
          {activeTab === 'characters' && (
            <div className="grid grid-cols-4 gap-3">
              {Object.values(CHARACTERS).map((char) => {
                const unlocked = unlockedChars.includes(char.id);
                return (
                  <div
                    key={char.id}
                    className={`p-3 text-center ${unlocked ? '' : 'opacity-65'}`}
                    style={kitCardStyle()}
                  >
                    <div
                      className="w-14 h-14 mx-auto flex items-center justify-center text-xl font-bold mb-2"
                      style={{
                        ...kitSlotStyle(unlocked ? 'gold' : 'dark'),
                        color: unlocked ? char.hexAccent : '#4a5568',
                      }}
                    >
                      {unlocked ? char.name[0] : '?'}
                    </div>
                    <div className={`text-sm font-bold ${unlocked ? 'text-white' : 'text-slate-500'}`}>
                      {unlocked ? char.name : '???'}
                    </div>
                    <div className="text-xs text-slate-400">
                      {unlocked ? char.element : '未解锁'}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === 'enemies' && (
            <div className="grid grid-cols-4 gap-3">
              {ENEMY_LIST.map((enemy) => {
                // 敌人需击败后才解锁详细信息
                const unlocked = defeatedEnemies.includes(enemy.id);
                return (
                  <div
                    key={enemy.id}
                    className={`p-3 text-center ${unlocked ? '' : 'opacity-65'}`}
                    style={kitCardStyle()}
                  >
                    <div
                      className="w-14 h-14 mx-auto flex items-center justify-center text-2xl mb-2"
                      style={kitSlotStyle(unlocked ? 'gold' : 'dark')}
                    >
                      {unlocked ? '👾' : '?'}
                    </div>
                    <div className={`text-sm font-bold ${unlocked ? 'text-white' : 'text-slate-500'}`}>
                      {unlocked ? enemy.name : '???'}
                    </div>
                    <div className="text-xs text-slate-400">
                      {unlocked ? `HP: ${enemy.maxHp}` : '未击败'}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === 'lightcones' && (
            <div className="grid grid-cols-4 gap-3">
              {Object.values(LIGHT_CONES).map((lc) => {
                const unlocked = unlockedLightCones.includes(lc.id);
                return (
                  <div
                    key={lc.id}
                    className={`p-3 text-center ${unlocked ? '' : 'opacity-65'}`}
                    style={kitCardStyle()}
                  >
                    <div
                      className="w-14 h-14 mx-auto flex items-center justify-center text-2xl mb-2"
                      style={kitSlotStyle(unlocked ? 'selected' : 'dark')}
                    >
                      {unlocked ? '💎' : '?'}
                    </div>
                    <div className={`text-sm font-bold ${unlocked ? 'text-white' : 'text-slate-500'}`}>
                      {unlocked ? lc.name : '???'}
                    </div>
                    <div className="text-xs text-slate-400">
                      {unlocked ? `${lc.rarity}★` : '未获得'}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === 'story' && (
            <div className="text-center text-slate-400 py-8">
              剧情回顾功能开发中...
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

import { AudioManager } from '../game/AudioManager';
import {
  ALL_BATTLE_ITEM_IDS,
  ALL_CHARACTER_IDS,
  BATTLE_ITEMS,
  CHARACTERS,
  STAGES,
} from '../game/constants';
import { useGameUIStore } from '../store/useGameUIStore';
import { DialogueBox } from './DialogueBox';
import { useState } from 'react';

export function StageMapScreen() {
  const selectedStageId = useGameUIStore((s) => s.selectedStageId);
  const selectedSquadIds = useGameUIStore((s) => s.selectedSquadIds);
  const loadoutItems = useGameUIStore((s) => s.loadoutItems);
  const selectStage = useGameUIStore((s) => s.selectStage);
  const toggleSquadMember = useGameUIStore((s) => s.toggleSquadMember);
  const adjustLoadoutItem = useGameUIStore((s) => s.adjustLoadoutItem);
  const startBattle = useGameUIStore((s) => s.startBattle);
  const setScreen = useGameUIStore((s) => s.setScreen);

  const stage = STAGES.find((s) => s.id === selectedStageId) ?? STAGES[0];
  const totalItems = loadoutItems.reduce((sum, slot) => sum + slot.count, 0);
  const [showDialogue, setShowDialogue] = useState(false);
  const [dialogueScript, setDialogueScript] = useState<string | null>(null);

  // 检查是否有剧情
  const hasStory = ['1-1', '1-4', '2-3'].includes(selectedStageId);

  const handleStartBattle = () => {
    if (hasStory) {
      setDialogueScript(`stage_${selectedStageId.replace('-', '_')}`);
      setShowDialogue(true);
    } else {
      startBattle();
    }
  };

  return (
    <div className="absolute inset-0 z-30 flex flex-col bg-[#1a202a] safe-x py-2 overflow-y-auto">
      {/* 顶栏 */}
      <div className="flex items-center justify-between mb-2 px-1">
        <button
          type="button"
          onClick={() => {
            AudioManager.playSfx('ui_click');
            setScreen('TITLE');
          }}
          className="pixel-btn px-2 py-1 text-[10px] text-[#F2D18B] cursor-pointer"
        >
          ← 返回
        </button>
        <div className="text-center">
          <div className="text-[8px] tracking-[0.2em] text-[#48B8B0]">CHAPTER 1-2</div>
          <h2 className="text-sm font-bold text-[#F2D18B]">选择关卡</h2>
        </div>
        <div className="pixel-panel px-2 py-0.5 text-[10px] text-slate-200">
          3人小队
        </div>
      </div>

      {/* 主内容区 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 flex-1 min-h-0 px-1">
        {/* 左侧：关卡节点（紧凑列表） */}
        <div className="lg:col-span-4 flex flex-col gap-1">
          {STAGES.map((st) => {
            const active = st.id === selectedStageId;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => {
                  AudioManager.playSfx('ui_click');
                  selectStage(st.id);
                }}
                className={`text-left p-2 cursor-pointer transition-all ${
                  active ? 'pixel-panel-gold' : 'pixel-panel opacity-85 hover:opacity-100'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#F2D18B]">
                    {st.code} {st.name}
                  </span>
                  <span className="text-[9px] px-1.5 py-0.5 bg-[#161a22] border border-[#2A7B76] text-[#48B8B0]">
                    Lv.{st.enemyLevel}
                  </span>
                </div>
                <p className="text-[9px] text-slate-400 mt-0.5 truncate">{st.subtitle}</p>
              </button>
            );
          })}
        </div>

        {/* 右侧：关卡情报 + 编队 + 道具 */}
        <div className="lg:col-span-8 flex flex-col gap-2">
          {/* 关卡情报（紧凑） */}
          <div className="pixel-panel p-2.5">
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-sm font-bold text-[#F2D18B]">
                {stage.code} {stage.name}
              </h3>
              <span className="text-[10px] text-[#48B8B0]">{stage.waves.length} 波次</span>
            </div>
            <p className="text-[10px] text-slate-300 leading-relaxed mb-1.5 line-clamp-2">{stage.description}</p>
            <div className="text-[9px] text-[#C9A66B] bg-[#1b2029] px-2 py-0.5 border border-[#2A7B76]/60">
              🎁 {stage.rewards}
            </div>
          </div>

          {/* 编队 + 道具（合并面板） */}
          <div className="pixel-panel p-2.5 flex-1 flex flex-col justify-between gap-2">
            {/* 3 人小队 */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-bold text-[#48B8B0] tracking-wider">
                  出战小队（{selectedSquadIds.length}/3）
                </span>
                <span className="text-[8px] text-slate-500">Q/E 切换</span>
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-7 gap-1">
                {ALL_CHARACTER_IDS.map((id) => {
                  const cfg = CHARACTERS[id];
                  const slotIdx = selectedSquadIds.indexOf(id);
                  const isSelected = slotIdx !== -1;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        AudioManager.playSfx('ui_click');
                        toggleSquadMember(id);
                      }}
                      className={`p-1.5 text-center cursor-pointer border transition-all ${
                        isSelected
                          ? 'bg-[#23323b] border-[#C9A66B]'
                          : 'bg-[#1f242e] border-[#333c4a] opacity-60 hover:opacity-100'
                      }`}
                    >
                      <div className="flex items-center justify-center mb-0.5">
                        <span
                          className="inline-block w-2.5 h-2.5 border border-white/60"
                          style={{ backgroundColor: cfg.hexAccent }}
                        />
                      </div>
                      <div className="text-[10px] font-bold text-white leading-tight">{cfg.name}</div>
                      {isSelected && (
                        <div className="text-[8px] font-bold text-[#F2D18B]">#{slotIdx + 1}</div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 战前道具 */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-bold text-[#C9A66B]">
                  战前道具（{totalItems}/4）
                </span>
                <span className="text-[8px] text-slate-500">1/2/3 使用</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {ALL_BATTLE_ITEM_IDS.map((itemId, idx) => {
                  const cfg = BATTLE_ITEMS[itemId];
                  const count = loadoutItems.find((s) => s.id === itemId)?.count ?? 0;
                  return (
                    <div
                      key={itemId}
                      className="bg-[#1b2029] border border-[#2A7B76]/70 p-1.5 flex flex-col justify-between"
                    >
                      <div className="flex items-center justify-between text-[10px] font-bold">
                        <span style={{ color: cfg.color }}>
                          [{idx + 1}] {cfg.shortName}
                        </span>
                        <span className="text-white">×{count}</span>
                      </div>
                      <div className="flex items-center justify-end gap-0.5 mt-1">
                        <button
                          type="button"
                          onClick={() => {
                            AudioManager.playSfx('ui_click');
                            adjustLoadoutItem(itemId, -1);
                          }}
                          className="pixel-btn w-5 h-4 text-[10px] leading-none cursor-pointer"
                        >
                          -
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            AudioManager.playSfx('ui_click');
                            adjustLoadoutItem(itemId, 1);
                          }}
                          className="pixel-btn w-5 h-4 text-[10px] leading-none cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 出征按钮 */}
            <div className="flex justify-end pt-1">
              <button
                type="button"
                data-testid="btn-launch-battle"
                onClick={() => {
                  AudioManager.unlock();
                  AudioManager.playSfx('ui_click');
                  handleStartBattle();
                }}
                className="pixel-btn-jade px-6 py-2 text-xs font-bold tracking-widest text-white cursor-pointer"
              >
                ⚔ 出征 ({stage.code})
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 剧情对话 */}
      {showDialogue && dialogueScript && (
        <DialogueBox
          scriptId={dialogueScript}
          onComplete={() => {
            setShowDialogue(false);
            startBattle(stage.id);
          }}
          onSkip={() => {
            setShowDialogue(false);
            startBattle(stage.id);
          }}
        />
      )}
    </div>
  );
}

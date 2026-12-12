import { AudioManager } from '../game/AudioManager';
import {
  ALL_BATTLE_ITEM_IDS,
  ALL_CHARACTER_IDS,
  BATTLE_ITEMS,
  CHARACTERS,
  STAGES,
} from '../game/constants';
import { useGameUIStore } from '../store/useGameUIStore';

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

  return (
    <div className="absolute inset-0 z-30 flex flex-col bg-[#1a202a] safe-x py-3 overflow-y-auto">
      {/* 顶栏 */}
      <div className="flex items-center justify-between mb-3">
        <button
          type="button"
          onClick={() => {
            AudioManager.playSfx('ui_click');
            setScreen('TITLE');
          }}
          className="pixel-btn px-3 py-1.5 text-xs text-[#F2D18B] cursor-pointer"
        >
          ← 返回营地
        </button>
        <div className="text-center">
          <div className="text-[10px] tracking-[0.25em] text-[#48B8B0]">CHAPTER 1 · JARILO-VI</div>
          <h2 className="text-base sm:text-lg font-bold text-[#F2D18B]">贝洛伯格雪原路线图</h2>
        </div>
        <div className="pixel-panel px-3 py-1 text-xs text-slate-200">
          3 人小队 + 战前补给
        </div>
      </div>

      {/* 主内容区 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 flex-1 min-h-0">
        {/* 左侧：关卡节点 */}
        <div className="lg:col-span-5 flex flex-col gap-2">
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
                className={`text-left p-2.5 cursor-pointer transition-all ${
                  active ? 'pixel-panel-gold' : 'pixel-panel opacity-85 hover:opacity-100'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[#F2D18B]">
                    {st.code} · {st.name}
                  </span>
                  <span className="text-[11px] px-2 py-0.5 bg-[#161a22] border border-[#2A7B76] text-[#48B8B0]">
                    Lv.{st.enemyLevel}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 mt-0.5">{st.subtitle}</p>
              </button>
            );
          })}
        </div>

        {/* 右侧：关卡情报 + 3人编队 + 战前道具 */}
        <div className="lg:col-span-7 flex flex-col gap-2.5">
          <div className="pixel-panel p-3.5">
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-base font-bold text-[#F2D18B]">
                {stage.code} {stage.name}
              </h3>
              <span className="text-xs text-[#48B8B0]">{stage.waves.length} 个推进波次</span>
            </div>
            <p className="text-xs text-slate-200 leading-relaxed mb-2">{stage.description}</p>
            <div className="text-[11px] text-[#C9A66B] bg-[#1b2029] px-2.5 py-1 border border-[#2A7B76]/60">
              🎁 {stage.rewards}
            </div>
          </div>

          <div className="pixel-panel p-3.5 flex-1 flex flex-col justify-between gap-3">
            {/* 3 人小队编排 */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold text-[#48B8B0] tracking-wider">
                  出战小队（{selectedSquadIds.length}/3 · 战斗中 Q/E 切换）
                </span>
                <span className="text-[10px] text-slate-400">后台每秒回血 1.5% · 充能 50%</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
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
                      className={`p-2 text-left cursor-pointer border-2 transition-all ${
                        isSelected
                          ? 'bg-[#23323b] border-[#C9A66B]'
                          : 'bg-[#1f242e] border-[#333c4a] opacity-75 hover:opacity-100'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-0.5">
                        <span
                          className="inline-block w-3 h-3 border border-white/60"
                          style={{ backgroundColor: cfg.hexAccent }}
                        />
                        {isSelected && (
                          <span className="text-[10px] font-bold text-[#F2D18B]">
                            #{slotIdx + 1}
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-bold text-white">{cfg.name}</div>
                      <div className="text-[10px] text-slate-300">{cfg.weaponType}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 战前道具携带栏（最多 4 个） */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold text-[#C9A66B]">
                  战前道具携带栏（{totalItems}/4 · 战斗中按 1/2/3 使用）
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {ALL_BATTLE_ITEM_IDS.map((itemId, idx) => {
                  const cfg = BATTLE_ITEMS[itemId];
                  const count = loadoutItems.find((s) => s.id === itemId)?.count ?? 0;
                  return (
                    <div
                      key={itemId}
                      className="bg-[#1b2029] border border-[#2A7B76]/70 p-2 flex flex-col justify-between"
                    >
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span style={{ color: cfg.color }}>
                          [{idx + 1}] {cfg.name}
                        </span>
                        <span className="text-white">×{count}</span>
                      </div>
                      <p className="text-[9px] text-slate-400 my-1 leading-tight">
                        {cfg.description}
                      </p>
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            AudioManager.playSfx('ui_click');
                            adjustLoadoutItem(itemId, -1);
                          }}
                          className="pixel-btn w-6 h-5 text-xs leading-none cursor-pointer"
                        >
                          -
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            AudioManager.playSfx('ui_click');
                            adjustLoadoutItem(itemId, 1);
                          }}
                          className="pixel-btn w-6 h-5 text-xs leading-none cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                data-testid="btn-launch-battle"
                onClick={() => {
                  AudioManager.unlock();
                  AudioManager.playSfx('ui_click');
                  startBattle(stage.id);
                }}
                className="pixel-btn-jade px-8 py-2.5 text-sm font-bold tracking-widest text-white cursor-pointer"
              >
                ⚔ 立即出征 ({stage.code})
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

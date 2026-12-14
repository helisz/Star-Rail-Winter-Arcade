import { AudioManager } from '../game/AudioManager';
import {
  ALL_BATTLE_ITEM_IDS,
  ALL_CHARACTER_IDS,
  BATTLE_ITEMS,
  CHARACTERS,
  STAGES,
} from '../game/constants';
import { useGameUIStore } from '../store/useGameUIStore';

// 章节配置（数据驱动）
const CHAPTERS = [
  {
    id: 'chapter1',
    title: '第一章 · 雅利洛-VI',
    subtitle: '于枯索的冬夜里',
    unlocked: true,
    stages: STAGES.filter((s) => s.id.startsWith('1-')),
  },
  {
    id: 'chapter2',
    title: '第二章 · 星穹列车',
    subtitle: '旅途的下一站',
    unlocked: false,
    stages: STAGES.filter((s) => s.id.startsWith('2-')),
  },
];

export function StageMapScreen() {
  const selectedStageId = useGameUIStore((s) => s.selectedStageId);
  const selectedSquadIds = useGameUIStore((s) => s.selectedSquadIds);
  const loadoutItems = useGameUIStore((s) => s.loadoutItems);
  const selectStage = useGameUIStore((s) => s.selectStage);
  const toggleSquadMember = useGameUIStore((s) => s.toggleSquadMember);
  const adjustLoadoutItem = useGameUIStore((s) => s.adjustLoadoutItem);
  const startBattle = useGameUIStore((s) => s.startBattle);
  const setScreen = useGameUIStore((s) => s.setScreen);
  const saveData = useGameUIStore((s) => s.saveData);

  const currency = saveData?.currency ?? { stellarJade: 0, credits: 0 };
  const stage = STAGES.find((s) => s.id === selectedStageId) ?? STAGES[0];
  const currentChapter = CHAPTERS.find((c) => c.stages.some((s) => s.id === selectedStageId)) ?? CHAPTERS[0];
  const totalItems = loadoutItems.reduce((sum, slot) => sum + slot.count, 0);

  // 计算章节进度
  const getChapterProgress = (chapter: typeof CHAPTERS[0]) => {
    const cleared = chapter.stages.filter((s) => {
      const progress = saveData?.stages?.find((p) => p.stageId === s.id);
      return progress?.cleared;
    }).length;
    return { cleared, total: chapter.stages.length };
  };

  const handleStartBattle = () => {
    startBattle();
  };

  return (
    <div className="absolute inset-0 z-30 flex flex-col bg-[#1a202a] safe-x overflow-hidden">
      {/* 顶栏 */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-[#2A7B76]/30">
        <button
          type="button"
          onClick={() => {
            AudioManager.playSfx('ui_click');
            setScreen('TITLE');
          }}
          className="pixel-btn px-3 py-1.5 text-xs text-[#F2D18B] cursor-pointer"
        >
          ← 返回
        </button>
        <div className="text-center">
          <div className="text-[10px] tracking-[0.2em] text-[#48B8B0]">星轨航图</div>
          <h2 className="text-sm font-bold text-[#F2D18B]">选关</h2>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <span className="text-[#F2D18B]">✦ {currency.stellarJade}</span>
          <span className="text-[#C9A66B]">◈ {currency.credits}</span>
        </div>
      </div>

      {/* 主内容区：三栏布局 */}
      <div className="flex flex-1 min-h-0">
        {/* 左栏：章节列表（22%） */}
        <div className="w-[22%] border-r border-[#2A7B76]/30 overflow-y-auto p-2 flex flex-col gap-2">
          {CHAPTERS.map((chapter) => {
            const isActive = chapter.id === currentChapter.id;
            const progress = getChapterProgress(chapter);
            const isLocked = !chapter.unlocked;

            return (
              <button
                key={chapter.id}
                type="button"
                disabled={isLocked}
                onClick={() => {
                  if (!isLocked && chapter.stages.length > 0) {
                    AudioManager.playSfx('ui_click');
                    selectStage(chapter.stages[0].id);
                  }
                }}
                className={`text-left p-2.5 cursor-pointer transition-all border ${
                  isActive
                    ? 'bg-[#2A7B76]/20 border-[#C9A66B]'
                    : isLocked
                    ? 'bg-[#1b2029]/50 border-[#333c4a] opacity-50'
                    : 'bg-[#1b2029] border-[#2A7B76]/50 hover:border-[#2A7B76]'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className={`text-xs font-bold ${isActive ? 'text-[#F2D18B]' : 'text-slate-300'}`}>
                    {chapter.title}
                  </span>
                  {isLocked && <span className="text-[10px]">🔒</span>}
                </div>
                <div className="text-[9px] text-slate-400 mb-1">{chapter.subtitle}</div>
                {!isLocked && (
                  <div className="text-[9px] text-[#48B8B0]">
                    进度 {progress.cleared}/{progress.total}
                  </div>
                )}
                {isLocked && (
                  <div className="text-[9px] text-slate-500">敬请期待</div>
                )}
              </button>
            );
          })}
        </div>

        {/* 中栏：关卡路线图（自由填充，支持横向滚动） */}
        <div className="flex-1 relative bg-[#131822] overflow-x-auto overflow-y-hidden">
          {/* 背景装饰 */}
          <div className="absolute inset-0 opacity-20 pointer-events-none">
            <div className="absolute top-0 left-0 right-0 h-24 bg-gradient-to-b from-[#2A7B76]/30 to-transparent" />
            {Array.from({ length: 15 }).map((_, i) => (
              <div
                key={i}
                className="absolute w-1 h-1 bg-white rounded-full animate-pulse"
                style={{
                  left: `${Math.random() * 100}%`,
                  top: `${Math.random() * 100}%`,
                  animationDelay: `${Math.random() * 2}s`,
                  opacity: 0.2 + Math.random() * 0.3,
                }}
              />
            ))}
          </div>

          {/* 关卡节点（横向滚动容器） */}
          <div className="relative h-full flex items-center p-4 min-w-max">
            <div className="flex items-center gap-4">
              {currentChapter.stages.map((st, idx) => {
                const isSelected = st.id === selectedStageId;
                const progress = saveData?.stages?.find((p) => p.stageId === st.id);
                const isCleared = progress?.cleared ?? false;
                // 默认锁定，dev 模式全部解锁
                const isDevEnabled = useGameUIStore.getState().isDevEnabled;
                const isLocked = !isDevEnabled && idx > 0 && !saveData?.stages?.find((p) => p.stageId === currentChapter.stages[idx - 1].id)?.cleared;
                const isBoss = st.waves.some((w) => w.isBossWave);

                return (
                  <div key={st.id} className="flex items-center">
                    {/* 连线 */}
                    {idx > 0 && (
                      <div
                        className={`w-8 h-0.5 ${
                          isCleared ? 'bg-[#C9A66B]' : 'bg-[#333c4a]'
                        }`}
                      />
                    )}

                    {/* 节点 */}
                    <button
                      type="button"
                      disabled={isLocked}
                      onClick={() => {
                        if (!isLocked) {
                          AudioManager.playSfx('ui_click');
                          selectStage(st.id);
                        }
                      }}
                      className={`relative flex flex-col items-center p-3 cursor-pointer transition-all ${
                        isLocked ? 'opacity-40' : ''
                      }`}
                    >
                      {/* 选中光环 */}
                      {isSelected && (
                        <div className="absolute inset-0 border-2 border-[#C9A66B] rounded-full animate-pulse" />
                      )}

                      {/* 节点图标 */}
                      <div
                        className={`w-14 h-14 rounded-full flex items-center justify-center text-lg font-bold border-2 ${
                          isCleared
                            ? 'bg-emerald-600 border-emerald-400 text-white'
                            : isSelected
                            ? 'bg-[#C9A66B] border-[#F2D18B] text-black'
                            : isLocked
                            ? 'bg-[#333c4a] border-[#444] text-slate-500'
                            : 'bg-[#2A7B76] border-[#48B8B0] text-white'
                        }`}
                      >
                        {isCleared ? '✓' : st.code}
                      </div>

                      {/* Boss 标记 */}
                      {isBoss && !isLocked && (
                        <div className="absolute -top-1 -right-1 w-5 h-5 bg-rose-600 rounded-full flex items-center justify-center text-[10px]">
                          👑
                        </div>
                      )}

                      {/* 关卡名称 */}
                      <div className={`mt-2 text-[10px] font-bold text-center ${
                        isSelected ? 'text-[#F2D18B]' : 'text-slate-300'
                      }`}>
                        {st.name}
                      </div>

                      {/* 推荐等级 */}
                      <div className="text-[9px] text-[#48B8B0]">Lv.{st.enemyLevel}</div>

                      {/* 星级 */}
                      {isCleared && (
                        <div className="text-[10px] text-[#F2D18B] mt-0.5">★★★</div>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* 右栏：关卡详情（30%） */}
        <div className="w-[30%] border-l border-[#2A7B76]/30 overflow-y-auto p-3 flex flex-col gap-3">
          {/* 关卡情报 */}
          <div className="pixel-panel p-2.5">
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-sm font-bold text-[#F2D18B]">
                {stage.code} {stage.name}
              </h3>
              <span className="text-[10px] text-[#48B8B0]">{stage.waves.length} 波次</span>
            </div>
            <p className="text-[10px] text-slate-300 leading-relaxed mb-1.5">{stage.description}</p>
            <div className="text-[9px] text-[#C9A66B] bg-[#1b2029] px-2 py-1 border border-[#2A7B76]/60">
              🎁 {stage.rewards}
            </div>
          </div>

          {/* 出战小队 */}
          <div className="pixel-panel p-2.5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold text-[#48B8B0] tracking-wider">
                出战小队（{selectedSquadIds.length}/3）
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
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
                    <div className="text-[9px] font-bold text-white leading-tight">{cfg.name}</div>
                    {isSelected && (
                      <div className="text-[8px] font-bold text-[#F2D18B]">#{slotIdx + 1}</div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 战前道具 */}
          <div className="pixel-panel p-2.5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold text-[#C9A66B]">
                战前道具（{totalItems}/4）
              </span>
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
          <button
            type="button"
            data-testid="btn-launch-battle"
            onClick={() => {
              AudioManager.unlock();
              AudioManager.playSfx('ui_click');
              handleStartBattle();
            }}
            className="pixel-btn-jade w-full py-3 text-sm font-bold tracking-widest text-white cursor-pointer mt-auto"
          >
            ⚔ 开始出征
          </button>
        </div>
      </div>
    </div>
  );
}

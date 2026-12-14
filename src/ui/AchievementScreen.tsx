import React, { useMemo, useState } from 'react';
import { useGameUIStore } from '../store/useGameUIStore';
import { kitBtnStyle, kitHeaderRibbonStyle, kitOrnatePanelStyle, kitTopBarStyle } from './uiKit';

type AchievementType = 'battle' | 'collect' | 'hidden';

interface AchievementContext {
  stages: { stageId: string; cleared: boolean; bestCombo: number; bestTime: number | null }[];
  characters: { id: string }[];
  lightCones: { id: string }[];
  relics: { id: string }[];
}

interface AchievementDef {
  id: string;
  name: string;
  description: string;
  type: AchievementType;
  reward: number;
  maxProgress: number;
  progress: (ctx: AchievementContext) => number;
}

const ACHIEVEMENT_DEFS: AchievementDef[] = [
  {
    id: 'clear_1_1',
    name: '初露锋芒',
    description: '通关 1-1',
    type: 'battle',
    reward: 20,
    maxProgress: 1,
    progress: (c) => (c.stages.find((s) => s.stageId === '1-1')?.cleared ? 1 : 0),
  },
  {
    id: 'combo_50',
    name: '连击大师',
    description: '单次连击 ≥50',
    type: 'battle',
    reward: 50,
    maxProgress: 50,
    progress: (c) => Math.min(50, Math.max(0, ...c.stages.map((s) => s.bestCombo ?? 0))),
  },
  {
    id: 'speed_clear',
    name: '速通专家',
    description: '3 分钟内通关任意关卡',
    type: 'battle',
    reward: 50,
    maxProgress: 1,
    progress: (c) =>
      c.stages.some((s) => s.cleared && s.bestTime != null && s.bestTime <= 180) ? 1 : 0,
  },
  {
    id: 'clear_all_ch1',
    name: '寒潮征服者',
    description: '通关第一章全部关卡',
    type: 'battle',
    reward: 100,
    maxProgress: 5,
    progress: (c) =>
      ['1-1', '1-2', '1-3', '1-4', '1-5'].filter(
        (id) => c.stages.find((s) => s.stageId === id)?.cleared
      ).length,
  },
  {
    id: 'char_3',
    name: '角色收藏家',
    description: '解锁 3 名角色',
    type: 'collect',
    reward: 20,
    maxProgress: 3,
    progress: (c) => Math.min(3, c.characters.length),
  },
  {
    id: 'lc_5',
    name: '光锥收藏家',
    description: '获得 5 个光锥',
    type: 'collect',
    reward: 20,
    maxProgress: 5,
    progress: (c) => Math.min(5, c.lightCones.length),
  },
  {
    id: 'relic_10',
    name: '遗器收藏家',
    description: '获得 10 件遗器',
    type: 'collect',
    reward: 20,
    maxProgress: 10,
    progress: (c) => Math.min(10, c.relics.length),
  },
  {
    id: 'all_chars',
    name: '全图鉴',
    description: '解锁所有角色',
    type: 'collect',
    reward: 200,
    maxProgress: 7,
    progress: (c) => Math.min(7, c.characters.length),
  },
  {
    id: 'parry_5',
    name: '完美弹反',
    description: '单场连击达到 5',
    type: 'hidden',
    reward: 200,
    maxProgress: 5,
    progress: (c) => Math.min(5, Math.max(0, ...c.stages.map((s) => s.bestCombo ?? 0))),
  },
  {
    id: 'combo_100',
    name: '一击必杀',
    description: '单场连击达到 100',
    type: 'hidden',
    reward: 200,
    maxProgress: 1,
    progress: (c) => (Math.max(0, ...c.stages.map((s) => s.bestCombo ?? 0)) >= 100 ? 1 : 0),
  },
];

const CLAIM_KEY = 'star_rail_achievements_claimed';

function loadClaimed(): string[] {
  try {
    const raw = localStorage.getItem(CLAIM_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function saveClaimed(ids: string[]): void {
  try {
    localStorage.setItem(CLAIM_KEY, JSON.stringify(ids));
  } catch {
    /* ignore */
  }
}

export const AchievementScreen: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const saveData = useGameUIStore((s) => s.saveData);
  const [filter, setFilter] = useState<'all' | AchievementType>('all');
  const [claimed, setClaimed] = useState<string[]>(() => loadClaimed());

  const ctx: AchievementContext = useMemo(
    () => ({
      stages: (saveData?.stages ?? []).map((s) => ({
        stageId: s.stageId,
        cleared: s.cleared,
        bestCombo: s.bestCombo ?? 0,
        bestTime: s.bestTime,
      })),
      characters: saveData?.characters ?? [],
      lightCones: saveData?.inventory.lightCones ?? [],
      relics: saveData?.inventory.relics ?? [],
    }),
    [saveData]
  );

  const rows = ACHIEVEMENT_DEFS.map((def) => {
    const progress = Math.min(def.maxProgress, def.progress(ctx));
    return {
      def,
      progress,
      completed: progress >= def.maxProgress,
      claimed: claimed.includes(def.id),
    };
  }).filter((r) => filter === 'all' || r.def.type === filter);

  const handleClaim = (id: string, reward: number) => {
    if (claimed.includes(id)) return;
    const next = [...claimed, id];
    setClaimed(next);
    saveClaimed(next);
    const state = useGameUIStore.getState();
    if (state.saveData) {
      useGameUIStore.setState({
        saveData: {
          ...state.saveData,
          currency: {
            ...state.saveData.currency,
            stellarJade: state.saveData.currency.stellarJade + reward,
          },
        },
      });
    }
  };

  const claimedCount = ACHIEVEMENT_DEFS.filter((d) => claimed.includes(d.id)).length;

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80">
      <div className="w-[92%] h-[88%] flex flex-col" style={kitOrnatePanelStyle()}>
        <div className="flex items-center justify-between p-2.5 border-b border-[#C9A66B]/30">
          <button
            onClick={onClose}
            className="px-3 py-1 text-white text-xs font-bold cursor-pointer active:scale-105 active:brightness-125"
            style={kitBtnStyle('teal')}
          >
            ← 返回
          </button>
          <div
            className="px-10 py-1 text-sm font-bold text-[#F2D18B] tracking-widest"
            style={kitHeaderRibbonStyle()}
          >
            成就勋章
          </div>
          <div className="text-[10px] text-slate-300 px-2 py-0.5" style={kitTopBarStyle()}>
            已领取 {claimedCount}/{ACHIEVEMENT_DEFS.length}
          </div>
        </div>

        <div className="flex gap-1.5 px-3 py-1.5 border-b border-[#C9A66B]/20">
          {(['all', 'battle', 'collect', 'hidden'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`flex-1 py-1 text-xs font-bold cursor-pointer active:brightness-125 ${
                filter === f ? 'text-white' : 'text-slate-300'
              }`}
              style={kitBtnStyle(filter === f ? 'teal' : 'dark')}
            >
              {f === 'all' ? '全部' : f === 'battle' ? '战斗' : f === 'collect' ? '收集' : '隐藏'}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-3">
          <div className="flex flex-col gap-2">
            {rows.map(({ def, progress, completed, claimed: isClaimed }) => (
              <div
                key={def.id}
                className="p-2.5"
                style={kitTopBarStyle()}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white flex items-center gap-1.5">
                      {def.name}
                      {isClaimed && <span className="text-emerald-400">✓</span>}
                    </div>
                    <div className="text-[10px] text-slate-300">{def.description}</div>
                    <div className="text-[9px] text-slate-400 mt-0.5">
                      进度 {progress}/{def.maxProgress}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[10px] text-[#F2D18B] font-bold">
                      星琼 ×{def.reward}
                    </div>
                    {completed && !isClaimed && (
                      <button
                        onClick={() => handleClaim(def.id, def.reward)}
                        className="mt-1 px-3 py-0.5 text-[#1a1408] font-bold text-[10px] cursor-pointer active:scale-105 active:brightness-125"
                        style={kitBtnStyle('gold')}
                      >
                        领取
                      </button>
                    )}
                    {isClaimed && (
                      <div className="text-[9px] text-emerald-400 mt-1">已领取</div>
                    )}
                  </div>
                </div>
                <div className="mt-1.5 h-1.5 bg-[#0e1218] border border-slate-600 overflow-hidden">
                  <div
                    className="h-full bg-[#48B8B0] transition-all"
                    style={{ width: `${(progress / def.maxProgress) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

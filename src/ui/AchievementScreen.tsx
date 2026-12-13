import React, { useState } from 'react';
import { useGameUIStore } from '../store/useGameUIStore';

interface Achievement {
  id: string;
  name: string;
  description: string;
  type: 'battle' | 'collect' | 'hidden';
  reward: number;
  condition: string;
  progress: number;
  maxProgress: number;
  unlocked: boolean;
}

const ACHIEVEMENTS: Achievement[] = [
  // 战斗成就
  { id: 'clear_1_1', name: '初露锋芒', description: '通关 1-1', type: 'battle', reward: 20, condition: 'clear_1_1', progress: 0, maxProgress: 1, unlocked: false },
  { id: 'combo_50', name: '连击大师', description: '单次连击 ≥50', type: 'battle', reward: 50, condition: 'combo_50', progress: 0, maxProgress: 50, unlocked: false },
  { id: 'speed_clear', name: '速通专家', description: '3 分钟内通关任意关卡', type: 'battle', reward: 50, condition: 'speed_clear', progress: 0, maxProgress: 1, unlocked: false },
  { id: 'no_damage', name: '无伤通关', description: '不受伤通关任意关卡', type: 'battle', reward: 100, condition: 'no_damage', progress: 0, maxProgress: 1, unlocked: false },
  { id: 'solo_clear', name: '单挑王者', description: '不切换角色通关', type: 'battle', reward: 100, condition: 'solo_clear', progress: 0, maxProgress: 1, unlocked: false },

  // 收集成就
  { id: 'char_3', name: '角色收藏家', description: '解锁 3 名角色', type: 'collect', reward: 20, condition: 'char_3', progress: 0, maxProgress: 3, unlocked: false },
  { id: 'lc_5', name: '光锥收藏家', description: '获得 5 个光锥', type: 'collect', reward: 20, condition: 'lc_5', progress: 0, maxProgress: 5, unlocked: false },
  { id: 'relic_10', name: '遗器收藏家', description: '获得 10 件遗器', type: 'collect', reward: 20, condition: 'relic_10', progress: 0, maxProgress: 10, unlocked: false },
  { id: 'all_chars', name: '全图鉴', description: '解锁所有角色', type: 'collect', reward: 200, condition: 'all_chars', progress: 0, maxProgress: 7, unlocked: false },

  // 隐藏成就
  { id: 'low_hp_boss', name: '绝境反击', description: 'HP ≤10% 时击败 Boss', type: 'hidden', reward: 200, condition: 'low_hp_boss', progress: 0, maxProgress: 1, unlocked: false },
  { id: 'perfect_parry', name: '完美弹反', description: '连续弹反 5 次', type: 'hidden', reward: 200, condition: 'perfect_parry', progress: 0, maxProgress: 5, unlocked: false },
  { id: 'one_hit', name: '一击必杀', description: '单次伤害 ≥10000', type: 'hidden', reward: 200, condition: 'one_hit', progress: 0, maxProgress: 1, unlocked: false },
];

export const AchievementScreen: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { saveData, updateCurrency } = useGameUIStore();
  const [filter, setFilter] = useState<'all' | 'battle' | 'collect' | 'hidden'>('all');
  const [achievements, setAchievements] = useState<Achievement[]>(ACHIEVEMENTS);

  const filteredAchievements = achievements.filter(
    (a) => filter === 'all' || a.type === filter
  );

  const handleClaim = (id: string) => {
    const achievement = achievements.find((a) => a.id === id);
    if (!achievement || !achievement.unlocked) return;

    // 发放奖励
    updateCurrency(saveData!.currency.stellarJade + achievement.reward, undefined);

    // 标记为已领取（从列表移除或标记）
    setAchievements(achievements.filter((a) => a.id !== id));
  };

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80">
      <div className="w-[90%] h-[85%] bg-[#2B303A] border-2 border-[#C9A66B] flex flex-col">
        {/* 头部 */}
        <div className="flex items-center justify-between p-4 border-b border-[#C9A66B]/30">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-[#2A7B76] text-white font-bold hover:bg-[#2A7B76]/80"
          >
            ← 返回
          </button>
          <div className="text-xl font-bold text-white">成就</div>
          <div className="w-16" />
        </div>

        {/* 筛选 */}
        <div className="flex border-b border-[#C9A66B]/30">
          {(['all', 'battle', 'collect', 'hidden'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`flex-1 py-2 text-sm font-bold ${
                filter === f ? 'bg-[#2A7B76] text-white' : 'bg-[#1a1d24] text-slate-400'
              }`}
            >
              {f === 'all' ? '全部' : f === 'battle' ? '战斗' : f === 'collect' ? '收集' : '隐藏'}
            </button>
          ))}
        </div>

        {/* 成就列表 */}
        <div className="flex-1 overflow-y-auto p-4">
          <div className="flex flex-col gap-3">
            {filteredAchievements.map((achievement) => (
              <div
                key={achievement.id}
                className={`p-4 border-2 ${
                  achievement.unlocked
                    ? 'border-[#C9A66B] bg-[#C9A66B]/10'
                    : 'border-slate-600 bg-slate-800/50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-bold text-white">
                      {achievement.name}
                      {achievement.type === 'hidden' && !achievement.unlocked && (
                        <span className="ml-2 text-xs text-slate-500">???</span>
                      )}
                    </div>
                    <div className="text-sm text-slate-300">
                      {achievement.type === 'hidden' && !achievement.unlocked
                        ? '隐藏成就，完成特定条件解锁'
                        : achievement.description}
                    </div>
                    <div className="text-xs text-slate-400 mt-1">
                      进度：{achievement.progress}/{achievement.maxProgress}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[#C9A66B] font-bold">星琼 ×{achievement.reward}</div>
                    {achievement.unlocked && (
                      <button
                        onClick={() => handleClaim(achievement.id)}
                        className="mt-2 px-4 py-1 bg-[#C9A66B] text-black font-bold text-sm hover:bg-[#C9A66B]/80"
                      >
                        领取
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

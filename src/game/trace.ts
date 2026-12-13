// 行迹系统 - 角色技能树

export interface TraceNode {
  id: number;
  branch: 'attack' | 'defense' | 'support';
  tier: number; // 1-5
  name: string;
  description: string;
  cost: number; // 行迹点消耗
  effect: {
    type: 'stat' | 'special';
    stat?: string;
    value?: number;
    special?: string;
  };
}

// 通用行迹模板（所有角色共用，数值按角色调整）
export const TRACE_NODES: TraceNode[] = [
  // 攻击分支（0-4）
  { id: 0, branch: 'attack', tier: 1, name: '攻击强化', description: '攻击力 +5%', cost: 5, effect: { type: 'stat', stat: 'atk', value: 0.05 } },
  { id: 1, branch: 'attack', tier: 2, name: '暴击强化', description: '暴击率 +5%', cost: 5, effect: { type: 'stat', stat: 'critRate', value: 0.05 } },
  { id: 2, branch: 'attack', tier: 3, name: '普攻精通', description: '普攻伤害 +10%', cost: 10, effect: { type: 'stat', stat: 'basicAtkDmg', value: 0.10 } },
  { id: 3, branch: 'attack', tier: 4, name: '战技精通', description: '战技伤害 +15%', cost: 10, effect: { type: 'stat', stat: 'skillDmg', value: 0.15 } },
  { id: 4, branch: 'attack', tier: 5, name: '终结技精通', description: '终结技伤害 +20%', cost: 20, effect: { type: 'stat', stat: 'ultDmg', value: 0.20 } },

  // 防御分支（5-9）
  { id: 5, branch: 'defense', tier: 1, name: '生命强化', description: '生命值 +8%', cost: 5, effect: { type: 'stat', stat: 'hp', value: 0.08 } },
  { id: 6, branch: 'defense', tier: 2, name: '防御强化', description: '防御力 +8%', cost: 5, effect: { type: 'stat', stat: 'def', value: 0.08 } },
  { id: 7, branch: 'defense', tier: 3, name: '受击回复', description: '受击时 10% 概率回复 5% HP', cost: 10, effect: { type: 'special', special: 'healOnHit' } },
  { id: 8, branch: 'defense', tier: 4, name: '效果抵抗', description: '效果抵抗 +15%', cost: 10, effect: { type: 'stat', stat: 'effectRes', value: 0.15 } },
  { id: 9, branch: 'defense', tier: 5, name: '濒死护盾', description: '濒死时获得护盾', cost: 20, effect: { type: 'special', special: 'deathShield' } },

  // 辅助分支（10-14）
  { id: 10, branch: 'support', tier: 1, name: '速度强化', description: '速度 +5', cost: 5, effect: { type: 'stat', stat: 'speed', value: 5 } },
  { id: 11, branch: 'support', tier: 2, name: '能量回复', description: '能量回复效率 +10%', cost: 5, effect: { type: 'stat', stat: 'energyRegen', value: 0.10 } },
  { id: 12, branch: 'support', tier: 3, name: '切换增益', description: '切换角色时全队增益', cost: 10, effect: { type: 'special', special: 'switchBuff' } },
  { id: 13, branch: 'support', tier: 4, name: '连击强化', description: '连击数加成提升', cost: 10, effect: { type: 'special', special: 'comboBoost' } },
  { id: 14, branch: 'support', tier: 5, name: '团队强化', description: '队伍全属性 +5%', cost: 20, effect: { type: 'special', special: 'teamBuff' } },
];

// 获取行迹点
export function getTracePoints(level: number, ascension: number): number {
  return level * 2 + ascension * 5;
}

// 检查节点是否可解锁
export function canUnlockTrace(
  nodeId: number,
  unlockedTraces: number[],
  tracePoints: number
): boolean {
  const node = TRACE_NODES[nodeId];
  if (!node) return false;
  if (unlockedTraces.includes(nodeId)) return false; // 已解锁
  if (tracePoints < node.cost) return false; // 点数不足

  // 检查前置节点（同分支上一层）
  if (node.tier > 1) {
    const prevNode = TRACE_NODES.find(
      (n) => n.branch === node.branch && n.tier === node.tier - 1
    );
    if (prevNode && !unlockedTraces.includes(prevNode.id)) return false;
  }

  return true;
}

// 计算行迹属性加成
export function calcTraceBonus(unlockedTraces: number[]): Record<string, number> {
  const bonus: Record<string, number> = {};

  for (const nodeId of unlockedTraces) {
    const node = TRACE_NODES[nodeId];
    if (!node || node.effect.type !== 'stat') continue;

    const stat = node.effect.stat!;
    const value = node.effect.value!;
    bonus[stat] = (bonus[stat] || 0) + value;
  }

  return bonus;
}

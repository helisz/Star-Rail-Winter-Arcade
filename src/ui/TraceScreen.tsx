import React, { useState } from 'react';
import { useGameUIStore } from '../store/useGameUIStore';
import { TRACE_NODES, canUnlockTrace, getTracePoints } from '../game/trace';
import { CHARACTERS } from '../game/constants';
import type { CharacterId } from '../game/types';

interface TraceScreenProps {
  characterId: CharacterId;
  onClose: () => void;
}

export const TraceScreen: React.FC<TraceScreenProps> = ({ characterId, onClose }) => {
  const { saveData, updateCharacterTrace } = useGameUIStore();
  const character = saveData?.characters.find((c) => c.id === characterId);
  const config = CHARACTERS[characterId];

  const [selectedBranch, setSelectedBranch] = useState<'attack' | 'defense' | 'support'>('attack');

  if (!character || !config) return null;

  const tracePoints = getTracePoints(character.level, character.ascension);
  const unlockedTraces = character.traces || [];

  const handleUnlock = (nodeId: number) => {
    const node = TRACE_NODES[nodeId];
    if (!node) return;
    if (!canUnlockTrace(nodeId, unlockedTraces, tracePoints)) return;

    const newTraces = [...unlockedTraces, nodeId];
    updateCharacterTrace(characterId, newTraces, tracePoints - node.cost);
  };

  const branches = [
    { id: 'attack', name: '攻击', color: '#E65353' },
    { id: 'defense', name: '防御', color: '#48B8B0' },
    { id: 'support', name: '辅助', color: '#C9A66B' },
  ] as const;

  const filteredNodes = TRACE_NODES.filter((n) => n.branch === selectedBranch);

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80">
      <div className="w-[90%] h-[85%] bg-[#2B303A] border-2 border-[#C9A66B] flex flex-col">
        {/* 头部 */}
        <div className="flex items-center justify-between p-4 border-b border-[#C9A66B]/30">
          <div className="flex items-center gap-4">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-[#2A7B76] text-white font-bold hover:bg-[#2A7B76]/80"
            >
              ← 返回
            </button>
            <div className="text-xl font-bold text-white">
              {config.name} · 行迹
            </div>
          </div>
          <div className="text-[#C9A66B] font-bold">
            行迹点：{tracePoints}
          </div>
        </div>

        {/* 分支选择 */}
        <div className="flex border-b border-[#C9A66B]/30">
          {branches.map((branch) => (
            <button
              key={branch.id}
              onClick={() => setSelectedBranch(branch.id)}
              className={`flex-1 py-3 font-bold transition-colors ${
                selectedBranch === branch.id
                  ? 'bg-[#2A7B76] text-white'
                  : 'bg-[#1a1d24] text-slate-400 hover:bg-[#1a1d24]/80'
              }`}
              style={{
                borderBottom: selectedBranch === branch.id ? `3px solid ${branch.color}` : 'none',
              }}
            >
              {branch.name}
            </button>
          ))}
        </div>

        {/* 节点列表 */}
        <div className="flex-1 overflow-y-auto p-4">
          <div className="flex flex-col gap-3">
            {filteredNodes.map((node) => {
              const isUnlocked = unlockedTraces.includes(node.id);
              const canUnlock = canUnlockTrace(node.id, unlockedTraces, tracePoints);

              return (
                <div
                  key={node.id}
                  className={`p-4 border-2 ${
                    isUnlocked
                      ? 'border-[#C9A66B] bg-[#C9A66B]/10'
                      : canUnlock
                      ? 'border-[#2A7B76] bg-[#2A7B76]/10 cursor-pointer hover:bg-[#2A7B76]/20'
                      : 'border-slate-600 bg-slate-800/50 opacity-50'
                  }`}
                  onClick={() => !isUnlocked && canUnlock && handleUnlock(node.id)}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-bold text-white">
                        {node.name}
                        {isUnlocked && <span className="ml-2 text-[#C9A66B]">✓</span>}
                      </div>
                      <div className="text-sm text-slate-300">{node.description}</div>
                    </div>
                    <div className="text-right">
                      <div className={`font-bold ${isUnlocked ? 'text-[#C9A66B]' : 'text-slate-400'}`}>
                        {isUnlocked ? '已解锁' : `${node.cost} 点`}
                      </div>
                      {!isUnlocked && !canUnlock && (
                        <div className="text-xs text-red-400">前置未解锁</div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

import { useState, useEffect } from 'react';
import { AudioManager } from '../game/AudioManager';

export interface DialogueLine {
  speaker: string;
  text: string;
  avatar?: string;
}

export interface StoryScript {
  id: string;
  title: string;
  lines: DialogueLine[];
}

// 剧情脚本库
export const STORY_SCRIPTS: Record<string, StoryScript> = {
  'prologue': {
    id: 'prologue',
    title: '序章：寒潮降临',
    lines: [
      { speaker: '???', text: '雅利洛-VI 的冬天，比往年更加寒冷了。' },
      { speaker: '开拓者', text: '这就是... 星穹列车降落的地方？' },
      { speaker: '丹恒', text: '小心，前面有裂界生物活动的痕迹。' },
      { speaker: '三月七', text: '哇！好大的雪！我们来打雪仗吧！' },
      { speaker: '娜塔莎', text: '别闹了，先找到避难所再说。' },
    ],
  },
  'stage_1_1': {
    id: 'stage_1_1',
    title: '1-1：雪原前哨',
    lines: [
      { speaker: '丹恒', text: '这些裂界生物... 是被寒潮吸引来的。' },
      { speaker: '开拓者', text: '准备战斗！' },
    ],
  },
  'stage_1_4': {
    id: 'stage_1_4',
    title: '1-4：史瓦罗觉醒',
    lines: [
      { speaker: '史瓦罗', text: '检测到入侵者... 启动防御协议。' },
      { speaker: '三月七', text: '这个大块头看起来不好对付！' },
      { speaker: '丹恒', text: '注意它的机械臂，被抓住就麻烦了。' },
    ],
  },
  'stage_2_3': {
    id: 'stage_2_3',
    title: '2-3：可可利亚的野心',
    lines: [
      { speaker: '可可利亚', text: '你们这些外来者... 不懂贝洛伯格的苦难！' },
      { speaker: '开拓者', text: '我们只是想帮助这里的人们。' },
      { speaker: '可可利亚', text: '帮助？那就用你们的生命来证明吧！' },
    ],
  },
};

interface DialogueBoxProps {
  scriptId: string;
  onComplete: () => void;
  onSkip?: () => void;
}

export function DialogueBox({ scriptId, onComplete, onSkip }: DialogueBoxProps) {
  const [currentLine, setCurrentLine] = useState(0);
  const [displayText, setDisplayText] = useState('');
  const [isTyping, setIsTyping] = useState(true);

  const script = STORY_SCRIPTS[scriptId];
  const line = script?.lines[currentLine];

  useEffect(() => {
    if (!line) return;

    setIsTyping(true);
    setDisplayText('');
    let i = 0;
    const text = line.text;

    const timer = setInterval(() => {
      if (i < text.length) {
        setDisplayText(text.slice(0, i + 1));
        i++;
      } else {
        setIsTyping(false);
        clearInterval(timer);
      }
    }, 30);

    return () => clearInterval(timer);
  }, [line]);

  const handleClick = () => {
    AudioManager.playSfx('ui_click');
    if (isTyping) {
      // 跳过打字效果
      setDisplayText(line?.text ?? '');
      setIsTyping(false);
    } else {
      // 下一句
      if (currentLine < (script?.lines.length ?? 0) - 1) {
        setCurrentLine(currentLine + 1);
      } else {
        onComplete();
      }
    }
  };

  if (!script || !line) {
    onComplete();
    return null;
  }

  return (
    <div className="absolute inset-0 z-50 flex items-end justify-center bg-black/60 p-4" onClick={handleClick}>
      <div className="w-full max-w-2xl bg-[#1b2029] border-2 border-[#C9A66B] rounded-lg p-4 mb-4">
        {/* 标题 */}
        <div className="text-[10px] text-[#48B8B0] mb-1">{script.title}</div>

        {/* 说话者 */}
        <div className="text-sm font-bold text-[#F2D18B] mb-2">{line.speaker}</div>

        {/* 对话内容 */}
        <div className="text-sm text-white min-h-[3rem] leading-relaxed">
          {displayText}
          {isTyping && <span className="animate-pulse">▌</span>}
        </div>

        {/* 操作提示 */}
        <div className="flex justify-between items-center mt-3">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSkip?.();
              onComplete();
            }}
            className="text-[10px] text-slate-400"
          >
            跳过剧情
          </button>
          <div className="text-[10px] text-slate-500">
            {currentLine + 1} / {script.lines.length} · 点击继续
          </div>
        </div>
      </div>
    </div>
  );
}

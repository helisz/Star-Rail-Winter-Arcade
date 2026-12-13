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

// 剧情脚本库 - 每个关卡都有
export const STORY_SCRIPTS: Record<string, StoryScript> = {
  'stage_1_1': {
    id: 'stage_1_1',
    title: '1-1：寒潮雪原',
    lines: [
      { speaker: '???', text: '雅利洛-VI 的冬天，比往年更加寒冷了。' },
      { speaker: '开拓者', text: '这就是... 星穹列车降落的地方？' },
      { speaker: '丹恒', text: '小心，前面有裂界生物活动的痕迹。' },
      { speaker: '三月七', text: '哇！好大的雪！我们来打雪仗吧！' },
      { speaker: '娜塔莎', text: '别闹了，先找到避难所再说。' },
      { speaker: '丹恒', text: '这些裂界生物... 是被寒潮吸引来的。准备战斗！' },
    ],
  },
  'stage_1_2': {
    id: 'stage_1_2',
    title: '1-2：银鬃封锁线',
    lines: [
      { speaker: '银鬃尉官', text: '站住！这里是银鬃铁卫的封锁线！' },
      { speaker: '开拓者', text: '我们只是路过，没有恶意。' },
      { speaker: '银鬃尉官', text: '外来者一律扣押！准备战斗！' },
      { speaker: '三月七', text: '看来和平解决是不可能了...' },
    ],
  },
  'stage_1_3': {
    id: 'stage_1_3',
    title: '1-3：大矿区与机械聚落',
    lines: [
      { speaker: '史瓦罗', text: '检测到入侵者... 启动防御协议。' },
      { speaker: '丹恒', text: '这些机械造物... 是史瓦罗的手下。' },
      { speaker: '娜塔莎', text: '小心那些自爆机器人，它们会冲过来同归于尽！' },
      { speaker: '开拓者', text: '突破防线，找到史瓦罗！' },
    ],
  },
  'stage_1_4': {
    id: 'stage_1_4',
    title: '1-4：永冬岭祭坛',
    lines: [
      { speaker: '可可利亚', text: '你们这些外来者... 不懂贝洛伯格的苦难！' },
      { speaker: '开拓者', text: '我们只是想帮助这里的人们。' },
      { speaker: '可可利亚', text: '帮助？那就用你们的生命来证明吧！' },
      { speaker: '三月七', text: '她身上... 有星核的气息！' },
      { speaker: '丹恒', text: '全力应战，不要保留！' },
    ],
  },
  'stage_1_5': {
    id: 'stage_1_5',
    title: '1-5：章节决战',
    lines: [
      { speaker: '可可利亚', text: '星核的力量... 你们无法想象！' },
      { speaker: '开拓者', text: '这股力量在吞噬你！快醒醒！' },
      { speaker: '可可利亚', text: '为了贝洛伯格... 我愿意付出一切！' },
      { speaker: '娜塔莎', text: '她的生命体征在急速下降... 必须阻止她！' },
    ],
  },
  'stage_2_1': {
    id: 'stage_2_1',
    title: '2-1：永冬岭深处',
    lines: [
      { speaker: '丹恒', text: '这里的寒气... 比外面更重了。' },
      { speaker: '三月七', text: '看！那些冰柱在发光！' },
      { speaker: '开拓者', text: '小心脚下，冰面很滑。' },
    ],
  },
  'stage_2_2': {
    id: 'stage_2_2',
    title: '2-2：机械聚落核心',
    lines: [
      { speaker: '史瓦罗', text: '你们... 再次闯入我的领地。' },
      { speaker: '开拓者', text: '史瓦罗，我们需要谈谈。' },
      { speaker: '史瓦罗', text: '谈判协议... 已过期。启动歼灭模式。' },
    ],
  },
  'stage_2_3': {
    id: 'stage_2_3',
    title: '2-3：星穹列车',
    lines: [
      { speaker: '姬子', text: '欢迎回来，开拓者。看来你们经历了不少。' },
      { speaker: '瓦尔特', text: '星核的波动... 越来越强烈了。' },
      { speaker: '希儿', text: '下次... 带上我一起吧。' },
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
  const [showChapter, setShowChapter] = useState(true);
  const [chapterOpacity, setChapterOpacity] = useState(1);

  const script = STORY_SCRIPTS[scriptId];
  const line = script?.lines[currentLine];

  // 章节标题动画：2秒后开始淡出
  useEffect(() => {
    const fadeTimer = setTimeout(() => {
      setChapterOpacity(0);
    }, 2000);

    const hideTimer = setTimeout(() => {
      setShowChapter(false);
    }, 2800);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  // 打字机效果
  useEffect(() => {
    if (!line || showChapter) return;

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
  }, [line, showChapter]);

  const handleClick = () => {
    AudioManager.playSfx('ui_click');
    if (showChapter) {
      // 跳过章节动画
      setShowChapter(false);
      return;
    }
    if (isTyping) {
      setDisplayText(line?.text ?? '');
      setIsTyping(false);
    } else {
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

  // 角色剪影颜色映射
  const getSpeakerColor = (speaker: string) => {
    const colors: Record<string, string> = {
      '开拓者': '#C9A66B',
      '丹恒': '#48B8B0',
      '三月七': '#7DD3FC',
      '娜塔莎': '#F59E0B',
      '姬子': '#EF4444',
      '瓦尔特': '#818CF8',
      '希儿': '#A855F7',
      '史瓦罗': '#94A3B8',
      '可可利亚': '#38BDF8',
      '银鬃尉官': '#94A3B8',
      '???': '#64748B',
    };
    return colors[speaker] ?? '#64748B';
  };

  return (
    <div className="absolute inset-0 z-50 flex flex-col items-center justify-center" onClick={handleClick}>
      {/* 章节标题动画 - 背景模糊 */}
      {showChapter && (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 backdrop-blur-sm z-10 transition-opacity duration-800"
          style={{ opacity: chapterOpacity }}
        >
          <div className="text-4xl sm:text-5xl font-extrabold text-[#F2D18B] tracking-widest animate-pulse">
            CHAPTER
          </div>
          <div className="text-xl sm:text-2xl font-bold text-[#48B8B0] mt-2 tracking-wider">
            {script.title.split('：')[0]}
          </div>
          <div className="text-sm text-slate-400 mt-4 animate-pulse">
            WAVE 1
          </div>
        </div>
      )}

      {/* 对话区域 - 背景模糊 */}
      {!showChapter && (
        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex items-end justify-center p-4">
          <div className="w-full max-w-2xl bg-[#1b2029] border-2 border-[#C9A66B] rounded-lg p-4 mb-4">
            {/* 标题 */}
            <div className="text-[10px] text-[#48B8B0] mb-1">{script.title}</div>

            {/* 说话者 + 剪影 */}
            <div className="flex items-center gap-3 mb-2">
              {/* 角色剪影 Placeholder */}
              <div
                className="w-12 h-12 rounded-full border-2 flex items-center justify-center text-lg font-bold"
                style={{
                  borderColor: getSpeakerColor(line.speaker),
                  backgroundColor: `${getSpeakerColor(line.speaker)}20`,
                  color: getSpeakerColor(line.speaker),
                }}
              >
                {line.speaker[0]}
              </div>
              <div className="text-sm font-bold" style={{ color: getSpeakerColor(line.speaker) }}>
                {line.speaker}
              </div>
            </div>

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
      )}
    </div>
  );
}

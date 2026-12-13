import { useState, useEffect, useCallback } from 'react';
import { AudioManager } from '../game/AudioManager';

export interface DialogueLine {
  speaker: string;
  text: string;
  avatar?: string;
  expression?: 'normal' | 'happy' | 'serious' | 'surprised';
}

export interface StoryScript {
  id: string;
  title: string;
  subtitle: string;
  lines: DialogueLine[];
}

// 剧情脚本库 - 每个关卡都有
export const STORY_SCRIPTS: Record<string, StoryScript> = {
  'stage_1_1': {
    id: 'stage_1_1',
    title: '1-1 寒潮雪原',
    subtitle: '序幕：雪原入口',
    lines: [
      { speaker: '???', text: '雅利洛-VI 的冬天，比往年更加寒冷了。' },
      { speaker: '开拓者', text: '这就是... 星穹列车降落的地方？' },
      { speaker: '丹恒', text: '小心，前面有裂界生物活动的痕迹。' },
      { speaker: '三月七', text: '哇！好大的雪！我们来打雪仗吧！', expression: 'happy' },
      { speaker: '娜塔莎', text: '别闹了，先找到避难所再说。', expression: 'serious' },
      { speaker: '丹恒', text: '这些裂界生物... 是被寒潮吸引来的。准备战斗！' },
    ],
  },
  'stage_1_2': {
    id: 'stage_1_2',
    title: '1-2 银鬃封锁线',
    subtitle: '序幕：铁卫前哨',
    lines: [
      { speaker: '银鬃尉官', text: '站住！这里是银鬃铁卫的封锁线！' },
      { speaker: '开拓者', text: '我们只是路过，没有恶意。' },
      { speaker: '银鬃尉官', text: '外来者一律扣押！准备战斗！', expression: 'serious' },
      { speaker: '三月七', text: '看来和平解决是不可能了...', expression: 'surprised' },
    ],
  },
  'stage_1_3': {
    id: 'stage_1_3',
    title: '1-3 大矿区与机械聚落',
    subtitle: '序幕：矿区入口',
    lines: [
      { speaker: '三月七', text: '哇！这里的风雪更大了……看，前面就是大矿区了吧！丹恒，你听到奇怪的机器运转声了吗？', expression: 'surprised' },
      { speaker: '丹恒', text: '这些机械造物... 是史瓦罗的手下。', expression: 'serious' },
      { speaker: '娜塔莎', text: '小心那些自爆机器人，它们会冲过来同归于尽！' },
      { speaker: '开拓者', text: '突破防线，找到史瓦罗！' },
    ],
  },
  'stage_1_4': {
    id: 'stage_1_4',
    title: '1-4 永冬岭祭坛',
    subtitle: '序幕：祭坛之巅',
    lines: [
      { speaker: '可可利亚', text: '你们这些外来者... 不懂贝洛伯格的苦难！', expression: 'serious' },
      { speaker: '开拓者', text: '我们只是想帮助这里的人们。' },
      { speaker: '可可利亚', text: '帮助？那就用你们的生命来证明吧！' },
      { speaker: '三月七', text: '她身上... 有星核的气息！', expression: 'surprised' },
      { speaker: '丹恒', text: '全力应战，不要保留！', expression: 'serious' },
    ],
  },
  'stage_1_5': {
    id: 'stage_1_5',
    title: '1-5 星核决战',
    subtitle: '终幕：星核觉醒',
    lines: [
      { speaker: '可可利亚', text: '星核的力量... 你们无法想象！', expression: 'serious' },
      { speaker: '开拓者', text: '这股力量在吞噬你！快醒醒！' },
      { speaker: '可可利亚', text: '为了贝洛伯格... 我愿意付出一切！' },
      { speaker: '娜塔莎', text: '她的生命体征在急速下降... 必须阻止她！', expression: 'serious' },
    ],
  },
  'stage_2_1': {
    id: 'stage_2_1',
    title: '2-1 永冬岭深处',
    subtitle: '序幕：极寒试炼',
    lines: [
      { speaker: '丹恒', text: '这里的寒气... 比外面更重了。', expression: 'serious' },
      { speaker: '三月七', text: '看！那些冰柱在发光！', expression: 'surprised' },
      { speaker: '开拓者', text: '小心脚下，冰面很滑。' },
    ],
  },
  'stage_2_2': {
    id: 'stage_2_2',
    title: '2-2 机械聚落核心',
    subtitle: '序幕：核心防线',
    lines: [
      { speaker: '史瓦罗', text: '你们... 再次闯入我的领地。', expression: 'serious' },
      { speaker: '开拓者', text: '史瓦罗，我们需要谈谈。' },
      { speaker: '史瓦罗', text: '谈判协议... 已过期。启动歼灭模式。' },
    ],
  },
  'stage_2_3': {
    id: 'stage_2_3',
    title: '2-3 星穹列车',
    subtitle: '序幕：列车会议',
    lines: [
      { speaker: '姬子', text: '欢迎回来，开拓者。看来你们经历了不少。', expression: 'happy' },
      { speaker: '瓦尔特', text: '星核的波动... 越来越强烈了。', expression: 'serious' },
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
  const [autoPlay, setAutoPlay] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const [hideUI, setHideUI] = useState(false);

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

  // 自动播放
  useEffect(() => {
    if (!autoPlay || isTyping || showChapter || !line) return;

    const timer = setTimeout(() => {
      handleNext();
    }, 1800);

    return () => clearTimeout(timer);
  }, [autoPlay, isTyping, showChapter, line]);

  const handleNext = useCallback(() => {
    // 如果对话已完成，不响应
    if (currentLine < 0) return;

    AudioManager.playSfx('ui_click');
    if (isTyping) {
      setDisplayText(line?.text ?? '');
      setIsTyping(false);
    } else {
      if (currentLine < (script?.lines.length ?? 0) - 1) {
        setCurrentLine(currentLine + 1);
      } else {
        // 对话完成，先设置状态再回调
        setCurrentLine(-1); // 标记为已完成
        onComplete();
      }
    }
  }, [isTyping, line, currentLine, script, onComplete]);

  const handleClick = () => {
    // 如果对话已完成，不响应点击
    if (currentLine < 0) return;

    if (showChapter) {
      setShowChapter(false);
      return;
    }
    if (hideUI) {
      setHideUI(false);
      return;
    }
    handleNext();
  };

  // 键盘支持
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // 如果对话已完成，不响应键盘事件
      if (currentLine < 0) return;

      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyJ') {
        e.preventDefault();
        handleClick();
      }
      if (e.code === 'Escape') {
        onSkip?.();
        onComplete();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleClick, onSkip, onComplete, currentLine]);

  if (!script || !line || currentLine < 0) {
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

  // 获取当前说话角色列表（用于双人站位）
  const getActiveSpeakers = () => {
    if (!script) return [];
    const speakers = new Set<string>();
    for (const l of script.lines) {
      speakers.add(l.speaker);
    }
    return Array.from(speakers).slice(0, 2); // 最多显示2人
  };

  const activeSpeakers = getActiveSpeakers();
  const currentSpeaker = line.speaker;

  return (
    <div className="absolute inset-0 z-50" onClick={handleClick}>
      {/* 章节标题动画 - 背景模糊 */}
      {showChapter && (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 backdrop-blur-sm z-20 transition-opacity duration-800"
          style={{ opacity: chapterOpacity }}
        >
          <div className="text-4xl sm:text-5xl font-extrabold text-[#F2D18B] tracking-widest animate-pulse">
            CHAPTER
          </div>
          <div className="text-xl sm:text-2xl font-bold text-[#48B8B0] mt-2 tracking-wider">
            {script.title}
          </div>
          <div className="text-sm text-slate-400 mt-4 animate-pulse">
            {script.subtitle}
          </div>
        </div>
      )}

      {/* 对话区域 */}
      {!showChapter && (
        <>
          {/* 背景暗化 */}
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />

          {/* 角色立绘层（双人站位） */}
          <div className="absolute inset-0 flex items-end justify-center pointer-events-none">
            {activeSpeakers.map((speaker, idx) => {
              const isActive = speaker === currentSpeaker;
              const position = idx === 0 ? 'left-1/4' : 'right-1/4';
              return (
                <div
                  key={speaker}
                  className={`absolute bottom-32 ${position} transform -translate-x-1/2 transition-all duration-300 ${
                    isActive ? 'scale-105 brightness-100 z-10' : 'scale-95 brightness-50 z-0'
                  }`}
                >
                  {/* 角色剪影 Placeholder */}
                  <div
                    className="w-24 h-32 rounded-t-full border-4 flex items-center justify-center text-3xl font-bold"
                    style={{
                      borderColor: getSpeakerColor(speaker),
                      backgroundColor: `${getSpeakerColor(speaker)}30`,
                      color: getSpeakerColor(speaker),
                    }}
                  >
                    {speaker[0]}
                  </div>
                  <div className="text-center text-xs font-bold mt-1" style={{ color: getSpeakerColor(speaker) }}>
                    {speaker}
                  </div>
                </div>
              );
            })}
          </div>

          {/* 顶部信息栏 */}
          {!hideUI && (
            <div className="absolute top-0 left-0 right-0 flex items-start justify-between p-3 z-30">
              {/* 左上角关卡信息 */}
              <div className="bg-gradient-to-r from-[#1b2029] to-transparent px-3 py-1.5 rounded">
                <div className="text-sm font-bold text-[#F2D18B]">{script.title}</div>
                <div className="text-[10px] text-[#48B8B0]">{script.subtitle}</div>
              </div>

              {/* 右上角功能按钮 */}
              <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => {
                    // 跳过对话阶段：直接关闭对话，进入战斗
                    setCurrentLine(-1);
                    onComplete();
                  }}
                  className="px-3 py-1.5 bg-[#1b2029] border border-[#C9A66B] text-[#F2D18B] text-xs rounded min-h-[36px]"
                >
                  跳过
                </button>
                <button
                  type="button"
                  onClick={() => setAutoPlay(!autoPlay)}
                  className={`px-3 py-1.5 border text-xs rounded min-h-[36px] ${
                    autoPlay
                      ? 'bg-[#C9A66B] border-[#F2D18B] text-black'
                      : 'bg-[#1b2029] border-[#C9A66B] text-[#F2D18B]'
                  }`}
                >
                  自动
                </button>
                <button
                  type="button"
                  onClick={() => setShowLog(!showLog)}
                  className="px-3 py-1.5 bg-[#1b2029] border border-[#C9A66B] text-[#F2D18B] text-xs rounded min-h-[36px]"
                >
                  日志
                </button>
                <button
                  type="button"
                  onClick={() => setHideUI(true)}
                  className="px-3 py-1.5 bg-[#1b2029] border border-[#C9A66B] text-[#F2D18B] text-xs rounded min-h-[36px]"
                >
                  隐藏
                </button>
              </div>
            </div>
          )}

          {/* 底部对话框 */}
          {!hideUI && (
            <div className="absolute bottom-0 left-0 right-0 flex justify-center p-4 z-30">
              <div className="w-full max-w-3xl bg-[#2B303A]/90 border-2 border-[#C9A66B] rounded-lg p-4 relative">
                {/* 角色名牌 */}
                <div
                  className="absolute -top-3 left-4 px-4 py-1 bg-[#2A7B76] border-2 border-[#C9A66B] rounded text-sm font-bold"
                  style={{ color: getSpeakerColor(currentSpeaker) }}
                >
                  {currentSpeaker}
                </div>

                {/* 台词文本 */}
                <div className="text-sm text-white min-h-[3.5rem] leading-relaxed pt-2">
                  {displayText}
                  {isTyping && <span className="animate-pulse">▌</span>}
                </div>

                {/* 继续指示器 */}
                {!isTyping && (
                  <div className="absolute bottom-2 right-3 flex items-center gap-1 text-[#F2D18B] text-xs animate-pulse">
                    <span>点击继续</span>
                    <span>▼</span>
                  </div>
                )}

                {/* 进度 */}
                <div className="absolute bottom-2 left-3 text-[10px] text-slate-500">
                  {currentLine + 1} / {script.lines.length}
                </div>
              </div>
            </div>
          )}

          {/* 日志弹窗 */}
          {showLog && (
            <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/70 p-4" onClick={(e) => e.stopPropagation()}>
              <div className="bg-[#1b2029] border-2 border-[#C9A66B] rounded-lg p-4 max-w-md w-full max-h-[60vh] overflow-y-auto">
                <div className="flex justify-between items-center mb-3">
                  <h3 className="text-sm font-bold text-[#F2D18B]">对话日志</h3>
                  <button
                    type="button"
                    onClick={() => setShowLog(false)}
                    className="text-slate-400 text-lg"
                  >
                    ×
                  </button>
                </div>
                <div className="space-y-2">
                  {script.lines.slice(0, currentLine + 1).map((l, idx) => (
                    <div key={idx} className="text-xs p-2 bg-[#1f242e] rounded">
                      <span className="font-bold" style={{ color: getSpeakerColor(l.speaker) }}>
                        {l.speaker}:
                      </span>
                      <span className="text-slate-300 ml-1">{l.text}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

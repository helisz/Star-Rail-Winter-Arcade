import { useEffect, useState } from 'react';
import type { CharacterId } from '../game/types';

/**
 * 终结技全屏立绘（右侧 60%，锚定右下角）。
 *
 * 素材是三张 16:9 的原画，已把品红背景抠成透明、取右侧部分保留完整人物
 * 与底部「终结技 + 技能名」字幕。品红透明区是刻意留的窗口——游戏世界从
 * 那里透出来，镜头同期推近到左侧的角色身上。
 *
 * 进出各 0.2s（用户指定「动画速度快」），停留 1.2s。用 CSS transform
 * 走 translateY，起止都贴屏幕底部之外的完全滑出位置，避免露出边缘。
 */

const ULT_ART: Record<string, string> = {
  trailblazer: 'sprites/ult/trailblazer.png',
  danheng: 'sprites/ult/danheng.png',
  march7: 'sprites/ult/march7.png',
};

const ENTER_MS = 200;
const HOLD_MS = 1200;
const EXIT_MS = 200;

type Phase = 'enter' | 'hold' | 'exit';

interface UltimateArtProps {
  characterId: CharacterId | string;
  /** 每次施放递增，用于强制重挂载重播动画 */
  seq: number;
}

export function UltimateArt({ characterId, seq }: UltimateArtProps) {
  const [phase, setPhase] = useState<Phase>('enter');

  useEffect(() => {
    setPhase('enter');
    const t1 = window.setTimeout(() => setPhase('hold'), ENTER_MS);
    const t2 = window.setTimeout(() => setPhase('exit'), ENTER_MS + HOLD_MS);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [seq]);

  const src = `${import.meta.env.BASE_URL || './'}${ULT_ART[characterId] ?? ULT_ART.trailblazer}`;

  // 进入/停留都在 0，退出时 100% 滑回底部之外
  const translateY = phase === 'exit' ? '100%' : '0%';
  const duration = phase === 'enter' ? ENTER_MS : phase === 'exit' ? EXIT_MS : 0;
  const easing = phase === 'enter' ? 'cubic-bezier(0.16, 1, 0.3, 1)' : 'cubic-bezier(0.7, 0, 0.84, 0)';

  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{ zIndex: 32 }}
      aria-hidden
    >
      <div
        style={{
          position: 'absolute',
          right: 0,
          bottom: 0,
          width: '60%',
          // 锚点固定在右下角：图的右边和底边永远贴住屏幕边
          transformOrigin: 'right bottom',
          transform: `translateY(${translateY})`,
          transition: duration > 0 ? `transform ${duration}ms ${easing}` : 'none',
          willChange: 'transform',
        }}
      >
        <img
          src={src}
          alt=""
          draggable={false}
          style={{
            display: 'block',
            width: '100%',
            height: 'auto',
            // 等比完整显示，不裁切不变形
            objectFit: 'contain',
            objectPosition: 'right bottom',
            imageRendering: 'auto',
          }}
        />
      </div>
    </div>
  );
}

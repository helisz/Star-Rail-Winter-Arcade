import { useEffect, useState } from 'react';
import type { CharacterId } from '../game/types';

/**
 * 终结技全屏立绘。
 *
 * 三张原画各含大片纯品红背景，切图时已抠成透明。整张图铺满 100% 舞台，
 * 那片透明不是「抠图残留」而是留给游戏画面的窗口——镜头同期推近，让正在
 * 操作的角色正好落进透明区透出来，与右侧特写拼成一张完整的图。
 *
 * 进出各 0.2s（用户指定「动画速度快」），停留 1.2s。位移用 translateY
 * 从屏幕底部外沿滑入，起止都完全在可见区之外，避免露出边缘。
 */

// 用 Partial<Record<CharacterId, string>> 约束：键名写错会直接编译报错，
// 而不是运行时静默回退成开拓者的图
const ULT_ART: Partial<Record<CharacterId, string>> = {
  trailblazer: 'sprites/ult/trailblazer.png',
  danheng: 'sprites/ult/danheng.png',
  // 角色 ID 在 CharacterId 里是 march7th，早先这里写成 march7 查不到，
  // 会走 ?? 回退成开拓者的图（按 3 放三月七大招却显示开拓者立绘的根因）
  march7th: 'sprites/ult/march7.png',
};

const ENTER_MS = 200;
const HOLD_MS = 1200;
const EXIT_MS = 200;

type Phase = 'enter' | 'hold' | 'exit';

interface UltimateArtProps {
  characterId: CharacterId;
  /** 每次施放递增，用于强制重播进场动画 */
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
  const easing =
    phase === 'enter' ? 'cubic-bezier(0.16, 1, 0.3, 1)' : 'cubic-bezier(0.7, 0, 0.84, 0)';

  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{ zIndex: 32 }}
      aria-hidden
    >
      <img
        src={src}
        alt=""
        draggable={false}
        style={{
          position: 'absolute',
          inset: 0,
          // 整张图铺满全屏：品红已抠掉，透明区就是游戏画面的窗口
          width: '100%',
          height: '100%',
          objectFit: 'fill',
          objectPosition: 'center',
          display: 'block',
          transform: `translateY(${translateY})`,
          transition: duration > 0 ? `transform ${duration}ms ${easing}` : 'none',
          willChange: 'transform',
          imageRendering: 'auto',
        }}
      />
    </div>
  );
}

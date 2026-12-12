import { useEffect } from 'react';
import { useGameUIStore } from '../store/useGameUIStore';

const BOOT_STEPS = [
  '初始化 360p 像素渲染管线...',
  '加载雅利洛-VI 雪原三段场景...',
  '装配 3 人小队 2.5D 动作模组...',
  '预热 PixelFX 对象池与音频引擎...',
];

export function BootScreen() {
  const bootProgress = useGameUIStore((s) => s.bootProgress);
  const setBootProgress = useGameUIStore((s) => s.setBootProgress);
  const setScreen = useGameUIStore((s) => s.setScreen);

  useEffect(() => {
    let progress = 0;
    const timer = window.setInterval(() => {
      progress += 20;
      setBootProgress(progress);
      if (progress >= 100) {
        window.clearInterval(timer);
        window.setTimeout(() => {
          setScreen('TITLE');
        }, 180);
      }
    }, 90);

    return () => window.clearInterval(timer);
  }, [setBootProgress, setScreen]);

  const stepIndex = Math.min(
    BOOT_STEPS.length - 1,
    Math.floor((bootProgress / 100) * BOOT_STEPS.length)
  );

  return (
    <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#161920] safe-x">
      <div className="pixel-panel-gold w-full max-w-md p-6 text-center">
        <div className="text-xs tracking-[0.25em] text-[#48B8B0] mb-1">
          ASTRAL EXPRESS // JARILO-VI
        </div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-wider text-[#F2D18B] mb-4">
          星穹战纪：寒潮破阵
        </h1>
        <div className="w-full h-4 bg-[#14171e] border-2 border-[#2A7B76] p-0.5 mb-2">
          <div
            className="h-full bg-gradient-to-r from-[#2A7B76] via-[#48B8B0] to-[#C9A66B] transition-all duration-100"
            style={{ width: `${bootProgress}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-xs text-slate-300">
          <span>{BOOT_STEPS[stepIndex]}</span>
          <span className="text-[#C9A66B] font-bold">{bootProgress}%</span>
        </div>
      </div>
    </div>
  );
}

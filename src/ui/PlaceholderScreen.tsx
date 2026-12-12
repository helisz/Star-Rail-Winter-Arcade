import { AudioManager } from '../game/AudioManager';
import { useGameUIStore } from '../store/useGameUIStore';

export function PlaceholderScreen({ kind }: { kind: 'ARMORY' | 'GACHA' }) {
  const setScreen = useGameUIStore((s) => s.setScreen);

  const title = kind === 'ARMORY' ? '武器库与遗器整备' : '星琼光锥跃迁';
  const subtitle =
    kind === 'ARMORY'
      ? 'Phase 3 将开放光锥 Spine 插槽换皮与 6 部位散件遗器强化分解系统。'
      : 'Phase 3 将开放 160 星琼/抽、10 抽保底 4★ 与 50 抽保底 5★ 跃迁系统。';

  return (
    <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#181d26] safe-x">
      <div className="pixel-panel-gold max-w-md w-full p-6 text-center">
        <div className="text-xs tracking-[0.25em] text-[#48B8B0] mb-1">
          {kind === 'ARMORY' ? 'ARMORY // COMING IN PHASE 3' : 'WARP // COMING IN PHASE 3'}
        </div>
        <h2 className="text-xl font-bold text-[#F2D18B] mb-3">{title}</h2>
        <p className="text-xs text-slate-300 leading-relaxed mb-6">{subtitle}</p>
        <button
          type="button"
          onClick={() => {
            AudioManager.playSfx('ui_click');
            setScreen('TITLE');
          }}
          className="pixel-btn-jade px-6 py-2 text-sm font-bold text-white cursor-pointer"
        >
          返回主界面
        </button>
      </div>
    </div>
  );
}

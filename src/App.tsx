import { useEffect, useRef, useState } from 'react';
import { GameEngine } from './game/GameEngine';
import { useGameUIStore } from './store/useGameUIStore';
import { BattleHUD } from './ui/BattleHUD';
import { BootScreen } from './ui/BootScreen';
import { ModalOverlay } from './ui/ModalOverlay';
import { ArmoryScreen } from './ui/ArmoryScreen';
import { GachaScreen } from './ui/GachaScreen';
import { CharacterGrowthScreen } from './ui/CharacterGrowthScreen';
import { AchievementScreen } from './ui/AchievementScreen';
import { GalleryScreen } from './ui/GalleryScreen';
import { DialogueBox } from './ui/DialogueBox';
import { StageMapScreen } from './ui/StageMapScreen';
import { TitleScreen } from './ui/TitleScreen';
import { TouchControls } from './ui/TouchControls';
import { DesktopSkillBar, buildDefaultSkillSlots } from './ui/DesktopSkillBar';
import { DevPanel } from './ui/DevPanel';
import { FullscreenButton } from './ui/FullscreenButton';

const STAGE_BASE_HEIGHT = 360; // 与 BASE_HEIGHT 一致
const MIN_STAGE_ASPECT = 4 / 3; // 最窄不小于 4:3（480x360）
const MAX_STAGE_ASPECT = 21 / 9; // 最宽不超过 21:9（840x360）

interface StageMetrics {
  stageW: number;
  stageH: number;
  scale: number;
  isPortrait: boolean;
}

function computeStageMetrics(): StageMetrics {
  // visualViewport 在 iOS 上才是真实可视区（innerHeight 会含/不含工具栏不一致）
  const vv = window.visualViewport;
  const availW = Math.round(vv?.width ?? window.innerWidth) || 960;
  const availH = Math.round(vv?.height ?? window.innerHeight) || 540;
  const isPortrait = availH > availW;

  // 适配 4:3 ~ 21:9（含 16:9 与超宽全面屏）；宽于 21:9 或窄于 4:3 锁定边界并留纯黑黑边
  const rawAspect = availW / Math.max(1, availH);
  const clampedAspect = Math.max(MIN_STAGE_ASPECT, Math.min(MAX_STAGE_ASPECT, rawAspect));
  const stageH = STAGE_BASE_HEIGHT;
  const stageW = Math.round(stageH * clampedAspect);
  const scale = Math.min(availW / stageW, availH / stageH);

  return { stageW, stageH, scale, isPortrait };
}

export function App() {
  const screen = useGameUIStore((s) => s.screen);
  const setPortraitBlocked = useGameUIStore((s) => s.setPortraitBlocked);
  const isDevEnabled = useGameUIStore((s) => s.isDevEnabled);
  const initSave = useGameUIStore((s) => s.initSave);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const [engine, setEngine] = useState<GameEngine | null>(null);
  const [metrics, setMetrics] = useState<StageMetrics>(() => computeStageMetrics());
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [skill2Cooldown, setSkill2Cooldown] = useState(0);
  const [skill2CooldownMax, setSkill2CooldownMax] = useState(3.2);

  // 触屏检测：只在桌面（非触屏）渲染正方形技能栏
  useEffect(() => {
    const check = () => {
      const coarse =
        window.matchMedia('(pointer: coarse)').matches ||
        'ontouchstart' in window ||
        navigator.maxTouchPoints > 0;
      setIsTouchDevice(coarse);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  // 轮询 skill2 冷却（引擎暴露的 dev 探针）；无探针时静默跳过
  useEffect(() => {
    if (screen !== 'BATTLE') return;
    const id = setInterval(() => {
      const dbg = (
        window as unknown as {
          __skill2Debug?: () => { cd: number; max: number } | null;
        }
      ).__skill2Debug;
      if (!dbg) return;
      const d = dbg();
      if (!d) return;
      setSkill2Cooldown(d.cd);
      setSkill2CooldownMax(d.max);
    }, 80);
    return () => clearInterval(id);
  }, [screen]);

  // 初始化存档（不阻塞渲染）
  useEffect(() => {
    const timer = setTimeout(() => {
      initSave().catch((err) => {
        console.error('[App] Failed to init save:', err);
      });
    }, 100);
    return () => clearTimeout(timer);
  }, [initSave]);

  useEffect(() => {
    const update = () => {
      const next = computeStageMetrics();
      setMetrics(next);
      setPortraitBlocked(next.isPortrait);
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    // iOS 收起/展开工具栏只触发 visualViewport resize，不触发 window resize
    window.visualViewport?.addEventListener('resize', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      window.visualViewport?.removeEventListener('resize', update);
    };
  }, [setPortraitBlocked]);

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const instance = new GameEngine();
    setEngine(instance);
    void instance.mount(host, metrics.stageW, metrics.stageH);

    return () => {
      instance.destroy();
      setEngine(null);
    };
    // 仅在组件挂载时初始化一次 PixiJS 引擎，尺寸变更由下方 effect 同步
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!engine) return;
    engine.setStageSize(metrics.stageW, metrics.stageH);
  }, [engine, metrics.stageW, metrics.stageH]);

  return (
    <div
      id="viewport"
      className="relative w-full h-full bg-[#000000] flex items-center justify-center overflow-hidden select-none"
    >
      {/* 唯一游戏主舞台容器：基准高度 540px，宽高比限制 1.5~2.2，全局等比缩放 */}
      <div
        id="game-stage"
        data-stage-width={metrics.stageW}
        data-stage-height={metrics.stageH}
        data-stage-scale={metrics.scale.toFixed(4)}
        style={{
          width: `${metrics.stageW}px`,
          height: `${metrics.stageH}px`,
          transform: `scale(${metrics.scale})`,
          transformOrigin: 'center center',
        }}
        className="relative shrink-0 overflow-hidden bg-[#161920]"
      >
        {/* 底层 PixiJS 2.5D 像素画布 */}
        <div ref={canvasHostRef} className="absolute inset-0 z-10 w-full h-full" />

        {/* React + Zustand 覆盖层 UI 状态机（全部严格位于 #game-stage 内） */}
        {screen === 'BOOT' && <BootScreen />}
        {screen === 'TITLE' && <TitleScreen />}
        {screen === 'STAGE_MAP' && <StageMapScreen />}
        {screen === 'ARMORY' && <ArmoryScreen />}
        {screen === 'GACHA' && <GachaScreen />}
        {screen === 'GROWTH' && <CharacterGrowthScreen />}
        {screen === 'ACHIEVEMENT' && <AchievementScreen onClose={() => useGameUIStore.getState().setScreen('TITLE')} />}
        {screen === 'GALLERY' && <GalleryScreen onClose={() => useGameUIStore.getState().setScreen('TITLE')} />}
        {screen === 'BATTLE' && (
          <>
            <BattleHUD />
            <TouchControls
              inputManager={engine?.inputManager ?? null}
              skill2Cooldown={skill2Cooldown}
              skill2CooldownMax={skill2CooldownMax}
            />
            {/* 桌面端（非触屏）技能栏：正方形横排 + 右下角粗体按键提示 */}
            {!isTouchDevice && (
              <DesktopSkillBar
                skills={buildDefaultSkillSlots()}
                inputManager={engine?.inputManager ?? null}
                skill2Cooldown={isTouchDevice ? 0 : skill2Cooldown}
                skill2CooldownMax={skill2CooldownMax}
              />
            )}
            {/* 剧情对话（战斗背景模糊） */}
            {useGameUIStore.getState().showDialogue && useGameUIStore.getState().dialogueScript && (
              <DialogueBox
                scriptId={useGameUIStore.getState().dialogueScript!}
                onComplete={() => useGameUIStore.getState().setDialogueComplete()}
                onSkip={() => useGameUIStore.getState().setDialogueComplete()}
              />
            )}
          </>
        )}

        {/* 叠加弹窗（打开时自动冻结 PixiJS 引擎） */}
        <ModalOverlay />

        {/* DEV 调试面板 */}
        {isDevEnabled && <DevPanel />}
      </div>

      {/* 强制横屏拦截遮罩（竖屏时显示并自动冻结主循环与输入） */}
      {metrics.isPortrait && (
        <div
          id="portrait-blocker"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#000000] text-center px-8"
        >
          <div className="pixel-panel-gold p-6 max-w-xs w-full">
            <div className="text-4xl mb-3 text-[#F2D18B]">⟳</div>
            <div className="text-xs tracking-[0.25em] text-[#48B8B0] mb-1">
              LANDSCAPE REQUIRED
            </div>
            <h2 className="text-lg font-bold text-[#F2D18B] mb-2">
              请旋转设备至横屏进行游戏
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              《星穹战纪：寒潮破阵》为街机横版动作体验，旋转至横屏后将自动恢复战斗。
            </p>
          </div>
        </div>
      )}

      {/* 全屏按钮（屏幕正中央，进入全屏后消失） */}
      <FullscreenButton />
    </div>
  );
}

export default App;

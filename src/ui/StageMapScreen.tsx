import { useEffect, useRef, useState } from 'react';
import { AudioManager } from '../game/AudioManager';
import {
  ALL_BATTLE_ITEM_IDS,
  ALL_CHARACTER_IDS,
  BATTLE_ITEMS,
  CHARACTERS,
  STAGES,
} from '../game/constants';
import type { BattleItemId, CharacterId } from '../game/types';
import { useGameUIStore } from '../store/useGameUIStore';

const CHAPTERS = [
  {
    id: 'chapter1',
    title: '第一章 · 雅利洛-VI',
    subtitle: '于枯索的冬夜里',
    unlocked: true,
    stages: STAGES.filter((s) => s.id.startsWith('1-')),
  },
  {
    id: 'chapter2',
    title: '第二章 · 仙舟罗浮',
    subtitle: '敬请期待',
    unlocked: false,
    stages: STAGES.filter((s) => s.id.startsWith('2-')),
  },
  {
    id: 'chapter3',
    title: '第三章 · 匹诺康尼',
    subtitle: '敬请期待',
    unlocked: false,
    stages: [] as typeof STAGES,
  },
];

const SELECTABLE_OPTIONAL: Set<CharacterId> = new Set(['danheng', 'march7th']);

const MAP_CANVAS_W = 860;
const MAP_CANVAS_H = 520;

interface DropInfo {
  label: string;
  rarity: 'gold' | 'purple' | 'blue';
  iconFile: string;
}

// 1-1 ~ 1-5 节点坐标：1-4 与 1-5 互换，新的顶峰 1-5 挂红色骷髅头 boss_skull.png
const NODE_POSITIONS: Record<
  string,
  { x: number; y: number; bossName?: string; isFinalSkull?: boolean; drops: DropInfo[] }
> = {
  '1-1': {
    x: 315,
    y: 424,
    bossName: '巨型霜晶造物',
    drops: [
      { label: '3★光锥', rarity: 'blue', iconFile: 'light_cone.png' },
      { label: '位面球', rarity: 'blue', iconFile: 'planar_sphere.png' },
      { label: '连结绳', rarity: 'blue', iconFile: 'link_rope.png' },
      { label: '星琼×160', rarity: 'gold', iconFile: 'stellar_jade.png' },
    ],
  },
  '1-2': {
    x: 320,
    y: 288,
    bossName: '银鬃尉官',
    drops: [
      { label: '4★光锥', rarity: 'purple', iconFile: 'light_cone.png' },
      { label: '位面球', rarity: 'purple', iconFile: 'planar_sphere.png' },
      { label: '连结绳', rarity: 'blue', iconFile: 'link_rope.png' },
      { label: '星琼×240', rarity: 'gold', iconFile: 'stellar_jade.png' },
    ],
  },
  '1-3': {
    x: 498,
    y: 322,
    bossName: '史瓦罗',
    drops: [
      { label: '4★光锥', rarity: 'purple', iconFile: 'light_cone.png' },
      { label: '位面球', rarity: 'purple', iconFile: 'planar_sphere.png' },
      { label: '连结绳', rarity: 'blue', iconFile: 'link_rope.png' },
      { label: '星琼×320', rarity: 'gold', iconFile: 'stellar_jade.png' },
    ],
  },
  '1-4': {
    x: 446,
    y: 222,
    bossName: '虚妄之母·可可利亚',
    drops: [
      { label: '5★光锥', rarity: 'gold', iconFile: 'light_cone.png' },
      { label: '5★位面球', rarity: 'gold', iconFile: 'planar_sphere.png' },
      { label: '连结绳', rarity: 'purple', iconFile: 'link_rope.png' },
      { label: '星琼×600', rarity: 'gold', iconFile: 'stellar_jade.png' },
    ],
  },
  '1-5': {
    x: 528,
    y: 138,
    bossName: '星核可可利亚',
    isFinalSkull: true,
    drops: [
      { label: '5★光锥', rarity: 'gold', iconFile: 'light_cone.png' },
      { label: '5★位面球', rarity: 'gold', iconFile: 'planar_sphere.png' },
      { label: '5★连结绳', rarity: 'gold', iconFile: 'link_rope.png' },
      { label: '星琼×800', rarity: 'gold', iconFile: 'stellar_jade.png' },
    ],
  },
};

const ITEM_ICON_FILE: Record<BattleItemId, string> = {
  heal_spray: 'heal_spray.png',
  thaw_agent: 'thaw_agent.png',
  energy_drink: 'energy_drink.png',
};

export function uiAssetUrl(rel: string): string {
  return `${import.meta.env.BASE_URL || './'}ui/${rel}`;
}

/** 全站共享角色头像组件（统一金边深青灰底，加载切好的透明 PNG） */
export function SharedAvatar({
  id,
  size = 30,
  className = '',
}: {
  id: CharacterId;
  size?: number;
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const cfg = CHARACTERS[id];

  return (
    <div
      className={`relative shrink-0 overflow-hidden border-2 border-[#C9A66B] flex items-center justify-center font-bold text-white ${className}`}
      style={{
        width: size,
        height: size,
        backgroundColor: cfg.hexPrimary,
        boxShadow: 'inset 0 0 0 1px rgba(42,123,118,0.65)',
      }}
    >
      {!imgFailed ? (
        <img
          src={uiAssetUrl(`avatars/${id}.png`)}
          alt={cfg.name}
          draggable={false}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain"
          style={{ imageRendering: 'pixelated' }}
        />
      ) : (
        <span className="text-[11px]" style={{ color: cfg.hexAccent }}>
          {cfg.name.slice(0, 1)}
        </span>
      )}
    </div>
  );
}

export function StageMapScreen() {
  const selectedStageId = useGameUIStore((s) => s.selectedStageId);
  const selectedSquadIds = useGameUIStore((s) => s.selectedSquadIds);
  const loadoutItems = useGameUIStore((s) => s.loadoutItems);
  const selectStage = useGameUIStore((s) => s.selectStage);
  const toggleSquadMember = useGameUIStore((s) => s.toggleSquadMember);
  const adjustLoadoutItem = useGameUIStore((s) => s.adjustLoadoutItem);
  const startBattle = useGameUIStore((s) => s.startBattle);
  const setScreen = useGameUIStore((s) => s.setScreen);
  const saveData = useGameUIStore((s) => s.saveData);
  const isDevEnabled = useGameUIStore((s) => s.isDevEnabled);

  const [showSquadPicker, setShowSquadPicker] = useState(false);
  const [showItemPicker, setShowItemPicker] = useState(false);

  const mapViewportRef = useRef<HTMLDivElement | null>(null);
  const [pan, setPan] = useState({ x: -110, y: -90 });
  const dragRef = useRef({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
    moved: false,
  });

  const currency = saveData?.currency ?? { stellarJade: 0, credits: 0 };
  const stage = STAGES.find((s) => s.id === selectedStageId) ?? STAGES[0];
  const currentChapter =
    CHAPTERS.find((c) => c.stages.some((s) => s.id === selectedStageId)) ?? CHAPTERS[0];
  const totalItems = loadoutItems.reduce((sum, slot) => sum + slot.count, 0);
  const stageMeta = NODE_POSITIONS[stage.id] ?? NODE_POSITIONS['1-1'];

  const clampPan = (nx: number, ny: number) => {
    const vpW = mapViewportRef.current?.clientWidth || 640;
    const vpH = mapViewportRef.current?.clientHeight || 360;
    const minX = Math.min(0, vpW - MAP_CANVAS_W);
    const minY = Math.min(0, vpH - MAP_CANVAS_H);
    return {
      x: Math.max(minX, Math.min(0, nx)),
      y: Math.max(minY, Math.min(0, ny)),
    };
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'Escape') {
        AudioManager.playSfx('ui_click');
        if (showSquadPicker || showItemPicker) {
          setShowSquadPicker(false);
          setShowItemPicker(false);
        } else {
          setScreen('TITLE');
        }
      } else if (
        e.code === 'KeyW' ||
        e.code === 'ArrowUp' ||
        e.code === 'KeyS' ||
        e.code === 'ArrowDown'
      ) {
        const list = currentChapter.stages;
        const curIdx = list.findIndex((s) => s.id === selectedStageId);
        if (curIdx === -1) return;
        const delta = e.code === 'KeyW' || e.code === 'ArrowUp' ? 1 : -1;
        const nextIdx = Math.max(0, Math.min(list.length - 1, curIdx + delta));
        const nextStage = list[nextIdx];
        const prevCleared =
          nextIdx === 0 ||
          isDevEnabled ||
          !!saveData?.stages?.find((p) => p.stageId === list[nextIdx - 1].id)?.cleared;
        if (nextStage && prevCleared) {
          AudioManager.playSfx('ui_click');
          selectStage(nextStage.id);
        }
      } else if (e.code === 'KeyJ' || e.code === 'Enter') {
        AudioManager.unlock();
        AudioManager.playSfx('ui_click');
        startBattle(stage.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    currentChapter.stages,
    isDevEnabled,
    saveData?.stages,
    selectStage,
    selectedStageId,
    setScreen,
    showItemPicker,
    showSquadPicker,
    stage.id,
    startBattle,
  ]);

  const getChapterProgress = (chapter: (typeof CHAPTERS)[0]) => {
    const cleared = chapter.stages.filter((s) => {
      const progress = saveData?.stages?.find((p) => p.stageId === s.id);
      return progress?.cleared;
    }).length;
    return { cleared, total: chapter.stages.length };
  };

  const handleMapPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
      moved: false,
    };
  };

  const handleMapPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;
    const stageEl = document.getElementById('game-stage');
    const scaleAttr = stageEl ? parseFloat(stageEl.dataset.stageScale || '1') : 1;
    const invScale = scaleAttr > 0 ? 1 / scaleAttr : 1;

    const dx = (e.clientX - d.startX) * invScale;
    const dy = (e.clientY - d.startY) * invScale;
    if (Math.hypot(dx, dy) > 4) {
      d.moved = true;
    }
    setPan(clampPan(d.origX + dx, d.origY + dy));
  };

  const handleMapPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current.pointerId === e.pointerId) {
      dragRef.current.active = false;
    }
  };

  const orderedNodes = currentChapter.stages.map((st, idx) => ({
    stage: st,
    idx,
    meta: NODE_POSITIONS[st.id] ?? { x: 260 + idx * 80, y: 260, drops: [] },
  }));

  return (
    <div className="absolute inset-0 z-30 overflow-hidden bg-[#182230] select-none">
      {/* ==================== 底层：可鼠标拖动 & 触屏滑动的雅利洛-VI 雪原大地图 ==================== */}
      <div
        ref={mapViewportRef}
        onPointerDown={handleMapPointerDown}
        onPointerMove={handleMapPointerMove}
        onPointerUp={handleMapPointerUp}
        onPointerCancel={handleMapPointerUp}
        className="absolute inset-0 overflow-hidden cursor-grab active:cursor-grabbing touch-none"
      >
        <div
          style={{
            width: MAP_CANVAS_W,
            height: MAP_CANVAS_H,
            transform: `translate3d(${Math.round(pan.x)}px, ${Math.round(pan.y)}px, 0)`,
          }}
          className="relative will-change-transform"
        >
          <img
            src={uiAssetUrl('maps/chapter1_jarilo.png')}
            alt="雅利洛-VI 雪原大地图"
            draggable={false}
            className="absolute inset-0 w-full h-full object-cover pointer-events-none"
          />

          {/* 节点间金色虚线连接 */}
          <svg
            viewBox={`0 0 ${MAP_CANVAS_W} ${MAP_CANVAS_H}`}
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            {orderedNodes.map((item, i) => {
              if (i === 0) return null;
              const prev = orderedNodes[i - 1];
              return (
                <line
                  key={`${prev.stage.id}-${item.stage.id}`}
                  x1={prev.meta.x}
                  y1={prev.meta.y}
                  x2={item.meta.x}
                  y2={item.meta.y}
                  stroke="#F2D18B"
                  strokeWidth="3.5"
                  strokeDasharray="7 6"
                  strokeLinecap="round"
                  opacity="0.92"
                />
              );
            })}
          </svg>

          {/* 1-1 ~ 1-5 节点 */}
          {orderedNodes.map(({ stage: st, idx, meta }) => {
            const isSelected = st.id === selectedStageId;
            const progress = saveData?.stages?.find((p) => p.stageId === st.id);
            const isCleared = progress?.cleared ?? false;
            const isLocked =
              !isDevEnabled &&
              idx > 0 &&
              !saveData?.stages?.find((p) => p.stageId === currentChapter.stages[idx - 1].id)?.cleared;
            const isSkullBoss = !!meta.isFinalSkull;

            return (
              <button
                key={st.id}
                type="button"
                disabled={isLocked}
                onClick={() => {
                  if (dragRef.current.moved || isLocked) return;
                  AudioManager.playSfx('ui_click');
                  selectStage(st.id);
                }}
                style={{
                  left: meta.x,
                  top: meta.y,
                  transform: 'translate(-50%, -50%)',
                }}
                className={`absolute flex flex-col items-center cursor-pointer group ${
                  isLocked ? 'opacity-65 cursor-not-allowed' : ''
                }`}
              >
                {/* 选中鎏金底座光环 */}
                {isSelected && (
                  <div className="absolute -top-2 w-16 h-8 rounded-full border-2 border-[#F2D18B] bg-[#F2D18B]/20 shadow-[0_0_16px_#F2D18B] animate-pulse pointer-events-none" />
                )}

                {/* 节点徽章（接入真实切图：boss_skull.png / check.png / lock.png） */}
                <div className="relative z-10 w-9 h-9 flex items-center justify-center transition-transform group-hover:scale-110">
                  {isSkullBoss ? (
                    <img
                      src={uiAssetUrl('map_nodes/boss_skull.png')}
                      alt="最终 Boss"
                      draggable={false}
                      className="w-9 h-9 object-contain drop-shadow-[0_0_8px_rgba(244,63,94,0.85)]"
                      style={{ imageRendering: 'pixelated' }}
                    />
                  ) : isLocked ? (
                    <img
                      src={uiAssetUrl('map_nodes/lock.png')}
                      alt="未解锁"
                      draggable={false}
                      className="w-6 h-7 object-contain opacity-90"
                      style={{ imageRendering: 'pixelated' }}
                    />
                  ) : isCleared ? (
                    <img
                      src={uiAssetUrl('map_nodes/check.png')}
                      alt="已通关"
                      draggable={false}
                      className="w-7 h-7 object-contain drop-shadow-md"
                      style={{ imageRendering: 'pixelated' }}
                    />
                  ) : (
                    <div
                      className={`w-7 h-7 rounded-full border-2 flex items-center justify-center text-[10px] font-black shadow-md ${
                        isSelected
                          ? 'bg-[#C9A66B] border-[#fff3d1] text-[#161920]'
                          : 'bg-[#2A7B76] border-[#7fe2da] text-white'
                      }`}
                    >
                      {st.code}
                    </div>
                  )}
                </div>

                {/* 关卡铭牌 */}
                <div
                  className={`mt-0.5 px-2 py-0.5 text-[10px] font-bold whitespace-nowrap border shadow-md ${
                    isSkullBoss
                      ? 'bg-rose-900/95 border-rose-400 text-rose-100'
                      : isSelected
                        ? 'bg-[#5a4326]/95 border-[#F2D18B] text-[#fff6dc]'
                        : 'bg-[#214548]/95 border-[#48B8B0] text-slate-100'
                  }`}
                >
                  {st.code} {st.name}
                </div>

                {/* 星级 / 推荐等级 */}
                <div className="mt-0.5 flex items-center gap-0.5 bg-[#1b2029]/90 px-1.5 py-0.2 border border-[#2A7B76]/70 text-[8px]">
                  {isCleared ? (
                    <>
                      {[0, 1, 2].map((s) => (
                        <img
                          key={s}
                          src={uiAssetUrl('map_nodes/star.png')}
                          alt=""
                          className="w-2.5 h-2.5 object-contain"
                          style={{ imageRendering: 'pixelated' }}
                        />
                      ))}
                      <span className="text-emerald-300 ml-0.5">已通关</span>
                    </>
                  ) : (
                    <span className="text-[#F2D18B]">Lv.{st.enemyLevel}</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ==================== 顶部栏：返回按钮 + 标题横幅 + 货币胶囊 ==================== */}
      <div className="pointer-events-none absolute top-0 inset-x-0 z-20 flex items-center justify-between px-3 pt-2">
        <div className="pointer-events-auto flex items-center">
          <button
            type="button"
            onClick={() => {
              AudioManager.playSfx('ui_click');
              setScreen('TITLE');
            }}
            style={{
              backgroundImage: `url(${uiAssetUrl('common/btn_back.png')})`,
              backgroundSize: '100% 100%',
            }}
            className="h-7 px-3 pl-6 text-[11px] font-bold text-[#F2D18B] hover:brightness-110 active:scale-95 transition-transform cursor-pointer flex items-center"
          >
            返回
          </button>
          <div className="pixel-panel px-3.5 py-1 ml-1 flex items-center gap-1.5">
            <span className="text-xs font-black tracking-wider text-[#F2D18B]">
              星轨航图 · 选关
            </span>
            <span className="text-[10px] text-[#48B8B0]">◆</span>
          </div>
        </div>

        {/* 右上角星琼 & 信用点 */}
        <div className="pointer-events-auto pixel-panel-gold px-3 py-1 flex items-center gap-3 text-[11px]">
          <div className="flex items-center gap-1">
            <img
              src={uiAssetUrl('icons/stellar_jade.png')}
              alt="星琼"
              className="w-4 h-4 object-contain"
              style={{ imageRendering: 'pixelated' }}
            />
            <span className="text-slate-300 text-[9px]">星琼</span>
            <span className="font-bold text-white">{currency.stellarJade.toLocaleString()}</span>
          </div>
          <div className="w-[1px] h-3 bg-[#2A7B76]/60" />
          <div className="flex items-center gap-1">
            <img
              src={uiAssetUrl('icons/credits.png')}
              alt="信用点"
              className="w-4 h-4 object-contain"
              style={{ imageRendering: 'pixelated' }}
            />
            <span className="text-slate-300 text-[9px]">信用点</span>
            <span className="font-bold text-[#F2D18B]">{currency.credits.toLocaleString()}</span>
          </div>
        </div>
      </div>

      {/* ==================== 左悬浮栏：章节列表 ==================== */}
      <div className="pointer-events-auto absolute left-3 top-12 bottom-5 z-20 w-[134px] pixel-panel p-2 flex flex-col gap-1.5 overflow-y-auto">
        {CHAPTERS.map((chapter) => {
          const isActive = chapter.id === currentChapter.id;
          const progress = getChapterProgress(chapter);
          const isLocked = !chapter.unlocked;

          return (
            <button
              key={chapter.id}
              type="button"
              disabled={isLocked}
              onClick={() => {
                if (!isLocked && chapter.stages.length > 0) {
                  AudioManager.playSfx('ui_click');
                  selectStage(chapter.stages[0].id);
                }
              }}
              className={`text-left p-2 transition-all border-2 cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-br from-[#2A7B76]/70 to-[#1f3b44] border-[#F2D18B] shadow-[0_0_10px_rgba(242,209,139,0.35)]'
                  : isLocked
                    ? 'bg-[#1f2631]/75 border-[#394557] opacity-65 cursor-not-allowed'
                    : 'bg-[#1f2631]/90 border-[#2A7B76]/70 hover:border-[#48B8B0]'
              }`}
            >
              <div className="text-[10px] font-black leading-tight text-[#F2D18B] mb-0.5">
                {chapter.title}
              </div>
              <div className="text-[8px] text-slate-200/90 leading-tight mb-1 flex items-center gap-1">
                {isLocked && (
                  <img
                    src={uiAssetUrl('map_nodes/lock.png')}
                    alt=""
                    className="w-2.5 h-3 object-contain"
                    style={{ imageRendering: 'pixelated' }}
                  />
                )}
                <span>{chapter.subtitle}</span>
              </div>
              {!isLocked && (
                <div className="text-[8px] font-bold text-[#7fe2da]">
                  进度 {progress.cleared}/{progress.total}
                </div>
              )}
            </button>
          );
        })}

        <div className="mt-auto text-[8px] text-slate-400 text-center leading-tight pt-1 border-t border-[#2A7B76]/30">
          拖动/滑动地图浏览节点
        </div>
      </div>

      {/* ==================== 右悬浮栏：关卡详情 / 掉落 / 编队 / 道具 / 开始出征 ==================== */}
      <div className="pointer-events-auto absolute right-3 top-12 bottom-6 z-20 w-[198px] pixel-panel-gold p-2.5 flex flex-col justify-between overflow-y-auto">
        <div>
          <h3 className="text-xs font-black text-[#F2D18B] leading-tight">
            {stage.code} {stage.name}
          </h3>
          <div className="text-[9px] text-slate-200 mt-0.5">
            推荐等级: <span className="text-[#48B8B0] font-bold">Lv.{stage.enemyLevel}</span>
          </div>
          <div className="text-[9px] text-slate-300">
            关卡波次: {stage.waves.length}波次 · 关底:{' '}
            <span className="text-[#F2D18B]">{stageMeta.bossName ?? '强敌'}</span>
          </div>
        </div>

        {/* 掉落预览（真实图标 PNG） */}
        <div className="mt-1.5">
          <div className="text-[9px] font-bold text-[#F2D18B] mb-1">掉落预览</div>
          <div className="grid grid-cols-4 gap-1">
            {stageMeta.drops.map((drop, i) => (
              <div key={i} className="flex flex-col items-center">
                <div
                  className={`w-9 h-9 p-1 border flex items-center justify-center bg-[#1a202c] ${
                    drop.rarity === 'gold'
                      ? 'border-[#F2D18B]'
                      : drop.rarity === 'purple'
                        ? 'border-purple-400'
                        : 'border-sky-400'
                  }`}
                >
                  <img
                    src={uiAssetUrl(`icons/${drop.iconFile}`)}
                    alt={drop.label}
                    className="w-full h-full object-contain"
                    style={{ imageRendering: 'pixelated' }}
                  />
                </div>
                <span className="text-[7px] text-slate-200 mt-0.5 truncate max-w-full">
                  {drop.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 出战小队（按选定的人显示 1~3 个头像 + 青玉编队按钮） */}
        <div className="mt-1.5">
          <div className="text-[9px] font-bold text-[#F2D18B] mb-1">
            出战小队 ({selectedSquadIds.length}/3)
          </div>
          <div className="flex items-center gap-1">
            {selectedSquadIds.slice(0, 3).map((id) => (
              <SharedAvatar key={id} id={id} size={30} />
            ))}
            <button
              type="button"
              onClick={() => {
                AudioManager.playSfx('ui_click');
                setShowItemPicker(false);
                setShowSquadPicker((v) => !v);
              }}
              style={{
                backgroundImage: `url(${uiAssetUrl('common/btn_jade.png')})`,
                backgroundSize: '100% 100%',
              }}
              className="flex-1 h-[30px] text-[10px] font-bold text-white hover:brightness-110 active:scale-95 transition-transform cursor-pointer"
            >
              编队
            </button>
          </div>
        </div>

        {/* 战前道具（真实图标 PNG） */}
        <div className="mt-1.5">
          <div className="flex items-center justify-between text-[9px] font-bold text-[#F2D18B] mb-1">
            <span>战前道具</span>
            <span className="text-[8px] text-[#48B8B0]">{totalItems}/4</span>
          </div>
          <div className="grid grid-cols-4 gap-1">
            {ALL_BATTLE_ITEM_IDS.map((itemId) => {
              const cfg = BATTLE_ITEMS[itemId];
              const count = loadoutItems.find((s) => s.id === itemId)?.count ?? 0;
              return (
                <button
                  key={itemId}
                  type="button"
                  onClick={() => {
                    AudioManager.playSfx('ui_click');
                    setShowSquadPicker(false);
                    setShowItemPicker(true);
                  }}
                  title={`${cfg.name}: ${cfg.description}`}
                  className={`relative h-9 p-1 border flex items-center justify-center bg-[#1b222e] cursor-pointer ${
                    count > 0 ? 'border-[#48B8B0]' : 'border-slate-600 opacity-50'
                  }`}
                >
                  <img
                    src={uiAssetUrl(`icons/${ITEM_ICON_FILE[itemId]}`)}
                    alt={cfg.name}
                    className="w-full h-full object-contain"
                    style={{ imageRendering: 'pixelated' }}
                  />
                  <span className="absolute right-0.5 bottom-0 text-[7px] font-black text-white bg-black/70 px-0.5 leading-tight">
                    ×{count}
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                AudioManager.playSfx('ui_click');
                setShowSquadPicker(false);
                setShowItemPicker((v) => !v);
              }}
              className="h-9 border border-[#2A7B76] bg-[#1b222e] text-slate-300 text-sm font-bold hover:border-[#F2D18B] cursor-pointer"
              title="调整战前道具"
            >
              +
            </button>
          </div>
        </div>

        {/* 鎏金「开始出征」按钮（接入 btn_gold.png） */}
        <button
          type="button"
          data-testid="btn-launch-battle"
          onClick={() => {
            AudioManager.unlock();
            AudioManager.playSfx('ui_click');
            startBattle(stage.id);
          }}
          style={{
            backgroundImage: `url(${uiAssetUrl('common/btn_gold.png')})`,
            backgroundSize: '100% 100%',
          }}
          className="mt-2 w-full h-9 text-xs font-black tracking-[0.2em] text-[#241908] hover:brightness-110 active:scale-95 transition-transform cursor-pointer"
        >
          开始出征
        </button>
      </div>

      {/* ==================== 编队弹出面板（开拓者必选 / 丹恒&三月七可选可不选 / 其余锁定） ==================== */}
      {showSquadPicker && (
        <div className="pointer-events-auto absolute right-[216px] bottom-10 z-30 w-60 pixel-panel-gold p-2.5">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold text-[#F2D18B]">
              编排小队 ({selectedSquadIds.length}/3)
            </span>
            <button
              type="button"
              onClick={() => setShowSquadPicker(false)}
              className="text-[10px] text-slate-300 cursor-pointer"
            >
              ✕
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {ALL_CHARACTER_IDS.map((id) => {
              const cfg = CHARACTERS[id];
              const isRequired = id === 'trailblazer';
              const isOptional = SELECTABLE_OPTIONAL.has(id);
              const isLockedChar = !isRequired && !isOptional;
              const isSelected = selectedSquadIds.includes(id);

              return (
                <button
                  key={id}
                  type="button"
                  disabled={isLockedChar || isRequired}
                  onClick={() => {
                    if (!isOptional) return;
                    AudioManager.playSfx('ui_click');
                    toggleSquadMember(id);
                  }}
                  className={`p-1.5 flex items-center gap-1.5 border text-left transition-all ${
                    isLockedChar
                      ? 'bg-[#151922] border-slate-700 opacity-50 cursor-not-allowed'
                      : isSelected
                        ? 'bg-[#23323b] border-[#F2D18B] cursor-pointer'
                        : 'bg-[#1a202a] border-slate-600 opacity-75 hover:opacity-100 cursor-pointer'
                  }`}
                >
                  <div className="relative">
                    <SharedAvatar id={id} size={24} />
                    {isLockedChar && (
                      <img
                        src={uiAssetUrl('map_nodes/lock.png')}
                        alt="锁定"
                        className="absolute inset-0 m-auto w-3.5 h-4 object-contain"
                        style={{ imageRendering: 'pixelated' }}
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[9px] font-bold text-white truncate">{cfg.name}</div>
                    <div className="text-[7px] text-[#48B8B0]">
                      {isRequired
                        ? '必选 · 主控'
                        : isLockedChar
                          ? '未解锁'
                          : isSelected
                            ? '已编入支援'
                            : '点击编入'}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== 战前道具调整面板 ==================== */}
      {showItemPicker && (
        <div className="pointer-events-auto absolute right-[216px] bottom-10 z-30 w-56 pixel-panel-gold p-2.5">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold text-[#F2D18B]">
              调整战前道具 ({totalItems}/4)
            </span>
            <button
              type="button"
              onClick={() => setShowItemPicker(false)}
              className="text-[10px] text-slate-300 cursor-pointer"
            >
              ✕
            </button>
          </div>
          <div className="flex flex-col gap-1.5">
            {ALL_BATTLE_ITEM_IDS.map((itemId) => {
              const cfg = BATTLE_ITEMS[itemId];
              const count = loadoutItems.find((s) => s.id === itemId)?.count ?? 0;
              return (
                <div
                  key={itemId}
                  className="flex items-center justify-between bg-[#1b2029] px-2 py-1 border border-[#2A7B76]/60"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <img
                      src={uiAssetUrl(`icons/${ITEM_ICON_FILE[itemId]}`)}
                      alt=""
                      className="w-5 h-5 object-contain shrink-0"
                      style={{ imageRendering: 'pixelated' }}
                    />
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold truncate" style={{ color: cfg.color }}>
                        {cfg.name} ×{count}
                      </div>
                      <div className="text-[7px] text-slate-400 truncate">{cfg.description}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 ml-1">
                    <button
                      type="button"
                      onClick={() => {
                        AudioManager.playSfx('ui_click');
                        adjustLoadoutItem(itemId, -1);
                      }}
                      className="pixel-btn w-5 h-5 text-[10px] cursor-pointer"
                    >
                      -
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        AudioManager.playSfx('ui_click');
                        adjustLoadoutItem(itemId, 1);
                      }}
                      className="pixel-btn w-5 h-5 text-[10px] cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 右下角快捷键提示 */}
      <div className="pointer-events-none absolute right-3 bottom-1 z-20 flex items-center gap-2 text-[8px] text-slate-200/90 bg-[#161a22]/80 px-2 py-0.5 border border-[#2A7B76]/50">
        <span>[W/S] 切换关卡</span>
        <span>[J] 出征</span>
        <span>[ESC] 返回</span>
      </div>
    </div>
  );
}

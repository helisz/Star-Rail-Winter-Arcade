import { useEffect, useState } from 'react';

/**
 * 全屏切换按钮。
 *
 * iOS 的现实约束：**Safari 不支持元素级 Fullscreen API**（只有 <video> 可以），
 * 而且本页 `overflow:hidden`，靠 `scrollTo` 收起工具栏的偏方也无效——这就是点了没反应的原因。
 * iOS 上真正的「无浏览器 UI」只有一条路：PWA 添加到主屏幕后以 standalone 启动。
 *
 * 三种模式：
 * - native   桌面 Chrome/Firefox/Safari：Fullscreen API，真全屏
 * - none     已在 standalone / 原生全屏里：按钮不渲染
 * - install  iOS Safari 浏览器内：点击弹出「添加到主屏幕」引导
 */
type Mode = 'native' | 'install' | 'none';

const isIOSDevice = () =>
  /iP(hone|ad|od)/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && (navigator as any).maxTouchPoints > 1);

/** 是否已经在 standalone / 全屏里跑 */
const isStandalone = () =>
  (window.navigator as any).standalone === true ||
  window.matchMedia('(display-mode: standalone)').matches ||
  window.matchMedia('(display-mode: fullscreen)').matches;

function detectMode(): Mode {
  if (typeof document === 'undefined') return 'none';
  if (isStandalone()) return 'none';
  const doc = document as any;
  const docEl = document.documentElement as any;
  const hasNative =
    !!(doc.fullscreenEnabled || doc.webkitFullscreenEnabled) &&
    !!(docEl.requestFullscreen || docEl.webkitRequestFullscreen);
  if (hasNative) return 'native';
  return isIOSDevice() ? 'install' : 'none';
}

export function FullscreenButton() {
  const [mode, setMode] = useState<Mode>('none');
  const [active, setActive] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    setMode(detectMode());
    const doc = document as any;
    const sync = () => {
      setActive(!!(doc.fullscreenElement || doc.webkitFullscreenElement));
    };
    sync();
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync);
    };
  }, []);

  const toggleNative = async () => {
    const doc = document as any;
    const docEl = document.documentElement as any;
    try {
      if (!doc.fullscreenElement && !doc.webkitFullscreenElement) {
        if (docEl.requestFullscreen) await docEl.requestFullscreen();
        else if (docEl.webkitRequestFullscreen) await docEl.webkitRequestFullscreen();
      } else if (doc.exitFullscreen) {
        await doc.exitFullscreen();
      } else if (doc.webkitExitFullscreen) {
        await doc.webkitExitFullscreen();
      }
    } catch (err) {
      console.error('[Fullscreen] native failed:', err);
    }
  };

  if (mode === 'none') return null;

  const handleClick = () => {
    if (mode === 'native') void toggleNative();
    else setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label={active ? '退出全屏' : '进入全屏'}
        title={active ? '退出全屏' : '进入全屏'}
        className="fixed z-[9999] flex items-center justify-center rounded-full bg-[#2B303A]/90 border border-[#C9A66B]/60 text-[#C9A66B] text-lg shadow-lg active:scale-95 transition-transform"
        style={{
          // 避开 iPhone 圆角与 Home 指示条：安全区再各加 12px
          left: 'calc(env(safe-area-inset-left, 0px) + 12px)',
          bottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)',
          width: 44,
          height: 44,
        }}
      >
        ⛶
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/85 p-4"
          style={{
            paddingTop: 'calc(env(safe-area-inset-top, 0px) + 16px)',
            paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)',
          }}
          onClick={() => setShowGuide(false)}
        >
          <div
            className="bg-[#1b2029] border-2 border-[#C9A66B] rounded-lg p-4 max-w-sm w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-sm font-bold text-[#F2D18B] mb-2">iOS 全屏说明</h2>
            <p className="text-xs text-slate-300 leading-relaxed mb-3">
              Safari 不允许网页自行全屏。把本页添加到主屏幕后从图标启动，就会以独立应用方式运行，没有地址栏和工具栏。
            </p>
            <ol className="text-xs text-slate-300 leading-relaxed mb-4 space-y-1 list-decimal list-inside">
              <li>点 Safari 底部的「分享」按钮</li>
              <li>选择「添加到主屏幕」</li>
              <li>从桌面图标打开游戏</li>
            </ol>
            <button
              type="button"
              className="w-full py-2 bg-[#2A7B76] text-white text-xs font-bold rounded"
              onClick={() => setShowGuide(false)}
            >
              知道了
            </button>
          </div>
        </div>
      )}
    </>
  );
}

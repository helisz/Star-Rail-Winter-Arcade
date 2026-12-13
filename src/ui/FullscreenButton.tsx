import { useEffect, useState } from 'react';

/**
 * 全屏切换按钮。
 *
 * 两端策略不同：
 * - 桌面 Chrome/Firefox/Safari：用 Fullscreen API 真正进入全屏。
 * - iOS Safari / iOS 上所有浏览器：**没有元素级 Fullscreen API**（只有 video 全屏），
 *   所以不能因为 `!fullscreenEnabled` 就 return null —— 按钮会直接消失。
 *   iOS 上退化为「沉浸模式」：滚动 1px 让 Safari 收起地址栏/底栏，配合 100dvh 铺满。
 */
type Mode = 'native' | 'immersive' | 'none';

const isIOSDevice = () =>
  /iP(hone|ad|od)/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && (navigator as any).maxTouchPoints > 1);

function detectMode(): Mode {
  if (typeof document === 'undefined') return 'none';
  const doc = document as any;
  const docEl = document.documentElement as any;
  const hasNative =
    !!(doc.fullscreenEnabled || doc.webkitFullscreenEnabled) &&
    !!(docEl.requestFullscreen || docEl.webkitRequestFullscreen);
  if (hasNative) return 'native';
  return isIOSDevice() ? 'immersive' : 'none';
}

export function FullscreenButton() {
  const [mode, setMode] = useState<Mode>('none');
  const [active, setActive] = useState(false);

  useEffect(() => {
    setMode(detectMode());

    const doc = document as any;
    const sync = () => {
      setActive(
        !!(
          doc.fullscreenElement ||
          doc.webkitFullscreenElement ||
          doc.mozFullScreenElement ||
          doc.msFullscreenElement
        )
      );
    };
    sync();
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync);
    };
  }, []);

  const exitImmersive = () => {
    setActive(false);
    document.body.classList.remove('immersive-mode');
    document.body.style.overflow = '';
    window.scrollTo(0, 0);
  };

  const toggle = async () => {
    const doc = document as any;
    const docEl = document.documentElement as any;

    if (mode === 'native') {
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
      return;
    }

    if (mode === 'immersive') {
      if (active) {
        exitImmersive();
        return;
      }
      // iOS 退化：滚动 1px 让 Safari 收起工具栏，CSS 用 dwv 铺满可视区
      document.body.classList.add('immersive-mode');
      window.scrollTo(0, 1);
      setActive(true);
    }
  };

  if (mode === 'none') return null;

  return (
    <button
      type="button"
      onClick={toggle}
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
  );
}

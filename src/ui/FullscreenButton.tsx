import { useEffect, useState } from 'react';

export function FullscreenButton() {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isSupported, setIsSupported] = useState(true);

  useEffect(() => {
    // 检查是否支持全屏 API
    const doc = document as any;
    const supported = !!(
      doc.fullscreenEnabled ||
      doc.webkitFullscreenEnabled ||
      doc.mozFullScreenEnabled ||
      doc.msFullscreenEnabled
    );
    setIsSupported(supported);

    // 监听全屏变化
    const handleFullscreenChange = () => {
      const isFs = !!(
        doc.fullscreenElement ||
        doc.webkitFullscreenElement ||
        doc.mozFullScreenElement ||
        doc.msFullscreenElement
      );
      setIsFullscreen(isFs);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('mozfullscreenchange', handleFullscreenChange);
    document.addEventListener('MSFullscreenChange', handleFullscreenChange);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      document.removeEventListener('mozfullscreenchange', handleFullscreenChange);
      document.removeEventListener('MSFullscreenChange', handleFullscreenChange);
    };
  }, []);

  const enterFullscreen = async () => {
    const docEl = document.documentElement as any;

    try {
      if (docEl.requestFullscreen) {
        await docEl.requestFullscreen();
      } else if (docEl.webkitRequestFullscreen) {
        await docEl.webkitRequestFullscreen();
      } else if (docEl.mozRequestFullScreen) {
        await docEl.mozRequestFullScreen();
      } else if (docEl.msRequestFullscreen) {
        await docEl.msRequestFullscreen();
      }
    } catch (err) {
      console.error('[Fullscreen] Failed to enter fullscreen:', err);
    }
  };

  // 已全屏或不支持全屏时隐藏按钮
  if (isFullscreen || !isSupported) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={enterFullscreen}
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm cursor-pointer"
    >
      <div className="pixel-panel-gold px-8 py-6 text-center animate-pulse">
        <div className="text-4xl mb-3 text-[#F2D18B]">⛶</div>
        <div className="text-lg font-bold text-[#F2D18B] mb-1">点击进入全屏</div>
        <div className="text-xs text-slate-300">获得最佳游戏体验</div>
      </div>
    </button>
  );
}

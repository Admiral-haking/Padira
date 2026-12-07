'use client';

import { useEffect } from 'react';

export function useKioskLock() {
  useEffect(() => {
    const blockKeys = (event: KeyboardEvent) => {
      const key = event.key;
      const blocked =
        key === 'F5' ||
        key === 'F11' ||
        ((event.ctrlKey || event.metaKey) &&
          ['r', 'w', 't', 'n', 'l', 'p', 'f', 'j', 'u', '+', '-', '=', '0'].includes(
            key.toLowerCase(),
          )) ||
        (event.altKey && (key === 'ArrowLeft' || key === 'ArrowRight'));
      if (blocked) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    const prevent = (event: Event) => event.preventDefault();
    const blockPinch = (event: TouchEvent) => {
      if (event.touches.length > 1) event.preventDefault();
    };
    let lastTouchEnd = 0;
    const blockDoubleTap = (event: TouchEvent) => {
      const now = Date.now();
      if (now - lastTouchEnd <= 300) event.preventDefault();
      lastTouchEnd = now;
    };
    const blockWheelZoom = (event: WheelEvent) => {
      if (event.ctrlKey) event.preventDefault();
    };

    window.addEventListener('keydown', blockKeys, { capture: true });
    document.addEventListener('contextmenu', prevent);
    document.addEventListener('dragstart', prevent);
    document.addEventListener('gesturestart', prevent);
    document.addEventListener('gesturechange', prevent);
    document.addEventListener('touchmove', blockPinch, { passive: false });
    document.addEventListener('touchend', blockDoubleTap, { passive: false });
    document.addEventListener('wheel', blockWheelZoom, { passive: false });

    const { overflow, overscrollBehavior } = document.body.style;
    document.body.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'none';

    return () => {
      window.removeEventListener('keydown', blockKeys, { capture: true });
      document.removeEventListener('contextmenu', prevent);
      document.removeEventListener('dragstart', prevent);
      document.removeEventListener('gesturestart', prevent);
      document.removeEventListener('gesturechange', prevent);
      document.removeEventListener('touchmove', blockPinch);
      document.removeEventListener('touchend', blockDoubleTap);
      document.removeEventListener('wheel', blockWheelZoom);
      document.body.style.overflow = overflow;
      document.body.style.overscrollBehavior = overscrollBehavior;
    };
  }, []);
}

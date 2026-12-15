import { useEffect, useRef } from 'react';

const overlayStack: symbol[] = [];
let lockCount = 0;
let prevOverflow = '';

/**
 * 浮层通用行为：Esc 关闭最上层浮层、背景滚动锁定、关闭后焦点回到触发元素。
 */
export function useOverlay(open: boolean, onClose: () => void, closable = true) {
  const closeRef = useRef(onClose);
  const closableRef = useRef(closable);

  useEffect(() => {
    closeRef.current = onClose;
    closableRef.current = closable;
  });

  useEffect(() => {
    if (!open) return;

    const id = Symbol('overlay');
    overlayStack.push(id);
    if (lockCount === 0) {
      prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    lockCount += 1;

    const trigger =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !closableRef.current) return;
      if (overlayStack[overlayStack.length - 1] !== id) return;
      e.preventDefault();
      closeRef.current();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      const idx = overlayStack.lastIndexOf(id);
      if (idx >= 0) {
        overlayStack.splice(idx, 1);
        lockCount = Math.max(0, lockCount - 1);
      }
      if (lockCount === 0) {
        document.body.style.overflow = prevOverflow;
        if (trigger && trigger.isConnected) trigger.focus();
      }
    };
  }, [open]);
}

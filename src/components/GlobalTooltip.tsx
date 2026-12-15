import { useEffect, useState } from 'react';

interface TooltipState {
  text: string;
  left: number;
  top: number;
  maxWidth: number;
  translateX: string;
  translateY: string;
}

function findTooltipElement(start: HTMLElement | null): HTMLElement | null {
  let curr: HTMLElement | null = start;
  while (curr && curr !== document.body) {
    const hasExplicit =
      curr.hasAttribute('data-tip') ||
      curr.hasAttribute('title') ||
      curr.hasAttribute('aria-label');
    const isInteractive =
      curr.tagName === 'BUTTON' ||
      curr.tagName === 'A' ||
      curr.tagName === 'LABEL' ||
      curr.tagName === 'INPUT' ||
      curr.tagName === 'SELECT';

    if (hasExplicit || isInteractive) {
      const text = readText(curr);
      if (text) return curr;
    }
    curr = curr.parentElement;
  }
  return null;
}

function readText(el: HTMLElement): string {
  const explicit = el.getAttribute('data-tip') || el.getAttribute('title');
  if (explicit && explicit.trim()) {
    if (el.hasAttribute('title')) {
      el.setAttribute('data-tip', explicit.trim());
      el.removeAttribute('title');
    }
    return explicit.trim();
  }
  const aria = el.getAttribute('aria-label');
  return aria && aria.trim() ? aria.trim() : '';
}

export function GlobalTooltip() {
  const [tip, setTip] = useState<TooltipState | null>(null);

  useEffect(() => {
    let timer: number | null = null;
    let activeEl: HTMLElement | null = null;

    const clearTimer = () => {
      if (timer !== null) {
        window.clearTimeout(timer);
        timer = null;
      }
    };

    const computePosition = (rect: DOMRect) => {
      const margin = 12;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const maxWidth = Math.max(140, Math.min(300, vw - margin * 2));
      const centerX = rect.left + rect.width / 2;

      let left = centerX;
      let translateX = '-50%';

      if (centerX - maxWidth / 2 < margin) {
        left = margin;
        translateX = '0%';
      } else if (centerX + maxWidth / 2 > vw - margin) {
        left = vw - margin;
        translateX = '-100%';
      }

      const showBelow = rect.top < 64;
      const top = showBelow
        ? Math.min(rect.bottom + 8, vh - margin)
        : Math.max(rect.top - 8, margin);
      const translateY = showBelow ? '0%' : '-100%';

      return { left, top, maxWidth, translateX, translateY };
    };

    const scheduleTooltip = (target: HTMLElement) => {
      clearTimer();
      activeEl = target;
      setTip(null);

      const text = readText(target);
      if (!text) return;

      timer = window.setTimeout(() => {
        if (!activeEl || !activeEl.isConnected) return;
        const freshText = readText(activeEl);
        if (!freshText) return;
        const rect = activeEl.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) return;
        setTip({
          text: freshText,
          ...computePosition(rect),
        });
      }, 220);
    };

    const handleMouseOver = (e: MouseEvent) => {
      const target = findTooltipElement(e.target as HTMLElement | null);
      if (!target) return;
      if (target === activeEl && (tip !== null || timer !== null)) return;
      scheduleTooltip(target);
    };

    const handleMouseOut = (e: MouseEvent) => {
      if (!activeEl) return;
      const related = e.relatedTarget as Node | null;
      if (related && activeEl.contains(related)) return;
      clearTimer();
      activeEl = null;
      setTip(null);
    };

    const handleHide = () => {
      clearTimer();
      activeEl = null;
      setTip(null);
    };

    document.addEventListener('mouseover', handleMouseOver);
    document.addEventListener('mouseout', handleMouseOut);
    window.addEventListener('scroll', handleHide, true);
    window.addEventListener('mousedown', handleHide);
    window.addEventListener('keydown', handleHide);

    return () => {
      clearTimer();
      document.removeEventListener('mouseover', handleMouseOver);
      document.removeEventListener('mouseout', handleMouseOut);
      window.removeEventListener('scroll', handleHide, true);
      window.removeEventListener('mousedown', handleHide);
      window.removeEventListener('keydown', handleHide);
    };
  }, [tip]);

  if (!tip) return null;

  return (
    <div
      role="tooltip"
      style={{
        left: `${tip.left}px`,
        top: `${tip.top}px`,
        maxWidth: `${tip.maxWidth}px`,
        transform: `translate(${tip.translateX}, ${tip.translateY})`,
      }}
      className="pointer-events-none fixed z-[9999] rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-[11px] font-medium leading-snug text-white shadow-xl"
    >
      {tip.text}
    </div>
  );
}
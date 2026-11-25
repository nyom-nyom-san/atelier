import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, MouseEvent as ReactMouseEvent } from 'react';

const DRAG_THRESHOLD_PX = 5;

interface UseDragScrollOptions {
  /** How many px of hidden content it takes for an edge fade to reach full strength. */
  fadeDistance?: number;
  /**
   * Trailing padding (px) at the end of the strip. It doesn't count as hidden content, so the
   * last item (and anything attached to it) is never covered by the fade once it's in view.
   */
  endInset?: number;
}

/**
 * Makes a horizontally overflowing strip easy to move around:
 *  - touch / trackpad: native scrolling (left untouched so momentum and vertical page scroll keep working)
 *  - mouse: click-and-drag to scroll (the wheel is left alone, so it keeps scrolling the page)
 *  - reports how strongly to fade each edge (0-1), proportional to how much real content is hidden
 *    there, so the fade melts away as the first / last item scrolls fully into view
 *  - can centre the active item so a selected tab is never hidden off-screen
 */
export function useDragScroll<T extends HTMLElement = HTMLDivElement>(
  options: UseDragScrollOptions = {}
) {
  const { fadeDistance = 24, endInset = 0 } = options;
  const ref = useRef<T>(null);
  const drag = useRef({ down: false, moved: false, startX: 0, startScroll: 0 });
  const [fade, setFade] = useState({ left: 0, right: 0 });
  const [dragging, setDragging] = useState(false);

  const updateFade = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const hiddenLeft = el.scrollLeft;
    const hiddenRight = max - el.scrollLeft - endInset; // trailing padding isn't content
    // Rounded to 5% steps so we don't re-render on every scroll pixel
    const strength = (hidden: number) =>
      Math.round(Math.min(1, Math.max(0, hidden / fadeDistance)) * 20) / 20;
    const next = { left: strength(hiddenLeft), right: strength(hiddenRight) };
    setFade((prev) => (prev.left === next.left && prev.right === next.right ? prev : next));
  }, [fadeDistance, endInset]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    updateFade();
    el.addEventListener('scroll', updateFade, { passive: true });

    // Re-measure when the strip is resized or tabs are added / removed
    const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateFade) : null;
    resizeObserver?.observe(el);
    const mutationObserver = new MutationObserver(updateFade);
    mutationObserver.observe(el, { childList: true, subtree: true });

    return () => {
      el.removeEventListener('scroll', updateFade);
      resizeObserver?.disconnect();
      mutationObserver.disconnect();
    };
  }, [updateFade]);

  const endDrag = useCallback(() => {
    drag.current.down = false;
    setDragging(false);
  }, []);

  const onPointerDown = (e: ReactPointerEvent<T>) => {
    // Touch and pen already scroll natively; only mouse needs click-and-drag
    if (e.pointerType !== 'mouse' || e.button !== 0 || !ref.current) return;
    drag.current = {
      down: true,
      moved: false,
      startX: e.clientX,
      startScroll: ref.current.scrollLeft,
    };
  };

  const onPointerMove = (e: ReactPointerEvent<T>) => {
    const d = drag.current;
    const el = ref.current;
    if (!d.down || !el) return;
    const dx = e.clientX - d.startX;
    if (!d.moved && Math.abs(dx) > DRAG_THRESHOLD_PX) {
      d.moved = true;
      setDragging(true);
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
    }
    if (d.moved) el.scrollLeft = d.startScroll - dx;
  };

  // A drag must not also count as a click on the tab under the cursor
  const onClickCapture = (e: ReactMouseEvent<T>) => {
    if (drag.current.moved) {
      e.preventDefault();
      e.stopPropagation();
      drag.current.moved = false;
    }
  };

  /** Scrolls so the item marked data-active="true" sits in the middle of the strip. */
  const scrollActiveIntoView = useCallback((smooth = true) => {
    const el = ref.current;
    const active = el?.querySelector<HTMLElement>('[data-active="true"]');
    if (!el || !active) return;
    const elRect = el.getBoundingClientRect();
    const itemRect = active.getBoundingClientRect();
    const target =
      el.scrollLeft + (itemRect.left - elRect.left) - (el.clientWidth - itemRect.width) / 2;
    const max = el.scrollWidth - el.clientWidth;
    el.scrollTo({ left: Math.max(0, Math.min(max, target)), behavior: smooth ? 'smooth' : 'auto' });
  }, []);

  return {
    ref,
    fade,
    dragging,
    scrollActiveIntoView,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: endDrag,
      onPointerCancel: endDrag,
      onClickCapture,
    },
  };
}

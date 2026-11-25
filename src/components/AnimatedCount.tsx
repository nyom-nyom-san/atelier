import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

interface AnimatedCountProps {
  value: number;
  /**
   * What this number showed before the component appeared. Use it when the surrounding UI was
   * unmounted while the value changed (e.g. a card's category was changed on its own page), so
   * the change still plays once the number is back on screen.
   */
  from?: number;
  /** Text styling for the number (colour, size, font). */
  className?: string;
}

/** After coming back to a screen, wait for its fade-in before playing the change. */
const CATCH_UP_DELAY_ON_RETURN_MS = 380;

/**
 * A small number that animates when it changes (e.g. a deck count going 4 → 3):
 *  - the old value slides out and the new one slides in, in the direction of the change
 *    (up when the count grows, down when it shrinks)
 *  - a soft glow pulses behind it so the eye notices which count changed
 *
 * The change only plays while the number is actually visible. If it changes off-screen
 * (the tab bar scrolled away, or hidden behind a card page) it plays as soon as it is seen,
 * so the feedback is never wasted. Nothing plays on first render. With reduced motion there is
 * no movement or scaling, only a fade.
 */
export const AnimatedCount: React.FC<AnimatedCountProps> = ({ value, from, className = '' }) => {
  const reduceMotion = useReducedMotion();
  const rootRef = useRef<HTMLSpanElement>(null);
  const [inView, setInView] = useState(false);

  // `shown` is what's on screen; it catches up to `value` while the number is visible.
  const [state, setState] = useState({ shown: from ?? value, dir: 1 as 1 | -1, pulse: 0 });
  const delayRef = useRef(from !== undefined && from !== value ? CATCH_UP_DELAY_ON_RETURN_MS : 0);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {
      threshold: 0.9,
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!inView || state.shown === value) return;
    const timer = window.setTimeout(() => {
      delayRef.current = 0;
      setState((s) =>
        s.shown === value
          ? s
          : { shown: value, dir: value > s.shown ? 1 : -1, pulse: s.pulse + 1 }
      );
    }, delayRef.current);
    return () => window.clearTimeout(timer);
  }, [inView, value, state.shown]);

  const slide = reduceMotion ? 0 : 9;

  return (
    <span ref={rootRef} className={`relative inline-flex items-center justify-center ${className}`}>
      {state.pulse > 0 && (
        <motion.span
          key={state.pulse}
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-1.5 -inset-y-0.5 rounded-full bg-[#38bdf8]"
          initial={{ opacity: 0.5, scale: reduceMotion ? 1 : 0.7 }}
          animate={{ opacity: 0, scale: reduceMotion ? 1 : 1.5 }}
          transition={{ duration: reduceMotion ? 1.0 : 1.5, ease: 'easeOut' }}
        />
      )}

      <span className="relative inline-flex h-[14px] items-center justify-center overflow-hidden tabular-nums">
        <AnimatePresence mode="popLayout" initial={false} custom={state.dir}>
          <motion.span
            key={state.shown}
            custom={state.dir}
            variants={{
              enter: (dir: number) => ({ y: dir * slide, opacity: 0 }),
              center: { y: 0, opacity: 1 },
              exit: (dir: number) => ({ y: -dir * slide, opacity: 0 }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: reduceMotion ? 0.12 : 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="inline-block leading-none"
          >
            {state.shown}
          </motion.span>
        </AnimatePresence>
      </span>
    </span>
  );
};

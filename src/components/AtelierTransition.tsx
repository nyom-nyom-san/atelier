import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Check } from 'lucide-react';

interface AtelierTransitionProps {
  kind: 'upgrade' | 'downgrade';
  /** Called once the screen is fully covered: switch the theme here, nobody sees the swap */
  onCovered: () => void;
  /** Called when the overlay has finished fading out */
  onDone: () => void;
}

type Phase = 'processing' | 'success' | 'leaving';

// Timeline (ms). Upgrade: processing -> success -> fade out. Downgrade is shorter, no payment text.
const COVER_AT_MS = 450;
const UPGRADE = { success: 1900, leave: 3300, done: 3850 };
const DOWNGRADE = { success: 1000, leave: 1000, done: 1500 };

/**
 * Full-screen moment shown when switching tier: logo, "Processing payment", then a green-light
 * success state, then the app appears in its new colours. (The payment itself is a placeholder
 * for now: call onPaymentConfirmed in App once real payments exist.)
 * All colours are inline on purpose so the theme remap never touches this screen.
 */
export const AtelierTransition: React.FC<AtelierTransitionProps> = ({ kind, onCovered, onDone }) => {
  const reduceMotion = useReducedMotion();
  const upgrading = kind === 'upgrade';
  const [phase, setPhase] = useState<Phase>('processing');
  const t = upgrading ? UPGRADE : DOWNGRADE;

  useEffect(() => {
    const timers = [
      window.setTimeout(onCovered, COVER_AT_MS),
      window.setTimeout(() => setPhase('success'), t.success),
      window.setTimeout(() => setPhase('leaving'), t.leave),
      window.setTimeout(onDone, t.done),
    ];
    return () => timers.forEach(window.clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const accent = upgrading ? '#a78bfa' : '#38bdf8';
  const veil = upgrading
    ? 'radial-gradient(circle at 50% 40%, rgba(139,92,246,0.30) 0%, #0b0a12 62%)'
    : 'radial-gradient(circle at 50% 40%, rgba(56,189,248,0.16) 0%, #030305 62%)';
  const done = phase !== 'processing' && upgrading;

  const headline = !upgrading
    ? 'Back to Tappd'
    : done
      ? 'Payment successful'
      : 'Processing payment…';
  const sub = !upgrading ? '' : done ? 'Welcome to Tappd Atelier' : 'One moment';

  return (
    <motion.div
      role="status"
      aria-live="polite"
      initial={{ opacity: 0 }}
      animate={{ opacity: phase === 'leaving' ? 0 : 1 }}
      transition={{ duration: reduceMotion ? 0.15 : phase === 'leaving' ? 0.5 : 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-[200] flex flex-col items-center justify-center"
      style={{ background: veil, backgroundColor: upgrading ? '#0b0a12' : '#030305' }}
    >
      <div className="relative w-28 h-28 flex items-center justify-center">
        <svg className="absolute inset-0 w-full h-full" viewBox="0 0 112 112" aria-hidden="true">
          <circle cx="56" cy="56" r="52" fill="none" stroke={accent} strokeOpacity="0.18" strokeWidth="2" />
          {done ? (
            <motion.circle
              cx="56" cy="56" r="52" fill="none" stroke={accent} strokeWidth="2.5" strokeLinecap="round"
              initial={{ pathLength: 0.25 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5 }}
              style={{ rotate: -90, transformOrigin: '56px 56px' }}
            />
          ) : (
            <motion.circle
              cx="56" cy="56" r="52" fill="none" stroke={accent} strokeWidth="2.5" strokeLinecap="round"
              strokeDasharray="82 245"
              animate={reduceMotion ? undefined : { rotate: 360 }}
              transition={{ duration: 1.3, ease: 'linear', repeat: Infinity }}
              style={{ transformOrigin: '56px 56px' }}
            />
          )}
        </svg>
        <motion.img
          src="/assets/tappd-app-logo.png"
          alt=""
          draggable={false}
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="w-[76px] h-[76px] object-contain select-none pointer-events-none"
          style={{ filter: 'drop-shadow(0 0 14px rgba(254,215,170,0.35)) drop-shadow(0 0 22px rgba(245,163,255,0.3))' }}
        />
        {done && (
          <motion.span
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.4 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 380, damping: 18 }}
            className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full flex items-center justify-center"
            style={{ background: accent, boxShadow: '0 0 18px rgba(139,92,246,0.6)' }}
          >
            <Check className="w-4 h-4" strokeWidth={3} style={{ color: '#0b0a12' }} />
          </motion.span>
        )}
      </div>

      <div className="mt-8 h-[58px] text-center">
        <p
          className="text-[15px] font-medium tracking-tight"
          style={{ color: '#f8f7fc', fontFamily: 'var(--font-sans)' }}
        >
          {headline}
        </p>
        {sub && (
          <p
            className="mt-1.5 text-[11px] uppercase"
            style={{
              color: done ? '#e8c36a' : '#a29db8',
              letterSpacing: '0.22em',
              fontFamily: 'var(--font-sans)',
            }}
          >
            {sub}
          </p>
        )}
      </div>
    </motion.div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useReducedMotion } from 'motion/react';
import { Check, X } from 'lucide-react';
import { ATELIER_PRICE, YEARLY_SAVE_PERCENT, type BillingCycle } from '../services/payment';

interface PlanCardProps {
  /** X button, Esc key, or tapping the dimmed background */
  onClose: () => void;
  /** "Pay now" button, with the billing cycle the user picked */
  onPay: (cycle: BillingCycle) => void;
}

// What Atelier gives you on top of Free. The first two are real today (the violet look);
// the rest are placeholder selling points: edit freely.
const FEATURES = [
  'The full Atelier look: deep violet across your whole wallet',
  'A violet glow on your cards and every sleeve tap',
  'Unlimited cards, decks and categories, no cap on who you meet',
  'Cloud backup, so your network follows you to any phone',
  'First access to new garment and sleeve features',
];

// Blue = free version, purple = Atelier. Half of the edge is blue, half is purple, and the whole
// thing keeps turning. Inline colours on purpose, so the theme remap never touches this card.
// --a is the angle the gradient starts from; it is changed 60 times a second while the card is open.
const GRADIENT =
  'conic-gradient(from var(--a, 0deg), #38bdf8 0%, #38bdf8 12%, #8b5cf6 38%, #a78bfa 62%, #38bdf8 88%, #38bdf8 100%)';

// The glow is the same turning gradient, seen through a soft-edged mask. The mask is a picture
// that is drawn once and never changes, so the phone does not have to blur anything each frame.
const GLOW_REACH = 44; // px the glow spreads beyond the card
const GLOW_MASK = (() => {
  const w = 360 + GLOW_REACH * 2;
  const h = 700 + GLOW_REACH * 2;
  const inset = GLOW_REACH - 6;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">` +
    `<filter id="b" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="14"/></filter>` +
    `<rect x="${inset}" y="${inset}" width="${w - inset * 2}" height="${h - inset * 2}" rx="34" fill="#fff" filter="url(#b)"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
})();

const MUTED = '#a29db8';
const SANS = { fontFamily: 'var(--font-sans)' };

export const PlanCard: React.FC<PlanCardProps> = ({ onClose, onPay }) => {
  const reduceMotion = useReducedMotion();
  const cardRef = useRef<HTMLDivElement>(null);
  const [cycle, setCycle] = useState<BillingCycle>('monthly');
  const ringRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);

  // Turn the gradient. Reduced motion: it stays still.
  useEffect(() => {
    if (reduceMotion) return;
    const controls = animate(0, 360, {
      duration: 7,
      ease: 'linear',
      repeat: Infinity,
      onUpdate: (v) => {
        const angle = `${v}deg`;
        ringRef.current?.style.setProperty('--a', angle);
        glowRef.current?.style.setProperty('--a', angle);
      },
    });
    return () => controls.stop();
  }, [reduceMotion]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    cardRef.current?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const price = ATELIER_PRICE[cycle].toFixed(2);
  const yearlyTotal = (ATELIER_PRICE.yearly * 12).toFixed(2);

  return (
    <motion.div
      className="fixed inset-0 z-[150] flex items-center justify-center px-5"
      style={{ background: 'rgba(3,3,8,0.72)', backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)' }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      onClick={onClose}
    >
      <motion.div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="plan-card-title"
        tabIndex={-1}
        className="relative w-full max-w-[360px] outline-none"
        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.92, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* soft glow around the card */}
        <div
          ref={glowRef}
          aria-hidden="true"
          className="absolute pointer-events-none opacity-80"
          style={{
            inset: -GLOW_REACH,
            background: GRADIENT,
            WebkitMaskImage: GLOW_MASK,
            maskImage: GLOW_MASK,
            WebkitMaskSize: '100% 100%',
            maskSize: '100% 100%',
            WebkitMaskRepeat: 'no-repeat',
            maskRepeat: 'no-repeat',
          }}
        />

        {/* thin bright edge: the gradient shows through the 1.5px gap around the inner panel */}
        <div className="relative rounded-[28px] p-[1.5px]">
          <div ref={ringRef} aria-hidden="true" className="absolute inset-0 rounded-[28px]" style={{ background: GRADIENT }} />

          <div
            className="relative rounded-[26.5px] px-6 pt-6 pb-5 max-h-[calc(100dvh-40px)] overflow-y-auto"
            style={{ background: 'radial-gradient(circle at 50% 0%, #1d1838 0%, #0d0b18 62%)', ...SANS }}
          >
            {/* top row: logo and close */}
            <div className="flex items-start justify-between">
              <img
                src="/assets/tappd-app-logo.png"
                alt=""
                draggable={false}
                className="w-11 h-11 object-contain select-none"
                style={{ filter: 'drop-shadow(0 0 12px rgba(245,163,255,0.3))' }}
              />
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="w-8 h-8 rounded-full flex items-center justify-center"
                style={{ color: MUTED, background: 'rgba(255,255,255,0.06)' }}
              >
                <X className="w-4 h-4" strokeWidth={2} />
              </button>
            </div>

            {/* Monthly / Yearly switch */}
            <div
              role="radiogroup"
              aria-label="Billing cycle"
              className="mt-4 flex p-1 rounded-full"
              style={{ background: 'rgba(0,0,0,0.45)', border: '1px solid rgba(255,255,255,0.08)' }}
            >
              {(['monthly', 'yearly'] as const).map((c) => {
                const active = cycle === c;
                return (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setCycle(c)}
                    className="flex-1 h-9 rounded-full text-[13px] font-medium whitespace-nowrap"
                    style={{
                      color: active ? '#f8f7fc' : MUTED,
                      background: active ? 'rgba(255,255,255,0.07)' : 'transparent',
                      border: active ? '1px solid rgba(255,255,255,0.4)' : '1px solid transparent',
                    }}
                  >
                    {c === 'monthly' ? (
                      'Monthly'
                    ) : (
                      <>
                        Yearly · <span style={{ color: '#38bdf8' }}>Save {YEARLY_SAVE_PERCENT}%</span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>

            <h2 id="plan-card-title" className="mt-5 text-[26px] font-medium tracking-tight" style={{ color: '#f8f7fc' }}>
              Atelier
            </h2>
            <p className="mt-1 text-[14px] leading-snug" style={{ color: MUTED }}>
              Your whole network, in full colour. Everything in Tappd, with the Atelier finish.
            </p>

            {/* price */}
            <div className="mt-5 flex items-center gap-3 h-[52px]">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={cycle}
                  className="flex items-center gap-3"
                  initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.16 }}
                >
                  <span className="text-[40px] leading-none font-semibold tracking-tight" style={{ color: '#f8f7fc' }}>
                    ${price}
                  </span>
                  <span className="text-[13px] leading-tight" style={{ color: MUTED }}>
                    USD / month
                    <br />
                    {cycle === 'monthly' ? 'billed monthly' : `billed yearly · $${yearlyTotal}`}
                  </span>
                </motion.div>
              </AnimatePresence>
            </div>

            <button
              type="button"
              onClick={() => onPay(cycle)}
              className="mt-5 w-full h-12 rounded-full text-[15px] font-medium"
              style={{
                color: '#0b0a12',
                background: 'linear-gradient(90deg, #38bdf8 0%, #a78bfa 100%)',
                boxShadow: '0 0 24px rgba(139,92,246,0.35)',
              }}
            >
              Pay now
            </button>
            <p className="mt-3 text-center text-[12px]" style={{ color: MUTED }}>
              No commitment · Cancel anytime
            </p>

            <div className="mt-5 pt-5" style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}>
              <p className="text-[14px]" style={{ color: MUTED }}>
                Everything in Free and:
              </p>
              <ul className="mt-3 space-y-2.5">
                {FEATURES.map((f) => (
                  <li key={f} className="flex items-start gap-3 text-[14px] leading-snug" style={{ color: '#d9d5ee' }}>
                    <Check className="w-4 h-4 mt-[3px] shrink-0" strokeWidth={2} style={{ color: MUTED }} />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};
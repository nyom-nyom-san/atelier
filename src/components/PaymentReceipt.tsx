import React, { useEffect, useMemo } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { PaymentReceiptData } from '../services/payment';

/** How long the paper takes to feed out of the slot (ms). */
export const RECEIPT_PRINT_MS = 1800;
const STEPS = 12; // the paper advances in this many small jumps, like a real printer

/** y positions (in % of the paper's own height) and their timing: hold, jump, hold, jump... */
function feedKeyframes() {
  const y: string[] = [];
  const times: number[] = [];
  const at = (i: number) => `${-100 + (100 * i) / STEPS}%`;
  for (let k = 0; k < STEPS; k++) {
    y.push(at(k), at(k));
    times.push(k / STEPS, (k + 0.7) / STEPS);
  }
  y.push(at(STEPS));
  times.push(1);
  return { y, times };
}

const INK = '#f4f2fa'; // text on the black paper
const DIM = 'rgba(244,242,250,0.55)';
const MONO = { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' };

const money = (n: number) => n.toFixed(2);
const stamp = (iso: string) => {
  const d = new Date(iso);
  const day = d.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' }).replace(',', '');
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return `${day} ${time}`.toUpperCase();
};
const dateOnly = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase();

/** Barcode bars made from the reference, so the same receipt always gets the same barcode. */
function barcode(seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const bars: { x: number; w: number }[] = [];
  let x = 0;
  while (x < 236) {
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    const w = 1 + (Math.abs(h) % 3);
    if (Math.abs(h >> 3) % 2 === 0) bars.push({ x, w });
    x += w + 1;
  }
  return bars;
}

// zigzag along the bottom edge, 4px deep
const TEETH = 30;
const ZIGZAG = `polygon(0 0, 100% 0, 100% calc(100% - 4px), ${Array.from({ length: TEETH }, (_, i) => {
  const left = 100 - ((i + 0.5) * 100) / TEETH;
  const right = 100 - ((i + 1) * 100) / TEETH;
  return `${left}% 100%, ${right}% calc(100% - 4px)`;
}).join(', ')}, 0 calc(100% - 4px))`;

const Row: React.FC<{ left: React.ReactNode; right?: React.ReactNode; dim?: boolean; big?: boolean }> = ({ left, right, dim, big }) => (
  <div className="flex items-baseline justify-between gap-3" style={{ color: dim ? DIM : INK, fontSize: big ? 15 : 12, fontWeight: big ? 700 : 400 }}>
    <span>{left}</span>
    {right !== undefined && <span>{right}</span>}
  </div>
);
const Rule = () => <div className="my-3" style={{ borderTop: '1px dashed rgba(244,242,250,0.28)' }} />;

/**
 * A black receipt that feeds down out of a printer slot at the top of the screen.
 * Mount it to start printing; unmount it (inside AnimatePresence) and it drops away.
 * Inline colours on purpose, so the theme remap never touches it.
 */
export const PaymentReceipt: React.FC<{ receipt: PaymentReceiptData }> = ({ receipt }) => {
  const reduceMotion = useReducedMotion();
  const feed = useMemo(feedKeyframes, []);
  const bars = useMemo(() => barcode(receipt.id), [receipt.id]);

  // a tiny buzz on each step (Android only, iOS ignores it)
  useEffect(() => {
    if (reduceMotion || !('vibrate' in navigator)) return;
    const timers = Array.from({ length: STEPS }, (_, i) =>
      window.setTimeout(() => navigator.vibrate(6), ((i + 1) / STEPS) * RECEIPT_PRINT_MS * 0.95),
    );
    return () => timers.forEach(window.clearTimeout);
  }, [reduceMotion]);

  const yearly = receipt.cycle === 'yearly';

  return (
    <div className="absolute inset-x-0 mx-auto w-full max-w-[360px] pointer-events-none" style={{ top: 'calc(env(safe-area-inset-top, 0px) + 44px)', bottom: 0 }}>
      {/* printer slot */}
      <div
        aria-hidden="true"
        className="absolute left-3 right-3 -top-1.5 h-3 rounded-full z-10"
        style={{
          background: 'linear-gradient(#030208, #0d0b18)',
          boxShadow: '0 0 0 1px rgba(167,139,250,0.35), 0 0 22px rgba(139,92,246,0.35)',
        }}
      />
      {/* window the paper slides through: anything above the slot is hidden */}
      <div className="absolute inset-0 overflow-hidden px-6 pb-6">
        <motion.div
          className="mx-auto w-full max-w-[300px]"
          style={{ filter: 'drop-shadow(0 0 0.6px rgba(244,242,250,0.55)) drop-shadow(0 14px 28px rgba(139,92,246,0.28))' }}
          initial={{ y: '-100%', opacity: reduceMotion ? 0 : 1 }}
          animate={reduceMotion ? { y: '0%', opacity: 1 } : { y: feed.y, opacity: 1 }}
          exit={{ y: '110vh', opacity: 1, transition: { duration: 0.55, ease: [0.5, 0, 0.9, 0.5] } }}
          transition={reduceMotion ? { duration: 0.2 } : { duration: RECEIPT_PRINT_MS / 1000, times: feed.times, ease: 'linear' }}
        >
          <article
            className="px-5 pt-6 pb-7"
            style={{ ...MONO, clipPath: ZIGZAG, background: 'linear-gradient(180deg, #17141f 0%, #0e0c15 100%)', color: INK }}
          >
            <div className="text-center">
              <p style={{ fontSize: 17, fontWeight: 700, letterSpacing: '0.32em' }}>TAPPD.</p>
              <p style={{ fontSize: 10, letterSpacing: '0.3em', color: DIM, marginTop: 4 }}>ATELIER · RECEIPT</p>
            </div>
            <Rule />
            <Row left={stamp(receipt.paidAt)} right="PAID" dim />
            <Rule />
            <Row left="1 ATELIER PLAN" right={money(receipt.amount)} />
            <Row dim left={yearly ? '  YEARLY · 12 MONTHS' : '  MONTHLY'} />
            <Row dim left={yearly ? `  $${money(receipt.amount / 12)} / MONTH` : '  BILLED MONTHLY'} />
            <Rule />
            <Row big left="TOTAL" right={`$${money(receipt.amount)}`} />
            <Row dim left="NEXT RENEWAL" right={dateOnly(receipt.nextBillingDate)} />
            <Row dim left="REF" right={receipt.id} />
            <Rule />
            <svg viewBox="0 0 236 44" className="w-full h-11" aria-hidden="true">
              {bars.map((b, i) => (
                <rect key={i} x={b.x} y="0" width={b.w} height="44" fill={INK} />
              ))}
            </svg>
            <p className="text-center" style={{ fontSize: 9, letterSpacing: '0.2em', color: DIM, marginTop: 10 }}>
              THANK YOU. SEE YOU AT THE NEXT TAPPD.
            </p>
          </article>
        </motion.div>
      </div>
    </div>
  );
};
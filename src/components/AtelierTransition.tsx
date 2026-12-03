import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, AnimatePresence } from 'motion/react';
import { ArrowRight, Check, Mail } from 'lucide-react';
import { InkVeil, INK_MS } from './InkVeil';
import { PaymentReceipt, RECEIPT_PRINT_MS } from './PaymentReceipt';
import { sendReceiptEmail, type PaymentReceiptData } from '../services/payment';

interface AtelierTransitionProps {
  kind: 'upgrade' | 'downgrade';
  receipt?: PaymentReceiptData;
  /** The signed-in account's email, if any. Only used for the "receipt sent" card. */
  email?: string;
  /** Called once the screen is fully covered: switch the theme here, nobody sees the swap */
  onCovered: () => void;
  /** Called when the overlay has finished fading out */
  onDone: () => void;
}

// receipt = receipt printed, waiting for a tap. sent = "receipt sent" card, waiting for the arrow.
type Phase = 'processing' | 'receipt' | 'sent' | 'success' | 'leaving';

// Timeline (ms). Upgrade: processing -> receipt (waits for the person) -> success -> exit.
// Downgrade is shorter, no payment text.
const COVER_AT_MS = 450;
const DOWNGRADE = { success: 1000, leave: 1000, done: 1500 };
const PROCESSING_MS = 1900; // DEMO: this is the wait for the payment API. Once it is real, start the receipt when it approves.
const ACTIONS_DELAY_MS = 300; // pause after the paper stops printing, then the buttons fade in
const SUCCESS_HOLD_MS = 1300; // how long "Payment successful" stays before the exit

/**
 * Full-screen moment shown when switching tier: logo, "Processing payment", the printed receipt
 * (with "Send to Gmail" / "Continue to Atelier" under it), then a success state, then the app
 * appears in its new colours. (The payment itself is a placeholder for now: call
 * onPaymentConfirmed in App once real payments exist.)
 * All colours are inline on purpose so the theme remap never touches this screen.
 */
export const AtelierTransition: React.FC<AtelierTransitionProps> = ({ kind, onCovered, onDone, receipt, email }) => {
  const reduceMotion = useReducedMotion();
  const upgrading = kind === 'upgrade';
  const [phase, setPhase] = useState<Phase>('processing');
  const [actionsReady, setActionsReady] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const useInk = upgrading && !reduceMotion;
  const iconRef = useRef<HTMLDivElement>(null);
  const withReceipt = upgrading && !!receipt;

  // Always call the latest callbacks, without restarting any timer when the parent re-renders
  const onCoveredRef = useRef(onCovered);
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onCoveredRef.current = onCovered;
    onDoneRef.current = onDone;
  }, [onCovered, onDone]);

  // 1) On mount: cover the screen, then leave "processing"
  useEffect(() => {
    const timers: number[] = [window.setTimeout(() => onCoveredRef.current(), COVER_AT_MS)];
    if (upgrading) {
      timers.push(window.setTimeout(() => setPhase(withReceipt ? 'receipt' : 'success'), PROCESSING_MS));
    } else {
      timers.push(
        window.setTimeout(() => setPhase('success'), DOWNGRADE.success),
        window.setTimeout(() => setPhase('leaving'), DOWNGRADE.leave),
        window.setTimeout(() => onDoneRef.current(), DOWNGRADE.done),
      );
    }
    return () => timers.forEach(window.clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2) Receipt: the two buttons appear once the paper has finished printing
  useEffect(() => {
    if (phase !== 'receipt') return;
    const t = window.setTimeout(
      () => setActionsReady(true),
      (reduceMotion ? 200 : RECEIPT_PRINT_MS) + ACTIONS_DELAY_MS,
    );
    return () => window.clearTimeout(t);
  }, [phase, reduceMotion]);

  // 3) Upgrade only: "Payment successful" stays a moment, then the exit (ink reveal, or a short fade)
  useEffect(() => {
    if (!upgrading) return;
    if (phase === 'success') {
      const t = window.setTimeout(() => setPhase('leaving'), SUCCESS_HOLD_MS);
      return () => window.clearTimeout(t);
    }
    if (phase === 'leaving') {
      const t = window.setTimeout(() => onDoneRef.current(), useInk ? INK_MS + 100 : 550);
      return () => window.clearTimeout(t);
    }
  }, [phase, upgrading, useInk]);

  const continueToAtelier = () => {
    setPhase((p) => (p === 'receipt' || p === 'sent' ? 'success' : p));
  };

  const sendReceipt = async () => {
    if (phase !== 'receipt' || sending || !receipt) return;
    setSending(true);
    setSendError(null);
    const result = await sendReceiptEmail(receipt);
    setSending(false);
    if (result.ok) setPhase((p) => (p === 'receipt' ? 'sent' : p));
    else setSendError(result.error ?? 'Could not send the receipt. Try again.');
  };

  const accent = upgrading ? '#a78bfa' : '#38bdf8';
  const veil = upgrading
    ? 'radial-gradient(circle at 50% 40%, rgba(139,92,246,0.30) 0%, #0b0a12 62%)'
    : 'radial-gradient(circle at 50% 40%, rgba(56,189,248,0.16) 0%, #030305 62%)';
  const done = (phase === 'success' || phase === 'leaving') && upgrading;
  const headline = !upgrading
    ? 'Back to Tappd'
    : done
      ? 'Payment successful'
      : 'Processing payment…';
  const sub = !upgrading ? '' : done ? 'Welcome to Tappd Atelier' : 'One moment';

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={upgrading ? 'Atelier payment' : 'Switching back to Tappd'}
      initial={{ opacity: 0 }}
      animate={{ opacity: phase === 'leaving' && !useInk ? 0 : 1 }}
      transition={{ duration: reduceMotion ? 0.15 : phase === 'leaving' ? 0.5 : 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-[200] flex flex-col items-center justify-center"
      style={useInk ? undefined : { background: veil, backgroundColor: upgrading ? '#0b0a12' : '#030305' }}
    >
      {/* Screen readers: announce each stage, since the overlay itself is now a dialog */}
      <p className="sr-only" role="status" aria-live="polite">{headline}</p>

      {useInk && <InkVeil run={phase === 'leaving'} originRef={iconRef} />}

      <AnimatePresence>
        {phase === 'receipt' && receipt && <PaymentReceipt key="receipt" receipt={receipt} />}
        {phase === 'receipt' && actionsReady && (
          <ReceiptActions
            key="actions"
            sending={sending}
            error={sendError}
            reduceMotion={reduceMotion}
            onSend={sendReceipt}
            onContinue={continueToAtelier}
          />
        )}
        {phase === 'sent' && (
          <SentCard key="sent" email={email} reduceMotion={reduceMotion} onContinue={continueToAtelier} />
        )}
      </AnimatePresence>

      <motion.div
        className="pointer-events-none relative flex flex-col items-center"
        animate={{
          opacity: (useInk && phase === 'leaving') || phase === 'receipt' || phase === 'sent' ? 0 : 1,
        }}
        transition={{ duration: 0.3, delay: phase === 'success' && withReceipt ? 0.4 : 0 }}
      >
        <div className="relative w-28 h-28 flex items-center justify-center" ref={iconRef}>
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
    </motion.div>
  );
};

/** The two buttons under the printed receipt. */
const ReceiptActions: React.FC<{
  sending: boolean;
  error: string | null;
  reduceMotion: boolean | null;
  onSend: () => void;
  onContinue: () => void;
}> = ({ sending, error, reduceMotion, onSend, onContinue }) => (
  <motion.div
    initial={{ opacity: 0, y: reduceMotion ? 0 : 14 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: reduceMotion ? 0 : 8, transition: { duration: 0.2 } }}
    transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
    className="absolute inset-x-0 bottom-0 z-10 mx-auto flex w-full max-w-[360px] flex-col gap-2.5 px-6"
    style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 20px)' }}
  >
    {error && (
      <p role="alert" className="text-center text-[12px]" style={{ color: '#fca5a5' }}>
        {error}
      </p>
    )}
    <button
      type="button"
      onClick={onSend}
      disabled={sending}
      className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-[14px] font-medium outline-none transition-transform active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-[#c4b5fd] disabled:opacity-60"
      style={{ background: '#13111c', border: '1px solid rgba(196,181,253,0.28)', color: '#f8f7fc' }}
    >
      <Mail className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
      {sending ? 'Sending…' : 'Send to Gmail'}
    </button>
    <button
      type="button"
      autoFocus
      onClick={onContinue}
      disabled={sending}
      className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-[14px] font-semibold outline-none transition-transform active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-[#c4b5fd] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0a12] disabled:opacity-60"
      style={{ background: '#a78bfa', color: '#0b0a12', boxShadow: '0 0 24px rgba(139,92,246,0.45)' }}
    >
      Continue to Atelier
      <ArrowRight className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
    </button>
  </motion.div>
);

/** Shown after "Send to Gmail": says the receipt was sent, with an arrow into Atelier. */
const SentCard: React.FC<{
  email?: string;
  reduceMotion: boolean | null;
  onContinue: () => void;
}> = ({ email, reduceMotion, onContinue }) => (
  <motion.div
    className="absolute inset-0 z-10 flex items-center justify-center px-6"
    initial={{ opacity: 0, y: reduceMotion ? 0 : 16, scale: reduceMotion ? 1 : 0.96 }}
    animate={{
      opacity: 1,
      y: 0,
      scale: 1,
      transition: { duration: 0.4, delay: reduceMotion ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] },
    }}
    exit={{ opacity: 0, y: reduceMotion ? 0 : -8, transition: { duration: 0.25 } }}
  >
    <div
      className="w-full max-w-[320px] rounded-3xl p-6 text-center"
      style={{
        background: '#13111c',
        border: '1px solid rgba(196,181,253,0.16)',
        boxShadow: '0 24px 60px rgba(0,0,0,0.6), 0 0 40px rgba(139,92,246,0.18)',
      }}
    >
      <span
        className="mx-auto flex h-12 w-12 items-center justify-center rounded-full"
        style={{ background: 'rgba(167,139,250,0.14)', border: '1px solid rgba(196,181,253,0.28)' }}
      >
        <Mail className="h-5 w-5" strokeWidth={1.7} style={{ color: '#c4b5fd' }} aria-hidden="true" />
      </span>
      <p className="mt-4 text-[16px] font-medium tracking-tight" style={{ color: '#f8f7fc' }}>
        Receipt sent
      </p>
      <p className="mt-1.5 break-words text-[12px] leading-relaxed" style={{ color: '#a29db8' }}>
        {email ? `We emailed it to ${email}.` : 'Check your inbox for your receipt.'}
      </p>
      <button
        type="button"
        autoFocus
        aria-label="Continue to Atelier"
        onClick={onContinue}
        className="mx-auto mt-6 flex h-12 w-12 items-center justify-center rounded-full outline-none transition-transform active:scale-95 focus-visible:ring-2 focus-visible:ring-[#c4b5fd] focus-visible:ring-offset-2 focus-visible:ring-offset-[#13111c]"
        style={{ background: '#a78bfa', color: '#0b0a12', boxShadow: '0 0 22px rgba(139,92,246,0.5)' }}
      >
        <ArrowRight className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
      </button>
    </div>
  </motion.div>
);
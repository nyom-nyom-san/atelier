import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { CreditCard, Plus, User, X } from 'lucide-react';
import { hapticTapSelection } from '../utils/audio';

const LONG_PRESS_MS = 700; // how long to hold the logo to switch version
const HOLD_RING_DELAY_MS = 180; // ring appears after this, so ordinary taps never flash it
const ICON_TWIST_DEG = 180; // logo <-> X twist: clockwise on open, reverse on close
const ICON_TWIST_TRANSITION = { type: 'spring', stiffness: 260, damping: 22, mass: 0.9 } as const;

interface RadialHomeMenuProps {
  enableDockLayout?: boolean;
  onGoDeck: () => void;
  onOpenNfcTap: () => void;
  onOpenAddContact: () => void;
  onOpenAccount: () => void;
  /** Press and hold the logo button: used to switch between the free and Atelier versions */
  onLongPress?: () => void;
}

export const RadialHomeMenu: React.FC<RadialHomeMenuProps> = ({
  enableDockLayout = false,
  onGoDeck,
  onOpenNfcTap,
  onOpenAddContact,
  onOpenAccount,
  onLongPress,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isHolding, setIsHolding] = useState(false);
  const holdTimerRef = useRef<number | null>(null);
  const holdStartRef = useRef<{ x: number; y: number } | null>(null);
  const longPressFiredRef = useRef(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const cancelHold = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    holdStartRef.current = null;
    setIsHolding(false);
  };

  useEffect(() => () => {
    if (holdTimerRef.current !== null) window.clearTimeout(holdTimerRef.current);
  }, []);

  // Revolver barrel rollout anchored at the bottom-right corner, indexing from bottom to top
  const radius = 148;
  const items = [
    {
      id: 'deck',
      label: 'Deck',
      ariaLabel: 'Return to wallet deck',
      icon: CreditCard,
      angleDeg: 174,
      onClick: () => {
        setIsOpen(false);
        onGoDeck();
      },
      isTappdGlow: false,
    },
    {
      id: 'add',
      label: 'Add Contact',
      ariaLabel: 'Manually add a contact',
      icon: Plus,
      angleDeg: 146,
      onClick: () => {
        setIsOpen(false);
        onOpenAddContact();
      },
      isTappdGlow: false,
    },
    {
      id: 'me',
      label: 'My Card',
      ariaLabel: 'Open my card and garment settings',
      icon: User,
      angleDeg: 118,
      onClick: () => {
        setIsOpen(false);
        onOpenAccount();
      },
      isTappdGlow: false,
    },
    {
      id: 'tap',
      label: 'Tap to Receive',
      ariaLabel: 'Receive card via sleeve tap',
      icon: null,
      angleDeg: 90,
      onClick: () => {
        setIsOpen(false);
        onOpenNfcTap();
      },
      isTappdGlow: true,
    },
  ];

  return (
    <>
      {/* Corner-Originating Dimmed Background Scrim (radiates from bottom-right logo corner) */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.65 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.75 }}
            transition={{ duration: shouldReduceMotion ? 0.08 : 0.28, ease: [0.22, 1, 0.36, 1] }}
            onClick={() => setIsOpen(false)}
            className="fixed inset-0 z-30"
            style={{
              transformOrigin: 'calc(100% - 48px) calc(100% - 52px)',
              background:
                'radial-gradient(circle at calc(100% - 48px) calc(100% - 52px), rgb(var(--base-rgb, 3 3 5) / 0.95) 0%, rgb(var(--base-rgb, 3 3 5) / 0.82) 32%, rgb(var(--base-rgb, 3 3 5) / 0.5) 62%, rgb(var(--base-rgb, 3 3 5) / 0.14) 100%)',
              backdropFilter: 'blur(2px)',
            }}
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      {/* Bottom-Right Anchored Menu & Revolver Barrel Rollout (Icon-only, zero text labels) */}
      <div
        ref={menuRef}
        className="fixed right-5 sm:right-7 z-40 flex items-center justify-center select-none"
        style={{ bottom: 'calc(24px + env(safe-area-inset-bottom, 0px))' }}
      >
        <AnimatePresence>
          {isOpen && (
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
              {items.map((item, index) => {
                const angleRad = item.angleDeg * (Math.PI / 180);
                const targetX = Math.round(Math.cos(angleRad) * radius);
                const targetY = Math.round(-Math.sin(angleRad) * radius);
                const Icon = item.icon;
                const exitDelay = (items.length - 1 - index) * 0.035;

                return (
                  <motion.div
                    key={item.id}
                    initial={
                      shouldReduceMotion
                        ? { opacity: 0, x: targetX, y: targetY, scale: 1, rotate: 0 }
                        : { opacity: 0, scale: 0.45, x: 0, y: 0, rotate: 135 }
                    }
                    animate={{
                      opacity: 1,
                      scale: 1,
                      x: targetX,
                      y: targetY,
                      rotate: 0,
                    }}
                    exit={
                      shouldReduceMotion
                        ? { opacity: 0, transition: { duration: 0.06 } }
                        : {
                            opacity: 0,
                            scale: 0.45,
                            x: 0,
                            y: 0,
                            rotate: 120,
                            transition: {
                              duration: 0.18,
                              delay: exitDelay,
                              ease: [0.4, 0, 1, 1],
                            },
                          }
                    }
                    transition={
                      shouldReduceMotion
                        ? { duration: 0.08 }
                        : {
                            type: 'spring',
                            stiffness: 340,
                            damping: 22,
                            mass: 0.85,
                            delay: index * 0.055,
                          }
                    }
                    className="absolute flex items-center justify-center"
                  >
                    {item.isTappdGlow ? (
                      <button
                        type="button"
                        onClick={item.onClick}
                        aria-label={item.ariaLabel}
                        title={item.label}
                        className="pointer-events-auto w-12 h-12 rounded-full p-[1.5px] tappd-glow-fill transition-transform duration-200 hover:scale-105 active:scale-90"
                        style={{
                          boxShadow:
                            '0 0 18px rgba(254, 215, 170, 0.36), 0 0 26px rgba(245, 163, 255, 0.34)',
                        }}
                      >
                        <span className="w-full h-full rounded-full bg-[#090b10] flex items-center justify-center">
                          <svg
                            viewBox="0 0 24 24"
                            className="w-[19px] h-[19px] rotate-90"
                            fill="none"
                            strokeWidth={1.75}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            style={{
                              filter:
                                'drop-shadow(0 0 6px rgba(254, 215, 170, 0.4)) drop-shadow(0 0 10px rgba(245, 163, 255, 0.35))',
                            }}
                          >
                            <defs>
                              <linearGradient
                                id="tappd-tap-icon-glow"
                                gradientUnits="userSpaceOnUse"
                                x1="0"
                                y1="12"
                                x2="24"
                                y2="12"
                              >
                                <stop offset="0%" stopColor="#fef08a" />
                                <stop offset="30%" stopColor="#fed7aa" />
                                <stop offset="60%" stopColor="#fecdd3" />
                                <stop offset="85%" stopColor="#f5a3ff" />
                                <stop offset="100%" stopColor="#fff7d6" />
                                {!shouldReduceMotion && (
                                  <animateTransform
                                    attributeName="gradientTransform"
                                    type="translate"
                                    values="-14 0; 14 0; -14 0"
                                    dur="6s"
                                    repeatCount="indefinite"
                                  />
                                )}
                              </linearGradient>
                            </defs>
                            <path d="M5 12.55a11 11 0 0 1 14.08 0" stroke="url(#tappd-tap-icon-glow)" />
                            <path d="M8.53 16.11a6 6 0 0 1 6.95 0" stroke="url(#tappd-tap-icon-glow)" />
                            <path d="M12 20h.01" stroke="url(#tappd-tap-icon-glow)" />
                          </svg>
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={item.onClick}
                        aria-label={item.ariaLabel}
                        title={item.label}
                        className="pointer-events-auto w-12 h-12 rounded-full flex items-center justify-center transition-all duration-200 hover:scale-105 active:scale-90 border bg-[#12141c] border-slate-500/70 hover:border-[#38bdf8]/80 hover:shadow-[0_0_18px_rgba(56,189,248,0.35)] text-[#f8fafc] shadow-[0_8px_24px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.18)]"
                      >
                        {Icon && <Icon className="w-[18px] h-[18px]" strokeWidth={1.5} />}
                      </button>
                    )}
                  </motion.div>
                );
              })}
            </div>
          )}
        </AnimatePresence>

        {/* Main Bottom-Right Circular Home Button with Subtle Fade-In & Launch Dock */}
        <motion.div
          layoutId={enableDockLayout && !shouldReduceMotion ? 'tappd-home-medallion' : undefined}
          initial={
            enableDockLayout && !shouldReduceMotion
              ? { opacity: 0.9 }
              : shouldReduceMotion
              ? { opacity: 0 }
              : { opacity: 0, scale: 0.9, y: 6 }
          }
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={
            enableDockLayout && !shouldReduceMotion
              ? {
                  layout: { type: 'spring', stiffness: 190, damping: 25, mass: 0.95 },
                  opacity: { duration: 0.45, ease: [0.22, 1, 0.36, 1] },
                }
              : { duration: shouldReduceMotion ? 0.14 : 0.32, ease: [0.22, 1, 0.36, 1] }
          }
          className="relative w-14 h-14 rounded-full"
        >
          {/* Hold-progress ring: appears a moment into a press, fills up, then the tier switches */}
          {isHolding && (
            <svg
              className="pointer-events-none absolute -inset-[7px] w-[calc(100%+14px)] h-[calc(100%+14px)]"
              viewBox="0 0 70 70"
              aria-hidden="true"
            >
              <motion.circle
                cx="35"
                cy="35"
                r="32"
                fill="none"
                strokeWidth="2.5"
                strokeLinecap="round"
                style={{ stroke: 'rgb(var(--accent-rgb, 56 189 248))', rotate: -90, transformOrigin: '35px 35px' }}
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{
                  pathLength: { duration: (LONG_PRESS_MS - HOLD_RING_DELAY_MS) / 1000, delay: HOLD_RING_DELAY_MS / 1000, ease: 'linear' },
                  opacity: { duration: 0.12, delay: HOLD_RING_DELAY_MS / 1000 },
                }}
              />
            </svg>
          )}
          <motion.button
            type="button"
            onPointerDown={(e) => {
              if (!onLongPress || isOpen) return;
              if (e.pointerType === 'mouse' && e.button !== 0) return;
              longPressFiredRef.current = false;
              holdStartRef.current = { x: e.clientX, y: e.clientY };
              setIsHolding(true);
              holdTimerRef.current = window.setTimeout(() => {
                holdTimerRef.current = null;
                longPressFiredRef.current = true;
                setIsHolding(false);
                if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
                  navigator.vibrate([18, 40, 18]);
                }
                onLongPress();
              }, LONG_PRESS_MS);
            }}
            onPointerMove={(e) => {
              const start = holdStartRef.current;
              if (!start) return;
              if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) cancelHold();
            }}
            onPointerUp={cancelHold}
            onPointerCancel={cancelHold}
            onPointerLeave={cancelHold}
            onContextMenu={(e) => {
              if (onLongPress) e.preventDefault();
            }}
            whileHover={shouldReduceMotion ? undefined : { scale: 1.07 }}
            whileTap={shouldReduceMotion ? undefined : { scale: 0.93 }}
            onClick={() => {
              if (longPressFiredRef.current) {
                longPressFiredRef.current = false; // the press was a long-press, not a tap
                return;
              }
              hapticTapSelection();
              setIsOpen((prev) => !prev);
            }}
            className={`relative w-14 h-14 rounded-full flex items-center justify-center transition-all duration-300 ${
              isOpen ? 'p-[1.5px] tappd-glow-fill' : ''
            }`}
            style={{
              WebkitTouchCallout: 'none',
              userSelect: 'none',
              touchAction: 'manipulation',
              boxShadow: isOpen
                ? '0 0 24px rgba(254, 215, 170, 0.44), 0 0 34px rgba(245, 163, 255, 0.38), 0 10px 28px rgba(0, 0, 0, 0.92)'
                : '0 8px 26px rgba(0, 0, 0, 0.9)',
            }}
            title={isOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-label={isOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={isOpen}
          >
            {/* Icon twist: opening turns clockwise (logo spins out, X spins in); closing reverses it */}
            <AnimatePresence mode="popLayout" initial={false}>
              {isOpen ? (
                <motion.span
                  key="close"
                  className="w-full h-full rounded-full flex items-center justify-center"
                  style={{
                    background:
                      'radial-gradient(circle at 32% 24%, var(--menu-btn-a, #181c28) 0%, var(--menu-btn-b, #090b10) 62%, var(--menu-btn-c, #040508) 100%)',
                    boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.16)',
                  }}
                  initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, rotate: -ICON_TWIST_DEG, scale: 0.6 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, rotate: -ICON_TWIST_DEG, scale: 0.6 }}
                  transition={ICON_TWIST_TRANSITION}
                >
                  <X className="w-5 h-5 text-[#f8fafc]" strokeWidth={1.6} />
                </motion.span>
              ) : (
                <motion.span
                  key="logo"
                  className="w-full h-full flex items-center justify-center"
                  initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, rotate: ICON_TWIST_DEG, scale: 0.6 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, rotate: ICON_TWIST_DEG, scale: 0.6 }}
                  transition={ICON_TWIST_TRANSITION}
                >
                  <img
                    src="/assets/tappd-app-logo.png"
                    alt="Tappd Home Menu"
                    draggable={false}
                    className="w-full h-full object-contain scale-[1.22] pointer-events-none select-none"
                  />
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>
        </motion.div>
      </div>
    </>
  );
};

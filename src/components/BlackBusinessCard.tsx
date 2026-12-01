import React, { useState, useRef, useEffect } from 'react';
import { motion, useMotionValue, useSpring, useTransform, useReducedMotion } from 'motion/react';
import { Pin, Ellipsis } from 'lucide-react';
import { FounderProfile } from '../types';
import { hapticTapSelection } from '../utils/audio';

export const CARD_STACK_STEP = 86;
export const CARD_HEIGHT = 232;

interface BlackBusinessCardProps {
  founder: FounderProfile;
  isFrontCard?: boolean;
  isJustReceived?: boolean;
  /** Highlighted (glowing) while its long-press action menu is open. */
  isContextSelected?: boolean;
  /** Fades the stacked card while its standalone copy is shown in the long-press overlay. */
  isBackgroundDimmed?: boolean;
  /** Rendered on its own in the long-press overlay: not stacked, not interactive. */
  standalone?: boolean;
  onSelect: () => void;
  /** Fired when the card is held down (or right-clicked / context-menu key). */
  onLongPress?: () => void;
  index: number;
}

const LONG_PRESS_MS = 440;
const LONG_PRESS_MOVE_TOLERANCE_PX = 10;

export const BlackBusinessCard: React.FC<BlackBusinessCardProps> = ({
  founder,
  isFrontCard = false,
  isJustReceived = false,
  isContextSelected = false,
  isBackgroundDimmed = false,
  standalone = false,
  onSelect,
  onLongPress,
  index,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const [isHovered, setIsHovered] = useState(false);
  const [isPressing, setIsPressing] = useState(false);

  // Long-press detection (pointer events work for touch, pen and mouse)
  const pressTimerRef = useRef<number | null>(null);
  const pressStartRef = useRef<{ x: number; y: number } | null>(null);
  const longPressFiredRef = useRef(false);
  const suppressClickUntilRef = useRef(0);

  const clearPressTimer = () => {
    if (pressTimerRef.current !== null) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
    pressStartRef.current = null;
    setIsPressing(false);
  };

  useEffect(() => {
    return () => {
      if (pressTimerRef.current !== null) {
        window.clearTimeout(pressTimerRef.current);
      }
    };
  }, []);

  const fireLongPress = () => {
    if (!onLongPress || standalone) return;
    clearPressTimer();
    longPressFiredRef.current = true;
    // Swallow the click that follows the finger lifting so the card doesn't also open
    suppressClickUntilRef.current = Date.now() + 450;
    handleCardMouseLeave();
    hapticTapSelection();
    onLongPress();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!onLongPress || standalone) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    longPressFiredRef.current = false;
    clearPressTimer();
    pressStartRef.current = { x: e.clientX, y: e.clientY };
    setIsPressing(true);
    pressTimerRef.current = window.setTimeout(fireLongPress, LONG_PRESS_MS);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = pressStartRef.current;
    if (!start) return;
    if (
      Math.hypot(e.clientX - start.x, e.clientY - start.y) > LONG_PRESS_MOVE_TOLERANCE_PX
    ) {
      // The finger is scrolling / dragging, not holding
      clearPressTimer();
    }
  };

  // Desktop 3D tilt motion values (zero React re-renders on mousemove)
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const tiltSpring = { stiffness: 260, damping: 24, mass: 0.6 };

  const rotateX = useSpring(useTransform(mouseY, [-0.5, 0.5], [3.5, -3.5]), tiltSpring);
  const rotateY = useSpring(useTransform(mouseX, [-0.5, 0.5], [-4.5, 4.5]), tiltSpring);
  const sheenX = useSpring(useTransform(mouseX, [-0.5, 0.5], [15, 85]), tiltSpring);
  const sheenY = useSpring(useTransform(mouseY, [-0.5, 0.5], [15, 85]), tiltSpring);
  const sheenBackground = useTransform(
    [sheenX, sheenY],
    ([x, y]) =>
      `radial-gradient(circle 240px at ${x}% ${y}%, rgba(248, 250, 252, 0.14), rgb(var(--accent-rgb, 56 189 248) / 0.05) 45%, transparent 75%)`
  );

  const handleCardMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (shouldReduceMotion || standalone) return;
    if (
      typeof window !== 'undefined' &&
      !window.matchMedia('(hover: hover) and (pointer: fine)').matches
    ) {
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    mouseX.set((e.clientX - rect.left) / rect.width - 0.5);
    mouseY.set((e.clientY - rect.top) / rect.height - 0.5);
    if (!isHovered) setIsHovered(true);
  };

  function handleCardMouseLeave() {
    mouseX.set(0);
    mouseY.set(0);
    setIsHovered(false);
  }

  // Name formatting: first name roman Cormorant, surname bold spaced Cinzel uppercase
  const nameParts = founder.name.trim().split(/\s+/);
  const firstName = nameParts.slice(0, -1).join(' ') || nameParts[0] || '';
  const lastName = nameParts.length > 1 ? nameParts[nameParts.length - 1].toUpperCase() : '';
  const isLongName = founder.name.length > 18;

  const origin = founder.location;
  const stackY = index * CARD_STACK_STEP;
  // Blue glow (or violet in Atelier) shows for a freshly received card and for the long-press selection
  const hasGlow = isContextSelected || isJustReceived;

  return (
    <motion.div
      initial={
        shouldReduceMotion
          ? { opacity: 0 }
          : standalone
          ? { opacity: 0, scale: 0.96, y: 10 }
          : isJustReceived
          ? { opacity: 0, y: -32, scale: 0.96 }
          : { opacity: 0, y: 20, scale: 0.98 }
      }
      animate={{
        opacity: isBackgroundDimmed ? 0.16 : 1,
        y: 0,
        scale: isPressing && !shouldReduceMotion ? 0.985 : 1,
        zIndex: standalone ? 10 : index + 10,
      }}
      exit={{ opacity: 0, scale: 0.94, y: -16, transition: { duration: 0.18 } }}
      whileHover={shouldReduceMotion || standalone ? undefined : { y: -10, scale: 1.008 }}
      transition={
        shouldReduceMotion
          ? { duration: 0.12 }
          : {
              opacity: { duration: 0.22, ease: [0.22, 1, 0.36, 1] },
              y: { type: 'spring', stiffness: 280, damping: 28 },
              scale: { duration: 0.18 },
            }
      }
      style={
        standalone
          ? {
              position: 'relative',
              touchAction: 'manipulation',
              WebkitTouchCallout: 'none',
            }
          : {
              position: 'absolute',
              top: stackY,
              left: 0,
              right: 0,
              rotateX: shouldReduceMotion ? 0 : rotateX,
              rotateY: shouldReduceMotion ? 0 : rotateY,
              transformPerspective: 1100,
              touchAction: 'pan-y',
              WebkitTouchCallout: 'none',
            }
      }
      className={`w-full origin-top ${standalone ? 'cursor-default' : 'cursor-pointer'}`}
      onMouseMove={handleCardMouseMove}
      onMouseLeave={handleCardMouseLeave}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={clearPressTimer}
      onPointerCancel={clearPressTimer}
      onPointerLeave={clearPressTimer}
      onContextMenu={(e) => {
        if (!onLongPress || standalone) return;
        // Stop the browser's own menu (touch long-press / right-click) and use ours
        e.preventDefault();
        if (!longPressFiredRef.current) fireLongPress();
      }}
      onClick={(e) => {
        if (standalone) {
          e.stopPropagation();
          return;
        }
        // A long press must not also open the card when the finger lifts
        if (longPressFiredRef.current || Date.now() < suppressClickUntilRef.current) {
          e.preventDefault();
          e.stopPropagation();
          longPressFiredRef.current = false;
          return;
        }
        handleCardMouseLeave();
        onSelect();
      }}
      role={standalone ? undefined : 'button'}
      tabIndex={standalone ? undefined : 0}
      aria-label={
        standalone ? undefined : `Open ${founder.name}, ${founder.role} at ${founder.company}`
      }
      onKeyDown={
        standalone
          ? undefined
          : (e) => {
              if (onLongPress && (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10'))) {
                e.preventDefault();
                fireLongPress();
                return;
              }
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleCardMouseLeave();
                onSelect();
              }
            }
      }
    >
      <motion.div
        animate={
          hasGlow && !shouldReduceMotion
            ? {
                // Glow colour follows the active version (blue = free, violet = Atelier)
                boxShadow: (() => {
                  const glow =
                    typeof document !== 'undefined' &&
                    document.documentElement.getAttribute('data-tier') === 'atelier'
                      ? '139,92,246'
                      : '56,189,248';
                  return [
                    `0 0 24px rgba(${glow},0.52), 0 0 54px rgba(${glow},0.2), 0 18px 42px rgba(0,0,0,0.96)`,
                    `0 0 42px rgba(${glow},0.82), 0 0 74px rgba(${glow},0.34), 0 20px 48px rgba(0,0,0,0.96)`,
                    `0 0 26px rgba(${glow},0.56), 0 0 54px rgba(${glow},0.22), 0 18px 42px rgba(0,0,0,0.96)`,
                  ];
                })(),
              }
            : undefined
        }
        transition={
          hasGlow && !shouldReduceMotion
            ? { duration: 1.6, repeat: Infinity, ease: 'easeInOut' }
            : undefined
        }
        className={`w-full rounded-[20px] px-5 py-4 sm:px-7 sm:py-5 obsidian-card-stock font-card-sans text-[#f8fafc] border select-none relative overflow-hidden flex flex-col justify-between transition-all duration-300 ${
          isContextSelected
            ? 'border-[#38bdf8] ring-1 ring-[#38bdf8]/60 shadow-[0_0_34px_rgba(56,189,248,0.68),0_20px_48px_rgba(0,0,0,0.96),inset_0_1px_0_rgba(186,230,253,0.75)]'
            : isJustReceived
            ? 'border-[#38bdf8] shadow-[0_0_34px_rgba(56,189,248,0.65),0_14px_38px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(56,189,248,0.7)]'
            : isPressing
            ? 'border-[#38bdf8]/65 shadow-[0_0_20px_rgba(56,189,248,0.28),0_16px_40px_rgba(0,0,0,0.96)]'
            : isFrontCard
            ? 'border-[rgba(248,250,252,0.22)] shadow-[0_16px_40px_rgba(0,0,0,0.96),inset_0_1px_0_rgba(248,250,252,0.28)]'
            : 'border-[rgba(248,250,252,0.16)] shadow-[0_12px_35px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(248,250,252,0.2)]'
        }`}
        style={{ minHeight: `${CARD_HEIGHT}px` }}
      >
        {/* Subtle inner aura & light sweep when newly scanned into the deck or selected via long press */}
        {hasGlow && (
          <>
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background: isContextSelected
                  ? 'radial-gradient(ellipse at 50% 0%, rgb(var(--accent-rgb, 56 189 248) / 0.24) 0%, rgb(var(--accent-rgb, 56 189 248) / 0.06) 50%, transparent 80%)'
                  : 'radial-gradient(ellipse at 50% 0%, rgb(var(--accent-rgb, 56 189 248) / 0.22) 0%, rgb(var(--accent-rgb, 56 189 248) / 0.05) 45%, transparent 75%)',
              }}
            />
            {isJustReceived && !shouldReduceMotion && (
              <motion.div
                initial={{ x: '-120%', opacity: 0.9 }}
                animate={{ x: '220%', opacity: 0 }}
                transition={{ duration: 1.25, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-y-0 w-1/2 pointer-events-none"
                style={{
                  background:
                    'linear-gradient(105deg, transparent 0%, rgb(var(--accent-rgb, 56 189 248) / 0.26) 45%, rgba(248, 250, 252, 0.22) 52%, transparent 100%)',
                }}
              />
            )}
          </>
        )}

        <motion.div
          className="absolute inset-0 pointer-events-none transition-opacity duration-200"
          style={{
            background: sheenBackground,
            opacity: isHovered ? 1 : 0,
          }}
        />
        <div
          className={`absolute top-0 left-0 right-0 ${
            hasGlow
              ? 'h-[2px] bg-[linear-gradient(to_right,transparent,#38bdf8,#e0f2fe,#38bdf8,transparent)]'
              : isFrontCard
              ? 'hairline-silver-bright'
              : 'hairline-silver opacity-80'
          }`}
        />

        {/* ================= TOP ROW ================= */}
        <div className="flex items-start justify-between gap-3">
          {isFrontCard ? (
            <div className="min-w-0 flex-1" />
          ) : (
            <div className="text-left min-w-0 flex-1 pr-2 space-y-0.5">
              <div className="font-card-serif text-[15px] sm:text-base text-[#f8fafc] leading-tight break-words">
                <span>{firstName}</span>{' '}
                <span className="font-card-cinzel font-bold text-[13px] sm:text-[14px] tracking-[0.2em]">
                  {lastName}
                </span>
              </div>
              <div className="text-[10px] uppercase tracking-[0.18em] text-[#b6bccb] leading-tight">
                {founder.role}
              </div>
              <div className="font-card-serif italic text-xs text-[#9aa0b0] leading-tight">
                {origin}
              </div>
            </div>
          )}

          {/* Top-right: Company Name Only (plus discreet Pin indicator if pinned) */}
          <div className="flex items-start gap-1 max-w-[56%] shrink-0">
            <div className="text-right min-w-0">
              <div className="inline-flex items-center justify-end gap-1.5 font-card-serif italic text-xs sm:text-sm text-[#e2e8f0] tracking-wide leading-snug break-words">
                {founder.isPinned && (
                  <Pin
                    className="w-3 h-3 text-[#38bdf8] shrink-0 not-italic"
                    strokeWidth={1.75}
                    aria-label="Pinned contact"
                  />
                )}
                <span>{founder.company}</span>
              </div>
            </div>

            {/* Visible "more actions" button: same sheet as long-press, for discoverability,
                mouse and keyboard users. The ::before enlarges the tap area to ~44px. */}
            {onLongPress && !standalone && (
              <button
                type="button"
                aria-label={`More actions for ${founder.name}`}
                title="More actions"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  handleCardMouseLeave();
                  onLongPress();
                }}
                onKeyDown={(e) => e.stopPropagation()}
                className="relative -mt-1 -mr-1.5 w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-[#b6bccb] hover:text-[#38bdf8] hover:bg-[rgba(248,250,252,0.08)] focus-visible:outline-2 focus-visible:outline-[#38bdf8] transition-colors before:absolute before:-inset-2 before:content-['']"
              >
                <Ellipsis className="w-4 h-4" strokeWidth={1.75} />
              </button>
            )}
          </div>
        </div>

        {/* ================= CENTER: LUXURY ROMAN NAME & POSITION BELOW ================= */}
        <div className="my-auto py-3 text-center px-2">
          <h2
            className={`font-card-serif ${
              isLongName ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-[28px]'
            } text-[#f8fafc] font-normal leading-tight break-words drop-shadow-sm`}
          >
            <span>{firstName}</span>{' '}
            <span className="font-card-cinzel font-bold text-[0.86em] tracking-[0.22em] text-silver-bright">
              {lastName}
            </span>
          </h2>

          <div className="text-[10px] sm:text-[11px] uppercase tracking-[0.2em] text-[#b6bccb] mt-2 font-medium leading-snug">
            {founder.role}
          </div>
        </div>

        {/* ================= BOTTOM ROW: ORIGIN LEFT, PHONE RIGHT ================= */}
        <div className="flex items-end justify-between gap-4 pt-1">
          <div className="font-card-serif italic text-xs text-[#b6bccb] leading-tight">
            {origin}
          </div>

          {founder.phone && (
            <div className="text-xs text-[#b6bccb] tracking-wide shrink-0">
              {founder.phone}
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};

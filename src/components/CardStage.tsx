import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
  useReducedMotion,
} from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Mail,
  Calendar,
  Phone,
  RotateCw,
  Trash2,
  Copy,
  Check,
  Pin,
  MessageCircle,
  ArrowUpRight,
} from 'lucide-react';
import { FounderProfile } from '../types';
import { buildWhatsAppChatUrl } from '../utils/contactLinks';
import { loadSavedNote, saveNote } from '../utils/nfcPayload';
import { TappdLogo } from './TappdLogo';
import { HoldToConfirmButton } from './HoldToConfirmButton';
import { MetContextLine } from './MetContextLine';
import { PolaroidSnap } from './PolaroidSnap';
import { GlobeCard } from './GlobeCard';

// Scroll-collapse of the quick-look area (px of page scroll over which each part collapses)
const STAGE_GAP_PX = 20; // matches `gap-5` between the quick-look items
const QUICK_STRIP_HEIGHT_PX = 48;
const QUICK_STRIP_COLLAPSE_PX = 72;
const SCROLL_HINT_HEIGHT_PX = 44;
const SCROLL_HINT_COLLAPSE_PX = 52;
const QUICK_VIEW_COLLAPSE_PX = 160;

interface CardStageProps {
  founder: FounderProfile;
  availableDecks?: string[];
  onChangeDeck?: (id: string, deck: string) => void;
  onTogglePin?: (id: string) => void;
  onClose: () => void;
  onRemove: (id: string) => void;
  onUpdateNotes: (id: string, notes: string) => void;
}

export const CardStage: React.FC<CardStageProps> = ({
  founder,
  availableDecks = [],
  onChangeDeck,
  onTogglePin,
  onClose,
  onRemove,
  onUpdateNotes,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const [isFlipped, setIsFlipped] = useState(false);
  const [hapticStage, setHapticStage] = useState<'idle' | 'press' | 'snap'>('idle');
  const [isHovered, setIsHovered] = useState(false);
  const [showDeleteSheet, setShowDeleteSheet] = useState(false);
  const [copiedField, setCopiedField] = useState<'email' | 'phone' | null>(null);
  const savedDeck = founder.deck || availableDecks[0] || 'Founders';
  const [pendingDeck, setPendingDeck] = useState(savedDeck);
  const sliderTrackRef = useRef<HTMLDivElement>(null);
  const [notesText, setNotesText] = useState(() => loadSavedNote(founder.id, founder.privateNotes));
  const [noteStatus, setNoteStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [isDetailsRevealed, setIsDetailsRevealed] = useState(false);
  const [hasScrolledPastQuickStrip, setHasScrolledPastQuickStrip] = useState(false);
  const detailsSectionRef = useRef<HTMLDivElement>(null);
  const quickViewRef = useRef<HTMLDivElement>(null);
  const flipTimerRef = useRef<number | null>(null);
  const noteDebounceRef = useRef<number | null>(null);

  // Smooth scroll-linked transitions for natural fade-out & reveal
  const { scrollY } = useScroll();
  const smoothScrollY = useSpring(scrollY, { stiffness: 170, damping: 28, mass: 0.55 });
  const quickStripOpacity = useTransform(smoothScrollY, [0, 72], [1, 0]);
  const quickStripY = useTransform(smoothScrollY, [0, 72], [0, -14]);
  const quickStripScale = useTransform(smoothScrollY, [0, 72], [1, 0.97]);
  const scrollHintOpacity = useTransform(smoothScrollY, [0, 52], [1, 0]);
  const scrollHintY = useTransform(smoothScrollY, [0, 52], [0, -10]);
  const detailsOpacity = useTransform(smoothScrollY, [18, 136], [0, 1]);
  const detailsY = useTransform(smoothScrollY, [18, 136], [26, 0]);

  // Collapse (not just fade) the quick-action strip, the scroll hint and the spare viewport
  // height as the page scrolls, so the profile details rise up into the freed space.
  // At rest (scrollY = 0) every value is 'auto' / 'visible' so nothing is clipped.
  const quickStripHeight = useTransform(smoothScrollY, (v) =>
    v <= 0 ? 'auto' : `${Math.max(0, QUICK_STRIP_HEIGHT_PX * (1 - v / QUICK_STRIP_COLLAPSE_PX))}px`
  );
  const quickStripMarginTop = useTransform(smoothScrollY, (v) =>
    `${-STAGE_GAP_PX * Math.min(Math.max(v / QUICK_STRIP_COLLAPSE_PX, 0), 1)}px`
  );
  const quickStripOverflow = useTransform(smoothScrollY, (v) => (v <= 0 ? 'visible' : 'hidden'));
  const scrollHintHeight = useTransform(smoothScrollY, (v) =>
    v <= 0 ? 'auto' : `${Math.max(0, SCROLL_HINT_HEIGHT_PX * (1 - v / SCROLL_HINT_COLLAPSE_PX))}px`
  );
  const scrollHintMarginTop = useTransform(smoothScrollY, (v) =>
    `${-STAGE_GAP_PX * Math.min(Math.max(v / SCROLL_HINT_COLLAPSE_PX, 0), 1)}px`
  );
  const scrollHintOverflow = useTransform(smoothScrollY, (v) => (v <= 0 ? 'visible' : 'hidden'));
  const quickViewMinHeight = useTransform(
    smoothScrollY,
    (v) => `calc((100dvh - var(--stage-chrome)) * ${1 - Math.min(Math.max(v / QUICK_VIEW_COLLAPSE_PX, 0), 1)})`
  );

  // The quick-look area collapses while scrolling; stop the browser's scroll anchoring from
  // "correcting" the scroll position as that content above the fold changes height.
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.style.overflowAnchor;
    root.style.overflowAnchor = 'none';
    return () => {
      root.style.overflowAnchor = previous;
    };
  }, []);

  // Ensure the stage always opens cleanly at the top quick-look view
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    setIsDetailsRevealed(false);
    setHasScrolledPastQuickStrip(false);
  }, [founder.id]);

  // Track scroll threshold for pointer-events, accessibility, and reduced-motion fallback
  useEffect(() => {
    const getScrollTop = () =>
      Math.max(
        window.scrollY || 0,
        window.pageYOffset || 0,
        document.documentElement?.scrollTop || 0,
        document.body?.scrollTop || 0
      );

    const handleScroll = () => {
      const y = getScrollTop();
      setIsDetailsRevealed((prev) => {
        if (!prev && y > 18) return true;
        if (prev && y <= 4) return false;
        return prev;
      });
      setHasScrolledPastQuickStrip(y > 68);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    document.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      window.removeEventListener('scroll', handleScroll);
      document.removeEventListener('scroll', handleScroll);
    };
  }, [founder.id]);

  const handleScrollToMoreInfo = () => {
    const details = detailsSectionRef.current;
    const quickView = quickViewRef.current;
    const cardBlock = quickView?.firstElementChild as HTMLElement | null;
    if (!details || !quickView || !cardBlock) return;
    const behavior = shouldReduceMotion ? 'auto' : 'smooth';

    // The quick-look area shrinks as we scroll, so aim for where the details will sit once
    // it has fully collapsed (card block + its vertical padding) rather than where they are now.
    const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
    const detailsDocTop = details.getBoundingClientRect().top + scrollTop;
    const collapsedQuickViewHeight = cardBlock.offsetHeight + 32;
    const collapsedDetailsTop =
      detailsDocTop - Math.max(0, quickView.offsetHeight - collapsedQuickViewHeight);
    const target = Math.max(QUICK_VIEW_COLLAPSE_PX, collapsedDetailsTop - 96);
    window.scrollTo({ top: target, behavior });
  };

  useEffect(() => {
    setPendingDeck(founder.deck || availableDecks[0] || 'Founders');
  }, [founder.id, founder.deck, availableDecks]);

  useEffect(() => {
    setNotesText(loadSavedNote(founder.id, founder.privateNotes));
  }, [founder.id, founder.privateNotes]);

  useEffect(() => {
    return () => {
      if (flipTimerRef.current) window.clearTimeout(flipTimerRef.current);
      if (noteDebounceRef.current) window.clearTimeout(noteDebounceRef.current);
    };
  }, []);

  // Esc = same as the back arrow
useEffect(() => {
  const handleEsc = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    const target = e.target as HTMLElement | null;
    // Don't leave the card while someone is typing in the notes box
    if (target && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT')) return;
    onClose();
  };
  window.addEventListener('keydown', handleEsc);
  return () => window.removeEventListener('keydown', handleEsc);
}, [onClose]);

  // Desktop 3D tilt motion values
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const tiltSpring = { stiffness: 260, damping: 24, mass: 0.6 };

  const rotateX = useSpring(useTransform(mouseY, [-0.5, 0.5], [5, -5]), tiltSpring);
  const rotateY = useSpring(useTransform(mouseX, [-0.5, 0.5], [-6, 6]), tiltSpring);
  const sheenX = useSpring(useTransform(mouseX, [-0.5, 0.5], [15, 85]), tiltSpring);
  const sheenY = useSpring(useTransform(mouseY, [-0.5, 0.5], [15, 85]), tiltSpring);
  const sheenBackground = useTransform(
    [sheenX, sheenY],
    ([x, y]) =>
      `radial-gradient(circle 240px at ${x}% ${y}%, rgba(248, 250, 252, 0.14), rgb(var(--accent-rgb, 56 189 248) / 0.05) 45%, transparent 75%)`
  );

  const handleCardMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (shouldReduceMotion) return;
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

  const handleCardMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
    setIsHovered(false);
  };

  const nameParts = founder.name.trim().split(/\s+/);
  const firstName = nameParts.slice(0, -1).join(' ') || nameParts[0] || '';
  const lastName = nameParts.length > 1 ? nameParts[nameParts.length - 1].toUpperCase() : '';
  const isLongName = founder.name.length > 18;

  const origin = founder.location;
  const shortNfcCode = founder.metAt?.nfcUid || '8492';
  const cuffLocation = founder.metAt?.sleeveLocation === 'right-cuff' ? 'right-cuff' : 'left-cuff';
  const whatsappUrl = buildWhatsAppChatUrl(founder);
  const firstContactName = firstName || founder.name.trim();
  const descriptionText =
    founder.bio?.trim() ||
    founder.tagline?.trim() ||
    `${founder.role} at ${founder.company}, based in ${founder.location}.`;

  const formattedMetDate = (() => {
    const raw = founder.metAt?.date || '';
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime()) && raw.includes('-')) {
      return parsed.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    }
    return raw;
  })();

  const handleCopyContact = (field: 'email' | 'phone', value: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(value);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 1800);
    }
  };

  const handleFlip = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (shouldReduceMotion) {
      setIsFlipped((prev) => !prev);
      return;
    }
    if (flipTimerRef.current) window.clearTimeout(flipTimerRef.current);
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(12);
    }

    setHapticStage('press');
    flipTimerRef.current = window.setTimeout(() => {
      setIsFlipped((prev) => !prev);
      setHapticStage('snap');
      flipTimerRef.current = window.setTimeout(() => {
        setHapticStage('idle');
      }, 240);
    }, 55);
  };

  const handleNotesChange = (value: string) => {
    setNotesText(value);
    setNoteStatus('saving');
    if (noteDebounceRef.current) window.clearTimeout(noteDebounceRef.current);
    noteDebounceRef.current = window.setTimeout(() => {
      saveNote(founder.id, value);
      onUpdateNotes(founder.id, value);
      setNoteStatus('saved');
    }, 400);
  };

  return (
    <motion.div
      initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: shouldReduceMotion ? 0.1 : 0.26, ease: [0.22, 1, 0.36, 1] }}
      className="w-full min-h-[100dvh] text-[#f8fafc] flex flex-col relative select-none pt-[env(safe-area-inset-top,0px)] sm:pt-0 [--stage-chrome:calc(env(safe-area-inset-top,0px)+env(safe-area-inset-bottom,0px)+50px)] sm:[--stage-chrome:82px]"
      style={{
        background: 'linear-gradient(180deg, #0b0c13 0%, #030305 100%)',
        paddingBottom: 'calc(11rem + env(safe-area-inset-bottom, 0px))',
      }}
    >
      {/* Tablet / desktop header (>= 640px): Back Chevron Top-Left + Tappd Logo Top-Right.
          Phones (< 640px) have no header: their Back button lives bottom-left (see below). */}
      <header
        className="hidden sm:flex sticky top-0 z-30 bg-[#07080c]/92 backdrop-blur-md px-5 pb-3.5 items-center justify-between border-b border-[rgba(248,250,252,0.1)]"
        style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 14px)' }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Back to wallet deck"
          className="min-w-[44px] min-h-[44px] rounded-full bg-[#11131b] border border-[rgba(248,250,252,0.16)] hover:border-[#f8fafc] text-[#f8fafc] flex items-center justify-center transition-all active:scale-95"
        >
          <ChevronLeft className="w-5 h-5" strokeWidth={1.5} />
        </button>

        <TappdLogo size="sm" align="right" />
      </header>

      {/* Phones only: Back button bottom-left, level with the floating menu button on the right.
          Portalled to <body> so the card's entrance transform can't offset a fixed element. */}
      {createPortal(
        <>
          <div
            aria-hidden="true"
            className="sm:hidden fixed top-0 inset-x-0 z-30 bg-[#07080c]/92 backdrop-blur-md pointer-events-none"
            style={{ height: 'env(safe-area-inset-top, 0px)' }}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Back to wallet deck"
            className="sm:hidden fixed left-5 z-40 w-14 h-14 rounded-full bg-[#12141c] border border-slate-500/70 text-[#f8fafc] flex items-center justify-center shadow-[0_8px_24px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.18)] transition-all duration-200 active:scale-90"
            style={{ bottom: 'calc(24px + env(safe-area-inset-bottom, 0px))' }}
          >
            <ChevronLeft className="w-5 h-5" strokeWidth={1.5} />
          </button>
        </>,
        document.body
      )}

      {/* Scrollable Stage + Profile Body */}
      <div className="flex-1 px-5 sm:px-6 pt-3 max-w-md sm:max-w-lg mx-auto w-full">
        {/* ================= INITIAL QUICK-LOOK VIEWPORT ================= */}
        <motion.div
          ref={quickViewRef}
          style={shouldReduceMotion ? undefined : { minHeight: quickViewMinHeight }}
          className={`${
            shouldReduceMotion
              ? isDetailsRevealed
                ? 'min-h-0'
                : 'min-h-[calc(100dvh-var(--stage-chrome))]'
              : ''
          } flex flex-col items-center justify-center py-4 gap-5`}
        >
          {/* 3D FLIPPABLE CARD STAGE */}
          <div className="w-full flex flex-col items-center">
          <div
            className="w-full max-w-[356px] perspective-1200 cursor-pointer"
            onClick={handleFlip}
            onMouseMove={handleCardMouseMove}
            onMouseLeave={handleCardMouseLeave}
            role="button"
            tabIndex={0}
            aria-label={
              isFlipped
                ? 'Flip card to front face'
                : 'Flip card to inspect NFC credentials and details'
            }
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleFlip(e as unknown as React.MouseEvent);
              }
            }}
          >
            <motion.div
              style={
                shouldReduceMotion
                  ? undefined
                  : {
                      rotateX,
                      rotateY,
                      transformStyle: 'preserve-3d',
                    }
              }
              animate={
                shouldReduceMotion
                  ? undefined
                  : {
                      scale: hapticStage === 'press' ? 0.965 : hapticStage === 'snap' ? 1.028 : 1,
                    }
              }
              transition={{ type: 'spring', stiffness: 480, damping: 24, mass: 0.55 }}
              className="w-full"
            >
              {shouldReduceMotion ? (
                <div className="relative w-full min-h-[320px] sm:min-h-[360px] rounded-[24px] shadow-[0_26px_60px_rgba(0,0,0,0.95)]">
                  <AnimatePresence mode="wait">
                    {!isFlipped ? (
                      <motion.div
                        key="front-rm"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.15 }}
                        className="w-full min-h-[320px] sm:min-h-[360px] rounded-[24px] p-6 sm:p-7 obsidian-card-stock font-card-sans border border-[rgba(248,250,252,0.2)] flex flex-col justify-between relative overflow-hidden"
                      >
                        <div className="absolute top-0 left-0 right-0 hairline-silver-bright" />
                        <div className="flex justify-end">
                          <span className="font-card-serif italic text-sm text-[#e2e8f0] text-right leading-snug break-words max-w-[65%]">
                            {founder.company}
                          </span>
                        </div>
                        <div className="my-auto text-center px-2">
                          <div className="font-card-serif text-[36px] leading-none text-[#f8fafc] font-normal">
                            {firstName}
                          </div>
                          <div className="font-card-cinzel text-[22px] font-bold tracking-[0.24em] text-silver-bright mt-1.5 break-words">
                            {lastName}
                          </div>
                          <div className="w-16 mx-auto my-3.5 hairline-silver" />
                          <div className="text-[11px] uppercase tracking-[0.22em] text-[#b6bccb]">
                            {founder.role}
                          </div>
                        </div>
                        <div className="flex items-end justify-between text-xs text-[#b6bccb]">
                          <span className="font-card-serif italic">{origin}</span>
                          {founder.phone && <span>{founder.phone}</span>}
                        </div>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="back-rm"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.15 }}
                        className="w-full min-h-[320px] sm:min-h-[360px] rounded-[24px] p-6 sm:p-7 obsidian-card-stock font-card-sans border border-[rgba(248,250,252,0.2)] flex flex-col justify-between relative overflow-hidden"
                      >
                        <div className="absolute top-0 left-0 right-0 hairline-silver" />
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/70 border border-[#38bdf8]/65 text-[#38bdf8] font-mono-code text-xs font-semibold">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#38bdf8]" />
                            NFC #{shortNfcCode}
                          </span>
                          <span className="font-mono-code text-[11px] text-[#9aa0b0]">
                            {cuffLocation}
                          </span>
                        </div>
                        <div className="space-y-3 my-auto py-3 text-left">
                          <div>
                            <div className="font-card-serif text-lg text-[#f8fafc] leading-snug">
                              {founder.name}
                            </div>
                            <div className="text-[11px] uppercase tracking-[0.16em] text-[#9aa0b0] mt-0.5">
                              {founder.role} · {founder.company}
                            </div>
                          </div>
                          <div className="hairline-silver" />
                          <p className="font-card-serif italic text-lg leading-snug text-[#f8fafc] line-clamp-3">
                            &ldquo;{founder.oneLinerPitch || descriptionText}&rdquo;
                          </p>
                          {founder.tagline && founder.tagline !== founder.oneLinerPitch && (
                            <p className="text-xs text-[#b6bccb] leading-relaxed line-clamp-2">
                              {founder.tagline}
                            </p>
                          )}
                        </div>
                        <div className="pt-2.5 border-t border-[rgba(248,250,252,0.14)] flex items-center justify-between text-[11px] text-[#b6bccb]">
                          <span className="uppercase tracking-[0.16em] text-[#9aa0b0]">Met at</span>
                          <span className="text-right truncate max-w-[210px]">
                            {founder.metAt.event} · {formattedMetDate}
                          </span>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ) : (
                <motion.div
                  animate={{ rotateY: isFlipped ? 180 : 0 }}
                  transition={{ type: 'spring', stiffness: 185, damping: 22, mass: 0.9 }}
                  className="w-full min-h-[320px] sm:min-h-[360px] transform-style-3d relative rounded-[24px] shadow-[0_26px_60px_rgba(0,0,0,0.95)]"
                >
                  {/* ================= FRONT FACE ================= */}
                  <div className="w-full h-full min-h-[320px] sm:min-h-[360px] rounded-[24px] p-6 sm:p-7 obsidian-card-stock font-card-sans text-[#f8fafc] border border-[rgba(248,250,252,0.2)] backface-hidden select-none relative overflow-hidden flex flex-col justify-between shadow-[inset_0_1px_0_rgba(248,250,252,0.25)]">
                    <motion.div
                      className="absolute inset-0 pointer-events-none transition-opacity duration-200"
                      style={{
                        background: sheenBackground,
                        opacity: isHovered ? 1 : 0,
                      }}
                    />
                    <div className="absolute top-0 left-0 right-0 hairline-silver-bright" />

                    <div className="flex items-start justify-end">
                      <span className="font-card-serif italic text-base text-[#e2e8f0] text-right leading-snug break-words max-w-[65%]">
                        {founder.company}
                      </span>
                    </div>

                    <div className="my-auto text-center px-2 py-4">
                      <div className="font-card-serif text-[36px] sm:text-[42px] leading-none text-[#f8fafc] font-normal">
                        {firstName}
                      </div>
                      {lastName && (
                        <div
                          className={`font-card-cinzel ${
                            isLongName ? 'text-[20px] sm:text-[23px]' : 'text-[24px] sm:text-[26px]'
                          } font-bold tracking-[0.24em] text-silver-bright mt-1.5 leading-tight break-words`}
                        >
                          {lastName}
                        </div>
                      )}

                      <div className="w-16 mx-auto my-3.5 hairline-silver" />

                      <div className="text-[11px] uppercase tracking-[0.22em] text-[#b6bccb] font-medium leading-relaxed">
                        {founder.role}
                      </div>
                    </div>

                    <div className="flex items-end justify-between gap-4 pt-2">
                      <span className="font-card-serif italic text-sm text-[#b6bccb] leading-tight">
                        {origin}
                      </span>
                      {founder.phone && (
                        <span className="text-xs text-[#b6bccb] tracking-wide shrink-0">
                          {founder.phone}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* ================= BACK FACE (QUICK LOOK INTRO) ================= */}
                  <div className="w-full h-full min-h-[320px] sm:min-h-[360px] rounded-[24px] p-6 sm:p-7 obsidian-card-stock font-card-sans text-[#f8fafc] border border-[rgba(248,250,252,0.2)] rotate-y-180 backface-hidden absolute inset-0 select-none flex flex-col justify-between overflow-hidden shadow-[inset_0_1px_0_rgba(248,250,252,0.25)]">
                    <motion.div
                      className="absolute inset-0 pointer-events-none transition-opacity duration-200"
                      style={{
                        background: sheenBackground,
                        opacity: isHovered ? 1 : 0,
                      }}
                    />
                    <div className="absolute top-0 left-0 right-0 hairline-silver" />

                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/75 border border-[#38bdf8]/70 text-[#38bdf8] font-mono-code text-xs font-semibold shadow-[0_0_14px_rgba(56,189,248,0.28)]">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#38bdf8] animate-pulse" />
                        NFC #{shortNfcCode}
                      </span>

                      <div className="flex items-center gap-2">
                        <span className="font-mono-code text-[11px] text-[#9aa0b0]">
                          {cuffLocation}
                        </span>
                        <RotateCw className="w-3.5 h-3.5 text-[#9aa0b0]" strokeWidth={1.5} />
                      </div>
                    </div>

                    <div className="my-auto space-y-3 py-2 text-left">
                      <div>
                        <div className="font-card-serif text-lg sm:text-xl text-[#f8fafc] leading-snug">
                          {founder.name}
                        </div>
                        <div className="text-[11px] uppercase tracking-[0.16em] text-[#9aa0b0] mt-0.5">
                          {founder.role} · {founder.company}
                        </div>
                      </div>

                      <div className="hairline-silver" />

                      <p className="font-card-serif italic text-lg leading-snug text-[#f8fafc] line-clamp-3">
                        &ldquo;{founder.oneLinerPitch || descriptionText}&rdquo;
                      </p>

                      {founder.tagline && founder.tagline !== founder.oneLinerPitch && (
                        <p className="text-xs text-[#b6bccb] leading-relaxed line-clamp-2">
                          {founder.tagline}
                        </p>
                      )}
                    </div>

                    <div className="pt-2.5 border-t border-[rgba(248,250,252,0.14)] flex items-center justify-between gap-2 text-xs text-[#b6bccb]">
                      <span className="text-[10px] uppercase tracking-[0.18em] text-[#9aa0b0] shrink-0">
                        Met at
                      </span>
                      <span className="text-right truncate">
                        {founder.metAt.event} · {formattedMetDate}
                      </span>
                    </div>
                  </div>
                </motion.div>
              )}
            </motion.div>
          </div>

          </div>

          {/* Immediate 1-Tap Conversation Strip (smoothly fades out as user scrolls down) */}
          <motion.div
            aria-hidden={isDetailsRevealed}
            style={
              shouldReduceMotion
                ? undefined
                : {
                    opacity: quickStripOpacity,
                    y: quickStripY,
                    scale: quickStripScale,
                    height: quickStripHeight,
                    marginTop: quickStripMarginTop,
                    overflow: quickStripOverflow,
                  }
            }
            animate={
              shouldReduceMotion
                ? {
                    opacity: isDetailsRevealed ? 0 : 1,
                    height: isDetailsRevealed ? 0 : 'auto',
                    marginTop: isDetailsRevealed ? -STAGE_GAP_PX : 0,
                    overflow: isDetailsRevealed ? 'hidden' : 'visible',
                  }
                : undefined
            }
            transition={shouldReduceMotion ? { duration: 0.12 } : undefined}
            className={`w-full ${
              isDetailsRevealed ? 'pointer-events-none select-none' : ''
            } ${hasScrolledPastQuickStrip ? 'invisible' : 'visible'}`}
          >
            <div className="grid grid-cols-3 gap-2.5 w-full">
              {whatsappUrl ? (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  tabIndex={isDetailsRevealed ? -1 : undefined}
                  className="min-h-[48px] px-3 rounded-2xl bg-[#0b1611] border border-[#25D366]/45 hover:border-[#25D366] hover:shadow-[0_0_20px_rgba(37,211,102,0.28)] text-[#f8fafc] text-xs font-medium flex items-center justify-center gap-2 whitespace-nowrap transition-all duration-200 active:scale-[0.98]"
                >
                  <MessageCircle className="w-4 h-4 text-[#25D366] shrink-0" strokeWidth={1.8} />
                  <span>WhatsApp</span>
                </a>
              ) : (
                <div
                  aria-disabled="true"
                  title="No phone number saved for WhatsApp"
                  className="min-h-[48px] px-3 rounded-2xl bg-[#090a0f] border border-[rgba(248,250,252,0.08)] text-[#8b91a1]/60 text-xs font-medium flex items-center justify-center gap-2 whitespace-nowrap select-none"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                  <span>WhatsApp</span>
                </div>
              )}

              {founder.phone ? (
                <a
                  href={`tel:${founder.phone.replace(/\s+/g, '')}`}
                  tabIndex={isDetailsRevealed ? -1 : undefined}
                  className="min-h-[48px] px-3 rounded-2xl bg-[#090a0f] border border-[rgba(248,250,252,0.16)] hover:border-[#38bdf8]/75 hover:shadow-[0_0_18px_rgba(56,189,248,0.22)] text-[#f8fafc] text-xs font-medium flex items-center justify-center gap-2 whitespace-nowrap transition-all duration-200 active:scale-[0.98]"
                >
                  <Phone className="w-4 h-4 text-[#38bdf8] shrink-0" strokeWidth={1.6} />
                  <span>Call</span>
                </a>
              ) : (
                <div
                  aria-disabled="true"
                  className="min-h-[48px] px-3 rounded-2xl bg-[#090a0f] border border-[rgba(248,250,252,0.08)] text-[#8b91a1]/60 text-xs font-medium flex items-center justify-center gap-2 whitespace-nowrap select-none"
                >
                  <Phone className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                  <span>Call</span>
                </div>
              )}

              {founder.email ? (
                <a
                  href={`mailto:${founder.email}`}
                  tabIndex={isDetailsRevealed ? -1 : undefined}
                  className="min-h-[48px] px-3 rounded-2xl bg-[#090a0f] border border-[rgba(248,250,252,0.16)] hover:border-[#38bdf8]/75 hover:shadow-[0_0_18px_rgba(56,189,248,0.22)] text-[#f8fafc] text-xs font-medium flex items-center justify-center gap-2 whitespace-nowrap transition-all duration-200 active:scale-[0.98]"
                >
                  <Mail className="w-4 h-4 text-[#38bdf8] shrink-0" strokeWidth={1.6} />
                  <span>Email</span>
                </a>
              ) : (
                <div
                  aria-disabled="true"
                  className="min-h-[48px] px-3 rounded-2xl bg-[#090a0f] border border-[rgba(248,250,252,0.08)] text-[#8b91a1]/60 text-xs font-medium flex items-center justify-center gap-2 whitespace-nowrap select-none"
                >
                  <Mail className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                  <span>Email</span>
                </div>
              )}
            </div>
          </motion.div>

          {/* Scroll Down for More Info Trigger */}
          <motion.div
            aria-hidden={isDetailsRevealed}
            style={
              shouldReduceMotion
                ? undefined
                : {
                    opacity: scrollHintOpacity,
                    y: scrollHintY,
                    height: scrollHintHeight,
                    marginTop: scrollHintMarginTop,
                    overflow: scrollHintOverflow,
                  }
            }
            animate={
              shouldReduceMotion
                ? {
                    opacity: isDetailsRevealed ? 0 : 1,
                    height: isDetailsRevealed ? 0 : 'auto',
                    marginTop: isDetailsRevealed ? -STAGE_GAP_PX : 0,
                    overflow: isDetailsRevealed ? 'hidden' : 'visible',
                  }
                : undefined
            }
            transition={shouldReduceMotion ? { duration: 0.12 } : undefined}
            className={`flex items-center justify-center ${
              isDetailsRevealed ? 'pointer-events-none select-none' : ''
            } ${hasScrolledPastQuickStrip ? 'invisible' : 'visible'}`}
          >
            <button
              type="button"
              onClick={handleScrollToMoreInfo}
              tabIndex={isDetailsRevealed ? -1 : undefined}
              className="min-h-[44px] px-4 rounded-full border border-[rgba(248,250,252,0.12)] hover:border-[#38bdf8]/65 bg-[#090a0f]/80 text-xs text-[#9aa0b0] hover:text-[#f8fafc] flex items-center justify-center gap-2 transition-all duration-200"
            >
              <span>Scroll down for more info</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#38bdf8]" strokeWidth={1.7} />
            </button>
          </motion.div>
        </motion.div>

        {/* ================= ADDITIONAL USER DETAILS (PROGRESSIVELY REVEALED ON SCROLL) ================= */}
        <motion.div
          ref={detailsSectionRef}
          style={
            shouldReduceMotion
              ? undefined
              : {
                  opacity: detailsOpacity,
                  y: detailsY,
                }
          }
          animate={
            shouldReduceMotion
              ? { opacity: isDetailsRevealed ? 1 : 0 }
              : undefined
          }
          transition={shouldReduceMotion ? { duration: 0.14 } : undefined}
          aria-hidden={!isDetailsRevealed}
          className={`space-y-5 scroll-mt-24 pt-2 ${
            isDetailsRevealed ? 'pointer-events-auto' : 'pointer-events-none select-none'
          }`}
        >
          {/* 1. Identity & Description Immediately Visible */}
          <div className="p-5 rounded-2xl bg-[#090a0f] border border-[rgba(248,250,252,0.16)] space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h1 className="text-lg font-semibold tracking-tight text-[#f8fafc] leading-tight">
                  {founder.name}
                </h1>
                <p className="text-xs font-medium text-[#b6bccb] mt-1">
                  {founder.role} &middot; {founder.company}
                </p>
              </div>

              {onTogglePin && (
                <button
                  type="button"
                  onClick={() => onTogglePin(founder.id)}
                  aria-pressed={Boolean(founder.isPinned)}
                  aria-label={founder.isPinned ? 'Unpin card from front' : 'Pin card to front'}
                  className={`min-h-[44px] px-3.5 shrink-0 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition-all duration-200 ${
                    founder.isPinned
                      ? 'bg-[#11192a] border-[#38bdf8] text-[#f8fafc] shadow-[0_0_16px_rgba(56,189,248,0.32)]'
                      : 'bg-[#0d1018] border-[rgba(248,250,252,0.14)] text-[#b6bccb] hover:text-[#f8fafc] hover:border-[#38bdf8]/75 hover:shadow-[0_0_14px_rgba(56,189,248,0.22)]'
                  }`}
                >
                  <Pin
                    className={`w-3.5 h-3.5 ${founder.isPinned ? 'text-[#38bdf8]' : ''}`}
                    strokeWidth={1.6}
                  />
                  <span>{founder.isPinned ? 'Pinned' : 'Pin'}</span>
                </button>
              )}
            </div>

            <div className="hairline-silver opacity-60" />

            <div className="space-y-2">
              <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#9aa0b0] block">
                About
              </span>
              <p className="text-sm text-[#e2e8f0] leading-relaxed">{descriptionText}</p>
              {founder.oneLinerPitch && (
                <p className="text-[13px] italic text-[#b6bccb] leading-relaxed pt-1">
                  &ldquo;{founder.oneLinerPitch}&rdquo;
                </p>
              )}
            </div>
          </div>

          {/* Context cue (automatic): when / how you met. Delete this line to remove the feature. */}
          <MetContextLine founder={founder} />
          <PolaroidSnap founder={founder} />

          {/* 2. Category Slider with #38bdf8 Blue Hover Glow & Contextual Confirm Button */}
          {availableDecks.length > 0 && onChangeDeck && (() => {
            const hasPendingDeckChange = pendingDeck !== savedDeck;
            const slideBy = (direction: -1 | 1) => {
              if (!sliderTrackRef.current) return;
              sliderTrackRef.current.scrollBy({
                left: direction * 150,
                behavior: shouldReduceMotion ? 'auto' : 'smooth',
              });
            };

            return (
              <div className="p-5 rounded-2xl bg-[#090a0f] border border-[rgba(248,250,252,0.16)] space-y-3 transition-all duration-300 ease-out hover:border-[#38bdf8]/70 hover:shadow-[0_0_24px_rgba(56,189,248,0.22)]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] uppercase tracking-[0.18em] text-[#9aa0b0]">
                    Category
                  </span>
                  <span className="text-[11px] font-mono-code text-[#38bdf8]">
                    {hasPendingDeckChange ? `${pendingDeck} · Unconfirmed` : savedDeck}
                  </span>
                </div>

                {/* Horizontal Category Slider */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => slideBy(-1)}
                    aria-label="Slide categories left"
                    className="min-w-[34px] min-h-[40px] shrink-0 rounded-xl bg-[#0d1018] border border-[rgba(248,250,252,0.1)] text-[#9aa0b0] hover:text-[#f8fafc] hover:border-[#38bdf8]/70 hover:shadow-[0_0_12px_rgba(56,189,248,0.25)] flex items-center justify-center transition-all duration-200"
                  >
                    <ChevronLeft className="w-4 h-4" strokeWidth={1.5} />
                  </button>

                  <div
                    ref={sliderTrackRef}
                    role="listbox"
                    aria-label="Select individual category"
                    className="flex-1 min-w-0 flex items-center gap-2 overflow-x-auto no-scrollbar snap-x snap-mandatory scroll-smooth py-1.5 px-1"
                  >
                    {availableDecks.map((deckName) => {
                      const isSelected = pendingDeck === deckName;
                      return (
                        <button
                          key={deckName}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={(e) => {
                            setPendingDeck(deckName);
                            e.currentTarget.scrollIntoView({
                              behavior: shouldReduceMotion ? 'auto' : 'smooth',
                              inline: 'center',
                              block: 'nearest',
                            });
                          }}
                          className={`min-h-[40px] px-4 shrink-0 snap-center rounded-xl text-xs font-medium tracking-normal border transition-all duration-200 ease-out whitespace-nowrap ${
                            isSelected
                              ? 'bg-[#11192a] border-[#38bdf8] text-[#f8fafc] shadow-[0_0_18px_rgba(56,189,248,0.36)]'
                              : 'bg-[#0d1018] border-[rgba(248,250,252,0.12)] text-[#9aa0b0] hover:text-[#f8fafc] hover:bg-[#101828] hover:border-[#38bdf8]/80 hover:shadow-[0_0_16px_rgba(56,189,248,0.35)]'
                          }`}
                        >
                          {deckName}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => slideBy(1)}
                    aria-label="Slide categories right"
                    className="min-w-[34px] min-h-[40px] shrink-0 rounded-xl bg-[#0d1018] border border-[rgba(248,250,252,0.1)] text-[#9aa0b0] hover:text-[#f8fafc] hover:border-[#38bdf8]/70 hover:shadow-[0_0_12px_rgba(56,189,248,0.25)] flex items-center justify-center transition-all duration-200"
                  >
                    <ChevronRight className="w-4 h-4" strokeWidth={1.5} />
                  </button>
                </div>

                {/* Confirm Button: Appears when category changes, disappears immediately after confirming */}
                <AnimatePresence initial={false}>
                  {hasPendingDeckChange && (
                    <motion.div
                      initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                      animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, height: 'auto' }}
                      exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => onChangeDeck(founder.id, pendingDeck)}
                        className="w-full min-h-[44px] mt-1 rounded-xl bg-[#11192a] border border-[#38bdf8] text-[#f8fafc] text-xs font-semibold tracking-wide flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(56,189,248,0.35)] hover:bg-[#152238] hover:shadow-[0_0_24px_rgba(56,189,248,0.5)] transition-all duration-200"
                      >
                        <Check className="w-4 h-4 text-[#38bdf8]" strokeWidth={1.7} />
                        <span>Confirm Category · {pendingDeck}</span>
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })()}

          {/* 3. Direct Contact: Email & Phone Number Available Directly */}
          <div className="p-5 rounded-2xl bg-[#090a0f] border border-[rgba(248,250,252,0.16)] space-y-3">
            <span className="text-[10px] uppercase tracking-[0.18em] text-[#9aa0b0] block">
              Direct Contact
            </span>

            <div className="space-y-2.5">
              {/* Email Row */}
              <div className="flex items-stretch gap-2">
                {founder.email ? (
                  <>
                    <a
                      href={`mailto:${founder.email}`}
                      className="flex-1 min-w-0 min-h-[52px] px-4 py-2.5 rounded-xl bg-[#0d0f17] border border-[rgba(248,250,252,0.14)] hover:border-[#38bdf8]/75 hover:shadow-[0_0_18px_rgba(56,189,248,0.22)] flex items-center gap-3 transition-all duration-200"
                    >
                      <Mail className="w-4 h-4 text-[#38bdf8] shrink-0" strokeWidth={1.5} />
                      <div className="min-w-0 flex-1 text-left">
                        <span className="text-[10px] uppercase tracking-[0.16em] text-[#9aa0b0] block">
                          Email
                        </span>
                        <span className="text-xs sm:text-sm text-[#f8fafc] truncate block">
                          {founder.email}
                        </span>
                      </div>
                    </a>
                    <button
                      type="button"
                      onClick={() => handleCopyContact('email', founder.email)}
                      aria-label={`Copy email ${founder.email}`}
                      title="Copy email"
                      className="min-w-[48px] min-h-[52px] shrink-0 rounded-xl bg-[#0d0f17] border border-[rgba(248,250,252,0.14)] hover:border-[#38bdf8]/65 hover:shadow-[0_0_14px_rgba(56,189,248,0.2)] text-[#b6bccb] hover:text-[#f8fafc] flex items-center justify-center transition-all duration-200"
                    >
                      {copiedField === 'email' ? (
                        <Check className="w-4 h-4 text-[#38bdf8]" strokeWidth={1.6} />
                      ) : (
                        <Copy className="w-4 h-4" strokeWidth={1.5} />
                      )}
                    </button>
                  </>
                ) : (
                  <div className="flex-1 min-h-[52px] px-4 py-2.5 rounded-xl bg-[#0d0f17]/60 border border-[rgba(248,250,252,0.08)] flex items-center gap-3 text-[#8b91a1]">
                    <Mail className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                    <div className="text-left">
                      <span className="text-[10px] uppercase tracking-[0.16em] block">Email</span>
                      <span className="text-xs">Not provided</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Phone Number Row */}
              <div className="flex items-stretch gap-2">
                {founder.phone ? (
                  <>
                    <a
                      href={`tel:${founder.phone.replace(/\s+/g, '')}`}
                      className="flex-1 min-w-0 min-h-[52px] px-4 py-2.5 rounded-xl bg-[#0d0f17] border border-[rgba(248,250,252,0.14)] hover:border-[#38bdf8]/75 hover:shadow-[0_0_18px_rgba(56,189,248,0.22)] flex items-center gap-3 transition-all duration-200"
                    >
                      <Phone className="w-4 h-4 text-[#38bdf8] shrink-0" strokeWidth={1.5} />
                      <div className="min-w-0 flex-1 text-left">
                        <span className="text-[10px] uppercase tracking-[0.16em] text-[#9aa0b0] block">
                          Phone
                        </span>
                        <span className="text-xs sm:text-sm text-[#f8fafc] truncate block tracking-wide">
                          {founder.phone}
                        </span>
                      </div>
                    </a>
                    <button
                      type="button"
                      onClick={() => handleCopyContact('phone', founder.phone!)}
                      aria-label={`Copy phone ${founder.phone}`}
                      title="Copy phone number"
                      className="min-w-[48px] min-h-[52px] shrink-0 rounded-xl bg-[#0d0f17] border border-[rgba(248,250,252,0.14)] hover:border-[#38bdf8]/65 hover:shadow-[0_0_14px_rgba(56,189,248,0.2)] text-[#b6bccb] hover:text-[#f8fafc] flex items-center justify-center transition-all duration-200"
                    >
                      {copiedField === 'phone' ? (
                        <Check className="w-4 h-4 text-[#38bdf8]" strokeWidth={1.6} />
                      ) : (
                        <Copy className="w-4 h-4" strokeWidth={1.5} />
                      )}
                    </button>
                  </>
                ) : (
                  <div className="flex-1 min-h-[52px] px-4 py-2.5 rounded-xl bg-[#0d0f17]/60 border border-[rgba(248,250,252,0.08)] flex items-center gap-3 text-[#8b91a1]">
                    <Phone className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                    <div className="text-left">
                      <span className="text-[10px] uppercase tracking-[0.16em] block">Phone</span>
                      <span className="text-xs">Not provided</span>
                    </div>
                  </div>
                )}
              </div>

              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[52px] px-4 py-2.5 rounded-xl bg-[#0b1611] border border-[#25D366]/45 hover:border-[#25D366] hover:shadow-[0_0_20px_rgba(37,211,102,0.25)] flex items-center justify-between gap-3 transition-all duration-200"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <MessageCircle className="w-4 h-4 text-[#25D366] shrink-0" strokeWidth={1.8} />
                    <div className="min-w-0 text-left">
                      <span className="text-[10px] uppercase tracking-[0.16em] text-[#86efac] block">
                        WhatsApp
                      </span>
                      <span className="text-xs sm:text-sm text-[#f8fafc] truncate block">
                        Start chat with {firstContactName}
                      </span>
                    </div>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-[#25D366] shrink-0" strokeWidth={1.6} />
                </a>
              )}

              {founder.calendarUrl && (
                <a
                  href={founder.calendarUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[48px] px-4 rounded-xl bg-[#0d0f17] border border-[rgba(248,250,252,0.14)] hover:border-[#38bdf8]/65 hover:shadow-[0_0_16px_rgba(56,189,248,0.2)] text-[#f8fafc] text-xs uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-all duration-200"
                >
                  <Calendar className="w-4 h-4 text-[#b6bccb]" strokeWidth={1.5} />
                  <span>Book time</span>
                </a>
              )}
            </div>
          </div>

          {/* Where this person works: a closed globe card that opens on tap (Atelier). Delete this line to remove it. */}
          <GlobeCard founder={founder} />

          {/* 4. Private Notes (5-row textarea, 400ms debounced autosave) */}
          <div className="p-5 rounded-2xl bg-[#090a0f] border border-[rgba(248,250,252,0.14)] space-y-2.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor={`notes-${founder.id}`}
                className="text-xs uppercase tracking-[0.18em] text-[#b6bccb] font-medium"
              >
                Private Notes
              </label>
              <span className="text-[11px] text-[#9aa0b0]">
                {noteStatus === 'saving' ? 'Saving...' : noteStatus === 'saved' ? 'Saved' : ''}
              </span>
            </div>

            <textarea
              id={`notes-${founder.id}`}
              rows={5}
              value={notesText}
              onChange={(e) => handleNotesChange(e.target.value)}
              placeholder="Follow up on API access, intro to her CTO..."
              className="w-full bg-[#05060a] text-sm text-[#f8fafc] placeholder-[#8b91a1] p-3.5 rounded-xl border border-[rgba(248,250,252,0.16)] focus:border-[#cbd5e1] focus:outline-none resize-y leading-relaxed"
            />

            <p className="text-xs text-[#9aa0b0]">Stays on this device.</p>
          </div>

          {/* 5. Quiet Remove Card Button (opens custom confirmation sheet) */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowDeleteSheet(true)}
              className="w-full min-h-[48px] px-4 rounded-2xl bg-transparent border border-red-400/25 hover:border-red-400/60 text-red-300/90 hover:text-red-200 text-sm font-normal flex items-center justify-center gap-2 transition-all"
            >
              <Trash2 className="w-4 h-4" strokeWidth={1.5} />
              <span>Remove card</span>
            </button>
          </div>
        </motion.div>
      </div>

      {/* Custom In-App Remove Confirmation Sheet */}
      <AnimatePresence>
        {showDeleteSheet && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowDeleteSheet(false)}
              className="fixed inset-0 bg-[rgba(3,3,5,0.82)] backdrop-blur-xs"
            />
            <motion.div
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 24 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="remove-dialog-title"
              className="relative z-10 w-full max-w-sm rounded-3xl bg-[#0b0c13] border border-[rgba(248,250,252,0.2)] p-6 space-y-5 shadow-[0_25px_60px_rgba(0,0,0,0.95)]"
            >
              <div className="space-y-2 text-center">
                <h2 id="remove-dialog-title" className="text-lg font-semibold tracking-tight text-[#f8fafc]">
                  Remove {founder.name} from your deck?
                </h2>
                <p className="text-xs text-[#9aa0b0] leading-relaxed">
                  This card and any private notes saved on this device will be permanently removed.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setShowDeleteSheet(false)}
                  className="min-h-[46px] rounded-xl bg-[#141620] border border-[rgba(248,250,252,0.18)] text-sm text-[#e2e8f0] hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <HoldToConfirmButton
                onConfirm={() => {
                  setShowDeleteSheet(false);
                  onRemove(founder.id);
                }}
                className="text-sm"
              >
                Hold to remove
              </HoldToConfirmButton>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

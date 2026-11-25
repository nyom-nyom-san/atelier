import React, { useMemo, useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence, useAnimationControls, useReducedMotion } from 'motion/react';
import { Search, X, Layers, SlidersHorizontal, ArrowUpDown, RotateCcw, Plus, Check } from 'lucide-react';
import { DeckSortOrder, FounderProfile } from '../types';
import { DEFAULT_DECKS } from '../data/mockFounders';
import { BlackBusinessCard, CARD_HEIGHT, CARD_STACK_STEP } from './BlackBusinessCard';
import { CardStage } from './CardStage';
import { CardActionSheet } from './CardActionSheet';
import { useDragScroll } from '../hooks/useDragScroll';
import { AnimatedCount } from './AnimatedCount';

// Breathing room after the last deck tab (and its delete ✕). It is excluded from the edge-fade
// maths, so the ✕ is never covered by the fade once it is scrolled into view.
const DECK_STRIP_END_PADDING_PX = 16;
import { CuffHandshakeGraphic } from './CuffHandshakeGraphic';
import { TappdLogo } from './TappdLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface WalletDeckProps {
  founders: FounderProfile[];
  decks: string[];
  activeDeck: string;
  onSelectDeck: (deck: string) => void;
  onCreateDeck: (name: string) => void;
  onDeleteDeck?: (name: string) => void;
  onChangeCardDeck: (id: string, deck: string) => void;
  onTogglePin?: (id: string) => void;
  sortOrder: DeckSortOrder;
  onChangeSortOrder: (order: DeckSortOrder) => void;
  onRemoveFounder: (id: string) => void;
  onUpdateNotes: (id: string, notes: string) => void;
  focusedCardId: string | null;
  onSelectCard: (id: string | null) => void;
  onOpenTap: () => void;
  justReceivedId?: string | null;
}

export const WalletDeck: React.FC<WalletDeckProps> = ({
  founders,
  decks,
  activeDeck,
  onSelectDeck,
  onCreateDeck,
  onDeleteDeck,
  onChangeCardDeck,
  onTogglePin,
  sortOrder,
  onChangeSortOrder,
  onRemoveFounder,
  onUpdateNotes,
  focusedCardId,
  onSelectCard,
  onOpenTap,
  justReceivedId = null,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const stackControls = useAnimationControls();
  const [endPulseActive, setEndPulseActive] = useState(false);
  const wasAtBottomRef = useRef(false);
  const lastNudgeAtRef = useRef(0);
  const lastScrollYRef = useRef(0);
  const touchStartYRef = useRef<number | null>(null);
  const endPulseTimerRef = useRef<number | null>(null);

  // Swipe / drag / wheel behaviour for the category tab strip
  const deckStrip = useDragScroll<HTMLDivElement>({ endInset: DECK_STRIP_END_PADDING_PX });
  const { scrollActiveIntoView } = deckStrip;
  const deckStripFirstRunRef = useRef(true);
  useEffect(() => {
    // Jump instantly on first paint, glide afterwards, so the active tab is never off-screen
    const instant = deckStripFirstRunRef.current || Boolean(shouldReduceMotion);
    deckStripFirstRunRef.current = false;
    scrollActiveIntoView(!instant);
  }, [activeDeck, decks.length, shouldReduceMotion, scrollActiveIntoView]);

  // Card currently showing the long-press action sheet (Pin / Categorise / Delete)
  const [actionCardId, setActionCardId] = useState<string | null>(null);
  const actionFounder = actionCardId
    ? founders.find((f) => f.id === actionCardId) ?? null
    : null;

  const [filterOpen, setFilterOpen] = useState(false);
  const [addingDeck, setAddingDeck] = useState(false);
  const [newDeckName, setNewDeckName] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCity, setSelectedCity] = useState<string | null>(null);
  const [selectedSeeking, setSelectedSeeking] = useState<string | null>(null);
  const [selectedOffering, setSelectedOffering] = useState<string | null>(null);

  const focusedFounder = useMemo(
    () => (focusedCardId ? founders.find((f) => f.id === focusedCardId) ?? null : null),
    [focusedCardId, founders]
  );

  // Scope cards by active category deck first
  const deckFounders = useMemo(() => {
    if (activeDeck === 'All') return founders;
    return founders.filter((f) => (f.deck || 'Founders') === activeDeck);
  }, [founders, activeDeck]);

  const deckCounts = useMemo(() => {
    const counts: Record<string, number> = { All: founders.length };
    decks.forEach((d) => {
      counts[d] = 0;
    });
    founders.forEach((f) => {
      const d = f.deck || 'Founders';
      counts[d] = (counts[d] || 0) + 1;
    });
    return counts;
  }, [founders, decks]);

  // The tab bar is unmounted while a card is open. Remember the counts it last showed, so if a
  // card's category changes on its own page, the tabs animate from these values on return.
  const lastShownCountsRef = useRef<Record<string, number> | null>(null);
  useEffect(() => {
    if (!focusedFounder) lastShownCountsRef.current = deckCounts;
  }, [deckCounts, focusedFounder]);

  const cityOptions = useMemo(
    () => Array.from(new Set(deckFounders.map((f) => f.location).filter(Boolean))).sort(),
    [deckFounders]
  );

  const seekingOptions = useMemo(
    () => Array.from(new Set(deckFounders.flatMap((f) => f.seeking).filter(Boolean))).sort(),
    [deckFounders]
  );

  const offeringOptions = useMemo(
    () => Array.from(new Set(deckFounders.flatMap((f) => f.offering).filter(Boolean))).sort(),
    [deckFounders]
  );

  const filteredFounders = useMemo(() => {
    const matches = deckFounders.filter((f) => {
      if (selectedCity && f.location !== selectedCity) return false;
      if (selectedSeeking && !f.seeking.includes(selectedSeeking)) return false;
      if (selectedOffering && !f.offering.includes(selectedOffering)) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesText =
          f.name.toLowerCase().includes(q) ||
          f.company.toLowerCase().includes(q) ||
          f.role.toLowerCase().includes(q) ||
          f.location.toLowerCase().includes(q) ||
          (f.expertise || '').toLowerCase().includes(q) ||
          (f.bio || '').toLowerCase().includes(q) ||
          f.seeking.some((s) => s.toLowerCase().includes(q)) ||
          f.offering.some((o) => o.toLowerCase().includes(q)) ||
          f.tags.some((t) => t.toLowerCase().includes(q));
        if (!matchesText) return false;
      }

      return true;
    });

    const sortGroup = (items: FounderProfile[]) => {
      if (sortOrder === 'recent') return items;
      return [...items].sort((a, b) => {
        if (sortOrder === 'alpha') {
          return a.name.localeCompare(b.name);
        }
        // 'met-date': chronological ascending so most recent meeting sits at the front (bottom) of the stack
        const dateA = Date.parse(a.metAt?.date || '') || 0;
        const dateB = Date.parse(b.metAt?.date || '') || 0;
        return dateA - dateB;
      });
    };

    const unpinned = matches.filter((f) => !f.isPinned);
    const pinned = matches.filter((f) => f.isPinned);
    // Pinned cards sit at the top of the stack so they are reachable without scrolling
    return [...sortGroup(pinned), ...sortGroup(unpinned)];
  }, [deckFounders, selectedCity, selectedSeeking, selectedOffering, searchQuery, sortOrder]);

  const hasActiveFilters = Boolean(
    selectedCity || selectedSeeking || selectedOffering || searchQuery.trim()
  );

  const resetAllFilters = () => {
    setSearchQuery('');
    setSelectedCity(null);
    setSelectedSeeking(null);
    setSelectedOffering(null);
  };

  const handleSelectDeckTab = (deck: string) => {
    onSelectDeck(deck);
    resetAllFilters();
  };

  const handleSubmitNewDeck = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newDeckName.trim();
    if (!trimmed) return;
    onCreateDeck(trimmed);
    setNewDeckName('');
    setAddingDeck(false);
  };

  const stackContainerHeight =
    filteredFounders.length > 0
      ? (filteredFounders.length - 1) * CARD_STACK_STEP + CARD_HEIGHT
      : 260;

  const triggerBottomNudge = useCallback(() => {
    if (shouldReduceMotion || filteredFounders.length === 0 || focusedFounder) return;
    const now = Date.now();
    if (now - lastNudgeAtRef.current < 720) return;
    lastNudgeAtRef.current = now;

    setEndPulseActive(true);
    if (endPulseTimerRef.current) window.clearTimeout(endPulseTimerRef.current);
    endPulseTimerRef.current = window.setTimeout(() => setEndPulseActive(false), 520);

    void stackControls.start({
      y: [0, -11, 3, 0],
      scale: [1, 0.994, 1.002, 1],
      transition: {
        duration: 0.44,
        times: [0, 0.34, 0.72, 1],
        ease: [0.22, 1, 0.36, 1],
      },
    });
  }, [shouldReduceMotion, filteredFounders.length, focusedFounder, stackControls]);

  useEffect(() => {
    if (focusedFounder || filteredFounders.length === 0) return;

    const isAtBottom = () =>
      window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 10;
    const isScrollable = () =>
      document.documentElement.scrollHeight > window.innerHeight + 12;

    lastScrollYRef.current = window.scrollY;
    wasAtBottomRef.current = isScrollable() && isAtBottom();

    const handleScroll = () => {
      const currentY = window.scrollY;
      const scrollingDown = currentY > lastScrollYRef.current + 1;
      lastScrollYRef.current = currentY;

      if (isScrollable() && isAtBottom()) {
        if (scrollingDown && !wasAtBottomRef.current) {
          wasAtBottomRef.current = true;
          triggerBottomNudge();
        }
      } else {
        wasAtBottomRef.current = false;
      }
    };

    const handleWheel = (e: WheelEvent) => {
      if (e.deltaY > 12 && (isAtBottom() || !isScrollable())) {
        triggerBottomNudge();
      }
    };

    const handleTouchStart = (e: TouchEvent) => {
      touchStartYRef.current = e.touches[0]?.clientY ?? null;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (touchStartYRef.current === null) return;
      const currentTouchY = e.touches[0]?.clientY ?? touchStartYRef.current;
      const dragUpDistance = touchStartYRef.current - currentTouchY;
      if (dragUpDistance > 24 && (isAtBottom() || !isScrollable())) {
        triggerBottomNudge();
        touchStartYRef.current = null;
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('wheel', handleWheel, { passive: true });
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });

    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      if (endPulseTimerRef.current) window.clearTimeout(endPulseTimerRef.current);
    };
  }, [focusedFounder, filteredFounders.length, triggerBottomNudge]);

  if (focusedFounder) {
    return (
      <CardStage
        key={focusedFounder.id}
        founder={focusedFounder}
        availableDecks={decks}
        onChangeDeck={onChangeCardDeck}
        onTogglePin={onTogglePin}
        onClose={() => onSelectCard(null)}
        onRemove={onRemoveFounder}
        onUpdateNotes={onUpdateNotes}
      />
    );
  }

  return (
    <motion.div
      key="wallet-deck-view"
      initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: shouldReduceMotion ? 0.1 : 0.2 }}
      className="w-full max-w-lg sm:max-w-xl mx-auto px-5 sm:px-6"
      style={{
        paddingTop: 'calc(env(safe-area-inset-top, 0px) + 26px)',
        paddingBottom: 'calc(10.5rem + env(safe-area-inset-bottom, 0px))',
      }}
    >
      {/* Header: Tappd Logo Top-Left + Sort & Filter Icons Top-Right + Silver Hairline */}
      <header className="mb-5">
        <div className="flex items-center justify-between gap-3 pb-3.5 px-0.5">
          <TappdLogo size="md" align="left" />

          <div className="flex items-center gap-2">
            <PWAInstallButton compact />

            <button
              type="button"
              onClick={() => {
                const nextOrder: Record<DeckSortOrder, DeckSortOrder> = {
                  recent: 'met-date',
                  'met-date': 'alpha',
                  alpha: 'recent',
                };
                onChangeSortOrder(nextOrder[sortOrder]);
              }}
              aria-label={`Sort cards (current: ${
                sortOrder === 'recent'
                  ? 'Recently received'
                  : sortOrder === 'met-date'
                  ? 'Meeting date'
                  : 'Alphabetical'
              })`}
              title={`Sort: ${
                sortOrder === 'recent'
                  ? 'Recent'
                  : sortOrder === 'met-date'
                  ? 'Met Date'
                  : 'A–Z'
              }`}
              className={`relative min-w-[44px] min-h-[44px] rounded-xl border flex items-center justify-center transition-all duration-200 ${
                sortOrder !== 'recent'
                  ? 'bg-[#12151f] border-[#38bdf8] text-[#38bdf8] shadow-[0_0_16px_rgba(56,189,248,0.28)]'
                  : 'bg-[#0b0c13] border-[rgba(248,250,252,0.16)] hover:border-[#38bdf8]/65 hover:shadow-[0_0_14px_rgba(56,189,248,0.22)] text-[#b6bccb] hover:text-[#f8fafc]'
              }`}
            >
              <ArrowUpDown className="w-4 h-4" strokeWidth={1.5} />
            </button>

            <button
              type="button"
              onClick={() => setFilterOpen((prev) => !prev)}
              aria-label="Filter and sort credentials"
              aria-expanded={filterOpen}
              title="Filter & Sort"
              className={`relative min-w-[44px] min-h-[44px] rounded-xl border flex items-center justify-center transition-all duration-200 ${
                filterOpen || hasActiveFilters
                  ? 'bg-[#12151f] border-[#38bdf8] text-[#38bdf8] shadow-[0_0_16px_rgba(56,189,248,0.3)]'
                  : 'bg-[#0b0c13] border-[rgba(248,250,252,0.16)] hover:border-[#38bdf8]/65 hover:shadow-[0_0_14px_rgba(56,189,248,0.22)] text-[#b6bccb] hover:text-[#f8fafc]'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" strokeWidth={1.5} />
              {hasActiveFilters && (
                <span className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-[#38bdf8]" />
              )}
            </button>
          </div>
        </div>

        <div className="hairline-silver opacity-70" />
      </header>

      {/* Minimalist Smooth Category Slider with #38bdf8 Blue Hover Glow */}
      <nav aria-label="Credential decks" className="mb-6">
        <div className="rounded-2xl bg-[#090a0f]/95 border border-[rgba(248,250,252,0.14)] p-2 flex items-center gap-2 transition-all duration-300 ease-out hover:border-[#38bdf8]/70 hover:shadow-[0_0_26px_rgba(56,189,248,0.24)]">
          <div className="relative flex-1 min-w-0">
          <div
            ref={deckStrip.ref}
            {...deckStrip.handlers}
            className={`flex items-center gap-2 overflow-x-auto no-scrollbar overscroll-x-contain py-1 pl-1 pr-4 ${
              deckStrip.dragging ? 'cursor-grabbing select-none' : 'cursor-grab'
            }`}
          >
            {['All', ...decks].map((deckName) => {
              const isActive = activeDeck === deckName;
              const count = deckCounts[deckName] ?? 0;
              const isCustomDeck =
                deckName !== 'All' && !DEFAULT_DECKS.includes(deckName);

              return (
                <div
                  key={deckName}
                  data-active={isActive ? 'true' : undefined}
                  className="flex items-center gap-1.5 shrink-0"
                >
                  <button
                    type="button"
                    onClick={() => handleSelectDeckTab(deckName)}
                    className={`min-h-[40px] px-3.5 rounded-xl flex items-center gap-2 text-xs font-medium tracking-normal border transition-all duration-200 ease-out whitespace-nowrap ${
                      isActive
                        ? 'bg-[#11192a] border-[#38bdf8] text-[#f8fafc] shadow-[0_0_18px_rgba(56,189,248,0.36)]'
                        : 'bg-[#0d1018]/75 border-[rgba(248,250,252,0.08)] text-[#9aa0b0] hover:text-[#f8fafc] hover:bg-[#101828] hover:border-[#38bdf8]/80 hover:shadow-[0_0_18px_rgba(56,189,248,0.38)]'
                    }`}
                  >
                    <span>{deckName}</span>
                    <AnimatedCount
                      value={count}
                      from={lastShownCountsRef.current?.[deckName]}
                      className={`text-[10px] font-mono-code ${
                        isActive ? 'text-[#38bdf8]' : 'text-[#8b91a1]'
                      }`}
                    />
                  </button>

                  {isCustomDeck && isActive && onDeleteDeck && (
                    <button
                      type="button"
                      onClick={() => onDeleteDeck(deckName)}
                      aria-label={`Delete ${deckName} deck`}
                      title={`Delete ${deckName} deck`}
                      className="min-w-[32px] min-h-[32px] rounded-xl bg-[#11131b] border border-[rgba(248,250,252,0.12)] flex items-center justify-center text-[#9aa0b0] hover:text-red-300 hover:border-red-400/50 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" strokeWidth={1.6} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Edge fades hint that more decks sit off-screen. Their strength follows how much is
              actually hidden, so they melt away as the first / last tab (and its ✕) scroll into view */}
          <div
            aria-hidden="true"
            style={{ opacity: deckStrip.fade.left }}
            className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-[#090a0f] to-transparent"
          />
          <div
            aria-hidden="true"
            style={{ opacity: deckStrip.fade.right }}
            className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-[#090a0f] to-transparent"
          />
          </div>

          <div className="w-px h-6 bg-[rgba(248,250,252,0.12)] shrink-0" />

          <button
            type="button"
            onClick={() => setAddingDeck((prev) => !prev)}
            aria-label="Create new category deck"
            title="New deck"
            className={`min-w-[40px] min-h-[40px] flex items-center justify-center shrink-0 rounded-xl border transition-all duration-200 ease-out ${
              addingDeck
                ? 'bg-[#11192a] border-[#38bdf8] text-[#38bdf8] shadow-[0_0_18px_rgba(56,189,248,0.35)]'
                : 'bg-[#0d1018] border-[rgba(248,250,252,0.12)] text-[#9aa0b0] hover:text-[#38bdf8] hover:bg-[#101828] hover:border-[#38bdf8]/80 hover:shadow-[0_0_18px_rgba(56,189,248,0.36)]'
            }`}
          >
            <Plus className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

            {/* Inline 1-line New Deck Creator */}
            <AnimatePresence initial={false}>
              {addingDeck && (
                <motion.form
                  onSubmit={handleSubmitNewDeck}
                  initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                  animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, height: 'auto' }}
                  exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                  transition={{ duration: 0.16 }}
                  className="overflow-hidden pt-2.5 flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={newDeckName}
                    onChange={(e) => setNewDeckName(e.target.value)}
                    placeholder="New deck name (e.g. Advisors, Press)..."
                    maxLength={24}
                    autoFocus
                    aria-label="New deck category name"
                    className="flex-1 min-w-0 min-h-[42px] bg-[#0b0c13] text-[13px] text-[#f8fafc] placeholder-[#8b91a1] px-3.5 rounded-xl border border-[rgba(248,250,252,0.16)] focus:border-[#38bdf8] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!newDeckName.trim()}
                    aria-label="Confirm new deck"
                    className="min-h-[42px] px-3.5 shrink-0 rounded-xl bg-[#f8fafc] disabled:opacity-40 text-[#030305] text-xs font-medium flex items-center gap-1.5 transition-opacity"
                  >
                    <Check className="w-3.5 h-3.5" strokeWidth={1.6} />
                    <span>Add</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAddingDeck(false);
                      setNewDeckName('');
                    }}
                    aria-label="Cancel new deck"
                    className="min-w-[42px] min-h-[42px] shrink-0 rounded-xl bg-[#0b0c13] border border-[rgba(248,250,252,0.14)] text-[#9aa0b0] hover:text-[#f8fafc] flex items-center justify-center"
                  >
                    <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </button>
                </motion.form>
              )}
            </AnimatePresence>
          </nav>

          {/* Expandable Filter Panel (City, Seeking, Offering + Search) */}
          <AnimatePresence initial={false}>
            {filterOpen && (
              <motion.div
                initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0, marginBottom: 0 }}
                animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, height: 'auto', marginBottom: 14 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0, marginBottom: 0 }}
                transition={{ duration: shouldReduceMotion ? 0.1 : 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden"
              >
                <div className="bg-[#090a0f] border border-[rgba(248,250,252,0.16)] rounded-2xl p-3.5 space-y-3 shadow-[0_12px_30px_rgba(0,0,0,0.7)]">
                  <div className="relative">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9aa0b0]" strokeWidth={1.5} />
                    <input
                      type="text"
                      placeholder="Search name, company, position..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      aria-label="Search credentials"
                      className="w-full min-h-[44px] bg-[#11131b] text-[13px] text-[#f8fafc] placeholder-[#8b91a1] pl-10 pr-10 rounded-xl border border-[rgba(248,250,252,0.14)] focus:border-[#cbd5e1] focus:outline-none transition-colors"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-[#b6bccb] hover:text-[#f8fafc]"
                        aria-label="Clear search text"
                      >
                        <X className="w-4 h-4" strokeWidth={1.5} />
                      </button>
                    )}
                  </div>

                  {/* Stack Sort Order Segmented Selector */}
                  <div>
                    <span className="text-[10px] uppercase tracking-[0.16em] text-[#9aa0b0] block mb-1.5 px-0.5">
                      Sort Stack (Pinned Always at Top)
                    </span>
                    <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#0d1018] border border-[rgba(248,250,252,0.1)]">
                      {(
                        [
                          { id: 'recent', label: 'Recent' },
                          { id: 'met-date', label: 'Met Date' },
                          { id: 'alpha', label: 'A–Z' },
                        ] as { id: DeckSortOrder; label: string }[]
                      ).map((opt) => {
                        const active = sortOrder === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => onChangeSortOrder(opt.id)}
                            aria-pressed={active}
                            className={`min-h-[36px] rounded-lg text-xs font-medium transition-all duration-200 ${
                              active
                                ? 'bg-[#11192a] border border-[#38bdf8] text-[#f8fafc] shadow-[0_0_14px_rgba(56,189,248,0.28)]'
                                : 'border border-transparent text-[#9aa0b0] hover:text-[#f8fafc]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label
                        htmlFor="filter-city"
                        className="text-[10px] uppercase tracking-[0.16em] text-[#9aa0b0] block mb-1 px-0.5"
                      >
                        City
                      </label>
                      <select
                        id="filter-city"
                        value={selectedCity || ''}
                        onChange={(e) => setSelectedCity(e.target.value || null)}
                        className="w-full min-h-[44px] bg-[#11131b] text-xs text-[#f8fafc] px-3 rounded-xl border border-[rgba(248,250,252,0.14)] focus:border-[#cbd5e1] focus:outline-none truncate"
                      >
                        <option value="">All cities</option>
                        {cityOptions.map((city) => (
                          <option key={city} value={city}>
                            {city}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="filter-seeking"
                        className="text-[10px] uppercase tracking-[0.16em] text-[#9aa0b0] block mb-1 px-0.5"
                      >
                        Seeking
                      </label>
                      <select
                        id="filter-seeking"
                        value={selectedSeeking || ''}
                        onChange={(e) => setSelectedSeeking(e.target.value || null)}
                        className="w-full min-h-[44px] bg-[#11131b] text-xs text-[#f8fafc] px-3 rounded-xl border border-[rgba(248,250,252,0.14)] focus:border-[#cbd5e1] focus:outline-none truncate"
                      >
                        <option value="">Any seeking</option>
                        {seekingOptions.map((item) => (
                          <option key={item} value={item}>
                            {item}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="filter-offering"
                        className="text-[10px] uppercase tracking-[0.16em] text-[#9aa0b0] block mb-1 px-0.5"
                      >
                        Offering
                      </label>
                      <select
                        id="filter-offering"
                        value={selectedOffering || ''}
                        onChange={(e) => setSelectedOffering(e.target.value || null)}
                        className="w-full min-h-[44px] bg-[#11131b] text-xs text-[#f8fafc] px-3 rounded-xl border border-[rgba(248,250,252,0.14)] focus:border-[#cbd5e1] focus:outline-none truncate"
                      >
                        <option value="">Any offering</option>
                        {offeringOptions.map((item) => (
                          <option key={item} value={item}>
                            {item}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Compact Filter Summary Row Above the Stack */}
          {hasActiveFilters && (
            <div className="flex flex-wrap items-center gap-2 mb-4 px-0.5">
              {selectedCity && (
                <span className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1.5 rounded-lg bg-[#0b0c13] border border-[rgba(248,250,252,0.2)] text-xs text-[#f8fafc] max-w-full">
                  <span className="text-[#9aa0b0] text-[10px] uppercase tracking-wider">City</span>
                  <span className="truncate max-w-[160px]">{selectedCity}</span>
                  <button
                    type="button"
                    onClick={() => setSelectedCity(null)}
                    className="min-w-[28px] min-h-[28px] flex items-center justify-center text-[#b6bccb] hover:text-[#f8fafc] rounded-md"
                    aria-label={`Remove city filter ${selectedCity}`}
                  >
                    <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </button>
                </span>
              )}

              {selectedSeeking && (
                <span className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1.5 rounded-lg bg-[#0b0c13] border border-[rgba(248,250,252,0.2)] text-xs text-[#f8fafc] max-w-full">
                  <span className="text-[#9aa0b0] text-[10px] uppercase tracking-wider">Seeking</span>
                  <span className="truncate max-w-[160px]">{selectedSeeking}</span>
                  <button
                    type="button"
                    onClick={() => setSelectedSeeking(null)}
                    className="min-w-[28px] min-h-[28px] flex items-center justify-center text-[#b6bccb] hover:text-[#f8fafc] rounded-md"
                    aria-label={`Remove seeking filter ${selectedSeeking}`}
                  >
                    <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </button>
                </span>
              )}

              {selectedOffering && (
                <span className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1.5 rounded-lg bg-[#0b0c13] border border-[rgba(248,250,252,0.2)] text-xs text-[#f8fafc] max-w-full">
                  <span className="text-[#38bdf8] text-[10px] uppercase tracking-wider">Offering</span>
                  <span className="truncate max-w-[160px]">{selectedOffering}</span>
                  <button
                    type="button"
                    onClick={() => setSelectedOffering(null)}
                    className="min-w-[28px] min-h-[28px] flex items-center justify-center text-[#b6bccb] hover:text-[#f8fafc] rounded-md"
                    aria-label={`Remove offering filter ${selectedOffering}`}
                  >
                    <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </button>
                </span>
              )}

              {searchQuery.trim() && (
                <span className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1.5 rounded-lg bg-[#0b0c13] border border-[rgba(248,250,252,0.2)] text-xs text-[#f8fafc] max-w-full">
                  <span className="text-[#9aa0b0] text-[10px] uppercase tracking-wider">Query</span>
                  <span className="truncate max-w-[140px]">{searchQuery.trim()}</span>
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="min-w-[28px] min-h-[28px] flex items-center justify-center text-[#b6bccb] hover:text-[#f8fafc] rounded-md"
                    aria-label="Remove search filter"
                  >
                    <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </button>
                </span>
              )}
            </div>
          )}

          {/* Empty States: (1) Filtered empty -> "No matching credentials" + Reset filters; (2) Deck empty -> Obsidian cuff placeholder card */}
          {filteredFounders.length === 0 && (
            hasActiveFilters ? (
              <div className="bg-[#090a0f] border border-dashed border-[rgba(248,250,252,0.18)] rounded-[20px] p-10 text-center my-4 space-y-4">
                <Layers className="w-8 h-8 text-[#9aa0b0] mx-auto" strokeWidth={1.4} />
                <div className="space-y-1.5">
                  <p className="text-base text-[#f8fafc] font-semibold tracking-tight">
                    No matching credentials
                  </p>
                  <p className="text-[13px] text-[#b6bccb]">
                    Your current filters narrowed out every card in this deck.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#f8fafc] text-[#030305] hover:bg-[#e2e8f0] text-xs font-semibold tracking-wide transition-all"
                >
                  <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>Reset filters</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenTap}
                className="w-full min-h-[232px] rounded-[20px] obsidian-card-stock border border-[rgba(248,250,252,0.18)] hover:border-[#38bdf8]/60 p-8 flex flex-col items-center justify-center gap-4 text-center relative overflow-hidden shadow-[0_16px_40px_rgba(0,0,0,0.9)] transition-all"
              >
                <div className="absolute top-0 left-0 right-0 hairline-silver" />
                <CuffHandshakeGraphic size="lg" />
                <p className="font-card-serif italic text-lg text-[#e2e8f0]">
                  {activeDeck === 'All'
                    ? 'Tap a sleeve to receive your first card.'
                    : `Tap a sleeve to add a card to ${activeDeck}.`}
                </p>
              </button>
            )
          )}

          {/* APPLE WALLET STACK CONTAINER */}
          {filteredFounders.length > 0 && (
            <div className="relative">
              <motion.div
                animate={stackControls}
                className="relative wallet-stack-container w-full origin-bottom"
                style={{ height: `${stackContainerHeight}px` }}
              >
                <AnimatePresence initial={false}>
                  {filteredFounders.map((founder, index) => {
                    const isFrontCard = index === filteredFounders.length - 1;

                    return (
                      <BlackBusinessCard
                        key={founder.id}
                        founder={founder}
                        isFrontCard={isFrontCard}
                        isJustReceived={justReceivedId === founder.id}
                        onSelect={() => onSelectCard(founder.id)}
                        onLongPress={() => setActionCardId(founder.id)}
                        index={index}
                      />
                    );
                  })}
                </AnimatePresence>
              </motion.div>

              {/* Subtle tactile boundary hairline that softly pulses when reaching end of stack */}
              <div
                aria-hidden="true"
                className={`mt-5 mx-auto w-28 transition-all duration-300 ${
                  endPulseActive
                    ? 'h-[1.5px] opacity-90 bg-[linear-gradient(to_right,transparent,#38bdf8,#f8fafc,#38bdf8,transparent)] shadow-[0_0_12px_rgba(56,189,248,0.55)]'
                    : 'h-px opacity-30 bg-[linear-gradient(to_right,transparent,#cbd5e1,transparent)]'
                }`}
              />
            </div>
          )}

          {/* Long-press action sheet: Pin / Categorise / Delete */}
          <AnimatePresence>
            {actionFounder && (
              <CardActionSheet
                key={actionFounder.id}
                founder={actionFounder}
                decks={decks}
                onTogglePin={onTogglePin}
                onChangeDeck={onChangeCardDeck}
                onRemove={onRemoveFounder}
                onClose={() => setActionCardId(null)}
              />
            )}
          </AnimatePresence>
        </motion.div>
  );
};

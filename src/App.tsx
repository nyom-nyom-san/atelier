/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { LayoutGroup, motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { CheckCircle2 } from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { DeckSortOrder, FounderProfile } from './types';
import { DEFAULT_DECKS, INITIAL_FOUNDERS, MY_INITIAL_PROFILE } from './data/mockFounders';
import { WalletDeck } from './components/WalletDeck';
import { SleeveTapSimulator } from './components/SleeveTapSimulator';
import { RadialHomeMenu } from './components/RadialHomeMenu';
import { AddContactModal } from './components/AddContactModal';
import { MeCardModal } from './components/MeCardModal';
import { AtelierTransition } from './components/AtelierTransition';
import { PlanCard } from './components/PlanCard';
import { chargeAtelierPlan, createDemoReceipt, type BillingCycle, type PaymentReceiptData,  } from './services/payment';   
import { applyTier, getStoredTier, type Tier } from './theme/atelierTheme';
import { OPEN_PLAN_CARD_EVENT } from './services/snaps';
import { OfflineIndicator } from './components/OfflineIndicator';
import { playNfcTapChime } from './utils/audio';
import { deleteNote, resolveCardFromInputAsync, saveNote } from './utils/nfcPayload';

import { auth } from './firebase';
import {
  deleteWalletCard,
  ensureWorkspaceAndMigrateLocal,
  patchWalletCardField,
  reassignCardsDeckBatch,
  signInWithGoogle,
  signOutAccount,
  subscribeUserWorkspace,
  subscribeWalletCards,
  syncWearerProfile,
  syncWorkspaceDecks,
  syncWorkspaceSortOrder,
  upsertWalletCard,
} from './services/walletSync';

const cleanNfcCode = (uid?: string, fallbackId?: string): string => {
  if (!uid || uid.includes(':') || uid.length > 5) {
    const map: Record<string, string> = {
      'elena-rostova': '8492',
      'patrick-bateman': '3108',
      'marcus-thorne': '5924',
      'dr-aris-vance': '7143',
      'sophia-chen': '4821',
      'julian-ramos': '9032',
      'chloe-danvers': '2561',
      'my-smart-cuff': '6840',
    };
    if (fallbackId && map[fallbackId]) return map[fallbackId];
    return String(Math.floor(1000 + Math.random() * 9000));
  }
  return uid;
};

const inferDeck = (f: FounderProfile): string => {
  if (f.deck?.trim()) return f.deck.trim();
  const initialMatch = INITIAL_FOUNDERS.find((init) => init.id === f.id);
  if (initialMatch?.deck) return initialMatch.deck;
  if (
    f.tags?.some((t) => t.toLowerCase().includes('investor') || t.toLowerCase() === 'm&a') ||
    f.role.toLowerCase().includes('partner') ||
    f.role.toLowerCase().includes('vice president')
  ) {
    return 'Investors';
  }
  return 'Founders';
};

const sanitizeFounder = (f: FounderProfile): FounderProfile => ({
  ...f,
  deck: inferDeck(f),
  baseCityId: f.baseCityId ?? INITIAL_FOUNDERS.find((init) => init.id === f.id)?.baseCityId,
  metAt: {
    ...f.metAt,
    nfcUid: cleanNfcCode(f.metAt?.nfcUid, f.id),
  },
});

export default function App() {
  const [founders, setFounders] = useState<FounderProfile[]>(() => {
    try {
      const saved =
        localStorage.getItem('nfc.cards') || localStorage.getItem('nfc_founders_network');
      if (saved) {
        const parsed = JSON.parse(saved) as FounderProfile[];
        if (Array.isArray(parsed)) {
          return parsed.map(sanitizeFounder);
        }
      }
    } catch {
      // fall back to seeded sample deck
    }
    return INITIAL_FOUNDERS;
  });

  const [decks, setDecks] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('nfc.decks');
      if (saved) {
        const parsed = JSON.parse(saved) as string[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          return Array.from(new Set([...DEFAULT_DECKS, ...parsed.filter(Boolean)]));
        }
      }
    } catch {
      // fall back to default decks
    }
    return DEFAULT_DECKS;
  });

  const [activeDeck, setActiveDeck] = useState<string>('All');
  const [sortOrder, setSortOrder] = useState<DeckSortOrder>(() => {
    try {
      const saved = localStorage.getItem('nfc.sort') as DeckSortOrder | null;
      if (saved === 'recent' || saved === 'met-date' || saved === 'alpha') {
        return saved;
      }
    } catch {
      // fall back to default stack order
    }
    return 'recent';
  });

  const [myProfile, setMyProfile] = useState<FounderProfile>(() => {
    try {
      const saved =
        localStorage.getItem('nfc.me') || localStorage.getItem('nfc_my_profile');
      if (saved) {
        const parsed = JSON.parse(saved) as FounderProfile;
        return sanitizeFounder(parsed);
      }
    } catch {
      // fall back to default wearer profile
    }
    return MY_INITIAL_PROFILE;
  });

  const shouldReduceMotion = useReducedMotion();
  const [introPhase, setIntroPhase] = useState<'splash' | 'docking' | 'ready'>(() => {
    if (typeof window === 'undefined') return 'ready';
    const { pathname, search } = window.location;
    const isCardRoute = /\/c\/[A-Za-z0-9_-]+/.test(pathname);
    const params = new URLSearchParams(search);
    const hasQueryTap = params.has('founder') || params.has('tap') || params.has('p');
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return isCardRoute || hasQueryTap || prefersReduced ? 'ready' : 'splash';
  });

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [focusedCardId, setFocusedCardId] = useState<string | null>(null);
  const [justReceivedId, setJustReceivedId] = useState<string | null>(null);
  const [showTapModal, setShowTapModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showMyCardModal, setShowMyCardModal] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Free <-> Atelier (premium) switch: press and hold the logo button. Prototype only: no real payment yet.
  const [tier, setTier] = useState<Tier>(getStoredTier);
  const [tierTransition, setTierTransition] = useState<'upgrade' | 'downgrade' | null>(null);
  useLayoutEffect(() => {
    applyTier(tier);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

    const [showPlanCard, setShowPlanCard] = useState(false);
    const [receipt, setReceipt] = useState<PaymentReceiptData | undefined>(undefined);   
    const handleTierLongPress = () => {
      if (tierTransition || showPlanCard) return;
      // Free: show the $2.99/month plan card first. Atelier: go straight back to free.
      if (tier === 'free') setShowPlanCard(true);
      else setTierTransition('downgrade');
    };

    useEffect(() => {
      const open = () => {
        if (tier === 'free' && !tierTransition) setShowPlanCard(true);
      };
      window.addEventListener(OPEN_PLAN_CARD_EVENT, open);
      return () => window.removeEventListener(OPEN_PLAN_CARD_EVENT, open);
    }, [tier, tierTransition]);

    const handlePayNow = (cycle: BillingCycle) => {
      setShowPlanCard(false);
      // DEMO receipt. TODO(payment API): use the receipt the server returns once the charge is approved.
      setReceipt(createDemoReceipt(cycle));
      setTierTransition('upgrade'); // "Processing payment…" -> "Payment successful" -> ink reveal
      // TODO(payment API): the real charge starts here, while the processing screen is showing.
      // When it is wired up, wait for the result before the success screen, and on failure close
      // the transition and show an error toast instead of switching to Atelier. See services/payment.ts.
      void chargeAtelierPlan(cycle);
    };

  const handleTierCovered = () => {
    const next: Tier = tier === 'free' ? 'atelier' : 'free';
    applyTier(next);
    setTier(next);
  };
  const justReceivedTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Latest local state snapshot for initial cloud workspace migration
  const localStateRef = useRef({ founders, decks, sortOrder, myProfile });
  localStateRef.current = { founders, decks, sortOrder, myProfile };

  useEffect(() => {
    if (introPhase !== 'splash') return;
    const dockTimer = window.setTimeout(() => {
      setIntroPhase('docking');
    }, 520);
    return () => window.clearTimeout(dockTimer);
  }, [introPhase]);

  useEffect(() => {
    if (introPhase !== 'docking') return;
    const readyTimer = window.setTimeout(() => {
      setIntroPhase('ready');
    }, 700);
    return () => window.clearTimeout(readyTimer);
  }, [introPhase]);

  // Persist deck cards, categories, sort order, and wearer profile safely to localStorage (offline cache)
  useEffect(() => {
    try {
      localStorage.setItem('nfc.cards', JSON.stringify(founders));
    } catch {
      // ignore storage quota errors
    }
  }, [founders]);

  useEffect(() => {
    try {
      localStorage.setItem('nfc.decks', JSON.stringify(decks));
    } catch {
      // ignore storage quota errors
    }
  }, [decks]);

  useEffect(() => {
    try {
      localStorage.setItem('nfc.sort', sortOrder);
    } catch {
      // ignore storage quota errors
    }
  }, [sortOrder]);

  useEffect(() => {
    try {
      localStorage.setItem('nfc.me', JSON.stringify(myProfile));
    } catch {
      // ignore storage quota errors
    }
  }, [myProfile]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 2600);
  };

  // Track Firebase Auth readiness
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  // Attach Firestore real-time listeners strictly when authenticated and ready
  useEffect(() => {
    if (!authReady || !user) {
      setIsSyncing(false);
      return;
    }

    let cancelled = false;
    let unsubWorkspace: (() => void) | undefined;
    let unsubCards: (() => void) | undefined;

    const startSync = async () => {
      setIsSyncing(true);
      try {
        const preparedProfile = await ensureWorkspaceAndMigrateLocal(user, localStateRef.current);
        if (cancelled) return;
        setMyProfile(preparedProfile);

        unsubWorkspace = subscribeUserWorkspace(user.uid, (remote) => {
          if (remote.decks) setDecks(remote.decks);
          if (remote.sortOrder) setSortOrder(remote.sortOrder);
          if (remote.myProfile) setMyProfile(sanitizeFounder(remote.myProfile));
        });

        unsubCards = subscribeWalletCards(user.uid, (remoteCards) => {
          setFounders(remoteCards.map(sanitizeFounder));
        });
      } finally {
        if (!cancelled) setIsSyncing(false);
      }
    };

    void startSync();

    return () => {
      cancelled = true;
      unsubWorkspace?.();
      unsubCards?.();
    };
  }, [authReady, user]);

  // Add or update card (preventing duplicates by NFC code or ID) and slide it to the front
  const upsertCardToFront = (incomingFounder: FounderProfile, openStage = false) => {
    const targetDeck =
      incomingFounder.deck?.trim() ||
      (activeDeck !== 'All' ? activeDeck : inferDeck(incomingFounder));

    const normalized = sanitizeFounder({
      ...incomingFounder,
      deck: targetDeck,
    });

    if (normalized.deck && !decks.includes(normalized.deck)) {
      const nextDecks = [...decks, normalized.deck];
      setDecks(nextDecks);
      if (user) void syncWorkspaceDecks(user.uid, nextDecks);
    }

    let mergedForCloud = normalized;
    setFounders((prev) => {
      const existing = prev.find(
        (f) => f.id === normalized.id || f.metAt.nfcUid === normalized.metAt.nfcUid
      );
      mergedForCloud = existing?.isPinned ? { ...normalized, isPinned: true } : normalized;
      const filtered = prev.filter(
        (f) => f.id !== normalized.id && f.metAt.nfcUid !== normalized.metAt.nfcUid
      );
      return [...filtered, mergedForCloud];
    });

    if (user) {
      void upsertWalletCard(user.uid, mergedForCloud);
    }

    if (activeDeck !== 'All' && activeDeck !== normalized.deck) {
      setActiveDeck(normalized.deck || 'All');
    }

    if (openStage) {
      setFocusedCardId(normalized.id);
    } else {
      setFocusedCardId(null);
      setJustReceivedId(normalized.id);
      if (justReceivedTimerRef.current) window.clearTimeout(justReceivedTimerRef.current);
      justReceivedTimerRef.current = window.setTimeout(() => {
        setJustReceivedId(null);
      }, 4500);
      window.setTimeout(() => {
        window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
      }, 120);
    }

    showToast(`Added to deck · ${normalized.name}`);
  };

  // Resolve incoming /c/<code> URLs (via Firestore publicCards or offline/local fallback) & ?founder=/?tap=/?p=
  useEffect(() => {
    const { pathname, search } = window.location;
    const isCardRoute = /\/c\/[A-Za-z0-9_-]+/.test(pathname);
    const params = new URLSearchParams(search);
    const hasQueryTap = params.has('founder') || params.has('tap') || params.has('p');

    if (!isCardRoute && !hasQueryTap) return;

    let cancelled = false;
    const resolveIncoming = async () => {
      const { card } = await resolveCardFromInputAsync(pathname + search, INITIAL_FOUNDERS);
      if (cancelled || !card) return;
      playNfcTapChime();
      upsertCardToFront(card, false);
      window.history.replaceState({}, '', '/');
    };

    void resolveIncoming();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreateDeck = (rawName: string) => {
    const trimmed = rawName.trim();
    if (!trimmed) return;
    const existing = decks.find((d) => d.toLowerCase() === trimmed.toLowerCase());
    if (existing) {
      setActiveDeck(existing);
      return;
    }
    const nextDecks = [...decks, trimmed];
    setDecks(nextDecks);
    setActiveDeck(trimmed);
    if (user) void syncWorkspaceDecks(user.uid, nextDecks);
    showToast(`Deck created · ${trimmed}`);
  };

  const handleDeleteDeck = (deckName: string) => {
    if (DEFAULT_DECKS.includes(deckName)) return;
    const nextDecks = decks.filter((d) => d !== deckName);
    const affectedIds = founders.filter((f) => f.deck === deckName).map((f) => f.id);
    setDecks(nextDecks);
    setFounders((prev) =>
      prev.map((f) => (f.deck === deckName ? { ...f, deck: 'Founders' } : f))
    );
    if (activeDeck === deckName) {
      setActiveDeck('All');
    }
    if (user) {
      void syncWorkspaceDecks(user.uid, nextDecks);
      void reassignCardsDeckBatch(user.uid, affectedIds, 'Founders');
    }
    showToast(`Removed deck · ${deckName}`);
  };

  const handleChangeSortOrder = (nextOrder: DeckSortOrder) => {
    setSortOrder(nextOrder);
    if (user) void syncWorkspaceSortOrder(user.uid, nextOrder);
  };

  const handleChangeCardDeck = (id: string, deck: string) => {
    setFounders((prev) => prev.map((f) => (f.id === id ? { ...f, deck } : f)));
    if (user) void patchWalletCardField(user.uid, id, { deck });
    showToast(`Moved to ${deck}`);
  };

  const handleTogglePin = (id: string) => {
    let nextPinned = false;
    let targetName = 'Card';
    setFounders((prev) =>
      prev.map((f) => {
        if (f.id !== id) return f;
        nextPinned = !f.isPinned;
        targetName = f.name;
        return { ...f, isPinned: nextPinned };
      })
    );
    if (user) void patchWalletCardField(user.uid, id, { isPinned: nextPinned });
    showToast(nextPinned ? `Pinned to top · ${targetName}` : `Unpinned · ${targetName}`);
  };

  const handleRemoveFounder = (id: string) => {
    const target = founders.find((f) => f.id === id);
    setFounders((prev) => prev.filter((f) => f.id !== id));
    deleteNote(id);
    if (focusedCardId === id) {
      setFocusedCardId(null);
    }
    if (user) void deleteWalletCard(user.uid, id);
    showToast(`Removed ${target?.name || 'Card'}`);
  };

  const handleUpdateNotes = (id: string, notes: string) => {
    saveNote(id, notes);
    setFounders((prev) => prev.map((f) => (f.id === id ? { ...f, privateNotes: notes } : f)));
    if (user) void patchWalletCardField(user.uid, id, { privateNotes: notes });
  };

  const handleSaveMyProfile = async (updated: FounderProfile) => {
    const sanitized = sanitizeFounder(updated);
    setMyProfile(sanitized);
    if (user) {
      const published = await syncWearerProfile(user.uid, sanitized);
      setMyProfile(published);
      showToast('Profile saved & published live');
    } else {
      showToast('Profile saved locally');
    }
  };

  const handleFounderTapped = (incomingFounder: FounderProfile) => {
    setShowTapModal(false);
    upsertCardToFront(incomingFounder, false);
  };

  const handleGoDeck = () => {
    setShowTapModal(false);
    setShowAddModal(false);
    setShowMyCardModal(false);
    setFocusedCardId(null);
  };

  return (
    <LayoutGroup id="tappd-app-shell">
      <div className="min-h-[100dvh] text-[#f8fafc] flex flex-col relative select-none">
        <OfflineIndicator />

        {/* Main Wallet Stack / Card Stage (softly fades & rises as opening medallion docks) */}
        <motion.main
          initial={
            introPhase === 'splash' && !shouldReduceMotion
              ? { opacity: 0, y: 12 }
              : { opacity: 1, y: 0 }
          }
          animate={{
            opacity: introPhase === 'splash' ? 0 : 1,
            y: introPhase === 'splash' ? 12 : 0,
          }}
          transition={{ duration: shouldReduceMotion ? 0.12 : 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="flex-1 w-full flex flex-col justify-start"
        >
          <WalletDeck
            founders={founders}
            decks={decks}
            activeDeck={activeDeck}
            onSelectDeck={setActiveDeck}
            onCreateDeck={handleCreateDeck}
            onDeleteDeck={handleDeleteDeck}
            onChangeCardDeck={handleChangeCardDeck}
            onTogglePin={handleTogglePin}
            sortOrder={sortOrder}
            onChangeSortOrder={handleChangeSortOrder}
            onRemoveFounder={handleRemoveFounder}
            onUpdateNotes={handleUpdateNotes}
            focusedCardId={focusedCardId}
            onSelectCard={(id) => setFocusedCardId(id)}
            onOpenTap={() => setShowTapModal(true)}
            justReceivedId={justReceivedId}
          />
        </motion.main>

        {/* Opening Obsidian Scrim & Wordmark Fade */}
        <AnimatePresence>
          {introPhase === 'splash' && (
            <motion.div
              key="tappd-opening-scrim"
              initial={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: shouldReduceMotion ? 0.12 : 0.42, ease: [0.22, 1, 0.36, 1] }}
              onPointerDown={() => setIntroPhase('docking')}
              className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#030305]"
              style={{
                backgroundImage:
                  'radial-gradient(circle at 50% 45%, rgba(254, 215, 170, 0.09) 0%, rgba(245, 163, 255, 0.05) 28%, rgb(var(--base-rgb, 3 3 5)) 68%)',
              }}
              aria-hidden="true"
            >
              <div className="h-28" />
              <motion.span
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.28, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
                className="text-xl font-semibold tracking-tight text-silver-metallic mt-2"
              >
                Tappd.
              </motion.span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Opening Medallion (glides smoothly into the bottom-right RadialHomeMenu button) */}
        {introPhase === 'splash' && (
          <div className="fixed inset-0 z-50 flex flex-col items-center justify-center pointer-events-none">
            <motion.div
              layoutId={shouldReduceMotion ? undefined : 'tappd-home-medallion'}
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.78 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
              className="w-24 h-24 rounded-full mb-10"
            >
              <img
                src="/assets/tappd-app-logo.png"
                alt=""
                draggable={false}
                className="w-full h-full object-contain scale-[1.22] pointer-events-none select-none"
              />
            </motion.div>
          </div>
        )}

        {/* Bottom Floating Radial Navigation (Deck, Tap, Add, Me) */}
        {introPhase !== 'splash' && !showTapModal && !showAddModal && !showMyCardModal && (
          <RadialHomeMenu
            enableDockLayout={introPhase === 'docking'}
            onGoDeck={handleGoDeck}
            onLongPress={handleTierLongPress}
            onOpenNfcTap={() => {
              setShowAddModal(false);
              setShowMyCardModal(false);
              setShowTapModal(true);
            }}
            onOpenAddContact={() => {
              setShowTapModal(false);
              setShowMyCardModal(false);
              setShowAddModal(true);
            }}
            onOpenAccount={() => {
              setShowTapModal(false);
              setShowAddModal(false);
              setShowMyCardModal(true);
            }}
          />
        )}

      {/* Screen 8: Full-Screen Receive / Cuff-Tap Flow */}
      {showTapModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Receive card via sleeve tap"
          className="fixed inset-0 z-50 bg-[rgba(3,3,5,0.92)] backdrop-blur-md flex items-center justify-center px-4 overflow-y-auto"
          style={{
            paddingTop: 'calc(env(safe-area-inset-top, 0px) + 16px)',
            paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)',
          }}
        >
          <div className="bg-[#090a0f] border border-[rgba(248,250,252,0.2)] rounded-3xl w-full max-w-md max-h-[calc(100dvh-2rem-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px))] overflow-y-auto shadow-[0_25px_60px_rgba(0,0,0,0.95)]">
            <SleeveTapSimulator
              onFounderTapped={handleFounderTapped}
              availablePresets={founders.length > 0 ? founders : INITIAL_FOUNDERS}
              onClose={() => setShowTapModal(false)}
            />
          </div>
        </div>
      )}

      {/* Manual Add Contact Modal */}
      {showAddModal && (
        <AddContactModal
          availableDecks={decks}
          defaultDeck={activeDeck !== 'All' ? activeDeck : undefined}
          onAdd={(card) => upsertCardToFront(card, false)}
          onClose={() => setShowAddModal(false)}
        />
      )}

      {/* Screen 4: Me (Own Card, Multi-Garment Wardrobe, Cloud Sync, QR Backup & Web Share) */}
      {showMyCardModal && (
        <MeCardModal
          profile={myProfile}
          user={user}
          isSyncing={isSyncing}
          onSignIn={async () => {
            await signInWithGoogle();
            showToast('Signed in with Google');
          }}
          onSignOut={async () => {
            await signOutAccount();
            showToast('Signed out · Local mode active');
          }}
          onSave={handleSaveMyProfile}
          onClose={() => setShowMyCardModal(false)}
        />
      )}

      {/* Clean Minimalist Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-2rem)] bg-[#0b0c13] border border-[rgba(248,250,252,0.22)] text-[#f8fafc] px-4 py-2.5 rounded-full shadow-[0_12px_32px_rgba(0,0,0,0.85)] flex items-center gap-2 text-[13px] font-medium"
          style={{ top: 'calc(env(safe-area-inset-top, 0px) + 16px)' }}
        >
          <CheckCircle2 className="w-4 h-4 text-[#38bdf8] shrink-0" strokeWidth={1.5} />
          <span className="truncate">{toastMessage}</span>
        </div>
      )}
      
      <AnimatePresence>
        {showPlanCard && <PlanCard onClose={() => setShowPlanCard(false)} onPay={handlePayNow} />}
      </AnimatePresence>

      {tierTransition && (
        <AtelierTransition
          email={user?.email ?? undefined}
          receipt={receipt}
          kind={tierTransition}
          onCovered={handleTierCovered}
          onDone={() => setTierTransition(null)}
        />
      )}
      </div>
    </LayoutGroup>
  );
}

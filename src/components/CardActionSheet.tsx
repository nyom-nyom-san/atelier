import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'motion/react';
import { Pin, PinOff, FolderInput, Trash2, Check, ChevronLeft } from 'lucide-react';
import { FounderProfile } from '../types';

interface CardActionSheetProps {
  founder: FounderProfile;
  decks: string[];
  onTogglePin?: (id: string) => void;
  onChangeDeck: (id: string, deck: string) => void;
  onRemove: (id: string) => void;
  onClose: () => void;
}

type SheetView = 'menu' | 'categorise' | 'delete';

const rowClass =
  'w-full min-h-[52px] px-4 rounded-2xl bg-[#141620] border border-[rgba(248,250,252,0.14)] hover:border-[rgba(56,189,248,0.6)] text-[#e2e8f0] text-sm flex items-center gap-3 transition-colors text-left';

/**
 * Bottom sheet shown when a wallet card is long-pressed.
 * Offers Pin / Categorise / Delete without opening the card.
 */
export const CardActionSheet: React.FC<CardActionSheetProps> = ({
  founder,
  decks,
  onTogglePin,
  onChangeDeck,
  onRemove,
  onClose,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const [view, setView] = useState<SheetView>('menu');
  const currentDeck = founder.deck || decks[0] || 'Founders';

  const dialogRef = useRef<HTMLDivElement>(null);

  // Move focus into the sheet when it opens and give it back to the trigger when it closes
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    return () => {
      previouslyFocused?.focus?.();
    };
  }, []);

  // Escape closes the sheet; Tab stays inside it. Registered in the capture phase so a
  // child's own key handler (e.g. the card's "⋯" button) can't swallow the key first.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }
      const dialog = dialogRef.current;
      if (e.key !== 'Tab' || !dialog) return;
      const focusable = dialog.querySelectorAll<HTMLElement>('button:not([disabled])');
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (!dialog.contains(active)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && (active === first || active === dialog)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const sheet = (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-[rgba(3,3,5,0.82)] backdrop-blur-xs"
      />
      <motion.div
        ref={dialogRef}
        tabIndex={-1}
        initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 24 }}
        transition={{ type: 'spring', stiffness: 320, damping: 28 }}
        role="dialog"
        aria-modal="true"
        aria-label={`Actions for ${founder.name}`}
        className="relative z-10 w-full max-w-sm rounded-3xl outline-none bg-[#0b0c13] border border-[rgba(248,250,252,0.2)] p-5 space-y-4 shadow-[0_25px_60px_rgba(0,0,0,0.95)]"
      >
        {view === 'menu' && (
          <>
            <div className="text-center space-y-0.5 pb-1">
              <h2 className="text-base font-semibold tracking-tight text-[#f8fafc]">
                {founder.name}
              </h2>
              <p className="text-xs text-[#9aa0b0]">
                {founder.role} · {founder.company}
              </p>
            </div>

            <div className="space-y-2.5">
              {onTogglePin && (
                <button
                  type="button"
                  className={rowClass}
                  onClick={() => {
                    onTogglePin(founder.id);
                    onClose();
                  }}
                >
                  {founder.isPinned ? (
                    <PinOff className="w-4 h-4 text-[#38bdf8]" strokeWidth={1.5} />
                  ) : (
                    <Pin className="w-4 h-4 text-[#38bdf8]" strokeWidth={1.5} />
                  )}
                  <span>{founder.isPinned ? 'Unpin' : 'Pin to top'}</span>
                </button>
              )}

              <button type="button" className={rowClass} onClick={() => setView('categorise')}>
                <FolderInput className="w-4 h-4 text-[#38bdf8]" strokeWidth={1.5} />
                <span className="flex-1">Categorise</span>
                <span className="text-xs text-[#9aa0b0]">{currentDeck}</span>
              </button>

              <button
                type="button"
                onClick={() => setView('delete')}
                className="w-full min-h-[52px] px-4 rounded-2xl bg-transparent border border-red-400/25 hover:border-red-400/60 text-red-300/90 hover:text-red-200 text-sm flex items-center gap-3 transition-colors text-left"
              >
                <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                <span>Delete card</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[46px] rounded-xl bg-transparent text-sm text-[#9aa0b0] hover:text-white transition-colors"
            >
              Cancel
            </button>
          </>
        )}

        {view === 'categorise' && (
          <>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setView('menu')}
                aria-label="Back"
                className="w-9 h-9 rounded-full flex items-center justify-center text-[#e2e8f0] hover:bg-[#141620] transition-colors"
              >
                <ChevronLeft className="w-5 h-5" strokeWidth={1.5} />
              </button>
              <h2 className="text-base font-semibold tracking-tight text-[#f8fafc]">
                Move {founder.name.split(' ')[0]} to…
              </h2>
            </div>

            <div className="space-y-2.5 max-h-[50vh] overflow-y-auto">
              {decks.map((deckName) => {
                const isCurrent = deckName === currentDeck;
                return (
                  <button
                    key={deckName}
                    type="button"
                    className={`${rowClass} ${
                      isCurrent ? 'border-[rgba(56,189,248,0.6)] text-white' : ''
                    }`}
                    onClick={() => {
                      if (!isCurrent) onChangeDeck(founder.id, deckName);
                      onClose();
                    }}
                  >
                    <span className="flex-1">{deckName}</span>
                    {isCurrent && <Check className="w-4 h-4 text-[#38bdf8]" strokeWidth={2} />}
                  </button>
                );
              })}
            </div>
          </>
        )}

        {view === 'delete' && (
          <>
            <div className="space-y-2 text-center">
              <h2 className="text-lg font-semibold tracking-tight text-[#f8fafc]">
                Remove {founder.name} from your deck?
              </h2>
              <p className="text-xs text-[#9aa0b0] leading-relaxed">
                This card and any private notes saved on this device will be permanently removed.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setView('menu')}
                className="min-h-[46px] rounded-xl bg-[#141620] border border-[rgba(248,250,252,0.18)] text-sm text-[#e2e8f0] hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onRemove(founder.id);
                  onClose();
                }}
                className="min-h-[46px] rounded-xl bg-red-950/60 border border-red-400/50 hover:border-red-300 text-sm text-red-200 font-medium transition-colors"
              >
                Delete
              </button>
            </div>
          </>
        )}
      </motion.div>
    </div>
  );

  return createPortal(sheet, document.body);
};

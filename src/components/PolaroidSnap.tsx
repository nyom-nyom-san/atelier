import React, { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Camera, Lock, X } from 'lucide-react';
import { FounderProfile } from '../types';
import { buildSnapCaption, deleteSnap, getSnap, requestPlanCard, saveSnap, type Snap } from '../services/snaps';
import { PolaroidPrint } from './PolaroidPrint';
import { SnapCamera } from './SnapCamera';

/**
 * Master switch for the Polaroid row on the card page (Atelier feature).
 * Set to false to hide it everywhere without touching anything else.
 */
export const SHOW_POLAROID_SNAP = true;

/** Live "free" / "atelier" from <html data-tier>, so this row reacts the moment the plan changes */
function useTier(): 'free' | 'atelier' {
  return useSyncExternalStore(
    (notify) => {
      const observer = new MutationObserver(notify);
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-tier'] });
      return () => observer.disconnect();
    },
    () => (document.documentElement.getAttribute('data-tier') === 'atelier' ? 'atelier' : 'free'),
    () => 'free'
  );
}

const ROW_CLASS =
  'w-full text-left px-5 py-3.5 rounded-2xl bg-[#090a0f] border border-[rgba(248,250,252,0.16)] flex items-center gap-3';

interface PolaroidSnapProps {
  founder: FounderProfile;
}

export const PolaroidSnap: React.FC<PolaroidSnapProps> = ({ founder }) => {
  const tier = useTier();
  const isAtelier = tier === 'atelier';

  const [snap, setSnap] = useState<Snap | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [confirmRetake, setConfirmRetake] = useState(false);

  // Load this contact's snap whenever the contact changes
  useEffect(() => {
    let cancelled = false;
    setSnap(null);
    getSnap(founder.id).then((found) => {
      if (!cancelled) setSnap(found);
    });
    return () => {
      cancelled = true;
    };
  }, [founder.id]);

  // One object URL per loaded blob, released when it changes
  useEffect(() => {
    if (!snap) {
      setUrl(null);
      return;
    }
    const next = URL.createObjectURL(snap.blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [snap]);

  useEffect(() => {
    if (!viewerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeViewer();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewerOpen]);

  const closeViewer = () => {
    setViewerOpen(false);
    setConfirmRetake(false);
  };

  const openCamera = useCallback(() => {
    if (!isAtelier) {
      requestPlanCard(); // Free: show the Atelier plan card instead
      return;
    }
    setViewerOpen(false);
    setConfirmRetake(false);
    setCameraOpen(true);
  }, [isAtelier]);

  const handleKeep = async (blob: Blob) => {
    const next: Snap = {
      contactId: founder.id,
      blob,
      caption: buildSnapCaption(founder),
      takenAt: new Date().toISOString(),
    };
    try {
      await saveSnap(next);
    } catch {
      /* storage refused (e.g. private mode): still show it for this visit */
    }
    setSnap(next);
    setCameraOpen(false);
  };

  const handleRemove = async () => {
    try {
      await deleteSnap(founder.id);
    } catch {
      /* nothing to clean up */
    }
    setSnap(null);
    closeViewer();
  };

  if (!SHOW_POLAROID_SNAP) return null;

  const camera = cameraOpen && (
    <SnapCamera caption={buildSnapCaption(founder)} onClose={() => setCameraOpen(false)} onKeep={handleKeep} />
  );

  // ---- No photo yet: a slim row like the "Met on" line ----
  if (!snap || !url) {
    return (
      <>
        <button
          type="button"
          onClick={openCamera}
          aria-label={isAtelier ? 'Take a snap' : 'Take a snap (Atelier feature)'}
          className={`${ROW_CLASS} min-h-[52px] transition-all duration-200 hover:border-[#38bdf8]/70 active:scale-[0.99]`}
        >
          <Camera className="w-4 h-4 text-[#38bdf8] shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate text-[13px] text-[#e2e8f0]">
            Take a snap
            <span className="text-[#9aa0b0]"> &middot; a Polaroid of this moment</span>
          </span>
          {isAtelier ? (
            <span className="shrink-0 text-[11px] font-mono-code text-[#8b91a1]">Instant</span>
          ) : (
            <span className="shrink-0 flex items-center gap-1 text-[11px] font-mono-code text-[#8b91a1]">
              <Lock className="w-3 h-3" strokeWidth={1.6} aria-hidden="true" />
              Atelier
            </span>
          )}
        </button>
        {camera}
      </>
    );
  }

  // ---- Has a photo: small tilted Polaroid + a few words ----
  const takenOn = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(new Date(snap.takenAt));

  return (
    <>
      <div className={`${ROW_CLASS} py-5`}>
        <button
          type="button"
          onClick={() => setViewerOpen(true)}
          aria-label="View snap"
          className="shrink-0 active:scale-95 transition-transform"
          style={{ transform: 'rotate(-3deg)' }}
        >
          <PolaroidPrint src={url} caption={snap.caption} width={104} shadow />
        </button>
        <div className="min-w-0 flex-1 pl-2">
          <p className="text-[10px] uppercase tracking-[0.18em] text-[#9aa0b0]">Snap</p>
          <p className="mt-1 text-[13px] text-[#e2e8f0] truncate">{snap.caption}</p>
          <p className="mt-0.5 text-[11px] font-mono-code text-[#8b91a1]">Taken {takenOn} &middot; only you can see it</p>
        </div>
      </div>

      {viewerOpen &&
        createPortal(
          <div className="fixed inset-0 z-[110] flex flex-col items-center justify-center px-6" role="dialog" aria-modal="true" aria-label="Snap">
            <button
              type="button"
              aria-label="Close"
              onClick={closeViewer}
              className="absolute inset-0 bg-black/90"
            />
            <button
              type="button"
              onClick={closeViewer}
              aria-label="Close"
              className="absolute right-4 top-[max(env(safe-area-inset-top),16px)] w-11 h-11 rounded-full bg-[#12141c] border border-[rgba(248,250,252,0.16)] flex items-center justify-center text-[#f8fafc]"
            >
              <X className="w-5 h-5" strokeWidth={1.6} />
            </button>

            <div className="relative" style={{ transform: 'rotate(-2deg)' }}>
              <PolaroidPrint src={url} caption={snap.caption} width={Math.min(window.innerWidth * 0.82, 340)} shadow />
            </div>

            <div className="relative mt-9 flex gap-3">
              {confirmRetake ? (
                <>
                  <button
                    type="button"
                    onClick={() => setConfirmRetake(false)}
                    className="min-h-[48px] px-5 rounded-xl bg-[#0d1018] border border-[rgba(248,250,252,0.16)] text-sm text-[#e2e8f0]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={openCamera}
                    className="min-h-[48px] px-5 rounded-xl bg-[#38bdf8] text-[#030305] text-sm font-semibold"
                  >
                    Replace photo
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleRemove}
                    className="min-h-[48px] px-5 rounded-xl bg-[#0d1018] border border-[rgba(248,250,252,0.16)] text-sm text-[#b6bccb]"
                  >
                    Remove
                  </button>
                  <button
                    type="button"
                    onClick={() => (isAtelier ? setConfirmRetake(true) : openCamera())}
                    className="min-h-[48px] px-6 rounded-xl bg-[#0d1018] border border-[#38bdf8]/70 text-sm text-[#f8fafc] flex items-center gap-2"
                  >
                    {!isAtelier && <Lock className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />}
                    Retake
                  </button>
                </>
              )}
            </div>
          </div>,
          document.body
        )}
      {camera}
    </>
  );
};

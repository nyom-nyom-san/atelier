import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useReducedMotion } from 'motion/react';
import { ChevronUp, Lock } from 'lucide-react';
import { FounderProfile } from '../types';
import { useTier } from '../hooks/useTier';
import { requestPlanCard } from '../services/snaps';
import { formatCityLong, loadCities, type City } from '../data/cities';

/**
 * Master switch for the globe card on the card page (Atelier feature).
 * Set to false to hide it everywhere without touching anything else.
 */
export const SHOW_GLOBE_CARD = true;

const CARD_CLASS = 'relative w-full rounded-2xl bg-[#090a0f] border border-[rgba(248,250,252,0.16)] overflow-hidden';
const LABEL_CLASS = 'text-[10px] uppercase tracking-[0.18em] text-[#9aa0b0]';

/** Turn the globe so this place faces the viewer (the same maths cobe's own examples use) */
function anglesFor(lat: number, lng: number): [number, number] {
  return [Math.PI - ((lng * Math.PI) / 180 - Math.PI / 2), (lat * Math.PI) / 180];
}

/**
 * The static top-of-a-globe arc shown while the card is closed. Plain lines, drawn once: it costs the
 * phone nothing, and the real globe only starts up when the card is opened.
 */
const GlobeArc: React.FC<{ dim?: boolean }> = ({ dim }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 400 110"
    preserveAspectRatio="xMidYMax slice"
    className="absolute inset-x-0 bottom-0 w-full h-[80px] pointer-events-none"
    style={{ opacity: dim ? 0.45 : 1 }}
  >
    <g fill="none" stroke="rgba(248,250,252,0.16)" strokeWidth="1">
      <circle cx="200" cy="300" r="280" />
      <ellipse cx="200" cy="300" rx="70" ry="280" />
      <ellipse cx="200" cy="300" rx="140" ry="280" />
      <ellipse cx="200" cy="300" rx="210" ry="280" />
      <path d="M200 20V110" />
      <path d="M56 60H344" />
      <path d="M4 100H396" />
    </g>
  </svg>
);

interface GlobeCardProps {
  founder: FounderProfile;
}

export const GlobeCard: React.FC<GlobeCardProps> = ({ founder }) => {
  const tier = useTier();
  const isAtelier = tier === 'atelier';
  const reduceMotion = useReducedMotion();

  const hasLocation = Boolean(founder.baseCityId) && !founder.hideLocation;
  const [open, setOpen] = useState(false);
  const [city, setCity] = useState<City | null>(null);
  const [failed, setFailed] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // A different contact: start closed again
  useEffect(() => {
    setOpen(false);
    setCity(null);
    setFailed(false);
  }, [founder.id]);

  // The city list is only fetched the first time the card is opened
  useEffect(() => {
    if (!open || !hasLocation || city) return;
    let cancelled = false;
    loadCities()
      .then((data) => {
        if (cancelled) return;
        const found = data.byId.get(founder.baseCityId as number) ?? null;
        if (found) setCity(found);
        else setFailed(true);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [open, hasLocation, city, founder.baseCityId]);

  // The globe itself: starts when it is on screen, switched off when the card closes.
  // It only draws when something changes (the turn-in, or a finger dragging), never in the background.
  useEffect(() => {
    if (!open || !city) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    let disposed = false;
    let globe: { update: (s: { phi?: number; theta?: number }) => void; destroy: () => void } | null = null;
    let stopTurn: (() => void) | null = null;

    const [targetPhi, targetTheta] = anglesFor(city.lat, city.lng);
    const view = { phi: reduceMotion ? targetPhi : targetPhi + 2.6, theta: reduceMotion ? targetTheta : 0.15, drag: 0 };
    const paint = () => globe?.update({ phi: view.phi + view.drag, theta: view.theta });

    const size = Math.max(canvas.clientWidth, 200);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const touchDevice = window.matchMedia('(pointer: coarse)').matches;

    import('cobe')
      .then(({ default: createGlobe }) => {
        if (disposed) return;
        try {
          globe = createGlobe(canvas, {
            devicePixelRatio: dpr,
            width: size * dpr,
            height: size * dpr,
            phi: view.phi,
            theta: view.theta,
            dark: 1,
            diffuse: 1.3,
            mapSamples: touchDevice ? 11000 : 16000,
            mapBrightness: 5,
            baseColor: [0.42, 0.34, 0.78],
            markerColor: [0.96, 0.92, 1],
            glowColor: [0.26, 0.2, 0.5],
            markers: [{ location: [city.lat, city.lng], size: 0.055 }],
          });
        } catch {
          setFailed(true); // no WebGL on this device: the card falls back to just the place name
          return;
        }
        if (reduceMotion) return;
        const turn = animate(0, 1, {
          duration: 2,
          ease: [0.22, 1, 0.36, 1],
          onUpdate: (p) => {
            view.phi = targetPhi + 2.6 * (1 - p);
            view.theta = targetTheta * p + 0.15 * (1 - p);
            paint();
          },
        });
        stopTurn = () => turn.stop();
      })
      .catch(() => setFailed(true));

    // finger / mouse turns the globe sideways; up-and-down still scrolls the page
    let lastX: number | null = null;
    const down = (e: PointerEvent) => {
      lastX = e.clientX;
      canvas.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (lastX === null) return;
      view.drag += (e.clientX - lastX) * 0.008;
      lastX = e.clientX;
      paint();
    };
    const up = () => {
      lastX = null;
    };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);

    return () => {
      disposed = true;
      stopTurn?.();
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      globe?.destroy();
    };
  }, [open, city, reduceMotion]);

  const toggle = useCallback(() => {
    if (!isAtelier) {
      requestPlanCard(); // Free: show the Atelier plan card instead
      return;
    }
    setOpen((v) => !v);
  }, [isAtelier]);

  if (!SHOW_GLOBE_CARD) return null;

  const firstName = founder.name.trim().split(/\s+/)[0] || 'them';

  // ---- Nothing to show: no city set, or the person hides it. Looks the same either way. ----
  if (!hasLocation) {
    return (
      <div className={`${CARD_CLASS} min-h-[150px] px-5 pt-5`}>
        <p className={LABEL_CLASS}>Location</p>
        <p className="mt-2 text-[13px] text-[#9aa0b0]">No location shared</p>
        <GlobeArc dim />
      </div>
    );
  }

  const subtitle = open
    ? failed
      ? 'Location unavailable right now'
      : city
        ? `Based in ${formatCityLong(city)}`
        : 'Finding the place…'
    : `Tap to see where ${firstName} works`;

  return (
    <div className={`${CARD_CLASS} ${open ? '' : 'min-h-[150px]'} transition-colors duration-200 hover:border-[#38bdf8]/70`}>
      <button
        type="button"
        onClick={toggle}
        aria-expanded={isAtelier ? open : undefined}
        aria-label={isAtelier ? (open ? 'Close the globe' : 'Open the globe') : 'Open the globe (Atelier feature)'}
        className="block w-full text-left px-5 pt-5 pb-1"
      >
        <span className="flex items-center justify-between">
          <span className={LABEL_CLASS}>Location</span>
          {!isAtelier ? (
            <span className="flex items-center gap-1 text-[11px] font-mono-code text-[#8b91a1]">
              <Lock className="w-3 h-3" strokeWidth={1.6} aria-hidden="true" />
              Atelier
            </span>
          ) : open ? (
            <ChevronUp className="w-4 h-4 text-[#9aa0b0]" strokeWidth={1.6} aria-hidden="true" />
          ) : (
            <span className="text-[11px] font-mono-code text-[#8b91a1]">Open</span>
          )}
        </span>
        <span className="mt-2 block text-[13px] text-[#e2e8f0]">{subtitle}</span>
      </button>

      {!open && <GlobeArc />}

      <AnimatePresence initial={false}>
        {open && !failed && (
          <motion.div
            key="globe"
            initial={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={reduceMotion ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="px-5 pt-3 pb-5">
              <canvas
                ref={canvasRef}
                aria-label={city ? `Globe showing ${formatCityLong(city)}` : 'Globe'}
                role="img"
                className="block w-full max-w-[340px] mx-auto aspect-square cursor-grab touch-pan-y"
              />
              <p className="mt-1 text-center text-[11px] font-mono-code text-[#8b91a1]">
                Drag to turn &middot; city level only
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

import React, { useEffect, useId, useMemo, useRef } from 'react';
import { animate } from 'motion/react';

/** How long the ink takes to spread across the whole screen (ms). */
export const INK_MS = 3000;

const DROP_COUNT = 26;
const MARGIN = 300; // filter/mask area beyond the screen, so the displaced edge never leaves a gap

/**
 * The wobbly, organic ink edge is drawn by a noise filter that has to be recalculated on every
 * frame. A computer with a mouse can do that easily, but phones and tablets stutter, so they get
 * the same ink with a smooth round edge instead. We check the kind of device, not the width, so a
 * narrow computer window still gets the wobbly edge and a big tablet still gets the light one.
 */
function roughInkAllowed(): boolean {
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches;
}

interface InkVeilProps {
  /** false = the veil covers the screen. Flip to true to let the ink spread and uncover the app. */
  run: boolean;
  /** The ink starts from the centre of this element (the success icon). */
  originRef: React.RefObject<HTMLElement | null>;
}

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

export const InkVeil: React.FC<InkVeilProps> = ({ run, originRef }) => {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const w = window.innerWidth;
  const h = window.innerHeight;
  const rough = useMemo(roughInkAllowed, []);

  const blobRef = useRef<SVGCircleElement>(null);
  const dropsRef = useRef<SVGGElement>(null);
  const displaceRef = useRef<SVGFEDisplacementMapElement>(null);

  const drops = useMemo(() => {
    const rand = seeded(7);
    return Array.from({ length: DROP_COUNT }, () => ({
      angle: rand() * Math.PI * 2,
      reach: 1.02 + rand() * 0.28,
      size: rand(),
    }));
  }, []);

  useEffect(() => {
    if (!run) return;
    const blob = blobRef.current;
    const dropEls = dropsRef.current?.children;
    if (!blob || !dropEls) return;

    const rect = originRef.current?.getBoundingClientRect();
    const ox = rect ? rect.left + rect.width / 2 : w / 2;
    const oy = rect ? rect.top + rect.height / 2 : h * 0.4;
    const maxR = Math.hypot(Math.max(ox, w - ox), Math.max(oy, h - oy)) + MARGIN - 20;

    blob.setAttribute('cx', String(ox));
    blob.setAttribute('cy', String(oy));

    const controls = animate(0, 1, {
      duration: INK_MS / 1000,
      ease: [0.4, 0, 0.2, 1],
      onUpdate: (p) => {
        const r = p * maxR;
        blob.setAttribute('r', String(r));
        // only exists on the wobbly-edge version
        displaceRef.current?.setAttribute('scale', String(Math.min(150, 30 + r * 0.55)));
        drops.forEach((d, i) => {
          const el = dropEls[i];
          if (!el) return;
          el.setAttribute('cx', String(ox + Math.cos(d.angle) * r * d.reach));
          el.setAttribute('cy', String(oy + Math.sin(d.angle) * r * d.reach));
          el.setAttribute('r', String(r > 0 ? 3 + d.size * (r * 0.045 + 4) : 0));
        });
      },
    });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run]);

  const area = { x: -MARGIN, y: -MARGIN, width: w + MARGIN * 2, height: h + MARGIN * 2 };
  const gradR = 0.62 * Math.hypot(w / 2, Math.max(h * 0.4, h * 0.6));

  return (
    <svg aria-hidden="true" className="absolute inset-0 w-full h-full pointer-events-none"
         viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
      <defs>
        {rough && (
          <filter id={`ink-${uid}`} filterUnits="userSpaceOnUse" {...area}>
            <feTurbulence type="fractalNoise" baseFrequency="0.022 0.026" numOctaves="3" seed="5" result="noise" />
            <feDisplacementMap ref={displaceRef} in="SourceGraphic" in2="noise" scale="30" xChannelSelector="R" yChannelSelector="G" />
            <feGaussianBlur stdDeviation="0.6" />
          </filter>
        )}
        <mask id={`hole-${uid}`} maskUnits="userSpaceOnUse" {...area}>
          <rect {...area} fill="#fff" />
          <g fill="#000" filter={rough ? `url(#ink-${uid})` : undefined}>
            <circle ref={blobRef} cx={w / 2} cy={h * 0.4} r="0" />
            <g ref={dropsRef}>
              {drops.map((_, i) => (
                <circle key={i} cx={w / 2} cy={h * 0.4} r="0" />
              ))}
            </g>
          </g>
        </mask>
        <radialGradient id={`veil-${uid}`} gradientUnits="userSpaceOnUse" cx={w / 2} cy={h * 0.4} r={gradR}>
          <stop offset="0" stopColor="#8b5cf6" stopOpacity="0.3" />
          <stop offset="1" stopColor="#0b0a12" />
        </radialGradient>
      </defs>
      <g mask={`url(#hole-${uid})`}>
        <rect width={w} height={h} fill="#0b0a12" />
        <rect width={w} height={h} fill={`url(#veil-${uid})`} />
      </g>
    </svg>
  );
};
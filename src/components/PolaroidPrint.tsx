import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

export const HANDWRITING_FONT = "'Caveat', 'Bradley Hand', 'Segoe Script', cursive";

interface PolaroidPrintProps {
  /** Photo URL (object URL or data URL) */
  src: string;
  caption?: string;
  /** Width in px. Everything else (padding, text size) scales from it. */
  width: number;
  /** > 0: the photo "develops" from dark over this many ms. 0: shown fully developed. */
  developMs?: number;
  /** Soft drop shadow. Leave off for prints that are moving. */
  shadow?: boolean;
}

/**
 * A cream Polaroid print. The photo develops by fading a dark layer away (opacity only: cheap on phones).
 * The paper colours are fixed on purpose: a Polaroid is cream in both the blue and violet themes.
 */
export const PolaroidPrint: React.FC<PolaroidPrintProps> = ({ src, caption, width, developMs = 0, shadow = false }) => {
  const reduceMotion = useReducedMotion();
  const develops = developMs > 0 && !reduceMotion;

  return (
    <div
      style={{
        width,
        padding: `${width * 0.06}px ${width * 0.06}px ${width * 0.2}px`,
        background: 'linear-gradient(180deg, #f6f2e8 0%, #ece6d8 100%)',
        borderRadius: 3,
        boxShadow: shadow ? '0 10px 24px rgba(0,0,0,0.55)' : undefined,
        position: 'relative',
      }}
    >
      <div style={{ position: 'relative', width: '100%', aspectRatio: '1 / 1', background: '#1b1b19', overflow: 'hidden' }}>
        <img
          src={src}
          alt={caption ? `Photo: ${caption}` : 'Photo'}
          draggable={false}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block',
            // Fixed (not animated) warm instant-film look
            filter: 'sepia(0.16) saturate(1.08) contrast(1.04)',
          }}
        />
        {develops && (
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 1 }}
            animate={{ opacity: 0 }}
            transition={{ duration: developMs / 1000, delay: 0.5, ease: [0.3, 0.1, 0.4, 1] }}
            style={{
              position: 'absolute',
              inset: 0,
              background: 'linear-gradient(160deg, #2a2b27 0%, #4b4c46 55%, #3a3b36 100%)',
              pointerEvents: 'none',
            }}
          />
        )}
        {/* Faint inner edge so the photo sits inside the frame */}
        <div
          aria-hidden="true"
          style={{ position: 'absolute', inset: 0, boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.18)', pointerEvents: 'none' }}
        />
      </div>

      {caption && (
        <p
          style={{
            position: 'absolute',
            left: width * 0.06,
            right: width * 0.06,
            bottom: width * 0.045,
            height: width * 0.14,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: 0,
            fontFamily: HANDWRITING_FONT,
            fontSize: Math.max(11, width * 0.085),
            lineHeight: 1,
            color: '#2c2a26',
            textAlign: 'center',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            transform: 'rotate(-1.2deg)',
          }}
        >
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{caption}</span>
        </p>
      )}
    </div>
  );
};

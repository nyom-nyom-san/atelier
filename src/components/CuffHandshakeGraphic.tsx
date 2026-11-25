import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

interface CuffHandshakeGraphicProps {
  size?: 'sm' | 'lg';
  className?: string;
}

export const CuffHandshakeGraphic: React.FC<CuffHandshakeGraphicProps> = ({
  size = 'sm',
  className = '',
}) => {
  const shouldReduceMotion = useReducedMotion();
  const isLg = size === 'lg';

  return (
    <div
      className={`relative inline-flex items-center justify-center ${
        isLg ? 'w-32 h-32' : 'w-14 h-14'
      } ${className}`}
      aria-hidden="true"
    >
      {/* Concentric expanding cyan NFC rings */}
      {!shouldReduceMotion && (
        <>
          <motion.span
            initial={{ scale: 0.45, opacity: 0.7 }}
            animate={{ scale: 1.35, opacity: 0 }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeOut' }}
            className="absolute inset-0 rounded-full border border-[#38bdf8]/45 pointer-events-none"
          />
          <motion.span
            initial={{ scale: 0.45, opacity: 0.6 }}
            animate={{ scale: 1.35, opacity: 0 }}
            transition={{ duration: 2.2, delay: 1.1, repeat: Infinity, ease: 'easeOut' }}
            className="absolute inset-0 rounded-full border border-[#00f0ff]/35 pointer-events-none"
          />
        </>
      )}

      {/* Minimalist tailored sleeve cuff outline */}
      <svg
        viewBox="0 0 64 64"
        fill="none"
        className={isLg ? 'w-16 h-16' : 'w-8 h-8'}
      >
        {/* Sleeve & Cuff Silhouette */}
        <path
          d="M18 10L46 14L49 44L15 48L18 10Z"
          stroke="rgba(248, 250, 252, 0.5)"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M15.5 39L48.5 35.5"
          stroke="rgba(203, 213, 225, 0.65)"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        {/* Cuff button */}
        <circle
          cx="40"
          cy="41"
          r="1.8"
          stroke="rgba(203, 213, 225, 0.8)"
          strokeWidth="1.2"
        />
        {/* Embedded NFC chip hotspot in cuff */}
        <circle
          cx="29"
          cy="41.5"
          r="3"
          fill="#38bdf8"
        />
      </svg>
    </div>
  );
};

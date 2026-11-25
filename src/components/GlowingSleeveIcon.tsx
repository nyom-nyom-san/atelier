import React from 'react';
import { Shirt, Sparkles } from 'lucide-react';

interface GlowingSleeveIconProps {
  onClick: () => void;
  className?: string;
  isPulsing?: boolean;
}

export const GlowingSleeveIcon: React.FC<GlowingSleeveIconProps> = ({
  onClick,
  className = '',
  isPulsing = true
}) => {
  return (
    <button
      onClick={onClick}
      className={`relative group p-2.5 rounded-full bg-[#090b10] border border-[#38bdf8]/70 hover:border-[#00f0ff] transition-all duration-300 shadow-[0_0_15px_rgba(56,189,248,0.5),inset_0_0_8px_rgba(56,189,248,0.3)] hover:shadow-[0_0_24px_rgba(0,240,255,0.8),inset_0_0_12px_rgba(0,240,255,0.5)] active:scale-95 flex items-center justify-center ${className}`}
      title="Tap Sleeve NFC"
      aria-label="Tap Sleeve NFC"
    >
      {/* Outer Glowing Breathing Ring */}
      {isPulsing && (
        <span className="absolute inset-0 rounded-full border border-[#00f0ff]/60 animate-ping pointer-events-none opacity-40" />
      )}

      {/* Apparel / Clothing Icon with Glowing Color */}
      <Shirt className="w-5 h-5 text-[#38bdf8] group-hover:text-[#00f0ff] filter drop-shadow-[0_0_6px_rgba(56,189,248,0.8)] transition-colors" />
    </button>
  );
};

import React from 'react';

interface TappdLogoProps {
  size?: 'sm' | 'md' | 'lg';
  align?: 'left' | 'right';
  className?: string;
}

export const TappdLogo: React.FC<TappdLogoProps> = ({
  size = 'md',
  align = 'left',
  className = '',
}) => {
  // Extracted transparent wordmark aspect ratio is 1304 x 238 (~5.48:1)
  const sizeClasses =
    size === 'sm'
      ? 'h-[16px] w-[88px]'
      : size === 'lg'
      ? 'h-[24px] w-[132px]'
      : 'h-[20px] w-[110px]';

  const maskPosition = align === 'right' ? 'right center' : 'left center';

  return (
    <span
      role="img"
      aria-label="Tappd."
      className={`inline-block shrink-0 select-none ${sizeClasses} ${className}`}
      style={{
        filter:
          'drop-shadow(0 0 8px rgba(254, 215, 170, 0.32)) drop-shadow(0 0 14px rgba(245, 163, 255, 0.28))',
      }}
    >
      <span
        aria-hidden="true"
        className="block w-full h-full tappd-glow-fill"
        style={{
          WebkitMaskImage: 'url(/assets/tappd-logo.png)',
          maskImage: 'url(/assets/tappd-logo.png)',
          WebkitMaskRepeat: 'no-repeat',
          maskRepeat: 'no-repeat',
          WebkitMaskSize: 'contain',
          maskSize: 'contain',
          WebkitMaskPosition: maskPosition,
          maskPosition,
        }}
      />
    </span>
  );
};

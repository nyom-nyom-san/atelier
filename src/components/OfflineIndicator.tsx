import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed right-4 z-50 flex items-center gap-2 rounded-full bg-[#0b0c13]/95 border border-amber-400/45 px-3 py-1.5 text-[11px] font-medium text-amber-200 shadow-[0_8px_24px_rgba(0,0,0,0.8)] backdrop-blur-md"
      style={{ top: 'calc(env(safe-area-inset-top, 0px) + 12px)' }}
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-300" strokeWidth={1.6} />
      <span>Offline · Cached Deck Active</span>
    </div>
  );
};

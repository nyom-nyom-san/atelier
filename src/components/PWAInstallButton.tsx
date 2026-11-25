import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        aria-label="Install Tappd app"
        className={
          compact
            ? 'min-h-[44px] px-3 rounded-xl bg-[#11131b] border border-[rgba(248,250,252,0.18)] hover:border-[#38bdf8] text-[#f8fafc] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all'
            : 'w-full min-h-[44px] px-4 rounded-xl bg-[#11192a] border border-[#38bdf8]/65 hover:border-[#38bdf8] text-[#f8fafc] text-xs font-medium flex items-center justify-center gap-2 transition-all'
        }
      >
        <Download className="w-3.5 h-3.5 text-[#38bdf8]" strokeWidth={1.6} />
        <span>{compact ? 'Install' : 'Install Tappd App'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label="Install Tappd on iPhone or iPad"
          className={
            compact
              ? 'min-h-[44px] px-2.5 rounded-xl bg-[#11131b] border border-[rgba(248,250,252,0.18)] hover:border-[#38bdf8] text-[#e2e8f0] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all'
              : 'w-full min-h-[44px] px-4 rounded-xl bg-[#11131b] border border-[rgba(248,250,252,0.18)] hover:border-[#38bdf8] text-[#e2e8f0] text-xs font-medium flex items-center justify-center gap-2 transition-all'
          }
        >
          <Share className="w-3.5 h-3.5 text-[#38bdf8]" strokeWidth={1.6} />
          <span>{compact ? 'Install' : 'Add to Home Screen'}</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-[70] flex items-center justify-center bg-[rgba(3,3,5,0.86)] backdrop-blur-sm px-4"
            style={{
              paddingTop: 'calc(env(safe-area-inset-top, 0px) + 16px)',
              paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)',
            }}
          >
            <div className="w-full max-w-sm rounded-2xl bg-[#090a0f] border border-[rgba(248,250,252,0.2)] p-6 shadow-[0_25px_60px_rgba(0,0,0,0.95)] space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-[#f8fafc]">Install on iPhone / iPad</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install instructions"
                  className="min-w-[36px] min-h-[36px] rounded-full bg-[#11131b] border border-[rgba(248,250,252,0.16)] text-[#b6bccb] hover:text-[#f8fafc] flex items-center justify-center"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>
              <p className="text-xs text-[#b6bccb] leading-relaxed">
                Keep saved cards, notes, and offline wallet access one tap away on your home screen:
              </p>
              <ol className="text-xs text-[#e2e8f0] space-y-2 list-decimal list-inside">
                <li>
                  Tap the <strong className="text-[#f8fafc]">Share</strong> icon in Safari&apos;s bottom or top toolbar.
                </li>
                <li>
                  Scroll down and tap <strong className="text-[#f8fafc]">Add to Home Screen</strong>.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[42px] rounded-xl bg-[#f8fafc] text-[#030305] font-semibold text-xs hover:bg-[#e2e8f0] transition-colors"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

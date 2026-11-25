import React, { useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  Smartphone,
  Wifi,
  CheckCircle2,
  X,
  Link2,
  AlertCircle,
  RotateCcw,
} from 'lucide-react';
import { FounderProfile } from '../types';
import { playNfcTapChime } from '../utils/audio';
import { resolveCardFromInputAsync } from '../utils/nfcPayload';
import { CuffHandshakeGraphic } from './CuffHandshakeGraphic';
import { TappdLogo } from './TappdLogo';

interface SleeveTapSimulatorProps {
  onFounderTapped: (profile: FounderProfile) => void;
  availablePresets: FounderProfile[];
  onClose: () => void;
}

interface NDEFRecordLike {
  recordType: string;
  data?: DataView;
}

interface NDEFReadingEventLike {
  message: {
    records: NDEFRecordLike[];
  };
}

interface NDEFReaderLike {
  scan: () => Promise<void>;
  onreading: ((event: NDEFReadingEventLike) => void) | null;
  onreadingerror: (() => void) | null;
}

export const SleeveTapSimulator: React.FC<SleeveTapSimulatorProps> = ({
  onFounderTapped,
  availablePresets,
  onClose,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const [selectedPresetIndex, setSelectedPresetIndex] = useState(0);
  const [isTapping, setIsTapping] = useState(false);
  const [isScanningWebNfc, setIsScanningWebNfc] = useState(false);
  const [isResolvingLink, setIsResolvingLink] = useState(false);
  const [tapSuccess, setTapSuccess] = useState(false);
  const [eventInput, setEventInput] = useState('');
  const [pasteInput, setPasteInput] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const hasWebNfc =
    typeof window !== 'undefined' &&
    'NDEFReader' in (window as unknown as Record<string, unknown>);

  const currentPreset = availablePresets[selectedPresetIndex] || availablePresets[0];

  const completeReceive = (card: FounderProfile) => {
    const today = new Date().toISOString().slice(0, 10);
    const enriched: FounderProfile = {
      ...card,
      receivedAt: new Date().toISOString(),
      metAt: {
        ...card.metAt,
        date: today,
        event: eventInput.trim() || card.metAt.event || 'Sleeve Tap Exchange',
      },
    };
    playNfcTapChime();
    setTapSuccess(true);
    setErrorMessage(null);

    window.setTimeout(() => {
      setIsTapping(false);
      onFounderTapped(enriched);
    }, shouldReduceMotion ? 120 : 320);
  };

  const handleSimulateTap = () => {
    if (isTapping || !currentPreset) return;
    setErrorMessage(null);
    setIsTapping(true);
    setTapSuccess(false);

    window.setTimeout(() => {
      completeReceive(currentPreset);
    }, shouldReduceMotion ? 80 : 300);
  };

  const handleStartWebNfc = async () => {
    setErrorMessage(null);
    try {
      const NDEFReaderCtor = (
        window as unknown as { NDEFReader?: new () => NDEFReaderLike }
      ).NDEFReader;
      if (!NDEFReaderCtor) {
        setErrorMessage('Web NFC is unavailable on this browser. Paste a card link or simulate a cuff tap below.');
        return;
      }
      setIsScanningWebNfc(true);
      const reader = new NDEFReaderCtor();
      await reader.scan();

      reader.onreading = async (event) => {
        const decoder = new TextDecoder();
        for (const record of event.message.records) {
          if (record.data) {
            const decoded = decoder.decode(record.data);
            const resolved = await resolveCardFromInputAsync(decoded, availablePresets, eventInput);
            if (resolved.card) {
              setIsScanningWebNfc(false);
              completeReceive(resolved.card);
              return;
            }
          }
        }
        setIsScanningWebNfc(false);
        setErrorMessage('NFC tag read, but no valid Tappd card link was found.');
      };

      reader.onreadingerror = () => {
        setIsScanningWebNfc(false);
        setErrorMessage('Could not read the sleeve chip. Hold steady against the cuff and retry.');
      };
    } catch {
      setIsScanningWebNfc(false);
      setErrorMessage('NFC permission was declined or interrupted. You can retry or paste a card link below.');
    }
  };

  const handlePasteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isResolvingLink) return;
    setErrorMessage(null);
    setIsResolvingLink(true);
    try {
      const { card, error } = await resolveCardFromInputAsync(pasteInput, availablePresets, eventInput);
      if (!card) {
        setErrorMessage(error || 'Invalid card link.');
        return;
      }
      completeReceive(card);
    } finally {
      setIsResolvingLink(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto p-5 sm:p-6 relative select-none space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <TappdLogo size="sm" align="left" />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close receive mode"
          className="min-w-[44px] min-h-[44px] rounded-full bg-[#11131b] border border-[rgba(248,250,252,0.18)] text-[#b6bccb] hover:text-[#f8fafc] flex items-center justify-center transition-colors"
        >
          <X className="w-4 h-4" strokeWidth={1.5} />
        </button>
      </div>

      {/* Centered Sleeve Cuff & Pulsing Cyan Rings */}
      <div className="relative rounded-2xl overflow-hidden aspect-[4/3] bg-[#05060a] border border-[rgba(248,250,252,0.16)] flex flex-col items-center justify-center p-4">
        <img
          src="/src/assets/images/nfc_garment_sleeve_1794463654477.jpg"
          alt="Smart garment cuff"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-45"
          referrerPolicy="no-referrer"
        />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(3,3,5,0.25)_0%,rgba(3,3,5,0.88)_80%)] pointer-events-none" />

        {/* Centered Cuff Hotspot */}
        <button
          type="button"
          onClick={handleSimulateTap}
          disabled={isTapping}
          aria-label="Tap phone to garment cuff"
          className="relative z-10 flex flex-col items-center justify-center gap-2 focus:outline-none cursor-pointer"
        >
          <CuffHandshakeGraphic size="lg" />
          <span className="text-xs tracking-wide text-[#f8fafc] font-medium">
            {isScanningWebNfc ? 'Listening for NFC cuff...' : 'Hold your phone to the cuff.'}
          </span>
        </button>

        {/* Centered Phone Approach Animation */}
        <AnimatePresence>
          {isTapping && !shouldReduceMotion && (
            <motion.div
              initial={{ y: 34, opacity: 0, scale: 0.9 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: -12, opacity: 0, scale: 1.03 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-0 z-20 pointer-events-none flex items-center justify-center"
            >
              <div className="w-24 h-36 rounded-2xl bg-[#090b10] border-2 border-[#cbd5e1] shadow-[0_0_32px_rgba(56,189,248,0.45)] p-2 flex flex-col justify-between items-center text-center">
                <div className="w-6 h-1 rounded-full bg-slate-700" />
                <Wifi className="w-5 h-5 text-[#38bdf8]" strokeWidth={1.5} />
                <div className="w-3 h-3 rounded-full border border-slate-600" />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Confirmation Banner */}
        <AnimatePresence>
          {tapSuccess && (
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-x-4 top-4 z-30 bg-[#0b0c13] border border-[#38bdf8] text-[#f8fafc] rounded-xl px-4 py-2.5 shadow-[0_0_24px_rgba(56,189,248,0.35)] flex items-center justify-between"
            >
              <span className="inline-flex items-center gap-2 text-xs font-medium">
                <CheckCircle2 className="w-4 h-4 text-[#38bdf8]" strokeWidth={1.5} />
                <span>Card added</span>
              </span>
              <span className="font-mono-code text-[11px] text-[#b6bccb]">
                NFC #{currentPreset?.metAt.nfcUid}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Calm Error State with Retry */}
      {errorMessage && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-[#0b0c13] border border-red-400/35 text-xs text-red-200 flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-300 shrink-0 mt-0.5" strokeWidth={1.5} />
            <span className="leading-relaxed">{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setErrorMessage(null);
              if (hasWebNfc) {
                handleStartWebNfc();
              }
            }}
            className="shrink-0 inline-flex items-center gap-1 text-[11px] text-[#f8fafc] underline"
          >
            <RotateCcw className="w-3 h-3" strokeWidth={1.5} />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Optional Event Tag */}
      <input
        type="text"
        value={eventInput}
        onChange={(e) => setEventInput(e.target.value)}
        placeholder="Event or place met (optional, e.g. Founders Dinner)"
        aria-label="Event or place met"
        className="w-full min-h-[44px] bg-[#11131b] text-xs text-[#f8fafc] placeholder-[#8b91a1] px-3.5 rounded-xl border border-[rgba(248,250,252,0.14)] focus:border-[#cbd5e1] focus:outline-none"
      />

      {/* Primary Tap / Web NFC Actions */}
      <div className="space-y-2.5">
        {hasWebNfc && (
          <button
            type="button"
            onClick={handleStartWebNfc}
            disabled={isScanningWebNfc}
            className="w-full min-h-[48px] px-4 rounded-xl bg-[#090b10] border border-[#38bdf8] text-[#38bdf8] font-medium text-xs tracking-wide flex items-center justify-center gap-2 shadow-[0_0_16px_rgba(56,189,248,0.22)] transition-all"
          >
            <Wifi className="w-4 h-4 rotate-90" strokeWidth={1.5} />
            <span>{isScanningWebNfc ? 'Scanning for NFC Cuff...' : 'Start Web NFC Scan'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={handleSimulateTap}
          disabled={isTapping || !currentPreset}
          className="w-full min-h-[48px] px-4 rounded-xl bg-[#f8fafc] text-[#030305] font-semibold text-xs tracking-wide flex items-center justify-center gap-2 hover:bg-[#e2e8f0] transition-all active:scale-98"
        >
          <Smartphone className="w-4 h-4" strokeWidth={1.5} />
          <span>Simulate Cuff Tap ({currentPreset?.name || 'Sample'})</span>
        </button>

        {/* Preset Swatches */}
        {availablePresets.length > 0 && (
          <div className="flex items-center justify-center gap-2 pt-1">
            {availablePresets.slice(0, 5).map((p, idx) => (
              <button
                type="button"
                key={p.id}
                onClick={() => {
                  setSelectedPresetIndex(idx);
                  setTapSuccess(false);
                }}
                className={`min-w-[40px] min-h-[40px] rounded-full border text-xs font-semibold flex items-center justify-center transition-all ${
                  selectedPresetIndex === idx
                    ? 'bg-[#f8fafc] text-[#030305] border-[#f8fafc] scale-105'
                    : 'bg-[#090a0f] text-[#b6bccb] border-[rgba(248,250,252,0.16)] hover:text-[#f8fafc]'
                }`}
                title={p.name}
                aria-label={`Select ${p.name} cuff preset`}
              >
                {p.name
                  .split(' ')
                  .map((n) => n[0])
                  .join('')
                  .slice(0, 2)}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Paste a Card Link Fallback (iOS / Desktop) */}
      <form onSubmit={handlePasteSubmit} className="pt-2 border-t border-[rgba(248,250,252,0.12)] space-y-2">
        <label
          htmlFor="paste-card-link"
          className="text-[10px] uppercase tracking-[0.16em] text-[#9aa0b0] block"
        >
          Paste a card link or code
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Link2 className="w-3.5 h-3.5 text-[#9aa0b0] absolute left-3 top-1/2 -translate-y-1/2" strokeWidth={1.5} />
            <input
              id="paste-card-link"
              type="text"
              value={pasteInput}
              onChange={(e) => setPasteInput(e.target.value)}
              placeholder="/c/2561 or full tap link"
              className="w-full min-h-[44px] bg-[#11131b] text-xs text-[#f8fafc] placeholder-[#8b91a1] pl-9 pr-3 rounded-xl border border-[rgba(248,250,252,0.14)] focus:border-[#cbd5e1] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="min-h-[44px] px-4 rounded-xl bg-[#141620] border border-[rgba(248,250,252,0.2)] hover:border-[#f8fafc] text-xs text-[#f8fafc] font-medium transition-colors"
          >
            Add
          </button>
        </div>
      </form>
    </div>
  );
};

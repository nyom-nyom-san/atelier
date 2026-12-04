import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'motion/react';
import { Camera, ImagePlus, X } from 'lucide-react';
import { PolaroidPrint } from './PolaroidPrint';

interface SnapCameraProps {
  caption: string;
  onClose: () => void;
  /** Called when the person taps "Keep". The parent saves it. */
  onKeep: (photo: Blob) => void | Promise<void>;
}

type Phase = 'starting' | 'live' | 'printing' | 'no-camera';

const PHOTO_PX = 1000;
const DEVELOP_MS = 4500;

/** Centre-crops any image source to a square JPEG */
async function squareJpeg(source: CanvasImageSource, width: number, height: number): Promise<Blob> {
  const side = Math.min(width, height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.min(PHOTO_PX, side);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.drawImage(source, (width - side) / 2, (height - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not encode photo'))), 'image/jpeg', 0.88)
  );
}

export const SnapCamera: React.FC<SnapCameraProps> = ({ caption, onClose, onKeep }) => {
  const reduceMotion = useReducedMotion();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<Phase>('starting');
  const [flash, setFlash] = useState(false);
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }, []);

  const startStream = useCallback(async () => {
    setPhase('starting');
    stopStream();
    if (!navigator.mediaDevices?.getUserMedia) {
      setPhase('no-camera'); // needs https (or localhost)
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 1280 } },
        audio: false,
      });
      streamRef.current = stream;
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        await video.play().catch(() => undefined);
      }
      setPhase('live');
    } catch {
      setPhase('no-camera'); // permission denied or no camera
    }
  }, [stopStream]);

  useEffect(() => {
    void startStream();
    return stopStream;
  }, [startStream, stopStream]);

  // Free the previous photo's object URL
  useEffect(() => {
    return () => {
      if (photo) URL.revokeObjectURL(photo.url);
    };
  }, [photo]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const showPrint = (blob: Blob) => {
    setPhoto({ blob, url: URL.createObjectURL(blob) });
    setPhase('printing');
    setFlash(true);
    window.setTimeout(() => setFlash(false), 220);
    try {
      navigator.vibrate?.(12);
    } catch {
      /* not supported */
    }
  };

  const handleShutter = async () => {
    const video = videoRef.current;
    if (!video || phase !== 'live' || !video.videoWidth) return;
    try {
      const blob = await squareJpeg(video, video.videoWidth, video.videoHeight);
      stopStream();
      showPrint(blob);
    } catch {
      setPhase('no-camera');
    }
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const bitmap = await createImageBitmap(file);
      const blob = await squareJpeg(bitmap, bitmap.width, bitmap.height);
      bitmap.close();
      stopStream();
      showPrint(blob);
    } catch {
      /* unreadable file: stay where we are */
    }
  };

  const handleRetake = () => {
    setPhoto(null);
    void startStream();
  };

  const handleKeep = async () => {
    if (!photo || saving) return;
    setSaving(true);
    try {
      await onKeep(photo.blob);
    } finally {
      setSaving(false);
    }
  };

  const printWidth = Math.min(window.innerWidth * 0.78, 320);
  const viewfinder = Math.min(window.innerWidth - 32, 420);

  return createPortal(
    <div
      className="fixed inset-0 z-[120] bg-black text-[#f8fafc] flex flex-col items-center select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Take a snap"
    >
      <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFile} />

      {/* Top bar */}
      <div className="w-full flex items-center justify-between px-4 pt-[max(env(safe-area-inset-top),16px)] pb-3">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close camera"
          className="w-11 h-11 rounded-full bg-[#12141c] border border-[rgba(248,250,252,0.16)] flex items-center justify-center"
        >
          <X className="w-5 h-5" strokeWidth={1.6} />
        </button>
        <span className="text-[10px] uppercase tracking-[0.22em] text-[#9aa0b0]">Instant</span>
        <span className="w-11" aria-hidden="true" />
      </div>

      {/* Viewfinder (kept mounted so the stream can restart on retake) */}
      <div
        className="relative mt-2 overflow-hidden rounded-[4px] bg-[#0d0f17]"
        style={{
          width: viewfinder,
          height: viewfinder,
          visibility: phase === 'printing' ? 'hidden' : 'visible',
        }}
      >
        <video ref={videoRef} playsInline muted autoPlay className="w-full h-full object-cover" />
        {phase === 'starting' && (
          <div className="absolute inset-0 flex items-center justify-center text-xs text-[#9aa0b0]">Starting camera…</div>
        )}
        {phase === 'no-camera' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
            <Camera className="w-6 h-6 text-[#38bdf8]" strokeWidth={1.5} />
            <p className="text-[13px] text-[#e2e8f0] leading-relaxed">
              The camera isn&rsquo;t available. Allow camera access, or choose a photo instead.
            </p>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="min-h-[44px] px-4 rounded-xl bg-[#0d1018] border border-[rgba(248,250,252,0.16)] text-xs flex items-center gap-2"
            >
              <ImagePlus className="w-4 h-4 text-[#38bdf8]" strokeWidth={1.6} />
              Choose a photo
            </button>
          </div>
        )}
      </div>

      {/* Shutter */}
      {phase !== 'printing' && (
        <div className="mt-auto w-full flex items-center justify-center pb-[max(env(safe-area-inset-bottom),28px)] pt-6">
          <button
            type="button"
            onClick={handleShutter}
            disabled={phase !== 'live'}
            aria-label="Take photo"
            className="w-[76px] h-[76px] rounded-full border-[3px] border-[#f8fafc] flex items-center justify-center disabled:opacity-35 active:scale-95 transition-transform"
          >
            <span className="w-[58px] h-[58px] rounded-full bg-[#f8fafc]" />
          </button>
        </div>
      )}

      {/* The print slides out, then develops */}
      {phase === 'printing' && photo && (
        <div className="absolute inset-0 flex flex-col items-center justify-center overflow-hidden">
          <motion.div
            initial={reduceMotion ? false : { y: window.innerHeight * 0.75, rotate: 0 }}
            animate={{ y: 0, rotate: -2 }}
            transition={{ duration: reduceMotion ? 0 : 1.1, ease: [0.22, 0.8, 0.3, 1] }}
            style={{ willChange: 'transform' }}
          >
            <PolaroidPrint src={photo.url} caption={caption} width={printWidth} developMs={DEVELOP_MS} />
          </motion.div>

          <motion.div
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: reduceMotion ? 0 : 1.2, duration: 0.3 }}
            className="mt-10 flex gap-3"
          >
            <button
              type="button"
              onClick={handleRetake}
              className="min-h-[48px] px-6 rounded-xl bg-[#0d1018] border border-[rgba(248,250,252,0.16)] text-sm text-[#e2e8f0]"
            >
              Retake
            </button>
            <button
              type="button"
              onClick={handleKeep}
              disabled={saving}
              className="min-h-[48px] px-7 rounded-xl bg-[#38bdf8] text-[#030305] text-sm font-semibold disabled:opacity-60"
            >
              {saving ? 'Saving…' : 'Keep'}
            </button>
          </motion.div>
        </div>
      )}

      {/* Shutter flash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-white transition-opacity duration-200"
        style={{ opacity: flash ? 0.9 : 0 }}
      />
    </div>,
    document.body
  );
};

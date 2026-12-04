import React, { useEffect, useState } from 'react';
import {
  X,
  Copy,
  Check,
  Plus,
  Trash2,
  Shirt,
  QrCode,
  Share2,
  Cloud,
  LogOut,
  LogIn,
  MapPin,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { User } from 'firebase/auth';
import { FounderProfile, GarmentCategory, GarmentEntry } from '../types';
import { buildCardShareUrl, getActiveNfcCode } from '../utils/nfcPayload';
import { TappdLogo } from './TappdLogo';
import { PWAInstallButton } from './PWAInstallButton';
import { ContactFields } from './ContactFields';
import { useContactChecks } from '../hooks/useContactChecks';
import { CityPicker } from './CityPicker';
import { formatCityShort, loadCities } from '../data/cities';

interface MeCardModalProps {
  profile: FounderProfile;
  user: User | null;
  isSyncing: boolean;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSave: (updated: FounderProfile) => Promise<void> | void;
  onClose: () => void;
}

export const MeCardModal: React.FC<MeCardModalProps> = ({
  profile,
  user,
  isSyncing,
  onSignIn,
  onSignOut,
  onSave,
  onClose,
}) => {
  const [editProfile, setEditProfile] = useState<FounderProfile>(() => {
    const existingGarments: GarmentEntry[] =
      profile.garments && profile.garments.length > 0
        ? profile.garments
        : [
            {
              id: 'garment-default',
              type: 'blazer',
              label: profile.metAt.garmentType || 'Merino Jacket w/ Cuff NFC',
              cuff: profile.metAt.sleeveLocation === 'right-cuff' ? 'right-cuff' : 'left-cuff',
              nfcCode: profile.metAt.nfcUid || '6840',
            },
          ];
    return {
      ...profile,
      garments: existingGarments,
      activeGarmentId: profile.activeGarmentId || existingGarments[0].id,
    };
  });

  const [showCityPicker, setShowCityPicker] = useState(false);
  const [cityLabel, setCityLabel] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [sharedFeedback, setSharedFeedback] = useState(false);
  const [showQrBackup, setShowQrBackup] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const checks = useContactChecks();
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Add-garment inline row state
  const [newGarmentType, setNewGarmentType] = useState<GarmentCategory>('overcoat');
  const [newGarmentLabel, setNewGarmentLabel] = useState('');
  const [newGarmentCuff, setNewGarmentCuff] = useState<'left-cuff' | 'right-cuff'>('left-cuff');

  // "London, United Kingdom" for the saved city id (the city list loads the first time it is needed)
  useEffect(() => {
    const id = editProfile.baseCityId;
    if (!id) {
      setCityLabel('');
      return;
    }
    let cancelled = false;
    loadCities()
      .then((data) => {
        const city = data.byId.get(id);
        if (!cancelled) setCityLabel(city ? formatCityShort(city) : '');
      })
      .catch(() => {
        if (!cancelled) setCityLabel('');
      });
    return () => {
      cancelled = true;
    };
  }, [editProfile.baseCityId]);

  const garments = editProfile.garments || [];
  const activeGarment =
    garments.find((g) => g.id === editProfile.activeGarmentId) || garments[0];

  const activeCode = getActiveNfcCode(editProfile);
  // Signed-in users have live publicCards/{code} docs so clean /c/<code> short URLs resolve anywhere
  const shareUrl = buildCardShareUrl(editProfile, window.location.origin, Boolean(user));
  const shortPath = `/c/${activeCode}`;

  const nameParts = editProfile.name.trim().split(/\s+/);
  const firstName = nameParts.slice(0, -1).join(' ') || nameParts[0] || '';
  const lastName = nameParts.length > 1 ? nameParts[nameParts.length - 1].toUpperCase() : '';

  const handleSelectActiveGarment = (garment: GarmentEntry) => {
    setEditProfile((prev) => ({
      ...prev,
      activeGarmentId: garment.id,
      metAt: {
        ...prev.metAt,
        garmentType: garment.label,
        sleeveLocation: garment.cuff,
        nfcUid: garment.nfcCode,
      },
    }));
  };

  const handleAddGarment = () => {
    const label =
      newGarmentLabel.trim() ||
      `Tailored ${newGarmentType.charAt(0).toUpperCase() + newGarmentType.slice(1)}`;
    const code = String(Math.floor(1000 + Math.random() * 9000));
    const entry: GarmentEntry = {
      id: `garment-${Date.now()}`,
      type: newGarmentType,
      label,
      cuff: newGarmentCuff,
      nfcCode: code,
    };
    const updated = [...garments, entry];
    setEditProfile((prev) => ({
      ...prev,
      garments: updated,
      activeGarmentId: entry.id,
      metAt: {
        ...prev.metAt,
        garmentType: entry.label,
        sleeveLocation: entry.cuff,
        nfcUid: entry.nfcCode,
      },
    }));
    setNewGarmentLabel('');
  };

  const handleRemoveGarment = (id: string) => {
    if (garments.length <= 1) return;
    const remaining = garments.filter((g) => g.id !== id);
    const nextActive =
      editProfile.activeGarmentId === id ? remaining[0] : activeGarment || remaining[0];
    setEditProfile((prev) => ({
      ...prev,
      garments: remaining,
      activeGarmentId: nextActive.id,
      metAt: {
        ...prev.metAt,
        garmentType: nextActive.label,
        sleeveLocation: nextActive.cuff,
        nfcUid: nextActive.nfcCode,
      },
    }));
  };

  const handleCopyShareUrl = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleWebShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${editProfile.name} — ${editProfile.company}`,
          text: `${editProfile.name}, ${editProfile.role} at ${editProfile.company} · Tappd Smart Garment`,
          url: shareUrl,
        });
        setSharedFeedback(true);
        setTimeout(() => setSharedFeedback(false), 2000);
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
      }
    }
    // Graceful fallback if navigator.share is unavailable
    await handleCopyShareUrl();
    setSharedFeedback(true);
    setTimeout(() => setSharedFeedback(false), 2000);
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      await onSignIn();
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Google Sign-In could not be completed.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleSignOut = async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      await onSignOut();
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Phone / email: soft warnings first, stricter if it keeps happening (see useContactChecks)
    const contact = checks.validateOnSubmit(editProfile.phone || '', editProfile.email || '');
    if (!contact.ok) return;
    const cleaned = { ...editProfile, phone: contact.phone || undefined, email: contact.email };
    setEditProfile(cleaned);
    await onSave(cleaned);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[rgba(3,3,5,0.86)] backdrop-blur-sm flex items-center justify-center px-4"
      style={{
        paddingTop: 'calc(env(safe-area-inset-top, 0px) + 16px)',
        paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)',
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="me-card-title"
        className="bg-[#090a0f] border border-[rgba(248,250,252,0.2)] rounded-3xl w-full max-w-md p-5 sm:p-6 relative max-h-[calc(100dvh-2rem-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px))] overflow-y-auto shadow-[0_25px_60px_rgba(0,0,0,0.95)] space-y-5"
      >
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <TappdLogo size="sm" align="left" />
            <h2 id="me-card-title" className="text-base font-medium tracking-tight text-[#e2e8f0]">
              My Card &amp; Garments
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close my card modal"
            className="min-w-[44px] min-h-[44px] rounded-full bg-[#11131b] border border-[rgba(248,250,252,0.16)] text-[#b6bccb] hover:text-[#f8fafc] flex items-center justify-center"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        {/* Cloud Sync & Device Install Bar */}
        <div className="rounded-2xl bg-[#0d1018] border border-[rgba(248,250,252,0.12)] p-3.5 space-y-2.5">
          {user ? (
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#f8fafc]">
                  <Cloud className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" strokeWidth={1.6} />
                  <span className="truncate">{user.displayName || user.email}</span>
                </div>
                <p className="text-[11px] text-[#9aa0b0] truncate pl-5">
                  {isSyncing ? 'Syncing cloud deck...' : `Live ${shortPath} active · Multi-device sync`}
                </p>
              </div>
              <button
                type="button"
                onClick={handleGoogleSignOut}
                disabled={authBusy}
                aria-label="Sign out of Google sync"
                className="min-h-[36px] px-3 rounded-lg bg-[#11131b] border border-[rgba(248,250,252,0.16)] hover:border-red-400/50 text-[11px] text-[#b6bccb] hover:text-red-200 inline-flex items-center gap-1.5 shrink-0 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span>Sign out</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#f8fafc]">Cloud Sync &amp; Short /c/ Links</p>
                <p className="text-[11px] text-[#9aa0b0] leading-snug">
                  Sign in to sync your wallet and publish live garment links.
                </p>
              </div>
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={authBusy}
                className="min-h-[38px] px-3.5 rounded-xl bg-[#f8fafc] text-[#030305] hover:bg-[#e2e8f0] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors"
              >
                <LogIn className="w-3.5 h-3.5" strokeWidth={1.6} />
                <span>{authBusy ? 'Connecting...' : 'Sign in'}</span>
              </button>
            </div>
          )}

          {authError && (
            <p className="text-[11px] text-red-300 leading-snug">{authError}</p>
          )}

          <PWAInstallButton />
        </div>

        {/* Live Luxury Card Preview (matches Frontmost Card Rules: no NFC on front, position below name) */}
        <div className="rounded-[20px] p-6 obsidian-card-stock font-card-sans text-[#f8fafc] border border-[rgba(248,250,252,0.2)] shadow-xl select-none relative overflow-hidden min-h-[200px] flex flex-col justify-between">
          <div className="absolute top-0 left-0 right-0 hairline-silver-bright" />

          <div className="flex justify-end">
            <span className="font-card-serif italic text-xs sm:text-sm text-[#e2e8f0] text-right max-w-[55%] break-words">
              {editProfile.company}
            </span>
          </div>

          <div className="text-center my-4">
            <h3 className="font-card-serif text-2xl text-[#f8fafc] leading-tight">
              <span>{firstName}</span>{' '}
              <span className="font-card-cinzel font-bold text-xl tracking-[0.22em] text-silver-bright">
                {lastName}
              </span>
            </h3>
            <div className="text-[10px] uppercase tracking-[0.2em] text-[#b6bccb] mt-1.5">
              {editProfile.role}
            </div>
          </div>

          <div className="flex justify-between items-end text-xs text-[#b6bccb]">
            <span className="font-card-serif italic">{editProfile.location || 'New York, NY'}</span>
            {editProfile.phone && <span>{editProfile.phone}</span>}
          </div>
        </div>

        {/* Seamless iOS Handoff: QR Code Backup & Web Share Quick Actions */}
        <div className="space-y-2.5">
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setShowQrBackup((prev) => !prev)}
              aria-expanded={showQrBackup}
              className={`min-h-[44px] px-3 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 transition-all ${
                showQrBackup
                  ? 'bg-[#11192a] border-[#38bdf8] text-[#f8fafc] shadow-[0_0_16px_rgba(56,189,248,0.28)]'
                  : 'bg-[#11131b] border-[rgba(248,250,252,0.18)] hover:border-[#38bdf8]/70 text-[#e2e8f0]'
              }`}
            >
              <QrCode className="w-3.5 h-3.5 text-[#38bdf8]" strokeWidth={1.6} />
              <span>QR Backup</span>
            </button>

            <button
              type="button"
              onClick={handleWebShare}
              className="min-h-[44px] px-3 rounded-xl bg-[#11131b] border border-[rgba(248,250,252,0.18)] hover:border-[#cbd5e1] text-[#e2e8f0] text-xs font-medium flex items-center justify-center gap-1.5 transition-all"
            >
              {sharedFeedback ? (
                <Check className="w-3.5 h-3.5 text-[#38bdf8]" strokeWidth={1.6} />
              ) : (
                <Share2 className="w-3.5 h-3.5" strokeWidth={1.6} />
              )}
              <span>{sharedFeedback ? 'Shared' : 'Share'}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyShareUrl}
              className="min-h-[44px] px-3 rounded-xl bg-[#11131b] border border-[rgba(248,250,252,0.18)] hover:border-[#cbd5e1] text-[#e2e8f0] text-xs font-mono-code flex items-center justify-center gap-1.5 transition-all"
            >
              {copiedLink ? (
                <Check className="w-3.5 h-3.5 text-[#38bdf8]" strokeWidth={1.6} />
              ) : (
                <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
              )}
              <span>{copiedLink ? 'Copied' : shortPath}</span>
            </button>
          </div>

          {showQrBackup && (
            <div className="rounded-2xl bg-[#0d1018] border border-[rgba(56,189,248,0.4)] p-4 flex flex-col items-center text-center space-y-3 shadow-[0_12px_32px_rgba(0,0,0,0.75)]">
              <div className="rounded-2xl bg-white p-3.5 shadow-inner">
                <QRCodeSVG
                  value={shareUrl}
                  size={176}
                  level="M"
                  bgColor="#ffffff"
                  fgColor="#030305"
                />
              </div>
              <div className="space-y-1">
                <p className="font-mono-code text-xs text-[#38bdf8] tracking-wide">
                  {shortPath} · {activeGarment?.label || 'Smart Garment'}
                </p>
                <p className="text-[11px] text-[#9aa0b0] leading-snug max-w-[260px]">
                  {user
                    ? 'Point any iPhone or Android camera to open your live garment card.'
                    : 'Offline card link embedded. Sign in above to publish a short /c/ link.'}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Profile Editor */}
        <form onSubmit={handleSubmit} className="space-y-3 text-[13px]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              placeholder="Full Name"
              value={editProfile.name}
              onChange={(e) => setEditProfile({ ...editProfile, name: e.target.value })}
              className="min-h-[44px] bg-[#11131b] text-[#f8fafc] px-3 rounded-xl border border-[rgba(248,250,252,0.14)] focus:border-[#cbd5e1] focus:outline-none"
              required
            />
            <input
              type="text"
              placeholder="Position"
              value={editProfile.role}
              onChange={(e) => setEditProfile({ ...editProfile, role: e.target.value })}
              className="min-h-[44px] bg-[#11131b] text-[#f8fafc] px-3 rounded-xl border border-[rgba(248,250,252,0.14)] focus:border-[#cbd5e1] focus:outline-none"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              placeholder="Company"
              value={editProfile.company}
              onChange={(e) => setEditProfile({ ...editProfile, company: e.target.value })}
              className="min-h-[44px] bg-[#11131b] text-[#f8fafc] px-3 rounded-xl border border-[rgba(248,250,252,0.14)] focus:border-[#cbd5e1] focus:outline-none"
              required
            />
            <input
              type="text"
              placeholder="Origin (e.g. San Francisco, CA)"
              value={editProfile.location}
              onChange={(e) => setEditProfile({ ...editProfile, location: e.target.value })}
              className="min-h-[44px] bg-[#11131b] text-[#f8fafc] px-3 rounded-xl border border-[rgba(248,250,252,0.14)] focus:border-[#cbd5e1] focus:outline-none"
              required
            />
          </div>

          {/* Where you work: shown as a pin on the globe of people who open your card */}
          <button
            type="button"
            onClick={() => setShowCityPicker(true)}
            className="w-full min-h-[44px] bg-[#11131b] text-left px-3 rounded-xl border border-[rgba(248,250,252,0.14)] hover:border-[#38bdf8]/70 flex items-center gap-2.5 transition-colors duration-200"
          >
            <MapPin className="w-4 h-4 shrink-0 text-[#38bdf8]" strokeWidth={1.6} aria-hidden="true" />
            <span className={`flex-1 truncate ${cityLabel ? 'text-[#f8fafc]' : 'text-[#8b91a1]'}`}>
              {cityLabel ? `Based in ${cityLabel}` : 'Set the city you work in'}
            </span>
            {editProfile.hideLocation && cityLabel && (
              <span className="shrink-0 text-[11px] font-mono-code text-[#8b91a1]">Hidden</span>
            )}
            <span className="shrink-0 text-[11px] font-mono-code text-[#8b91a1]">{cityLabel ? 'Change' : 'Set'}</span>
          </button>
          {showCityPicker && (
            <CityPicker
              initialCityId={editProfile.baseCityId}
              initialHidden={editProfile.hideLocation}
              onClose={() => setShowCityPicker(false)}
              onSave={(r) => {
                setEditProfile((prev) => ({
                  ...prev,
                  baseCityId: r.cityId,
                  hideLocation: r.hidden,
                  // the plain-text origin is only filled in when it was empty, never overwritten
                  location: prev.location.trim() ? prev.location : r.label,
                }));
                setShowCityPicker(false);
              }}
            />
          )}

          <ContactFields
            phone={editProfile.phone || ''}
            email={editProfile.email || ''}
            onPhoneChange={(v) => setEditProfile((prev) => ({ ...prev, phone: v }))}
            onEmailChange={(v) => setEditProfile((prev) => ({ ...prev, email: v }))}
            checks={checks}
            inputClassName="w-full min-h-[44px] bg-[#11131b] text-[#f8fafc] px-3 rounded-xl border border-[rgba(248,250,252,0.14)] focus:border-[#cbd5e1] focus:outline-none"
          />

          <input
            type="text"
            placeholder="Mission Pitch"
            value={editProfile.oneLinerPitch}
            onChange={(e) => setEditProfile({ ...editProfile, oneLinerPitch: e.target.value })}
            className="w-full min-h-[44px] bg-[#11131b] text-[#f8fafc] px-3 rounded-xl border border-[rgba(248,250,252,0.14)] focus:border-[#cbd5e1] focus:outline-none"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              placeholder="Seeking"
              value={editProfile.seeking[0] || ''}
              onChange={(e) =>
                setEditProfile({
                  ...editProfile,
                  seeking: [e.target.value, ...editProfile.seeking.slice(1)],
                })
              }
              className="min-h-[44px] bg-[#11131b] text-[#f8fafc] px-3 rounded-xl border border-[rgba(248,250,252,0.14)] focus:border-[#cbd5e1] focus:outline-none"
            />
            <input
              type="text"
              placeholder="Offering"
              value={editProfile.offering[0] || ''}
              onChange={(e) =>
                setEditProfile({
                  ...editProfile,
                  offering: [e.target.value, ...editProfile.offering.slice(1)],
                })
              }
              className="min-h-[44px] bg-[#11131b] text-[#f8fafc] px-3 rounded-xl border border-[rgba(248,250,252,0.14)] focus:border-[#cbd5e1] focus:outline-none"
            />
          </div>

          {/* Multi-Garment Wardrobe Selector */}
          <div className="pt-2 space-y-2.5 border-t border-[rgba(248,250,252,0.12)]">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-[0.18em] text-[#b6bccb]">
                Garment Wardrobe ({garments.length})
              </span>
              {activeGarment && (
                <span className="font-mono-code text-[11px] text-[#38bdf8]">
                  Active: NFC #{activeGarment.nfcCode}
                </span>
              )}
            </div>

            <div className="space-y-2">
              {garments.map((g) => {
                const isActive = g.id === activeGarment?.id;
                return (
                  <div
                    key={g.id}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-2 transition-colors ${
                      isActive
                        ? 'bg-[#12151f] border-[#38bdf8]/70'
                        : 'bg-[#0c0e15] border-[rgba(248,250,252,0.12)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectActiveGarment(g)}
                      className="flex-1 text-left min-w-0"
                    >
                      <div className="flex items-center gap-2">
                        <Shirt
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isActive ? 'text-[#38bdf8]' : 'text-[#9aa0b0]'
                          }`}
                          strokeWidth={1.5}
                        />
                        <span className="font-medium text-sm text-[#f8fafc] truncate">
                          {g.label}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-1 pl-5">
                        <span className="text-[10px] uppercase tracking-wider text-[#9aa0b0]">
                          {g.type}
                        </span>
                        <span className="font-mono-code text-[10px] text-[#9aa0b0]">
                          {g.cuff}
                        </span>
                        <span className="font-mono-code text-[10px] text-[#38bdf8]">
                          NFC #{g.nfcCode}
                        </span>
                      </div>
                    </button>

                    {garments.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveGarment(g.id)}
                        aria-label={`Remove garment ${g.label}`}
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center text-[#9aa0b0] hover:text-red-300 rounded-lg"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Add Garment Row */}
            <div className="grid grid-cols-12 gap-1.5 pt-1">
              <select
                value={newGarmentType}
                onChange={(e) => setNewGarmentType(e.target.value as GarmentCategory)}
                aria-label="New garment type"
                className="col-span-3 min-h-[40px] bg-[#11131b] text-[11px] text-[#f8fafc] px-2 rounded-lg border border-[rgba(248,250,252,0.14)]"
              >
                <option value="suit">Suit</option>
                <option value="blazer">Blazer</option>
                <option value="overcoat">Overcoat</option>
                <option value="parka">Parka</option>
              </select>
              <input
                type="text"
                placeholder="Garment label..."
                value={newGarmentLabel}
                onChange={(e) => setNewGarmentLabel(e.target.value)}
                className="col-span-5 min-h-[40px] bg-[#11131b] text-[11px] text-[#f8fafc] placeholder-[#8b91a1] px-2.5 rounded-lg border border-[rgba(248,250,252,0.14)]"
              />
              <select
                value={newGarmentCuff}
                onChange={(e) => setNewGarmentCuff(e.target.value as 'left-cuff' | 'right-cuff')}
                aria-label="New garment cuff side"
                className="col-span-2 min-h-[40px] bg-[#11131b] text-[10px] text-[#f8fafc] px-1 rounded-lg border border-[rgba(248,250,252,0.14)]"
              >
                <option value="left-cuff">L</option>
                <option value="right-cuff">R</option>
              </select>
              <button
                type="button"
                onClick={handleAddGarment}
                aria-label="Add garment"
                className="col-span-2 min-h-[40px] rounded-lg bg-[#141620] border border-[rgba(248,250,252,0.2)] hover:border-[#f8fafc] text-[#f8fafc] flex items-center justify-center"
              >
                <Plus className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-end pt-3 gap-2">
            <button
              type="submit"
              className="w-full min-h-[46px] px-6 rounded-xl bg-[#f8fafc] text-[#030305] font-semibold text-xs hover:bg-[#e2e8f0] transition-all"
            >
              {savedSuccess
                ? user
                  ? 'Saved & Published Live'
                  : 'Saved Locally'
                : user
                ? 'Save & Publish Garments'
                : 'Save Card'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

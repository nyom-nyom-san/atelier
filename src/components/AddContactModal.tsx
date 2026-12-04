import React, { useState } from 'react';
import { X, Plus, MapPin } from 'lucide-react';
import { FounderProfile } from '../types';
import { ContactFields } from './ContactFields';
import { useContactChecks } from '../hooks/useContactChecks';
import { CityPicker } from './CityPicker';

interface AddContactModalProps {
  availableDecks?: string[];
  defaultDeck?: string;
  onAdd: (card: FounderProfile) => void;
  onClose: () => void;
}

export const AddContactModal: React.FC<AddContactModalProps> = ({
  availableDecks = ['Founders', 'Investors', 'Builders'],
  defaultDeck,
  onAdd,
  onClose,
}) => {
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [company, setCompany] = useState('');
  const [location, setLocation] = useState('');
  const [baseCity, setBaseCity] = useState<{ id: number; label: string } | null>(null);
  const [showCityPicker, setShowCityPicker] = useState(false);
  const [deck, setDeck] = useState(() =>
    defaultDeck && availableDecks.includes(defaultDeck)
      ? defaultDeck
      : availableDecks[0] || 'Founders'
  );
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [calendarUrl, setCalendarUrl] = useState('');
  const [oneLinerPitch, setOneLinerPitch] = useState('');
  const [bio, setBio] = useState('');
  const [seeking, setSeeking] = useState('');
  const [offering, setOffering] = useState('');
  const [garmentType, setGarmentType] = useState('Tailored Wool Blazer');
  const [cuff, setCuff] = useState<'left-cuff' | 'right-cuff'>('left-cuff');
  const [eventMet, setEventMet] = useState('');
  const checks = useContactChecks();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !company.trim() || !role.trim()) return;

    // Phone / email: soft warnings first, stricter if it keeps happening (see useContactChecks)
    const contact = checks.validateOnSubmit(phone, email);
    if (!contact.ok) return;

    const code = String(Math.floor(1000 + Math.random() * 9000));
    const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const initials = name
      .trim()
      .split(/\s+/)
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    const newCard: FounderProfile = {
      id: `manual-${slug}-${code}`,
      name: name.trim(),
      role: role.trim(),
      company: company.trim(),
      deck: deck || 'Founders',
      stage: 'Direct Contact',
      tagline: oneLinerPitch.trim() || `${role.trim()} at ${company.trim()}`,
      bio:
        bio.trim() ||
        `${role.trim()} at ${company.trim()} (${location.trim() || 'New York, NY'}).`,
      oneLinerPitch: oneLinerPitch.trim() || `Building at ${company.trim()}.`,
      seeking: seeking.trim() ? [seeking.trim()] : ['Strategic partnerships'],
      offering: offering.trim() ? [offering.trim()] : ['Direct founder exchange'],
      tags: ['Manual', deck || 'Founders', company.trim()],
      email: contact.email,
      phone: contact.phone || undefined,
      calendarUrl: calendarUrl.trim() || undefined,
      location: location.trim() || baseCity?.label || 'New York, NY',
      baseCityId: baseCity?.id,
      metAt: {
        date: new Date().toISOString().slice(0, 10),
        event: eventMet.trim() || 'Direct Entry',
        garmentType: garmentType.trim() || 'Tailored Jacket',
        sleeveLocation: cuff,
        nfcUid: code,
      },
      receivedAt: new Date().toISOString(),
      isVerifiedSleeve: true,
      avatarInitials: initials || 'NF',
    };

    onAdd(newCard);
    onClose();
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
        aria-labelledby="add-contact-title"
        className="bg-[#090a0f] border border-[rgba(248,250,252,0.2)] rounded-3xl w-full max-w-md p-5 sm:p-6 relative max-h-[calc(100dvh-2rem-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px))] overflow-y-auto shadow-[0_25px_60px_rgba(0,0,0,0.95)]"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 id="add-contact-title" className="text-lg font-semibold tracking-tight text-[#f8fafc]">
            Add Contact
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close add contact dialog"
            className="min-w-[44px] min-h-[44px] rounded-full bg-[#11131b] border border-[rgba(248,250,252,0.16)] text-[#b6bccb] hover:text-[#f8fafc] flex items-center justify-center"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-[13px]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              placeholder="Full Name *"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="min-h-[44px] bg-[#11131b] text-[#f8fafc] placeholder-[#8b91a1] px-3 rounded-xl border border-[rgba(248,250,252,0.14)] focus:border-[#cbd5e1] focus:outline-none"
            />
            <input
              type="text"
              placeholder="Position * (e.g. Co-Founder & CEO)"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              required
              className="min-h-[44px] bg-[#11131b] text-[#f8fafc] placeholder-[#8b91a1] px-3 rounded-xl border border-[rgba(248,250,252,0.14)] focus:border-[#cbd5e1] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              placeholder="Company *"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              required
              className="min-h-[44px] bg-[#11131b] text-[#f8fafc] placeholder-[#8b91a1] px-3 rounded-xl border border-[rgba(248,250,252,0.14)] focus:border-[#cbd5e1] focus:outline-none"
            />
            <input
              type="text"
              placeholder="Origin (e.g. New York, NY)"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="min-h-[44px] bg-[#11131b] text-[#f8fafc] placeholder-[#8b91a1] px-3 rounded-xl border border-[rgba(248,250,252,0.14)] focus:border-[#cbd5e1] focus:outline-none"
            />
          </div>

          {/* City for the globe card on this contact's page */}
          <button
            type="button"
            onClick={() => setShowCityPicker(true)}
            className="w-full min-h-[44px] bg-[#11131b] text-left px-3 rounded-xl border border-[rgba(248,250,252,0.14)] hover:border-[#38bdf8]/70 flex items-center gap-2.5"
          >
            <MapPin className="w-4 h-4 shrink-0 text-[#38bdf8]" strokeWidth={1.6} aria-hidden="true" />
            <span className={`flex-1 truncate ${baseCity ? 'text-[#f8fafc]' : 'text-[#8b91a1]'}`}>
              {baseCity ? `Based in ${baseCity.label}` : 'Set their city (for the globe)'}
            </span>
            <span className="shrink-0 text-[11px] font-mono-code text-[#8b91a1]">{baseCity ? 'Change' : 'Set'}</span>
          </button>

          <ContactFields
            phone={phone}
            email={email}
            onPhoneChange={setPhone}
            onEmailChange={setEmail}
            checks={checks}
            inputClassName="w-full min-h-[44px] bg-[#11131b] text-[#f8fafc] placeholder-[#8b91a1] px-3 rounded-xl border border-[rgba(248,250,252,0.14)] focus:border-[#cbd5e1] focus:outline-none"
          />

          <input
            type="url"
            placeholder="Calendar / Booking URL (optional)"
            value={calendarUrl}
            onChange={(e) => setCalendarUrl(e.target.value)}
            className="w-full min-h-[44px] bg-[#11131b] text-[#f8fafc] placeholder-[#8b91a1] px-3 rounded-xl border border-[rgba(248,250,252,0.14)] focus:border-[#cbd5e1] focus:outline-none"
          />

          {/* Smooth Category Slider with #38bdf8 Blue Glow Hover */}
          <div className="p-4 rounded-2xl bg-[#0c0e15] border border-[rgba(248,250,252,0.14)] space-y-2.5 transition-all duration-300 ease-out hover:border-[#38bdf8]/70 hover:shadow-[0_0_24px_rgba(56,189,248,0.22)]">
            <div className="flex items-center justify-between px-0.5">
              <span className="text-[10px] uppercase tracking-[0.18em] text-[#9aa0b0]">
                Category Deck
              </span>
              <span className="text-[11px] font-mono-code text-[#38bdf8]">{deck}</span>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar snap-x snap-mandatory scroll-smooth py-1 px-0.5">
              {availableDecks.map((d) => {
                const isSelected = deck === d;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={(e) => {
                      setDeck(d);
                      e.currentTarget.scrollIntoView({
                        behavior: 'smooth',
                        inline: 'center',
                        block: 'nearest',
                      });
                    }}
                    className={`min-h-[38px] px-3.5 shrink-0 snap-center rounded-xl text-xs font-medium tracking-normal border transition-all duration-200 ease-out whitespace-nowrap ${
                      isSelected
                        ? 'bg-[#11192a] border-[#38bdf8] text-[#f8fafc] shadow-[0_0_16px_rgba(56,189,248,0.34)]'
                        : 'bg-[#11131b] border-[rgba(248,250,252,0.12)] text-[#9aa0b0] hover:text-[#f8fafc] hover:bg-[#101828] hover:border-[#38bdf8]/80 hover:shadow-[0_0_16px_rgba(56,189,248,0.35)]'
                    }`}
                  >
                    {d}
                  </button>
                );
              })}
            </div>
          </div>

          <input
            type="text"
            placeholder="One-line mission pitch"
            value={oneLinerPitch}
            onChange={(e) => setOneLinerPitch(e.target.value)}
            className="w-full min-h-[44px] bg-[#11131b] text-[#f8fafc] placeholder-[#8b91a1] px-3 rounded-xl border border-[rgba(248,250,252,0.14)] focus:border-[#cbd5e1] focus:outline-none"
          />

          <textarea
            rows={2}
            placeholder="Individual description / bio (optional)"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full bg-[#11131b] text-[#f8fafc] placeholder-[#8b91a1] p-3 rounded-xl border border-[rgba(248,250,252,0.14)] focus:border-[#cbd5e1] focus:outline-none resize-none leading-relaxed"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              placeholder="Seeking (e.g. Founding Engineer)"
              value={seeking}
              onChange={(e) => setSeeking(e.target.value)}
              className="min-h-[44px] bg-[#11131b] text-[#f8fafc] placeholder-[#8b91a1] px-3 rounded-xl border border-[rgba(248,250,252,0.14)] focus:border-[#cbd5e1] focus:outline-none"
            />
            <input
              type="text"
              placeholder="Offering (e.g. Seed Capital)"
              value={offering}
              onChange={(e) => setOffering(e.target.value)}
              className="min-h-[44px] bg-[#11131b] text-[#f8fafc] placeholder-[#8b91a1] px-3 rounded-xl border border-[rgba(248,250,252,0.14)] focus:border-[#cbd5e1] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              placeholder="Garment"
              value={garmentType}
              onChange={(e) => setGarmentType(e.target.value)}
              className="sm:col-span-2 min-h-[44px] bg-[#11131b] text-[#f8fafc] placeholder-[#8b91a1] px-3 rounded-xl border border-[rgba(248,250,252,0.14)] focus:border-[#cbd5e1] focus:outline-none"
            />
            <select
              value={cuff}
              onChange={(e) => setCuff(e.target.value as 'left-cuff' | 'right-cuff')}
              aria-label="Cuff side"
              className="min-h-[44px] bg-[#11131b] text-[#f8fafc] px-3 rounded-xl border border-[rgba(248,250,252,0.14)] focus:border-[#cbd5e1] focus:outline-none"
            >
              <option value="left-cuff">left-cuff</option>
              <option value="right-cuff">right-cuff</option>
            </select>
          </div>

          <input
            type="text"
            placeholder="Met at event (optional, e.g. Founders Dinner)"
            value={eventMet}
            onChange={(e) => setEventMet(e.target.value)}
            className="w-full min-h-[44px] bg-[#11131b] text-[#f8fafc] placeholder-[#8b91a1] px-3 rounded-xl border border-[rgba(248,250,252,0.14)] focus:border-[#cbd5e1] focus:outline-none"
          />

          <button
            type="submit"
            className="w-full min-h-[48px] mt-2 rounded-xl bg-[#f8fafc] hover:bg-[#e2e8f0] text-[#030305] font-semibold text-xs tracking-wide flex items-center justify-center gap-2 transition-colors"
          >
            <Plus className="w-4 h-4" strokeWidth={1.6} />
            <span>Add to Deck</span>
          </button>
        </form>

        {showCityPicker && (
          <CityPicker
            forContact
            initialCityId={baseCity?.id}
            onClose={() => setShowCityPicker(false)}
            onSave={(r) => {
              setBaseCity({ id: r.cityId, label: r.label });
              setShowCityPicker(false);
            }}
          />
        )}
      </div>
    </div>
  );
};

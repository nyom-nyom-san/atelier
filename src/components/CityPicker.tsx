import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Check, MapPin, Search, X } from 'lucide-react';
import {
  adminLabel,
  countriesIn,
  formatCityLong,
  formatCityShort,
  loadCities,
  searchCities,
  topCities,
  type City,
  type CityData,
  type Country,
} from '../data/cities';

export interface CityPickerResult {
  cityId: number;
  /** keep this city off the card that other people receive */
  hidden: boolean;
  /** "London, United Kingdom": handy for filling the plain-text origin field */
  label: string;
}

interface CityPickerProps {
  initialCityId?: number;
  initialHidden?: boolean;
  /** picking for someone else's card: different wording, no "hide my location" switch */
  forContact?: boolean;
  onSave: (result: CityPickerResult) => void;
  onClose: () => void;
}

type Step = 'continent' | 'country' | 'city' | 'search' | 'confirm';

const ROW =
  'w-full min-h-[52px] px-4 rounded-2xl bg-[#090a0f] border border-[rgba(248,250,252,0.14)] text-left text-[15px] text-[#f8fafc] flex items-center justify-between gap-3 hover:border-[#38bdf8]/70 active:scale-[0.99] transition-all duration-200';

/**
 * "Based in" picker: continent, then country, then city. If the city isn't in the short list there is a
 * search box (it searches all ~24,000 cities). Saves a city id and a hide switch, never typed text.
 * Pure front end: where the result is stored is up to the caller (see MeCardModal).
 */
export const CityPicker: React.FC<CityPickerProps> = ({ initialCityId, initialHidden = false, forContact = false, onSave, onClose }) => {
  const [data, setData] = useState<CityData | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [step, setStep] = useState<Step>(initialCityId ? 'confirm' : 'continent');
  const [continent, setContinent] = useState<{ code: string; name: string } | null>(null);
  const [country, setCountry] = useState<Country | null>(null);
  const [picked, setPicked] = useState<City | null>(null);
  const [query, setQuery] = useState('');
  const [hidden, setHidden] = useState(initialHidden);

  useEffect(() => {
    let cancelled = false;
    loadCities()
      .then((d) => {
        if (cancelled) return;
        setData(d);
        if (initialCityId) setPicked(d.byId.get(initialCityId) ?? null);
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // editing an old city that can't be found any more: start from the top
  useEffect(() => {
    if (data && step === 'confirm' && !picked) setStep('continent');
  }, [data, step, picked]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const countries = useMemo(() => (data && continent ? countriesIn(data, continent.code) : []), [data, continent]);
  const cities = useMemo(() => (data && country ? topCities(data, country.code, 12) : []), [data, country]);
  const results = useMemo(() => (data ? searchCities(data, query, 8) : []), [data, query]);

  const stepNumber = step === 'continent' ? 1 : step === 'country' ? 2 : step === 'confirm' ? 4 : 3;

  const goBack = () => {
    if (step === 'country') setStep('continent');
    else if (step === 'city') setStep('country');
    else if (step === 'search') setStep(country ? 'city' : 'continent');
    else if (step === 'confirm') setStep('continent');
    else onClose();
  };

  const pickCity = (c: City) => {
    setPicked(c);
    setStep('confirm');
  };

  const crumb = (text: string) => (
    <span className="inline-flex px-3 py-1.5 rounded-full bg-[#38bdf8]/10 border border-[#38bdf8]/30 text-[12px] text-[#38bdf8]">
      {text}
    </span>
  );

  const title =
    step === 'continent'
      ? forContact ? 'Where do they work?' : 'Where do you work?'
      : step === 'country'
        ? 'Which country?'
        : step === 'city'
          ? 'Which city?'
          : step === 'search'
            ? 'Search for your city'
            : 'Is this right?';

  return createPortal(
    <div className="fixed inset-0 z-[120] bg-[#030305] flex flex-col" role="dialog" aria-modal="true" aria-label="Set your city">
      <div className="px-5 pt-[max(env(safe-area-inset-top),20px)] flex items-center justify-between">
        <button
          type="button"
          onClick={goBack}
          aria-label={step === 'continent' ? 'Close' : 'Back'}
          className="w-11 h-11 rounded-full bg-[#12141c] border border-[rgba(248,250,252,0.16)] flex items-center justify-center text-[#e2e8f0]"
        >
          {step === 'continent' ? <X className="w-5 h-5" strokeWidth={1.6} /> : <ChevronLeft className="w-5 h-5" strokeWidth={1.6} />}
        </button>
        {step !== 'search' && step !== 'confirm' && (
          <span className="text-[12px] font-mono-code text-[#8b91a1]">Step {stepNumber} of 3</span>
        )}
        {step === 'search' && <span className="text-[12px] font-mono-code text-[#8b91a1]">Search</span>}
        {step === 'confirm' && <span className="text-[12px] font-mono-code text-[#8b91a1]">Last step</span>}
      </div>

      <div className="px-5 mt-4 flex gap-1.5" aria-hidden="true">
        {[1, 2, 3].map((n) => (
          <div key={n} className={`flex-1 h-1 rounded-full ${stepNumber >= n ? 'bg-[#38bdf8]' : 'bg-[rgba(248,250,252,0.12)]'}`} />
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-5 pb-8">
        <div className="mt-6 flex items-center gap-2 flex-wrap">
          {continent && (step === 'country' || step === 'city') && crumb(country && step === 'city' ? `${continent.name} · ${country.name}` : continent.name)}
        </div>
        <h2 className="mt-3 text-[26px] font-medium tracking-tight text-[#f8fafc]">{title}</h2>
        {step === 'continent' && (
          <p className="mt-2 text-[13px] leading-relaxed text-[#9aa0b0]">
            {forContact
              ? 'Pick where they work. It puts a pin on the globe on their card.'
              : 'Pick where you work. It puts a pin on the globe of people who open your card.'}
          </p>
        )}

        {loadFailed && (
          <p className="mt-6 text-[14px] text-[#fca5a5]">Couldn&rsquo;t load the city list. Check your connection and try again.</p>
        )}
        {!data && !loadFailed && <p className="mt-6 text-[14px] text-[#9aa0b0]">Loading cities…</p>}

        {data && step === 'continent' && (
          <div className="mt-5 flex flex-col gap-2.5">
            {data.continents.map((c) => (
              <button
                key={c.code}
                type="button"
                className={ROW}
                onClick={() => {
                  setContinent(c);
                  setCountry(null);
                  setStep('country');
                }}
              >
                <span>{c.name}</span>
                <ChevronRight className="w-4 h-4 text-[#9aa0b0]" strokeWidth={1.6} aria-hidden="true" />
              </button>
            ))}
          </div>
        )}

        {data && step === 'country' && (
          <div className="mt-5 flex flex-col gap-2.5">
            {countries.map((c) => (
              <button
                key={c.code}
                type="button"
                className={ROW}
                onClick={() => {
                  setCountry(c);
                  setStep('city');
                }}
              >
                <span>{c.name}</span>
                <ChevronRight className="w-4 h-4 text-[#9aa0b0]" strokeWidth={1.6} aria-hidden="true" />
              </button>
            ))}
          </div>
        )}

        {data && step === 'city' && (
          <div className="mt-5 flex flex-col gap-2.5">
            {cities.map((c) => (
              <button key={c.id} type="button" className={ROW} onClick={() => pickCity(c)}>
                <span className="min-w-0 truncate">
                  {c.name}
                  {adminLabel(c) && <span className="text-[13px] text-[#9aa0b0]"> &middot; {adminLabel(c)}</span>}
                </span>
                {picked?.id === c.id && <Check className="w-4 h-4 text-[#38bdf8]" strokeWidth={2} aria-hidden="true" />}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setStep('search');
              }}
              className="mt-2 w-full min-h-[52px] px-4 rounded-2xl border border-dashed border-[#38bdf8]/50 text-left text-[14px] text-[#38bdf8] flex items-center gap-3"
            >
              <Search className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
              Can&rsquo;t find your city? Search
            </button>
          </div>
        )}

        {data && step === 'search' && (
          <div className="mt-5">
            <label className="flex items-center gap-3 min-h-[54px] px-4 rounded-2xl bg-[#090a0f] border border-[#38bdf8]/60">
              <Search className="w-4 h-4 text-[#38bdf8]" strokeWidth={1.8} aria-hidden="true" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="City name"
                aria-label="City name"
                autoComplete="off"
                className="flex-1 min-w-0 bg-transparent outline-none text-[16px] text-[#f8fafc] placeholder:text-[#8b91a1]"
              />
            </label>
            <div className="mt-3 flex flex-col gap-2.5">
              {results.map((c) => (
                <button key={c.id} type="button" onClick={() => pickCity(c)} className={`${ROW} !justify-start gap-3 py-3`}>
                  <MapPin className="w-4 h-4 shrink-0 text-[#38bdf8]" strokeWidth={1.6} aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block text-[15px]">{c.name}</span>
                    <span className="block text-[12px] text-[#9aa0b0]">{[adminLabel(c), c.country].filter(Boolean).join(', ')}</span>
                  </span>
                </button>
              ))}
              {query.trim().length >= 2 && results.length === 0 && (
                <p className="text-[13px] text-[#9aa0b0]">No city found. Try the nearest big city.</p>
              )}
            </div>
            <p className="mt-4 text-[12px] leading-relaxed text-[#9aa0b0]">
              Pick the exact row so we save the right place. Smaller town? Pick the nearest big city, it keeps your pin at city level.
            </p>
          </div>
        )}

        {data && step === 'confirm' && picked && (
          <div className="mt-5">
            <div className="px-4 py-4 rounded-2xl bg-[#38bdf8]/10 border border-[#38bdf8]/30 text-center">
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#9aa0b0]">Based in</p>
              <p className="mt-1.5 text-[19px] font-medium text-[#f8fafc]">{formatCityLong(picked)}</p>
            </div>

            {!forContact && (
              <div className="mt-4 px-4 py-3.5 rounded-2xl bg-[#090a0f] border border-[rgba(248,250,252,0.14)] flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-[15px] text-[#f8fafc]">Hide my location</p>
                  <p className="mt-0.5 text-[12px] leading-snug text-[#9aa0b0]">Your city stays off the card other people receive.</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={hidden}
                  aria-label="Hide my location"
                  onClick={() => setHidden((v) => !v)}
                  className={`shrink-0 w-[52px] h-8 p-[3px] rounded-full flex items-center transition-colors duration-200 ${hidden ? 'bg-[#38bdf8] justify-end' : 'bg-[rgba(248,250,252,0.16)] justify-start'}`}
                >
                  <span className="w-[26px] h-[26px] rounded-full bg-[#f8fafc]" />
                </button>
              </div>
            )}

            <p className="mt-4 text-center text-[12px] leading-relaxed text-[#9aa0b0]">
              {forContact ? 'City level only.' : 'City level only. You can change it any time from your own card.'}
            </p>

            <button
              type="button"
              onClick={() => onSave({ cityId: picked.id, hidden, label: formatCityShort(picked) })}
              className="mt-6 w-full min-h-[50px] rounded-xl bg-[#38bdf8] text-[#030305] text-sm font-semibold"
            >
              {forContact ? 'Save city' : 'Save my city'}
            </button>
            <button
              type="button"
              onClick={() => setStep('continent')}
              className="mt-2 w-full min-h-[44px] rounded-xl text-[14px] text-[#9aa0b0]"
            >
              Pick a different city
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};

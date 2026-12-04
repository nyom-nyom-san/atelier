import { FounderProfile } from '../types';
import { INITIAL_FOUNDERS, MY_INITIAL_PROFILE } from '../data/mockFounders';
import { fetchPublicSleeveCard } from '../services/walletSync';

export function getActiveNfcCode(profile: FounderProfile): string {
  const activeGarment =
    profile.garments?.find((g) => g.id === profile.activeGarmentId) || profile.garments?.[0];
  return activeGarment?.nfcCode || profile.metAt.nfcUid || '6840';
}

export function buildCardShareUrl(
  profile: FounderProfile,
  origin = window.location.origin,
  shortUrlOnly = false
): string {
  const activeGarment =
    profile.garments?.find((g) => g.id === profile.activeGarmentId) || profile.garments?.[0];
  const nfcCode = activeGarment?.nfcCode || profile.metAt.nfcUid || '6840';

  if (shortUrlOnly) {
    return `${origin}/c/${nfcCode}`;
  }

  const garmentLabel = activeGarment?.label || profile.metAt.garmentType;
  const cuff = activeGarment?.cuff || (profile.metAt.sleeveLocation === 'right-cuff' ? 'right-cuff' : 'left-cuff');

  const compactPayload = {
    name: profile.name,
    role: profile.role,
    company: profile.company,
    location: profile.location,
    // a hidden city is never put on the shared card at all
    baseCityId: profile.hideLocation ? undefined : profile.baseCityId,
    phone: profile.phone,
    email: profile.email,
    calendarUrl: profile.calendarUrl,
    oneLinerPitch: profile.oneLinerPitch,
    seeking: profile.seeking,
    offering: profile.offering,
    bio: profile.bio,
    garment: garmentLabel,
    cuff,
    nfcCode,
  };

  try {
    const json = JSON.stringify(compactPayload);
    const encoded = btoa(unescape(encodeURIComponent(json)));
    return `${origin}/c/${nfcCode}?p=${encodeURIComponent(encoded)}`;
  } catch {
    return `${origin}/c/${nfcCode}`;
  }
}

export async function resolveCardFromInputAsync(
  rawInput: string,
  extraProfiles: FounderProfile[] = [],
  customEventName?: string
): Promise<{ card: FounderProfile | null; error?: string; source?: 'cloud' | 'payload' | 'local' }> {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { card: null, error: 'Paste a /c/ card link or 4-digit NFC code.' };
  }

  // Extract candidate /c/<code> or direct code
  let candidateCode: string | null = null;
  try {
    const url =
      trimmed.startsWith('http://') || trimmed.startsWith('https://')
        ? new URL(trimmed)
        : trimmed.startsWith('/')
        ? new URL(trimmed, window.location.origin)
        : trimmed.includes('?')
        ? new URL(`${window.location.origin}/${trimmed.replace(/^\/+/, '')}`)
        : null;

    if (url) {
      // If an embedded ?p= payload exists, prefer it offline or alongside fallback
      if (url.searchParams.get('p')) {
        const syncRes = resolveCardFromInput(rawInput, extraProfiles, customEventName);
        if (syncRes.card) return { ...syncRes, source: 'payload' };
      }
      const cMatch = url.pathname.match(/\/c\/([A-Za-z0-9_-]+)/);
      if (cMatch?.[1]) {
        candidateCode = cMatch[1];
      }
    } else if (/^#?[A-Za-z0-9_-]{3,16}$/.test(trimmed)) {
      candidateCode = trimmed.replace(/^#/, '');
    }
  } catch {
    // fallback to synchronous parser
  }

  if (candidateCode) {
    const cloudCard = await fetchPublicSleeveCard(candidateCode, customEventName);
    if (cloudCard) {
      return { card: cloudCard, source: 'cloud' };
    }
  }

  const syncRes = resolveCardFromInput(rawInput, extraProfiles, customEventName);
  return {
    ...syncRes,
    source: syncRes.card ? 'local' : undefined,
  };
}

export function resolveCardFromInput(
  rawInput: string,
  extraProfiles: FounderProfile[] = [],
  customEventName?: string
): { card: FounderProfile | null; error?: string } {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { card: null, error: 'Paste a /c/ card link or 4-digit NFC code.' };
  }

  const allKnown = [...INITIAL_FOUNDERS, MY_INITIAL_PROFILE, ...extraProfiles];
  const today = new Date().toISOString().slice(0, 10);

  // Try parsing as URL or path
  let parsedUrl: URL | null = null;
  try {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      parsedUrl = new URL(trimmed);
    } else if (trimmed.startsWith('/')) {
      parsedUrl = new URL(trimmed, window.location.origin);
    } else if (trimmed.includes('?')) {
      parsedUrl = new URL(`${window.location.origin}/${trimmed.replace(/^\/+/, '')}`);
    }
  } catch {
    parsedUrl = null;
  }

  // 1. Check encoded payload `?p=...`
  if (parsedUrl) {
    const encoded = parsedUrl.searchParams.get('p');
    if (encoded) {
      try {
        const json = decodeURIComponent(escape(atob(encoded)));
        const data = JSON.parse(json);
        if (data && data.name && data.company) {
          const code = String(data.nfcCode || Math.floor(1000 + Math.random() * 9000)).slice(0, 4);
          const id = `nfc-${code}-${data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
          const initials = data.name
            .trim()
            .split(/\s+/)
            .map((w: string) => w[0])
            .join('')
            .slice(0, 2)
            .toUpperCase();

          return {
            card: {
              id,
              name: data.name,
              role: data.role || 'Founder',
              company: data.company,
              stage: 'Verified Cuff Tap',
              tagline: data.oneLinerPitch || '',
              bio: data.bio || `${data.role || 'Founder'} at ${data.company}.`,
              oneLinerPitch: data.oneLinerPitch || 'Connected via Tappd smart garment.',
              seeking: Array.isArray(data.seeking) ? data.seeking : [String(data.seeking || 'Strategic partners')],
              offering: Array.isArray(data.offering) ? data.offering : [String(data.offering || 'Direct founder access')],
              tags: ['Tappd', data.company],
              email: data.email || '',
              phone: data.phone || undefined,
              calendarUrl: data.calendarUrl || undefined,
              location: data.location || 'New York, NY',
              baseCityId: Number.isInteger(data.baseCityId) && data.baseCityId > 0 ? data.baseCityId : undefined,
              metAt: {
                date: today,
                event: customEventName?.trim() || 'Sleeve Tap Exchange',
                garmentType: data.garment || 'Smart Tailored Jacket',
                sleeveLocation: data.cuff === 'right-cuff' ? 'right-cuff' : 'left-cuff',
                nfcUid: code,
              },
              receivedAt: new Date().toISOString(),
              isVerifiedSleeve: true,
              avatarInitials: initials || 'NF',
            },
          };
        }
      } catch {
        return { card: null, error: 'This card link could not be decoded. Check the URL and try again.' };
      }
    }

    // 2. Check ?founder= or ?tap=
    const queryId = parsedUrl.searchParams.get('founder') || parsedUrl.searchParams.get('tap');
    if (queryId) {
      const match = allKnown.find((f) => f.id === queryId || f.metAt.nfcUid === queryId);
      if (match) {
        return {
          card: {
            ...match,
            receivedAt: new Date().toISOString(),
            metAt: {
              ...match.metAt,
              date: today,
              event: customEventName?.trim() || match.metAt.event || 'Sleeve Tap Exchange',
            },
          },
        };
      }
    }

    // 3. Check /c/<code>
    const cMatch = parsedUrl.pathname.match(/\/c\/([A-Za-z0-9_-]+)/);
    if (cMatch && cMatch[1]) {
      const code = cMatch[1];
      const match = allKnown.find((f) => f.metAt.nfcUid === code || f.id === code);
      if (match) {
        return {
          card: {
            ...match,
            receivedAt: new Date().toISOString(),
            metAt: {
              ...match.metAt,
              date: today,
              event: customEventName?.trim() || match.metAt.event || 'Sleeve Tap Exchange',
            },
          },
        };
      }
      return { card: null, error: `No wearer credential found for /c/${code}.` };
    }
  }

  // 4. Direct 4-digit NFC code or founder ID
  const cleanCode = trimmed.replace(/^#/, '');
  const directMatch = allKnown.find(
    (f) => f.metAt.nfcUid === cleanCode || f.id.toLowerCase() === cleanCode.toLowerCase()
  );
  if (directMatch) {
    return {
      card: {
        ...directMatch,
        receivedAt: new Date().toISOString(),
        metAt: {
          ...directMatch.metAt,
          date: today,
          event: customEventName?.trim() || directMatch.metAt.event || 'Sleeve Tap Exchange',
        },
      },
    };
  }

  return { card: null, error: 'Unrecognized card link or NFC code. Try a /c/<code> URL or sample code (e.g. 2561).' };
}

export function loadSavedNote(cardId: string, fallbackNote?: string): string {
  try {
    const val = localStorage.getItem(`nfc.notes.${cardId}`);
    if (val !== null) return val;
  } catch {
    // ignore storage errors
  }
  return fallbackNote || '';
}

export function saveNote(cardId: string, value: string): void {
  try {
    localStorage.setItem(`nfc.notes.${cardId}`, value);
  } catch {
    // ignore storage errors
  }
}

export function deleteNote(cardId: string): void {
  try {
    localStorage.removeItem(`nfc.notes.${cardId}`);
  } catch {
    // ignore storage errors
  }
}

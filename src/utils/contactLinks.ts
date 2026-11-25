import { FounderProfile } from '../types';

/**
 * Normalizes a contact phone number into digits suitable for https://wa.me/<digits>.
 * - Keeps explicit international prefixes (+ or 00) intact (digits only).
 * - Prepends "1" for 10-digit North American numbers that omit a country code.
 * - Returns null if fewer than 7 digits remain.
 */
export function normalizeWhatsAppDigits(rawPhone?: string): string | null {
  if (!rawPhone) return null;
  const trimmed = rawPhone.trim();
  if (!trimmed) return null;

  const hasExplicitCountryPrefix = trimmed.startsWith('+') || trimmed.startsWith('00');
  let digits = trimmed.replace(/\D/g, '');
  if (trimmed.startsWith('00') && digits.startsWith('00')) {
    digits = digits.slice(2);
  }

  if (!hasExplicitCountryPrefix && digits.length === 10 && !digits.startsWith('0')) {
    digits = `1${digits}`;
  }

  if (digits.length < 7) return null;
  return digits;
}

/**
 * Builds an official WhatsApp Click-to-Chat URL (https://wa.me/<digits>?text=...)
 * that immediately opens a 1-on-1 conversation in the WhatsApp app or WhatsApp Web.
 */
export function buildWhatsAppChatUrl(
  founder: Pick<FounderProfile, 'name' | 'phone' | 'metAt'>
): string | null {
  const digits = normalizeWhatsAppDigits(founder.phone);
  if (!digits) return null;

  const firstName = founder.name.trim().split(/\s+/)[0] || founder.name.trim();
  const eventName = founder.metAt?.event?.trim();
  const eventSuffix =
    eventName && eventName !== 'Active Wearer Device' && eventName !== 'Direct Entry'
      ? ` at ${eventName}`
      : '';

  const message = `Hi ${firstName}, great connecting via Tappd${eventSuffix}!`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

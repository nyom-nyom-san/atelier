import { parsePhoneNumberFromString, isPossiblePhoneNumber } from 'libphonenumber-js';
import type { CountryCode } from 'libphonenumber-js';

/**
 * Phone / email checks for the contact forms.
 *
 * Three outcomes per value:
 *  - ok:    fine (phone comes back in one clean international format, email lower-cased)
 *  - warn:  probably wrong or a placeholder, but could be real (soft: user may keep it, a couple of times)
 *  - error: cannot be a real number / address (always blocked)
 *
 * Phone numbers are NOT tied to the user's own country: any valid international number is
 * accepted. The guessed country only decides how a local-style number ("012-345 6789") is read.
 */

export type CheckLevel = 'ok' | 'warn' | 'error';

export interface CheckResult {
  level: CheckLevel;
  /** Cleaned value to store when level is 'ok' (or when the user keeps a 'warn' value) */
  value: string;
  message?: string;
  /** A better value to offer (e.g. gmail.com for gmail.con); never applied silently */
  suggestion?: string;
}

const EMPTY_OK: CheckResult = { level: 'ok', value: '' };

// ---------------------------------------------------------------------------------------------
// Country guess (only used to read numbers typed without a +country code)
// ---------------------------------------------------------------------------------------------

const TIMEZONE_COUNTRY: Record<string, CountryCode> = {
  'Asia/Kuala_Lumpur': 'MY', 'Asia/Kuching': 'MY', 'Asia/Singapore': 'SG', 'Asia/Jakarta': 'ID',
  'Asia/Bangkok': 'TH', 'Asia/Ho_Chi_Minh': 'VN', 'Asia/Manila': 'PH', 'Asia/Hong_Kong': 'HK',
  'Asia/Shanghai': 'CN', 'Asia/Taipei': 'TW', 'Asia/Tokyo': 'JP', 'Asia/Seoul': 'KR',
  'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN', 'Asia/Dubai': 'AE', 'Asia/Karachi': 'PK',
  'Asia/Dhaka': 'BD', 'Asia/Colombo': 'LK', 'Asia/Riyadh': 'SA', 'Asia/Jerusalem': 'IL',
  'Australia/Sydney': 'AU', 'Australia/Melbourne': 'AU', 'Australia/Brisbane': 'AU',
  'Australia/Perth': 'AU', 'Pacific/Auckland': 'NZ', 'Europe/London': 'GB', 'Europe/Dublin': 'IE',
  'Europe/Paris': 'FR', 'Europe/Berlin': 'DE', 'Europe/Madrid': 'ES', 'Europe/Rome': 'IT',
  'Europe/Amsterdam': 'NL', 'Europe/Zurich': 'CH', 'Europe/Stockholm': 'SE',
  'America/New_York': 'US', 'America/Chicago': 'US', 'America/Denver': 'US',
  'America/Los_Angeles': 'US', 'America/Phoenix': 'US', 'America/Toronto': 'CA',
  'America/Vancouver': 'CA', 'America/Mexico_City': 'MX', 'America/Sao_Paulo': 'BR',
  'Africa/Lagos': 'NG', 'Africa/Johannesburg': 'ZA', 'Africa/Nairobi': 'KE', 'Africa/Cairo': 'EG',
};

export function guessDefaultCountry(): CountryCode | undefined {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && TIMEZONE_COUNTRY[tz]) return TIMEZONE_COUNTRY[tz];
  } catch {
    /* fall through */
  }
  try {
    const langs = typeof navigator !== 'undefined' ? navigator.languages || [navigator.language] : [];
    for (const lang of langs) {
      const region = /^[a-z]{2,3}-([A-Z]{2})$/.exec(lang || '')?.[1];
      if (region) return region as CountryCode;
    }
  } catch {
    /* ignore */
  }
  return undefined;
}

// ---------------------------------------------------------------------------------------------
// Phone
// ---------------------------------------------------------------------------------------------

function looksLikePlaceholderDigits(digits: string): boolean {
  if (digits.length < 6) return false;
  if (/^(\d)\1+$/.test(digits)) return true; // 0000000, 8888888
  const asc = '01234567890123456789';
  const desc = '98765432109876543210';
  return asc.includes(digits) || desc.includes(digits); // 1234567, 7654321
}

export function checkPhone(raw: string, defaultCountry?: CountryCode): CheckResult {
  const input = (raw || '').trim();
  if (!input) return EMPTY_OK;

  if (/[a-z]/i.test(input)) {
    return { level: 'error', value: input, message: 'Phone numbers can only contain digits, spaces, + ( ) -' };
  }
  const digits = input.replace(/\D/g, '');
  if (digits.length < 7) {
    return { level: 'error', value: input, message: 'That looks too short to be a phone number.' };
  }
  if (digits.length > 15) {
    return { level: 'error', value: input, message: 'That looks too long to be a phone number.' };
  }

  const hasPlus = input.startsWith('+') || input.startsWith('00');
  const normalisedInput = input.startsWith('00') ? `+${input.slice(2)}` : input;
  const parsed = parsePhoneNumberFromString(normalisedInput, hasPlus ? undefined : defaultCountry);

  if (!parsed) {
    return {
      level: 'warn',
      value: input,
      message: hasPlus
        ? "That doesn't look like a real number. Check the country code."
        : 'Add the country code (e.g. +60) so we know which country it is in.',
    };
  }

  const e164 = parsed.number;
  const national = parsed.nationalNumber;
  if (looksLikePlaceholderDigits(national)) {
    return { level: 'warn', value: parsed.formatInternational(), message: 'That looks like a placeholder number.' };
  }
  if (!isPossiblePhoneNumber(e164) || !parsed.isValid()) {
    return {
      level: 'warn',
      value: parsed.formatInternational(),
      message: `That doesn't look like a valid +${parsed.countryCallingCode} number. Check for a missing or extra digit.`,
    };
  }
  return { level: 'ok', value: parsed.formatInternational() };
}

// ---------------------------------------------------------------------------------------------
// Email
// ---------------------------------------------------------------------------------------------

const EMAIL_SHAPE = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

const DOMAIN_TYPOS: Record<string, string> = {
  'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gmail.con': 'gmail.com', 'gamil.com': 'gmail.com',
  'gmail.co': 'gmail.com', 'gmaill.com': 'gmail.com', 'gnail.com': 'gmail.com', 'gmail.cm': 'gmail.com',
  'hotmial.com': 'hotmail.com', 'hotmai.com': 'hotmail.com', 'hotmail.con': 'hotmail.com',
  'yaho.com': 'yahoo.com', 'yahooo.com': 'yahoo.com', 'yahoo.con': 'yahoo.com',
  'outlok.com': 'outlook.com', 'outloook.com': 'outlook.com', 'outlook.con': 'outlook.com',
  'icloud.con': 'icloud.com', 'iclod.com': 'icloud.com', 'icloud.co': 'icloud.com',
};

const PLACEHOLDER_DOMAINS = new Set(['example.com', 'example.org', 'test.com', 'email.com', 'domain.com', 'mail.com.test', 'abc.com', 'asdf.com', 'xyz.com']);
const PLACEHOLDER_LOCALS = new Set(['test', 'testing', 'asdf', 'qwerty', 'abc', 'abcd', 'xxx', 'xyz', 'none', 'noemail', 'no', 'na', 'fake', 'email', 'a', 'aa', 'aaa']);

export function checkEmail(raw: string): CheckResult {
  const input = (raw || '').trim();
  if (!input) return EMPTY_OK;

  if (!input.includes('@')) {
    return { level: 'error', value: input, message: 'An email needs an @, like name@company.com.' };
  }
  if (!EMAIL_SHAPE.test(input) || input.length > 254) {
    return { level: 'error', value: input, message: "That doesn't look like a full email address." };
  }

  const value = input.toLowerCase();
  const [local, domain] = value.split('@');
  const tld = domain.slice(domain.lastIndexOf('.') + 1);
  if (tld.length < 2 || !/^[a-z]{2,}$/.test(tld)) {
    return { level: 'error', value, message: "The ending of that email (like .com) doesn't look right." };
  }

  const fix = DOMAIN_TYPOS[domain];
  if (fix) {
    return { level: 'warn', value, suggestion: `${local}@${fix}`, message: `Did you mean ${local}@${fix}?` };
  }
  if (PLACEHOLDER_DOMAINS.has(domain) || PLACEHOLDER_LOCALS.has(local)) {
    return { level: 'warn', value, message: 'That looks like a placeholder email.' };
  }
  return { level: 'ok', value };
}

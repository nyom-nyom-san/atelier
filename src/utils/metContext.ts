import type { FounderProfile } from '../types';

/**
 * Builds the "Met 3 days ago · SF Tech Week" context cue for a card, using only data the app
 * already stores (nothing for the user to type):
 *  - "Met"   for cards received by tapping a sleeve
 *  - "Added" for cards entered manually, because they may have been added later than the meeting
 *  - relative time for the first month ("today", "3 days ago", "2 weeks ago"), then a date
 *  - the event name only when it is a real one (the app's placeholder events are hidden)
 */

// Placeholder events the app fills in when nobody typed one. They carry no information.
const GENERIC_EVENTS = new Set(['direct entry', 'sleeve tap exchange', 'manual', '']);

const DAY_MS = 24 * 60 * 60 * 1000;

export interface MetContextInfo {
  verb: 'Met' | 'Added';
  /** e.g. "3 days ago", "2 weeks ago" or "on 24 Oct" */
  when: string;
  /** "Met 3 days ago", ready to show */
  phrase: string;
  /** Real event name, if there is one */
  event?: string;
  /** Short exact date shown beside relative phrases, e.g. "Sun 22 Nov" (absent once the phrase is a date) */
  dateLabel?: string;
  /** Long date for tooltips, e.g. "Sunday 22 November 2026" */
  fullDate: string;
  /** YYYY-MM-DD, for <time dateTime> */
  iso: string;
}

/** Parses "YYYY-MM-DD" as a LOCAL calendar date (new Date("2026-11-22") would be UTC and can be a day off). */
function parseLocalDate(value: string | undefined): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value || '');
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function isManualCard(founder: Pick<FounderProfile, 'id' | 'tags'>): boolean {
  return founder.id.startsWith('manual-') || (founder.tags || []).includes('Manual');
}

export function getMetContext(
  founder: Pick<FounderProfile, 'id' | 'tags' | 'metAt' | 'receivedAt'>,
  now: Date = new Date()
): MetContextInfo | null {
  // Prefer the meeting date; fall back to when the card was received
  let date = parseLocalDate(founder.metAt?.date);
  if (!date && founder.receivedAt) {
    const received = new Date(founder.receivedAt);
    if (!Number.isNaN(received.getTime())) date = startOfDay(received);
  }
  if (!date) return null;

  const today = startOfDay(now);
  // Clock skew or a future date should read as "today", never "in 2 days"
  const days = Math.max(0, Math.round((today.getTime() - date.getTime()) / DAY_MS));

  const verb: 'Met' | 'Added' = isManualCard(founder) ? 'Added' : 'Met';
  const sameYear = date.getFullYear() === today.getFullYear();

  const shortDate = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  }).format(date);

  let when: string;
  let dateLabel: string | undefined;
  if (days === 0) {
    when = 'today';
  } else if (days === 1) {
    when = 'yesterday';
  } else if (days < 7) {
    when = `${days} days ago`;
  } else if (days < 30) {
    const weeks = Math.floor(days / 7);
    when = weeks === 1 ? '1 week ago' : `${weeks} weeks ago`;
  } else {
    when = `on ${shortDate}`;
  }

  if (days > 0 && days < 30) {
    dateLabel = new Intl.DateTimeFormat('en-GB', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      ...(sameYear ? {} : { year: 'numeric' }),
    })
      .format(date)
      .replace(',', '');
  }

  const rawEvent = (founder.metAt?.event || '').trim();
  const event = GENERIC_EVENTS.has(rawEvent.toLowerCase()) ? undefined : rawEvent;

  return {
    verb,
    when,
    phrase: `${verb} ${when}`,
    event,
    dateLabel,
    fullDate: new Intl.DateTimeFormat('en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
      .format(date)
      .replace(',', ''),
    iso: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
  };
}

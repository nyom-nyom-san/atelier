/**
 * Polaroid "snaps": one photo per contact, kept only on the phone of the person who took it.
 *
 * Storage is IndexedDB (photos are too big for localStorage). Everything the UI needs is behind
 * saveSnap / getSnap / deleteSnap, so your backend friend can replace the insides with real
 * (private, per-user) storage later without touching any component.
 *
 * TODO(backend): store the photo server-side, readable only by the user who took it, and keep
 * this local copy as an offline cache.
 */

import type { FounderProfile } from '../types';
import { getMetContext } from '../utils/metContext';

export interface Snap {
  /** Contact id (one snap per contact; a retake replaces it) */
  contactId: string;
  blob: Blob;
  /** Handwritten line under the photo, e.g. "Founders Dinner, 4 Nov" */
  caption: string;
  /** ISO timestamp */
  takenAt: string;
}

const DB_NAME = 'tappd-snaps';
const STORE = 'snaps';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available'));
      return;
    }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE, { keyPath: 'contactId' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = action(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function saveSnap(snap: Snap): Promise<void> {
  await run('readwrite', (store) => store.put(snap));
}

export async function getSnap(contactId: string): Promise<Snap | null> {
  try {
    const found = await run<Snap | undefined>('readonly', (store) => store.get(contactId));
    return found ?? null;
  } catch {
    return null; // storage unavailable (private mode etc.): behave as "no photo yet"
  }
}

export async function deleteSnap(contactId: string): Promise<void> {
  await run('readwrite', (store) => store.delete(contactId));
}

/** "Founders Dinner, 4 Nov" from the card's own "met" data. Falls back to just the date. */
export function buildSnapCaption(founder: FounderProfile, now: Date = new Date()): string {
  const context = getMetContext(founder, now);
  const shortDate = (() => {
    if (!context) return '';
    const [y, m, d] = context.iso.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    const sameYear = date.getFullYear() === now.getFullYear();
    return new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      ...(sameYear ? {} : { year: 'numeric' }),
    }).format(date);
  })();
  if (context?.event && shortDate) return `${context.event}, ${shortDate}`;
  if (context?.event) return context.event;
  if (shortDate) return shortDate;
  return founder.name;
}

/** Any other component can ask the app to open the Atelier plan card (App.tsx listens for this). */
export const OPEN_PLAN_CARD_EVENT = 'tappd:open-plan-card';
export function requestPlanCard() {
  window.dispatchEvent(new CustomEvent(OPEN_PLAN_CARD_EVENT));
}

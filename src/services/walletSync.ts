import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import { DeckSortOrder, FounderProfile, GarmentEntry } from '../types';
import { DEFAULT_DECKS } from '../data/mockFounders';

const clip = (val: unknown, maxLen: number): string =>
  typeof val === 'string' ? val.trim().slice(0, maxLen) : '';

const toSafeId = (raw: unknown, fallback: string, minLen = 1, maxLen = 128): string => {
  const cleaned = (typeof raw === 'string' ? raw : '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen);
  if (cleaned.length >= minLen) return cleaned;
  return fallback.slice(0, maxLen);
};

const sanitizeStringArray = (val: unknown, maxItems: number, maxItemLen: number): string[] => {
  if (!Array.isArray(val)) return [];
  return val
    .map((item) => clip(item, maxItemLen))
    .filter(Boolean)
    .slice(0, maxItems);
};

const stripUndefined = <T extends Record<string, unknown>>(obj: T): T => {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out as T;
};

function serializeMetAt(metAt: FounderProfile['metAt'] | undefined, fallbackCode = '6840') {
  const cuff =
    metAt?.sleeveLocation === 'right-cuff' || metAt?.sleeveLocation === 'lapel'
      ? metAt.sleeveLocation
      : 'left-cuff';
  return {
    date: clip(metAt?.date, 32) || new Date().toISOString().slice(0, 10),
    event: clip(metAt?.event, 120),
    garmentType: clip(metAt?.garmentType, 120) || 'Smart Tailored Jacket',
    sleeveLocation: cuff as 'left-cuff' | 'right-cuff' | 'lapel',
    nfcUid: toSafeId(metAt?.nfcUid, fallbackCode, 1, 32),
  };
}

function serializeGarments(garments: GarmentEntry[] | undefined): GarmentEntry[] | undefined {
  if (!Array.isArray(garments) || garments.length === 0) return undefined;
  return garments.slice(0, 20).map((g, idx) => ({
    id: toSafeId(g.id, `garment-${idx + 1}`, 1, 64),
    type:
      g.type === 'suit' || g.type === 'blazer' || g.type === 'overcoat' || g.type === 'parka'
        ? g.type
        : 'blazer',
    label: clip(g.label, 120) || 'Tailored Smart Blazer',
    cuff: g.cuff === 'right-cuff' ? 'right-cuff' : 'left-cuff',
    nfcCode: toSafeId(g.nfcCode, String(6840 + idx), 3, 16),
  }));
}

export function serializeMyProfile(profile: FounderProfile): Record<string, unknown> {
  const safeGarments = serializeGarments(profile.garments);
  return stripUndefined({
    id: toSafeId(profile.id, 'my-smart-cuff', 1, 128),
    name: clip(profile.name, 120) || 'Tappd Wearer',
    role: clip(profile.role, 120),
    company: clip(profile.company, 120) || 'Independent',
    location: clip(profile.location, 120),
    metAt: serializeMetAt(profile.metAt),
    stage: clip(profile.stage, 80) || undefined,
    tagline: clip(profile.tagline, 240) || undefined,
    bio: clip(profile.bio, 600) || undefined,
    oneLinerPitch: clip(profile.oneLinerPitch, 280) || undefined,
    seeking: sanitizeStringArray(profile.seeking, 10, 200),
    offering: sanitizeStringArray(profile.offering, 10, 200),
    tags: sanitizeStringArray(profile.tags, 15, 40),
    email: clip(profile.email, 160) || undefined,
    phone: clip(profile.phone, 40) || undefined,
    twitter: clip(profile.twitter, 80) || undefined,
    github: clip(profile.github, 160) || undefined,
    calendarUrl: clip(profile.calendarUrl, 240) || undefined,
    isVerifiedSleeve: Boolean(profile.isVerifiedSleeve ?? true),
    avatarInitials: clip(profile.avatarInitials, 4) || undefined,
    avatarSeed:
      typeof profile.avatarSeed === 'number' && Number.isFinite(profile.avatarSeed)
        ? profile.avatarSeed
        : undefined,
    division: clip(profile.division, 120) || undefined,
    expertise: clip(profile.expertise, 120) || undefined,
    deck: clip(profile.deck, 32) || undefined,
    cardStock:
      profile.cardStock === 'obsidian' || profile.cardStock === 'bone'
        ? profile.cardStock
        : undefined,
    garments: safeGarments,
    activeGarmentId: profile.activeGarmentId
      ? toSafeId(profile.activeGarmentId, safeGarments?.[0]?.id || 'garment-1', 1, 128)
      : undefined,
  });
}

export function serializeWalletCardFields(
  card: FounderProfile,
  ownerId: string,
  cardId: string
): Record<string, unknown> {
  return stripUndefined({
    id: cardId,
    ownerId,
    name: clip(card.name, 120) || 'Unknown Contact',
    role: clip(card.role, 120),
    company: clip(card.company, 120) || 'Independent',
    location: clip(card.location, 120),
    metAt: serializeMetAt(card.metAt),
    deck: clip(card.deck, 32) || 'Founders',
    isVerifiedSleeve: Boolean(card.isVerifiedSleeve),
    stage: clip(card.stage, 80) || undefined,
    tagline: clip(card.tagline, 240) || undefined,
    bio: clip(card.bio, 600) || undefined,
    oneLinerPitch: clip(card.oneLinerPitch, 280) || undefined,
    seeking: sanitizeStringArray(card.seeking, 10, 200),
    offering: sanitizeStringArray(card.offering, 10, 200),
    tags: sanitizeStringArray(card.tags, 15, 40),
    email: clip(card.email, 160) || undefined,
    phone: clip(card.phone, 40) || undefined,
    twitter: clip(card.twitter, 80) || undefined,
    github: clip(card.github, 160) || undefined,
    calendarUrl: clip(card.calendarUrl, 240) || undefined,
    receivedAt: clip(card.receivedAt, 64) || undefined,
    privateNotes: card.privateNotes !== undefined ? clip(card.privateNotes, 2000) : undefined,
    avatarInitials: clip(card.avatarInitials, 4) || undefined,
    avatarSeed:
      typeof card.avatarSeed === 'number' && Number.isFinite(card.avatarSeed)
        ? card.avatarSeed
        : undefined,
    division: clip(card.division, 120) || undefined,
    expertise: clip(card.expertise, 120) || undefined,
    cardStock:
      card.cardStock === 'obsidian' || card.cardStock === 'bone' ? card.cardStock : undefined,
    isPinned: typeof card.isPinned === 'boolean' ? card.isPinned : undefined,
  });
}

export function sanitizeDecksList(decks: string[]): string[] {
  const merged = Array.from(
    new Set([...DEFAULT_DECKS, ...decks.map((d) => clip(d, 32)).filter(Boolean)])
  );
  return merged.slice(0, 20);
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

function getSafeCardId(founder: FounderProfile): string {
  return toSafeId(founder.id, `card-${founder.metAt?.nfcUid || Date.now()}`, 1, 128);
}

async function generateUnclaimedCode(userId: string): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const candidate = String(Math.floor(1000 + Math.random() * 9000));
    const snap = await getDoc(doc(db, 'publicCards', candidate));
    if (!snap.exists() || snap.data()?.ownerId === userId) {
      return candidate;
    }
  }
  return toSafeId(`${userId.slice(0, 4)}${Math.floor(10 + Math.random() * 89)}`, '6841', 3, 16);
}

/**
 * Publishes all wearer garments to /publicCards/{nfcCode} so anyone scanning or tapping
 * /c/<code> gets the live wearer card from Firestore.
 * If another user already claimed a default sample NFC code (like '6840'), automatically
 * mints a fresh personal NFC code for this user's garment to prevent ownership collision.
 */
export async function publishWearerGarments(
  userId: string,
  profile: FounderProfile
): Promise<FounderProfile> {
  const garments =
    profile.garments && profile.garments.length > 0
      ? profile.garments
      : [
          {
            id: 'garment-default',
            type: 'blazer' as const,
            label: profile.metAt.garmentType || 'Merino Jacket w/ Cuff NFC',
            cuff:
              profile.metAt.sleeveLocation === 'right-cuff'
                ? ('right-cuff' as const)
                : ('left-cuff' as const),
            nfcCode: profile.metAt.nfcUid || '6840',
          },
        ];

  const updatedGarments: GarmentEntry[] = [];

  for (const g of garments.slice(0, 20)) {
    let code = toSafeId(g.nfcCode, '6840', 3, 16);
    const cardPath = `publicCards/${code}`;

    try {
      const existingSnap = await getDoc(doc(db, 'publicCards', code));
      if (existingSnap.exists() && existingSnap.data()?.ownerId !== userId) {
        code = await generateUnclaimedCode(userId);
      }

      const targetRef = doc(db, 'publicCards', code);
      const targetSnap = code === g.nfcCode ? existingSnap : await getDoc(targetRef);

      const basePayload = stripUndefined({
        nfcCode: code,
        ownerId: userId,
        name: clip(profile.name, 120) || 'Tappd Wearer',
        role: clip(profile.role, 120),
        company: clip(profile.company, 120) || 'Independent',
        location: clip(profile.location, 120),
        oneLinerPitch: clip(profile.oneLinerPitch, 280) || undefined,
        bio: clip(profile.bio, 600) || undefined,
        seeking: sanitizeStringArray(profile.seeking, 10, 200),
        offering: sanitizeStringArray(profile.offering, 10, 200),
        email: clip(profile.email, 160) || undefined,
        phone: clip(profile.phone, 40) || undefined,
        calendarUrl: clip(profile.calendarUrl, 240) || undefined,
        garment: clip(g.label, 120) || 'Smart Tailored Jacket',
        cuff: g.cuff === 'right-cuff' ? 'right-cuff' : 'left-cuff',
        isActive: true,
        updatedAt: serverTimestamp(),
      });

      if (targetSnap.exists()) {
        await updateDoc(targetRef, basePayload);
      } else {
        await setDoc(targetRef, {
          ...basePayload,
          createdAt: serverTimestamp(),
        });
      }

      updatedGarments.push({ ...g, nfcCode: code });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, cardPath);
    }
  }

  const activeGarment =
    updatedGarments.find((g) => g.id === profile.activeGarmentId) || updatedGarments[0];

  return {
    ...profile,
    garments: updatedGarments,
    activeGarmentId: activeGarment?.id || profile.activeGarmentId,
    metAt: {
      ...profile.metAt,
      garmentType: activeGarment?.label || profile.metAt.garmentType,
      sleeveLocation: activeGarment?.cuff || profile.metAt.sleeveLocation,
      nfcUid: activeGarment?.nfcCode || profile.metAt.nfcUid,
    },
  };
}

/**
 * Ensures /users/{userId} exists on first sign-in and migrates local guest cards,
 * decks, sort preference, and wearer profile sequentially so parent workspace exists
 * before card subcollection Master Gate checks.
 */
export async function ensureWorkspaceAndMigrateLocal(
  user: User,
  localState: {
    founders: FounderProfile[];
    decks: string[];
    sortOrder: DeckSortOrder;
    myProfile: FounderProfile;
  }
): Promise<FounderProfile> {
  const userId = user.uid;
  const userPath = `users/${userId}`;
  const userRef = doc(db, 'users', userId);

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (!snap.exists()) {
    const preparedProfile = await publishWearerGarments(userId, localState.myProfile);
    const safeSortOrder: DeckSortOrder =
      localState.sortOrder === 'met-date' || localState.sortOrder === 'alpha'
        ? localState.sortOrder
        : 'recent';

    try {
      await setDoc(userRef, {
        ownerId: userId,
        sortOrder: safeSortOrder,
        decks: sanitizeDecksList(localState.decks),
        myProfile: serializeMyProfile(preparedProfile),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }

    await Promise.all(
      localState.founders.map(async (card) => {
        const cardId = getSafeCardId(card);
        const cardPath = `users/${userId}/cards/${cardId}`;
        try {
          await setDoc(doc(db, 'users', userId, 'cards', cardId), {
            ...serializeWalletCardFields({ ...card, id: cardId }, userId, cardId),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, cardPath);
        }
      })
    );

    return preparedProfile;
  }

  const remoteProfile = snap.data()?.myProfile as FounderProfile | undefined;
  if (remoteProfile) {
    return await publishWearerGarments(userId, remoteProfile);
  }
  return await publishWearerGarments(userId, localState.myProfile);
}

export function subscribeUserWorkspace(
  userId: string,
  onData: (data: {
    decks?: string[];
    sortOrder?: DeckSortOrder;
    myProfile?: FounderProfile;
  }) => void
): Unsubscribe {
  const path = `users/${userId}`;
  return onSnapshot(
    doc(db, 'users', userId),
    (snapshot) => {
      if (!snapshot.exists()) return;
      const d = snapshot.data();
      onData({
        decks: Array.isArray(d.decks) ? sanitizeDecksList(d.decks as string[]) : undefined,
        sortOrder:
          d.sortOrder === 'recent' || d.sortOrder === 'met-date' || d.sortOrder === 'alpha'
            ? d.sortOrder
            : undefined,
        myProfile: d.myProfile as FounderProfile | undefined,
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeWalletCards(
  userId: string,
  onData: (cards: FounderProfile[]) => void
): Unsubscribe {
  const path = `users/${userId}/cards`;
  const cardsQuery = query(
    collection(db, 'users', userId, 'cards'),
    where('ownerId', '==', userId)
  );

  return onSnapshot(
    cardsQuery,
    (snapshot) => {
      const list = snapshot.docs.map((d) => {
        const raw = d.data() as FounderProfile & { createdAt?: Timestamp };
        return {
          ...raw,
          id: raw.id || d.id,
        } as FounderProfile;
      });
      // Preserve stable order by receivedAt / createdAt ascending (newest at end/front of wallet stack)
      list.sort((a, b) => {
        const aTime = Date.parse(a.receivedAt || '') || 0;
        const bTime = Date.parse(b.receivedAt || '') || 0;
        return aTime - bTime;
      });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function syncWorkspaceSortOrder(
  userId: string,
  sortOrder: DeckSortOrder
): Promise<void> {
  const path = `users/${userId}`;
  try {
    await updateDoc(doc(db, 'users', userId), {
      sortOrder,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncWorkspaceDecks(userId: string, decks: string[]): Promise<void> {
  const path = `users/${userId}`;
  try {
    await updateDoc(doc(db, 'users', userId), {
      decks: sanitizeDecksList(decks),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncWearerProfile(
  userId: string,
  profile: FounderProfile
): Promise<FounderProfile> {
  const path = `users/${userId}`;
  try {
    const publishedProfile = await publishWearerGarments(userId, profile);
    await updateDoc(doc(db, 'users', userId), {
      myProfile: serializeMyProfile(publishedProfile),
      updatedAt: serverTimestamp(),
    });
    return publishedProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function upsertWalletCard(userId: string, founder: FounderProfile): Promise<void> {
  const cardId = getSafeCardId(founder);
  const path = `users/${userId}/cards/${cardId}`;
  const ref = doc(db, 'users', userId, 'cards', cardId);

  try {
    const existingSnap = await getDoc(ref);
    const payload = serializeWalletCardFields({ ...founder, id: cardId }, userId, cardId);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function patchWalletCardField(
  userId: string,
  cardId: string,
  patch: Partial<Pick<FounderProfile, 'privateNotes' | 'isPinned' | 'deck'>>
): Promise<void> {
  const safeCardId = toSafeId(cardId, cardId, 1, 128);
  const path = `users/${userId}/cards/${safeCardId}`;
  const cleanPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.privateNotes !== undefined) cleanPatch.privateNotes = clip(patch.privateNotes, 2000);
  if (patch.isPinned !== undefined) cleanPatch.isPinned = Boolean(patch.isPinned);
  if (patch.deck !== undefined) cleanPatch.deck = clip(patch.deck, 32) || 'Founders';

  try {
    await updateDoc(doc(db, 'users', userId, 'cards', safeCardId), cleanPatch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteWalletCard(userId: string, cardId: string): Promise<void> {
  const safeCardId = toSafeId(cardId, cardId, 1, 128);
  const path = `users/${userId}/cards/${safeCardId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'cards', safeCardId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function reassignCardsDeckBatch(
  userId: string,
  cardIds: string[],
  targetDeck: string
): Promise<void> {
  if (cardIds.length === 0) return;
  const path = `users/${userId}/cards`;
  try {
    const batch = writeBatch(db);
    const safeDeck = clip(targetDeck, 32) || 'Founders';
    for (const rawId of cardIds) {
      const safeId = toSafeId(rawId, rawId, 1, 128);
      batch.update(doc(db, 'users', userId, 'cards', safeId), {
        deck: safeDeck,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Resolves a public /c/<code> NFC garment credential directly from Firestore for any visitor's phone.
 */
export async function fetchPublicSleeveCard(
  nfcCode: string,
  customEventName?: string
): Promise<FounderProfile | null> {
  const safeCode = toSafeId(nfcCode, '', 3, 16);
  if (!safeCode) return null;

  const path = `publicCards/${safeCode}`;
  try {
    const snap = await getDoc(doc(db, 'publicCards', safeCode));
    if (!snap.exists()) return null;

    const data = snap.data();
    if (!data || data.isActive === false) return null;

    const today = new Date().toISOString().slice(0, 10);
    const name = String(data.name || 'Tappd Wearer');
    const company = String(data.company || 'Independent');
    const initials = name
      .trim()
      .split(/\s+/)
      .map((w: string) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    return {
      id: toSafeId(`nfc-${safeCode}-${name.toLowerCase()}`, `nfc-${safeCode}`, 1, 128),
      name,
      role: String(data.role || 'Founder'),
      company,
      stage: 'Verified Cuff Tap',
      tagline: String(data.oneLinerPitch || ''),
      bio: String(data.bio || `${data.role || 'Founder'} at ${company}.`),
      oneLinerPitch: String(data.oneLinerPitch || 'Connected via Tappd smart garment.'),
      seeking: Array.isArray(data.seeking) ? (data.seeking as string[]) : ['Strategic partners'],
      offering: Array.isArray(data.offering) ? (data.offering as string[]) : ['Direct founder access'],
      tags: ['Tappd', company],
      email: String(data.email || ''),
      phone: data.phone ? String(data.phone) : undefined,
      calendarUrl: data.calendarUrl ? String(data.calendarUrl) : undefined,
      location: String(data.location || 'New York, NY'),
      metAt: {
        date: today,
        event: customEventName?.trim() || 'Sleeve Tap Exchange',
        garmentType: String(data.garment || 'Smart Tailored Jacket'),
        sleeveLocation: data.cuff === 'right-cuff' ? 'right-cuff' : 'left-cuff',
        nfcUid: safeCode,
      },
      receivedAt: new Date().toISOString(),
      isVerifiedSleeve: true,
      avatarInitials: initials || 'NF',
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
    // Gracefully return null when offline / unavailable so local cache / ?p= fallback can resolve
    if (msg.includes('offline') || msg.includes('unavailable') || !navigator.onLine) {
      return null;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

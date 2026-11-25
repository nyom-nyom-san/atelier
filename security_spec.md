# Tappd Security Specification (Phase 0: Payload-First Security TDD)

## 1. Data Invariants

1. **Workspace Ownership (`users/{userId}`)**:
   - Only the authenticated, email-verified user matching `{userId}` (`request.auth.uid == userId`) can read (`get`), create, update, or delete their workspace document.
   - `list` is strictly disabled (`allow list: if false`) to prevent enumeration of users or profile metadata.
   - `ownerId` and `createdAt` are immutable after creation; timestamps must equal `request.time`.

2. **Wallet Cards Master Gate (`users/{userId}/cards/{cardId}`)**:
   - A `WalletCard` cannot exist without an active `users/{userId}` workspace whose `ownerId == request.auth.uid` (verified via `existsAfter` / `getAfter` to support atomic batch seeding).
   - Both `id` and `ownerId` are validated against `{cardId}`, `{userId}`, and `request.auth.uid`, and remain immutable after creation.
   - `allow list` validates `resource.data.ownerId == request.auth.uid` directly without extra `get()` lookups.

3. **Public Sleeve Card Directory (`publicCards/{nfcCode}`)**:
   - Any visitor opening `/c/<code>` may perform a single-document `get` on `publicCards/{nfcCode}` when `isValidId(nfcCode)` and `resource.data.isActive == true`.
   - Anonymous/cross-user `list` scraping is forbidden (`allow list: if isSignedIn() && resource.data.ownerId == request.auth.uid`).
   - Only the verified card owner (`ownerId == request.auth.uid`) may create, update, or deactivate their `/c/<code>` entry, and `nfcCode`, `ownerId`, and `createdAt` cannot be hijacked or altered across owners.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Vector | Target Path | Expected Result |
| :--- | :--- | :--- | :--- |
| 1 | Unauthenticated read of another user's workspace | `GET /users/victimUid` | `PERMISSION_DENIED` |
| 2 | Collection-wide user listing | `LIST /users` | `PERMISSION_DENIED` |
| 3 | Unverified email creating workspace | `CREATE /users/{uid}` (`email_verified: false`) | `PERMISSION_DENIED` |
| 4 | Owner spoofing in card creation | `CREATE /users/uidA/cards/c1` (`ownerId: 'uidB'`) | `PERMISSION_DENIED` |
| 5 | Ghost / shadow field injection on card update | `UPDATE /users/uidA/cards/c1` (`{ isVerifiedAdmin: true }`) | `PERMISSION_DENIED` |
| 6 | Immutable `createdAt` tampering on update | `UPDATE /users/uidA` (`createdAt: oldTime`) | `PERMISSION_DENIED` |
| 7 | Forged future/past `updatedAt` timestamp | `UPDATE /users/uidA/cards/c1` (`updatedAt: 2099-01-01`) | `PERMISSION_DENIED` |
| 8 | 1.5KB ID poisoning on `cardId` | `CREATE /users/uidA/cards/<1500 chars>` | `PERMISSION_DENIED` |
| 9 | Unbounded `decks` array (DoS / Wallet exhaustion) | `UPDATE /users/uidA` (`decks: [25 items]`) | `PERMISSION_DENIED` |
| 10 | Non-string / toxic long note (>2000 chars) | `UPDATE /users/uidA/cards/c1` (`privateNotes: <3000 chars>`) | `PERMISSION_DENIED` |
| 11 | Anonymous directory scrape of `publicCards` | `LIST /publicCards` (signed out or wrong owner) | `PERMISSION_DENIED` |
| 12 | Hijacking someone else's `/c/6840` garment code | `UPDATE /publicCards/6840` (`ownerId` mismatch) | `PERMISSION_DENIED` |

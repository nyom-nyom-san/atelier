# NFC. — Networking Featured Clothing

Digital credential wallet for smart-apparel networking. Washable NFC chips woven into garment cuffs exchange luxury business cards on tap without paper cards.

## Programming an Apparel NFC Chip (`/c/<code>`)

Each garment in the **Me** wardrobe has its own 4-digit NFC code (e.g., `6840`, `4192`, `7731`) and cuff tag (`left-cuff` or `right-cuff`).

1. Open **Me** from the floating radial menu and select the garment you want to flash.
2. Tap **Copy `/c/<code>`** to copy the encoded URL (`https://<your-domain>/c/<code>?p=<payload>`).
3. In **NFC Tools** (iOS or Android):
   - Choose **Write** → **Add a record** → **URL / URI**.
   - Paste the copied `/c/<code>` URL and tap **Write** while holding your phone against the garment cuff.
4. When another founder taps your sleeve:
   - **Android (Chrome)**: Web NFC (`NDEFReader`) reads the NDEF URL record directly inside the **Tap** flow.
   - **iOS / Desktop**: Opening the NDEF URL routes directly to `/c/<code>`, adds the card to the front of their deck (deduplicated by NFC code), and saves it locally.

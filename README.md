# Khatm PDF

*Sign it. Stamp it. Done.*

Use Node 24 for the built-in SQLite test driver. Install with `npm ci`.
On Node 24 behind an HTTPS proxy, set `NODE_USE_ENV_PROXY=1` so Skia can download native binaries from GitHub.

## Development

Install an Expo development client using `npm run ios` (macOS), `npm run android` (Android SDK), or `eas build --profile development --platform ios` with a linked EAS account. Run `npm start` to serve the client and generate Expo Router types. Expo Go lacks the native PDF viewer.

Run `npm run typecheck && npm run lint && npm test`. The route tests use the Expo Router test renderer. The database tests run the SQL on Node SQLite. File picker and filesystem calls are mocked in tests.

## Device checks

Launch offline. Import a PDF in Folder, tap its bookmark and open it from Quick Edit. Restart and check that the pin and PDF persist. Unpin it and confirm it remains in Folder. An import from Quick Edit pins automatically. Try cancelling the picker and opening Settings from each tab.

## PDF editing

With Pro, open a file from Edit or choose Full editor in Quick Edit. Tap **+ Text**, then double-tap the block or choose **Edit** to type. Drag the block to move it and use the lower-right handle to resize. Cycle zoom with the magnification button and drag the page background to pan.

**Cover is cosmetic.** It samples nearby pixels and draws an opaque rectangle. The original content remains extractable. Never rely on it to redact sensitive information.

Save flattens pending blocks into the local PDF. Undo works before saving. Save & Share opens the system share sheet. A SHARE entry records the share sheet handoff. The operating system does not confirm delivery.

## Release and integrations

Khatm PDF uses bundle and package ID `com.vellumpdf.app`. Rebuild the development client after native changes. The local Expo module in `modules/vellum-pdf` uses iOS PDFKit and Android PdfRenderer/PDFBox for offline conversion and text extraction. For scans, run OCR in PDF tools before exporting text. Basic HTML formatting and Markdown headings and bold are supported. Multiple files share together as a ZIP.

Copy the names from `.env.example` into the EAS build environment. These client-visible values must contain only public SDK keys and the HTTPS review endpoint. Never place a provider secret in EXPO_PUBLIC variables.

- `EXPO_PUBLIC_REVENUECAT_IOS_KEY` and `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` configure the store SDK. The default offering must include vellum_pro_monthly, vellum_pro_annual and vellum_pro_lifetime with the pro entitlement. Without a key the development client offers local plan toggles. Legacy team login uses local, salted password verifiers with ten seats per domain on this device. It provides no cross-device identity or ownership checks.
- `EXPO_PUBLIC_AI_REVIEW_URL` accepts HTTPS POST with a JSON text field. Return arrays of strings in summary, keyFacts, redFlags and suggestedEdits. Review requires explicit AI mode and a button press. The 30-review limit is device-local. Enforce authorization and quotas at the service for production.
- Link the EAS project, configure signing and store records, verify encryption export compliance, then run `eas build --platform ios --profile production --auto-submit`. For Play internal use the production AAB and internal submission track in `eas.json`.

## Vault checks

Use disposable fixtures. Check PIN and biometric unlock, background locking and restoration. Verify no plaintext library copy remains after a move. Vault protects the in-app file only. Source files outside Khatm PDF, existing shares, titles and audit entries are separate. A digest or authentication failure blocks restoration of the affected file. Five incorrect PINs trigger erasure only when explicitly armed with Pro. Keys do not transfer between devices. Keep backups outside Vault.


## Plans

Free covers Folder, a signature or typed name, one stamp, conversion, scanning, merge and split. A local counter shows a dismissible Pro promotion at each ten new library records, including saved copies. There is no document cap. Pro includes full editing, QR placement, AI, batch work, password protection, compression and Vault. Previously protected files can still be recovered after expiry. Store offerings determine actual prices.

## Business workflows

- Scan from Quick Edit or Folder. The system scanner offers edge correction and filters. Android may need to download the Google Play scanner on first use. Use Manual camera or Photos if unavailable. Saved scans are pinned.
- Tools → Read text uses Apple Vision or bundled Latin-script ML Kit. Check results before use. Folder searches the local index, which is cleared on edits. Use Searchable PDF separately to embed a Latin text layer.
- Tools → Autofill previews standard empty English-named text fields and unchecked boxes. Boxes require explicit selection. Select the matches to fill in a copy. Use Autofill in the editor for placement on flat pages.
- Compare compression presets before saving. Original rewrites PDF objects. The three image presets flatten pages. Merge, split, reorder and rotate in Organize. Always keep original signed files.
- Permanent redaction creates a fresh image-only copy from masked pixels. Check the output before sharing. The source, earlier backups and other copies still contain the original information.
- Prepare a signature request from Tools. Confirm sending after using Mail or sharing, attach the returned file, review it and confirm completion in Settings. Attachment tracking is local. It provides no proof of delivery or identity.
- Settings → Encrypted backup exports a manual Folder snapshot including pins via the OS share sheet. Restore on another device by selecting the .khatm file with the same passphrase. Vault, ink assets, credentials, OCR, requests and history are excluded. Files use PBKDF2-HMAC-SHA256 with 310,000 iterations, a fresh 32-byte salt and AES-256-GCM per entry. A lost passphrase cannot be reset. Restore adds copies.

## Release kit

[Store copy, billing setup and privacy worksheet](launch/RELEASE.md) · [Signing service](signing/README.md) · [Security review](launch/SECURITY.md)

Automatic OCR uses the platform reader. Arabic, Hindi and Spanish use an embedded offline Tesseract reader. Metro prepares binary assets from the locked packages at startup. No language download is required for these modes. Model recognition quality varies by scan.

The production source retains the original bundle identifiers. Configure the signing origin only for a trusted workspace. Without an endpoint users can still prepare manual email requests. The app never ships the signing access credential.

## Landing page

Serve `launch/site/` as a static website. All fonts and graphics are local. The signing demo uses a practice document, stores artwork in memory and makes no submission. Run `python3 scripts/site-package.py` to create a standalone HTML demo and deployment ZIP under `dist/`. The private beta link explains availability until public store URLs exist.

## One-Tap and Document desk

In Edit, save a signature or design a circular stamp. In the editor choose One-Tap, select marks and prepare a profile. Automatic placement uses detected labels and falls back to a footer position. Verify each page before saving. Choosing a profile also loads its saved Autofill details. Forgetting the active Autofill values leaves separately saved profiles intact. Delete those profiles in One-Tap to clear them. A compact share creates a flattened image copy, which loses searchability and interactive fields.

The editor saves pending changes in local SQLite against the current file version. Drafts, collections and reminder dates are local to this installation. A reminder uses a generic message without the document name. Moving a file into Vault removes its ordinary Folder entry and draft. Save any changes you want to keep first.

In PDF tools open Document desk to extract key lines, find invoice amounts, compare OCR text by page, watermark a copy or export a searchable PDF. Text comparison can miss image and layout changes. The invisible search layer uses Helvetica and covers supported Latin characters only. Check OCR and suggested sensitive lines manually.

For secure export, choose an opening password or use a private PKCS#12 signing certificate. The worker processes PDFs under 25 MB locally in an isolated WebView. Certificate signing requires Web Crypto. Verify the certificate chain and output with the intended recipient. Signing does not establish issuer trust by itself.

Home screen widgets and launcher shortcuts open tools. iOS also supports a Lock Screen scanner widget, Spotlight and a Siri scan shortcut. Android includes a Quick Settings tile. Voice commands require offline English speech recognition and microphone permission. Files and system share sheets support installed storage providers. The interface uses system appearance at launch. The welcome screen and Settings offer device language, English, Arabic, Hindi and Spanish. Unsupported locales fall back to English. Changing between right-to-left and left-to-right layouts may require restarting the app. These translations cover the app interface. Voice commands and text rendering in PDF files have separate language limits.

## Optional office service

See [team and AI configuration](signing/OFFICE.md). No account or network is required to edit a local PDF.

## Website verification

Run `npm run test:site` with Node 24, Python 3 and Chromium. Set `CHROME_BIN` if Chromium is outside /usr/bin/chromium. This rebuilds the browser PDF library and four static guides, packages the standalone page and site ZIP, and checks five viewport widths. The test reads both exported PDF images to confirm the signature and stamp are visible. The website uses a synthetic sample with illustrative before and after values.

For a public release set `APP_STORE_URL` and/or `PLAY_STORE_URL` to verified store listings before running `python3 scripts/site-package.py`. Deploy the resulting ZIP contents. Store links and QR codes are omitted until supplied. The beta page contains proposed US prices. Confirm those against live products before publication.

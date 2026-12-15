# Khatm PDF

*Sign it. Stamp it. Done.*

Use Node 24 for the built-in SQLite test driver. Install with `npm ci`.
On Node 24 behind an HTTPS proxy, set `NODE_USE_ENV_PROXY=1` so Skia can download native binaries from GitHub.

## Development

Install an Expo development client using `npm run ios` (macOS), `npm run android` (Android SDK), or `eas build --profile development --platform ios` with a linked EAS account. Run `npm start` to serve the client and generate Expo Router types. Expo Go lacks the native PDF viewer.

Run `npm run typecheck && npm run lint && npm test`. The route tests use the Expo Router test renderer. The database tests run the SQL on Node SQLite. File picker and filesystem calls are mocked in tests.

## Device checks

Launch offline. Import a PDF in Folder, tap its bookmark and open it from Quick View. Restart and check that the pin and PDF persist. Unpin it and confirm it remains in Folder. An import from Quick View pins automatically. Try cancelling the picker and opening Settings from each tab.

## PDF editing

Open a file from Folder or Quick View. Tap **+ Text**, then double-tap the block or choose **Edit** to type. Drag the block to move it and use the lower-right handle to resize. Cycle zoom with the magnification button and drag the page background to pan.

**Cover is cosmetic.** It samples nearby pixels and draws an opaque rectangle. The original content remains extractable. Never rely on it to redact sensitive information.

Save flattens pending blocks into the local PDF. Undo works before saving. Save & Share opens the system share sheet. A SHARE entry records the share sheet handoff. The operating system does not confirm delivery.

## Release and integrations

Khatm PDF uses bundle and package ID `com.vellumpdf.app`. Rebuild the development client after native changes. The local Expo module in `modules/vellum-pdf` uses iOS PDFKit and Android PdfRenderer/PDFBox for offline conversion and text extraction. For scans, run OCR in PDF tools before exporting text. Basic HTML formatting and Markdown headings and bold are supported. Multiple files share together as a ZIP.

Copy the names from `.env.example` into the EAS build environment. These client-visible values must contain only public SDK keys and the HTTPS review endpoint. Never place a provider secret in EXPO_PUBLIC variables.

- `EXPO_PUBLIC_REVENUECAT_IOS_KEY` and `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` configure the store SDK. The default offering must include vellum_pro_monthly, vellum_pro_annual, vellum_pro_lifetime and vellum_team_annual_10 with pro or team entitlements. Without a key the development client offers local plan toggles. Team login uses local, salted password verifiers with ten seats per domain on this device. It provides no cross-device identity or ownership checks.
- `EXPO_PUBLIC_AI_REVIEW_URL` accepts HTTPS POST with a JSON text field. Return arrays of strings in summary, keyFacts, redFlags and suggestedEdits. Review requires explicit AI mode and a button press. The 30-review limit is device-local. Enforce authorization and quotas at the service for production.
- Link the EAS project, configure signing and store records, verify encryption export compliance, then run `eas build --platform ios --profile production --auto-submit`. For Play internal use the production AAB and internal submission track in `eas.json`.

## Vault checks

Use disposable fixtures. Check PIN and biometric unlock, background locking and restoration. Verify no plaintext library copy remains after a move. Vault protects the in-app file only. Source files outside Khatm PDF, existing shares, titles and audit entries are separate. A digest or authentication failure blocks restoration of the affected file. Five incorrect PINs trigger erasure only when explicitly armed with Pro. Keys do not transfer between devices. Keep backups outside Vault.


## Business workflows

- Scan from Quick View or Folder. The system scanner offers edge correction and filters. Android may need to download the Google Play scanner on first use. Use Manual camera or Photos if unavailable. Saved scans are pinned.
- Tools → Read text uses Apple Vision or bundled Latin-script ML Kit. Check results before use. Folder searches the local index, which is cleared on edits. OCR does not embed a text layer in exported PDFs.
- Tools → Autofill previews standard empty English-named text fields. Select the matches to fill in a copy. Use Autofill in the editor for placement on flat pages.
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

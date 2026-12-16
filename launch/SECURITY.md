# Beta security and performance review

Scope covers source review, an npm production dependency audit, local automated tests and simulator build tooling. Physical device behavior, provider dashboards, release signatures and server deployment remain separate checks.

## Changes

- A Vault integrity failure now blocks the affected restore and preserves the rest of the Vault. PIN failures introduce a secure-storage cooldown starting at 30 seconds after five failures and capped at one hour. The destructive five-failure setting remains opt-in. AES-256-GCM and a device-bound master key protect Vault content.
- SQLite secure deletion is enabled. Changing a PDF clears its OCR index. The app removes owned temporary page renders after processing and sweeps named export, backup and render cache files older than one hour at startup. Deletion does not guarantee forensic erasure of flash storage, WAL files, OS snapshots or third-party copies.
- Redaction builds a separate PDF using masked page pixels. Invalid or out-of-bounds boxes abort export. Each PNG is embedded immediately to release decoded channels before the next page. Check the saved copy visually. Original documents and previous shares remain untouched. The Cover tool is cosmetic.
- Encrypted archive restore authenticates every entry before persisting the first file. Decrypted buffers are cleared after use. The passphrase is never saved. The current format still needs enough memory for one complete file. A write failure may leave earlier files restored.
- The optional link service uses independent sender and recipient credentials, encrypted envelope storage, per-request hashes, one-time acceptance and expiry. The client compares the source digest with the sent document and verifies the returned digest. A compromised service could still fabricate records. See the signing deployment notes for trust boundaries.
- The Small, Balanced and Fine presets render JPEG directly at 1250, 1800 and 2400 pixels along the long edge. Compared with a 3000-pixel intermediate raster at the same aspect ratio these use about 83%, 64% and 36% fewer pixels respectively. These are geometric estimates. No device latency or peak process memory measurements are implied.

## Outstanding dependency risks

The lockfile audit with `npm audit --omit=dev` reported 44 affected package entries including propagated dependencies, 6 high and 38 moderate. No critical entries were reported. Advisory counts can change. Direct advisory sources include decode-uri-component, Zod, css-what, glob, uuid and minimatch. Zod is pulled in through the Expo CLI. Keep build inputs trusted. The inbound route handler rejects malformed escapes, encoded percent signs, control characters and oversized paths before routing. This reduces exposure without resolving the underlying router dependency. Avoid untrusted SVG and build inputs. Re-audit before distribution and validate an SDK upgrade in a separate release. Forced npm fixes change Expo or router major versions or provide incompatible module formats.

## Remaining checks

Test real sandbox purchases and restores, trusted signing service deployment, expiry and mail provider retention. Verify that store signing identities match any previously distributed applications. Do not uninstall a build containing important Vault material to resolve a signature mismatch. Preserve accessible copies first. Review encryption compliance and privacy declarations with the actual operator.

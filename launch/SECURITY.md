# Beta security and performance review

Scope covers source review, an npm production dependency audit, local automated tests and simulator build tooling. Physical device behavior, provider dashboards, release signatures and server deployment remain separate checks.

## Changes

- A Vault integrity failure now blocks the affected restore and preserves the rest of the Vault. PIN failures introduce a secure-storage cooldown starting at 30 seconds after five failures and capped at one hour. The destructive five-failure setting remains opt-in. AES-256-GCM and a device-bound master key protect Vault content.
- SQLite secure deletion is enabled. Changing a PDF clears its OCR index. The app removes owned temporary page renders after processing and sweeps named export, backup and render cache files older than one hour at startup. Deletion does not guarantee forensic erasure of flash storage, WAL files, OS snapshots or third-party copies.
- Redaction builds a separate PDF using masked page pixels. Invalid or out-of-bounds boxes abort export. Each PNG is embedded immediately to release decoded channels before the next page. Check the saved copy visually. Original documents and previous shares remain untouched. The Cover tool is cosmetic.
- Encrypted archive restore authenticates every entry before persisting the first file. Decrypted buffers are cleared after use. The passphrase is never saved. The current format still needs enough memory for one complete file. A write failure may leave earlier files restored.
- The optional link service uses independent sender and recipient credentials, encrypted envelope storage, per-request hashes, one-time acceptance and expiry. The client compares the source digest with the sent document and verifies the returned digest. A compromised service could still fabricate records. See the signing deployment notes for trust boundaries.
- The Small, Balanced and Fine presets render JPEG directly at 1250, 1800 and 2400 pixels along the long edge. Compared with a 3000-pixel intermediate raster at the same aspect ratio these use about 83%, 64% and 36% fewer pixels respectively. These are geometric estimates. No device latency or peak process memory measurements are implied.

## Audit of revision 1c4cfe9

**Release decision** — Hold public distribution pending dependency triage, native device validation, privacy and credential setup. This is a source and dependency review with local smoke tests. No penetration testing of deployed systems or certification was performed.

| Priority | Finding | Action and evidence |
| --- | --- | --- |
| High, open | Production npm audit reports 109 affected package entries, 5 high and 104 moderate. The full audit reports 111, 5 high and 106 moderate. Neither reports critical advisories. Counts include inherited findings. | Two high advisory sources are decode-uri-component in the query-string and Expo Router chain, and Zod in the Expo CLI. npm reports no automatic fix for those chains. Recheck a compatible Expo update before shipping. Avoid forcing unrelated major versions. |
| Moderate, open | Other advisory sources include css-what, glob, minimatch and uuid. Some are build tooling. | Keep build inputs trusted. Review dependency paths and rerun npm audit --omit=dev and npm audit on each candidate. Reject malformed and oversized URLs at entry. A clean unit test run does not remove these findings. |
| High for public service, open | A shared signing sender credential is workspace-wide. Online review uses manually issued tokens. Neither server verifies mobile billing. | Restrict to separately provisioned private users. Keep optional public endpoints off until individual authorization, revocation, throttling and tenant isolation are in place. |
| Privacy, changed | iOS could expose the Documents directory through file sharing. A PDF extension was accepted as sufficient import authorization. | Disabled UIFileSharingEnabled, retained explicit sharing and required scoped access or the resolved app Inbox for iOS open-in. Verify cloud provider access on devices. |
| Availability, changed | Unbounded PDF intake and oversized online operations can consume memory. | Added a 100 MiB input ceiling on normal import paths and streaming bounds on Android open-in. Added separate service body caps and a 1,000-segment signature limit. Size checks cannot guarantee safe decompression or low-memory operation. |
| Privacy, changed | AI eligibility could change while text or credentials were loading. | Recheck AI and Pro state before sending or external handoff. Regression test revokes access during extraction. A request already delivered cannot be recalled. |
| Service, changed | Recipient headers were not strictly checked and the signing page permitted arbitrary inline scripts. | Require a Bearer credential with the expected token format. Pin the script hash, prevent framing and MIME sniffing, and reject mail redirects. Confirmed signing flow and one-use enforcement with a local browser and mail sink. |

Tracked-file checks for common key formats and credential filenames found no confirmed exposed credentials. A case-insensitive match in generated browser data was not an uppercase access key. This is a pattern check of the working tree, not a full history or secret-provider review. The resolved Expo configuration disables Android automatic backup and broad iOS file sharing. Review final Android storage permissions and app extension entitlements before distribution.

### Test evidence

- TypeScript and lint passed. 18 Jest suites with 100 tests and three Node service tests passed. Coverage includes Vault integrity and opt-in wipe, redaction, editor coordinates, access restrictions, language, themes, reduced motion, OCR workflows, SQLite and signing.
- Chromium signing flow verified PDF download, consent, drawing, signed page count, sender digest and refusal to reuse the link. The test uses local ephemeral SQLite, simulated email and no external provider.
- Website checks passed at widths 320, 390, 768, 1024 and 1440. Both static and standalone demos exported PDFs containing signature and stamp. Self-hosted Fraunces and Plus Jakarta Sans loaded.
- Expo exported both JavaScript bundles. Warnings included missing Apple team configuration and a Metro fallback for a Noble hashes subpath. Native runner job 50085210296 was denied before compilation by GitHub billing. No fresh APK, AAB, IPA, device security or provider integration result is implied.

### UI references

Reviewed [Expo native UI](https://github.com/expo/skills/tree/main/plugins/expo/skills/expo-native-ui), [Expo animation](https://github.com/expo/skills/tree/main/plugins/expo/skills/expo-animation) and [Vercel React Native](https://github.com/vercel-labs/agent-skills/tree/main/skills/react-native-skills) guidance as design references. Chose short native-driven transform feedback for actions and tabs. Reduced motion keeps static contrast and stroke changes. No external skill scripts were installed.

## Remaining checks

Test real sandbox purchases and restores, trusted signing service deployment, expiry and mail provider retention. Verify that store signing identities match any previously distributed applications. Do not uninstall a build containing important Vault material to resolve a signature mismatch. Preserve accessible copies first. Review encryption compliance and privacy declarations with the actual operator.

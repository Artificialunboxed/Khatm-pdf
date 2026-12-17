# Khatm PDF launch checklist

## Arrange first

| Priority | Owner | What to arrange | Acceptance check |
| --- | --- | --- | --- |
| 1 | Publisher | Legal operator, support mailbox, domain, privacy contact and terms. Apple Developer, Google Play Console and Expo EAS organization with MFA, tax and banking agreements. | Both stores accept the existing ID com.vellumpdf.app. Confirm ownership before creating listings. |
| 2 | Build owner | Restore GitHub Actions billing or run equivalent trusted macOS and Android builds. Link EAS, set the Apple Team ID and App Store Connect numeric ID, provision signing for the app and extensions, retain Android upload key and use Play App Signing. | TestFlight and Play internal builds install and update in place. Preserve Vault data. Never use disposable test signing for production. |
| 3 | Web owner | HTTPS static hosting and DNS for the site ZIP, privacy policy, published support page and contact. Include the operator, processors, retention, deletion procedure and jurisdiction. | Test public URLs without authentication. Switch beta links only after actual listings exist. No server database needed for the site. |
| 4 | Billing owner | RevenueCat project with both stores linked and three Pro products. Set EXPO_PUBLIC_REVENUECAT_IOS_KEY and EXPO_PUBLIC_REVENUECAT_ANDROID_KEY in EAS. | Buy, cancel, restore, expire and refund in each sandbox. Verify localized prices and Vault recovery after expiry. |
| 5 | Release owner | Current phone and tablet screenshots, app privacy and Data Safety forms, content ratings, reviewer access, export compliance and processor agreements. | Review listing copy against enabled features and remove unsupported claims. Verify app privacy manifests, permissions and localizations on signed builds. |

## Server and database decision

Core PDF editing, scanning, local OCR, Folder and Vault use device storage and SQLite. No hosted database, object store, login server or GPU is required for these workflows. Start with the static site and store billing. Leave optional service URLs unset until ready. The app can share documents through the system share sheet without a custom mail server.

| Optional feature | Provision | Isolation and operations |
| --- | --- | --- |
| Private signing links | DNS and TLS on a separate origin. Node 24 running signing/server.mjs on loopback 8787. Verified Resend sender with SPF, DKIM and DMARC. Disable link tracking. | One instance per trusted workspace. Separate persistent SQLite file per instance. Sender credential grants workspace access. Do not distribute it to public Pro customers. Seven-day expiry. Limit uploads to 10 MiB and requests to 15 MB. |
| Private AI review | Node 24 running signing/office.mjs on loopback 8788 behind HTTPS. JSON-capable model API, spending limit, data processing agreement and retention controls. | Only expose POST /review at the proxy. Block legacy file and team endpoints. Set EXPO_PUBLIC_AI_MEMBER_ACCESS=1 and issue individual random member tokens. The service meters 30 reviews per member per month. No public self-service issuance exists. |
| Public online Pro | Build per-user authorization, server-verified purchase entitlement, rate limits, token revocation, tenant isolation, deletion and audit procedures before exposing paid services publicly. | Current private endpoints do not verify RevenueCat purchases. Never bundle shared secrets. If accounts become public, add store-compliant account deletion. |

For a small private pilot, a starting estimate is a single 2 vCPU, 4 GB RAM Linux host with encrypted persistent storage, a TLS reverse proxy and isolated service accounts. Load test realistic PDFs before sizing production. SQLite needs a durable local disk and one writer deployment per file. Avoid ephemeral serverless disks. Size storage for both original and signed base64 copies, temporary files and backups. A 10 MiB original plus a similarly sized result can exceed 27 MiB together. Monitor disk space and concurrency.

## Configuration and operations

- Keep SIGN_DB, SIGN_ORIGIN, SIGN_ACCESS, SIGN_KEY, SIGN_FROM and RESEND_API_KEY on the signing host. Set EXPO_PUBLIC_SIGNING_URL to the bare HTTPS origin only. Include the repository font files when deploying the signing service.
- Keep TEAM_DB, TEAM_KEY, TEAM_MEMBERS, AI_URL, AI_MODEL and AI_SECRET on the private review host. Set EXPO_PUBLIC_AI_REVIEW_URL to its HTTPS /review URL. Leave EXPO_PUBLIC_TEAM_URL unset. The legacy variable names do not introduce a Team plan.
- Use separate random 32-byte keys in a secret manager, restrict file permissions and back up keys separately. Rotate access tokens on staff changes. Re-encrypt existing data before replacing encryption keys. Use separate staging secrets.
- Terminate TLS at a trusted proxy, enforce body limits, timeouts and per-client quotas. Disable request bodies, credentials, document names, tokens, document content and AI prompts in logs. Monitor only operational metrics. Alert on errors, disk use, failed email and abnormal AI spend.
- Schedule consistent encrypted SQLite backups, test restoration in isolation and document deletion windows including mail copies, logs and backups. Keep data regions and retention aligned with the published policy.
- Run npm run test:signing against disposable local data. Separately test real HTTPS, inbox delivery, cancellation, expiry, duplicate signing and recovery with a test document. Never use customer contracts in staging.

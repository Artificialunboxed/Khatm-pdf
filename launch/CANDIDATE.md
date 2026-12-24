# Khatm PDF · engineering candidate

Release remains on hold. Baseline e875bf2, native CI source e0422d4, Node 24.22.3, Expo 55. Retain com.vellumpdf.app, existing signing keys, product IDs, legacy purchases and Vault access. The Sites deployment is access-restricted. Keep store submission, rollout and repository visibility changes on hold.

## Evidence and remaining work

| Area | Implemented or exercised here | Still open |
| --- | --- | --- |
| Reliability | Reject incomplete staged writes and stale draft checkpoints. Exercise recovery against SQLite. Reuse identical PNG resources across overlay IDs. | Kill during write, storage exhaustion, large PDFs, memory and upgrade testing on devices. |
| Mobile UX | Translated One-Tap switches, paywall button and radio accessibility, live progress and cancellation in PDF tools. | Screen readers, RTL, keyboard, large type, touch and dark mode on devices. |
| Scan and OCR | Match additional printed labels in Arabic, Spanish and Hindi. Cancellation takes effect between page operations. | Camera tests, OCR accuracy, compressed output quality and cancellation during native work. |
| Editing | Merge guard before reading 21 sources. Existing overlay, conversion and redaction engines retained. | Verify representative fonts, rotated pages, annotations and extraction after redaction independently. |
| Business | One-Tap can reuse stamp bytes across pages. Existing identities and Stamp Studio retained. | Test multiple real-world workflows with synthetic identities. |
| Localization | Existing English, Arabic, Hindi and Spanish packs. | International labels do not ensure complex script rendering. Validate shaping, forms and locale coverage. |
| Billing | Free $0, monthly $4.99, annual $24.99, lifetime $59.99 in US defaults and marketing. Context from gated routes. Actual purchases use store prices. | Store and RevenueCat configuration, renewals, refunds, expiry, restore and legacy access. |
| Marketing | Static ZIP, four guides, local fonts and metadata. | Custom domain, support, legal text, canonical URLs, indexing and download destinations. |
| Web | tools.html combines, extracts, reorders and rotates local pages. Chromium checks a downloaded file. Limits of 20 files, 50 MB total and 500 output pages bound browser work. | No full mobile parity. Use unsigned static PDFs. Review forms, links, actions and metadata separately. No sanitization guarantee. |
| AI and sync | Review access rechecked after response. User-selected encrypted snapshots support additive imports. | Hosted authorization and device round trips. No automatic background sync. |
| Analytics | History counts saves, scans and OCR locally over 30 days. Clearing history changes totals. | Competitor sites returned HTTP 403. Verify current Adobe Acrobat, Smallpdf and iLovePDF merge limits, uploads, offline use and prices against dated first-party evidence before making claims. |
| Release | Generated both native projects in a disposable checkout. Draft English and Arabic store kit. | See HANDOFF.md for native CI. Distribution signing, physical devices, store review and release approvals remain open. |

## Benchmark

One 40-page synthetic PDF, identical one-pixel PNG on each page with unique placement IDs. Node, one warm-up and median of 11 exports per version. Output fell from 15,816 to 8,709 bytes (45% smaller). Median elapsed time fell from 19.64 to 14.82 ms. Timing is indicative on shared CPU. Repeat with large stamp images and measure peak memory, cold start and export latency on both devices. No device speed claim.

## Deployment and maintenance

1. Use Node 24 and npm ci with scripts enabled. Verify the Skia download. Run npm run typecheck, npm run lint, npm test, npm run test:site, npm run test:signing, npm audit and npm audit --omit=dev. Baseline passed 106 Jest tests and three server checks. The baseline had nine high-severity entries including four production entries. Overrides for domutils 4.1.2 and parse5 8.1.1 cleared both audits. Retest these major-version overrides on every SDK upgrade. Avoid forced upgrades. Metro also reported a Noble hashes export fallback.
2. Review launch/site before deployment. The site test regenerates dist/Khatm-PDF-site.zip. Extract only this ZIP to an HTTPS static root or subdirectory in the separate site repository after authorization. Serve HTML, JS, CSS and WOFF2 with correct types. Disable directory listing and request-body capture. Revalidate HTML and unversioned assets together. Test index.html, tools.html, privacy.html, the four guides, keyboard navigation and downloads anonymously. Keep the previous ZIP for atomic rollback. The marketing demo and organizer have separate standalone HTML files.
3. For manual sync, export an encrypted Folder backup to a trusted provider. Select Sync from snapshot on the other device with the same passphrase. Exact title and byte matches are skipped. Changed files become separate copies. Pins on skipped files remain local. No deletion propagation or Vault recovery. Ordinary Restore still imports copies. Keep a separate tested backup before upgrades.
4. Generate art with node scripts/store-art.mjs and validate with python3 scripts/store-package.py. Follow HANDOFF.md for device checks, release records and rollback. Use separate EAS production builds for Android and iOS after identity and billing verification. The revised release:beta builds only. Submission needs separate authorization. Review crashes, ANRs and failed exports daily during rollout, advisories weekly, purchase and backup restore monthly. Keep previous source and signing access. Never downgrade a library destructively.

## Single owner checklist

- Confirm Expo organization, project ID, EAS access and build budget. Provide access through delegated accounts or secret managers only.
- Confirm Apple team, numeric App Store Connect app ID, app groups, extension provisioning, distribution certificate and current build number. Confirm Play Console ownership, upload key backup, App Signing, internal testers, current version code and production eligibility.
- Configure RevenueCat public platform keys through EAS, pro entitlement, current offering and vellum_pro_monthly, vellum_pro_annual, vellum_pro_lifetime. Confirm permanent US prices, regional pricing, contracts, tax and banking.
- Confirm legal operator, domain and hosting, mailbox, terms, privacy and retention, store disclosures, encryption classification, countries, ratings and reviewer access. Decide which optional AI and signing endpoints ship. Require service security and deletion checks before enabling them.
- Supply physical device results and synthetic screenshots. Review each final signed binary, listing and rollout separately. Obtain explicit approval before external submission or publication.

## Final local checks

Typecheck and lint passed. All 118 Jest tests in 21 suites, four server tests and one release configuration test passed. Chromium site and signing smoke checks passed. Store packaging validated 22 entries. Expo exported Android and iOS Hermes bundles. All three delivery ZIPs passed integrity checks. No signed AAB, IPA, native device test or external deployment was produced.

# Khatm PDF | From beta to both stores

## Security review

**Production on hold.** Read [the release security report](SECURITY-REVIEW.md) before using earlier evidence. The archived binaries predate the hardening changes. Sites access is restricted. Do not republish without owner direction.

## Listing artwork

The [English gallery](store/gallery/README.txt) contains four ordered screenshots each for iPhone, iPad and Google Play. Run `python3 scripts/store-package.py` to validate dimensions and package the PNGs with the listing metadata. The artwork uses 1.0.2 test captures. Review it against the signed candidate before submission.

## Current engineering handoff

Start from the latest main checkout. The [native candidate](https://github.com/Artificialunboxed/Khatm-pdf/actions/runs/51558008877) uses commit e0422d4551fdbf6d6dbf3539693ed4f579166dea. Later work adds standalone HTML packaging, server and snapshot tests, release checks and documentation. The mobile source and dependencies match the candidate. Read [CANDIDATE.md](CANDIDATE.md) for scope, performance evidence, deployment and maintenance. No store upload or public store approval.

### Artifacts and checks

- Use [Android test build 46efffa](https://github.com/Artificialunboxed/Khatm-pdf/actions/runs/51560786859) for this candidate. Android 1.0.2 (3), com.vellumpdf.app, arm64-v8a and x86_64, min API 24, target 36. [APK artifact ZIP](https://github.com/Artificialunboxed/Khatm-pdf/actions/runs/51560786859/artifacts/17757488978) expires after seven days. Extract KhatmPDF-android.apk (delivered as KhatmPDF-test.apk). APK SHA-256 is `65e98b436efe361378661e71e485b4ca0aaa4cbab456e7a4636ee0f85fdcc97b`. [Signature check](https://github.com/Artificialunboxed/Khatm-pdf/actions/runs/51563930739) and local apksigner verified v2. Generated test key only. Protect existing installations and data. Do not submit to stores.
- The [first ARM-only build](https://github.com/Artificialunboxed/Khatm-pdf/actions/runs/51560107085) failed to load React Native on x86_64. The replacement checks both native libraries and passed Android API 35 emulator installation, screen navigation, continuous ink, scan shortcuts and Arabic relaunch. [13 test captures](https://github.com/Artificialunboxed/Khatm-pdf/actions/runs/51560786859/artifacts/17758702783) are synthetic verification evidence. Physical-device coverage is pending.
- [iOS Simulator build](https://github.com/Artificialunboxed/Khatm-pdf/actions/runs/51558008877/artifacts/17758232118) compiled with distribution signing disabled. Inner KhatmPDF-ios.zip SHA-256 is `4df12c90e3c0440fd8ea99f6e8e3e356ca407e3da428cdb73b1af6ea81834ae1`. Verified archive integrity and iPhoneSimulator identifier com.vellumpdf.app 1.0.2. The initial screenshot job timed out during simulator launch. The [macOS 26 retry](https://github.com/Artificialunboxed/Khatm-pdf/actions/runs/51567094570) installed and launched on simulated iPhone 17 Pro Max and iPad Pro 13-inch. All ten screenshots were captured. CI remains red because Apple Vision missed the visible Scan document button on iPad home. Verified that image visually and all ten routes independently with Pillow and Tesseract using python3 scripts/check-captures.py DIRECTORY on the extracted [captures](https://github.com/Artificialunboxed/Khatm-pdf/actions/runs/51567094570/artifacts/17761277515). This does not verify a physical device or signed IPA.
- Node 24.22.3, typecheck, lint, 118 Jest tests, four server tests, one release configuration test, site and signing smoke passed. Both Expo exports passed. npm audit and npm audit --omit=dev each reported zero after updating domutils and parse5 overrides. Repeat on every lockfile change.
- Authenticated local AI review tested with a simulated provider. The private service needs deployed credentials and a live provider test. Encrypted manual sync round-tripped two synthetic PDF versions twice without duplicates. No automatic background sync. Verify external drive access and low-storage recovery on hardware.
- The [marketing site](https://khatm-pdf.stillpopcorn2048.chatgpt.site/) and [organizer](https://khatm-pdf.stillpopcorn2048.chatgpt.site/tools.html) share a Sites deployment. Public access was subsequently removed. Anonymous HTTP verification from Cloud was blocked by the network proxy. Keep the beta labels until store URLs are verified. To deliver offline, run npm run test:site and provide dist/Khatm-PDF.html and dist/Khatm-Organizer.html. The separate GitHub Pages migration described below has not occurred. The original GitHub repository was public at this check.

### Owner and release dependencies

Run npm run release:check where build variables are supplied. This checks local configuration without printing secrets. The current checkout lacks the Expo project ID, Apple team ID, numeric App Store Connect ID and both RevenueCat platform SDK keys. GitHub secret and variable inventories were denied to the integration. No conclusion about remote values can be drawn. Use delegated account access, never chat or Git, for signing credentials, RevenueCat, store testing and optional provider credentials. Confirm the US offer in each console ($0 Free, $4.99 monthly, $24.99 annual, $59.99 lifetime). SDK tests used fixtures. No real purchase was attempted. Complete the owner checklist in CANDIDATE.md, verify physical Android and iOS devices and obtain approval before store submission or publication.

## Historical handoff and remaining release procedures
Use the current checkout and preserve owner changes.

> Read AGENTS.md, CLAUDE.md and launch/HANDOFF.md. Verify the current checkout and rerun baseline checks. Work through each open gate for Google Play and the Apple App Store. Fix reproducible issues with regression tests. Continue independent work when credentials are missing. Track evidence for each platform separately, ask for missing account decisions in one list and stop before public rollout for my approval. Never request secrets in chat.

## Earlier baseline
- Source 2ec5bdb66305afa13d08066832e4c420fbddf338 on main. Version 1.0.2, Android code 3. Both identifiers are com.vellumpdf.app. The Vellum naming inside IDs is intentional for continuity.
- At this commit typecheck, lint, 106 Jest and 3 server tests passed. npm audit reported zero at the time. Repeat on current dependencies. [Android build](https://github.com/Artificialunboxed/Khatm-pdf/actions/runs/50242512452) and [emulator tour](https://github.com/Artificialunboxed/Khatm-pdf/actions/runs/50245661929) passed, including onboarding, continuous ink and Arabic relaunch. Artifacts expire.
- Earlier [iOS simulator run](https://github.com/Artificialunboxed/Khatm-pdf/actions/runs/50236688093) predates 1.0.2. Rebuild iOS from the release commit. No production signing, submission, approval or live purchase evidence in this handoff. Owner handles physical devices. Obtain results.
- The local ARM64 APK used a debug certificate. CI uses a different generated key. Never distribute either as production. Back up and verify recovery before any uninstall. Debug to store upgrades may require migration. Never promise Vault recovery from ordinary Folder backups.

## 1. Resolve ownership and exposure
At the earlier handoff the app and server repo was public with Pages off. GitHub integration denied repo creation. Recheck live state. Owner chose this order.
1. Publish only launch/site/ in a fresh public Artificialunboxed/Khatm-PDF-site repo without inherited history. Verify the intended domain, HTTPS, CSS, JS, fonts, contact and privacy links anonymously. Check relative paths on Pages.
2. Once live, make the original repo private. Verify visibility as owner and anonymous visitor and retest site. Check collaborator access, Actions billing and build integrations. Review history and published artifacts for secrets and rotate exposed credentials. Prior copies can persist.
3. Use Play internal testing and TestFlight for reliable tester access. Avoid chat workspace links. Keep credentials and private reviewer notes outside Git.

Collect Expo project owner and ID, Apple team and App Store Connect numeric app ID, Play Console app ownership and testing eligibility, RevenueCat project and product approvals, legal entity, support mailbox, domain and enabled hosted features. Use delegated access and EAS credentials. Check contracts, banking and tax status with owner. Never copy private keys to EXPO_PUBLIC variables.

## 2. Freeze scope and prove the production configuration
Read launch/INFRASTRUCTURE.md, launch/SECURITY.md, signing/README.md and signing/OFFICE.md. Decide which remote features ship. Check .env.example against actual code. For enabled services verify authenticated access, TLS, limits, deletion, retention, backups, restore and provider contracts. For disabled features hide unavailable controls and remove corresponding claims. No generic database requirement for local SQLite. Test offline startup with endpoints unreachable.

In RevenueCat connect both store apps, current offering and pro entitlement. Confirm vellum_pro_monthly, vellum_pro_annual and vellum_pro_lifetime against src/engines/purchases.ts and both consoles. Use recurring subscriptions and a non-consumable lifetime purchase. Confirm actual localized prices, renewal, cancellation, expiry, refund, restore and reinstall. Configure EXPO_PUBLIC_REVENUECAT_IOS_KEY and EXPO_PUBLIC_REVENUECAT_ANDROID_KEY in EAS production. Never ship dev unlocks. Verify paywall terms and privacy links.

## 3. Build and test
- Check eas whoami and eas project:info. Link the correct existing project if missing. Verify Apple team, extension IDs, provisioning, app groups, push and file permissions as applicable. Check eas credentials for each platform. Back up the Android upload key securely and confirm Play App Signing. Check remote build numbers against both stores before building. eas.json uses remote versioning and autoIncrement.
- Repeat CLAUDE.md checks. On trusted main run native.yml with emulator=true and platform=both, then android-smoke.yml with the successful native run ID. Inspect annotations for skipped stroke verification. Require fresh iPhone and iPad evidence. Check native warnings and OS requirements against current store rules.
- Build separately with eas build --platform android --profile production and eas build --platform ios --profile production. Save commit, build IDs, binary hashes, signing identities and versions privately. The revised release:beta runs release:check before building and leaves submission separate.
- On actual Android and iOS devices check clean install and upgrade, Skip and guided signature to stamp, keyboard visibility in both themes, seam-free strokes, corner resizing, rotated multipage PDF export, import and share, camera denial, OCR accuracy, autofill, compression quality, 20-file batch cancellation, low storage and restart. Test Arabic and English, large text and small screens. Verify encrypted Vault lock, wrong PIN and recovery using disposable data. Test extraction after permanent redaction. Record timings, memory and crashes with representative large PDFs.

## 4. Prepare both listings
Read launch/RELEASE.md and launch/store/REVIEW.md. Review launch/store/en.json and ar.json against actual features. Regenerate art with node scripts/store-art.mjs and validate with python3 scripts/store-package.py. Output dist/Khatm-PDF-store-kit.zip is draft material. Capture fresh native phone and tablet screenshots with synthetic documents. Verify current size requirements, Arabic copy, icons, feature graphic, support, marketing, privacy and terms URLs.

Map actual SDK and server data flows to Apple App Privacy and Play Data safety. Check permissions, retention, tracking, deletion requirements if accounts exist, age ratings, rights and reviewer access. Have the owner validate legal answers, including encryption export compliance for Vault. Do not claim no data collection without evidence.

### Google Play
Verify package and target API, native library page-size compatibility, signing and versionCode. Complete App content, category, countries, pricing, subscriptions and products. Upload first AAB manually when required. Otherwise configure EAS service account and use eas submit --platform android --profile production --id BUILD_ID. Current profile releases to internal testers. Verify opt-in link, pre-launch report, billing license testers and any required closed testing period. Request production access if required. Prepare staged production rollout for approval.

### Apple App Store
Verify bundle, extension entitlements, deployment SDK, privacy manifests and distribution certificate. Set ascAppId in submit.production.ios and configure App Store Connect credentials securely. Run eas submit --platform ios --profile production --id BUILD_ID. Wait for processing, answer export questions with owner, assign TestFlight groups and complete beta review if needed. Verify sandbox purchases. Create the version, select processed build, attach first purchases for review as applicable, fill reviewer instructions and select manual release. TestFlight upload alone does not submit the app for review.

## 5. Release and maintain
Get explicit owner signoff on each final listing and rollout. After approval verify real store URLs in intended regions. Use APP_STORE_URL and PLAY_STORE_URL with node scripts/store-links.mjs, inspect output, rerun site checks and deploy the updated public site separately. Verify QR codes and downloads.

During rollout check crashes, ANRs, startup, export failures, lost entitlements and support daily. Halt Android rollout or pause Apple phased release on regressions. Ship a corrected higher build for installed users. Never roll back SQLite destructively. Preserve the last good source tag, signing access and migration fixtures. Review dependencies and security alerts weekly, test restore and purchases monthly, and review OS, policy, certificate and SDK deadlines before every release.

For every candidate keep this record in private release tracking. Copy it separately for each store.

| Field | Evidence |
|---|---|
| Commit, version, build, date and owner | Pending |
| CI, audit, native and physical results | Pending |
| Signing identity, EAS build and tester link | Pending |
| Purchase, privacy, recovery and policy checks | Pending |
| Listing, review ID, decision and blockers | Pending |
| Owner approval, rollout, live URL and rollback contact | Pending |

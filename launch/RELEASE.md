# Khatm PDF beta release

## Store copy

**Name** — Khatm PDF

**Subtitle** — Sign it. Stamp it. Done.

**Google Play short description** — Scan, fill, sign and stamp business PDFs offline. Share a finished copy.

**Description**

Turn a paper invoice into a signed PDF. Scan pages, fill in recurring details and place your signature or company stamp. Start without creating an account.

- Search recognized text in Folder. Choose Arabic, Hindi or Spanish for printed pages.
- Rearrange, rotate, split or combine pages. Compare file sizes before saving a compressed copy.
- Create a permanently redacted copy of sensitive paperwork. Review it before sending. Visual covers in the editor leave the underlying text intact.
- Protect a PDF in Vault. Export encrypted backups of ordinary Folder documents through your preferred storage provider.

Free includes one saved signature, one stamp, conversion, merging, splitting and Folder. A dismissible Pro promotion appears every ten library additions. Pro includes full editing, QR codes, AI, compression, password protection, batch signing and Vault. Subscriptions renew automatically until cancelled through your store. Lifetime is a one-time purchase. Availability and local prices appear in the app.

**Keywords** — document,scan,signature,stamp,invoice,contract,OCR,autofill,compress,redact,merge,split

## Submission checklist

1. Use the existing application ID `com.vellumpdf.app` on both platforms. Link the correct Expo project with `eas init` in an authenticated account. Provision distribution signing and upload keys through `eas credentials`. Never commit credentials.
2. Create or verify both store listings. Configure the Apple numeric app ID in the iOS submit profile and an App Store Connect key in EAS. Supply Google Play service credentials through EAS. Google may require a first manual AAB upload. Configure the internal testers and TestFlight groups. TestFlight processing and tester assignment are separate from upload.
3. Publish the contents of `launch/site/` on the approved HTTPS domain. Provide the privacy URL, a monitored support contact, the legal operator identity and applicable data rights in the published policy. Verify legal and encryption export declarations. The current app declares non-exempt encryption.
4. Configure public SDK keys in the EAS production environment. Set optional service URLs only for provisioned endpoints. Complete store sandbox purchase, restoration, expiry and billing checks. The SDK reads actual prices from the store. Permanent US prices are monthly $4.99, annual $24.99 and lifetime $59.99.
5. Run `npm ci`, `npm run typecheck && npm run lint && npm test`. Use the EAS CLI and `npm run release:beta` after credentials, app IDs and agreements are configured. The production build creates an Android App Bundle for Play internal and an iOS build for App Store Connect. This script runs local configuration checks and builds only. Submit each verified artifact separately after approval. Generated test APK keys are disposable. Preserve device files before switching builds.
6. Review the iPhone and iPad captures from the native workflow before submission. Check that the actual screens, language and dimensions match each listing. The feature banner is 1024 × 500 and the social card is 1200 × 630. Keep drafts and technical notes outside the public site.

## RevenueCat

Use the same project across platforms. Create the iOS and Android apps, connect store credentials in RevenueCat and assign public SDK keys via `.env.example`. Create the current offering and map the store IDs below. The client accepts Android base-plan suffixes. Never ship a private RevenueCat API key. RevenueCat requires external dashboard provisioning and store-side approvals.

| Store ID | Type | Entitlement |
| --- | --- | --- |
| vellum_pro_monthly | Auto-renewing monthly | pro |
| vellum_pro_annual | Auto-renewing yearly | pro |
| vellum_pro_lifetime | Non-consumable | pro |

Existing legacy team entitlements retain Pro. Workspace accounts are device-local. A shared cloud identity service is outside this configuration. Restore Purchases is available under Settings → Plans & purchases.

## Store privacy worksheet

| Flow | Data and destination | Retention or control |
| --- | --- | --- |
| Local tools | Documents, signatures, OCR, profile, history, PIN verifier | Device storage. Vault contents encrypted. Local deletion does not recall exports |
| Optional signing links | PDF, recipient and signature to configured operator. Address and bearer URL to Resend | Seven-day envelope lifetime. Pending requests can be revoked. Verify provider log retention separately |
| Store purchases | Store transaction history, SDK identifiers and entitlement information to RevenueCat | Confirm partner disclosures and deletion policies before submission |
| Optional AI | Up to 25,000 extracted characters to configured review service on explicit request | Disclose actual service and its retention if enabled |
| Manual sharing | User-selected files to a chosen app or cloud provider | Controlled by recipient or provider |

Do not select a blanket no-data declaration without validating the actual build and SDK configurations. Verify Apple privacy labels and Google Data Safety answers for each enabled integration.

## Packaging the listing handoff

Run `node scripts/store-art.mjs` with Chromium to regenerate the branded feature graphic and social card from the website. Then run `python3 scripts/store-package.py` with ImageMagick installed. This checks the local IDs, production distribution profile, asset dimensions and English and Arabic field lengths before building `dist/Khatm-PDF-store-kit.zip`. Follow `launch/store/REVIEW.md` and `launch/INFRASTRUCTURE.md` for remaining release gates. The kit contains draft text and graphics. Fresh full-size native screenshots, approved policy links, credentials and store binaries remain separate.

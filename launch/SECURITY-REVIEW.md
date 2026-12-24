# Khatm PDF security review

**Release decision — hold.** This review covers the work branch starting at 6b01381 and the local hardening changes. Older CI binaries are test evidence only. GitHub main was e875bf2. No deployment, repository visibility change, live purchase or store submission was performed.

## Findings and remediation

| Area | Evidence and action | Remaining check |
| --- | --- | --- |
| Distribution | The APK verifies under Android signature v2 with an Android Debug certificate. The iOS archive declares iPhoneSimulator. | Rebuild from reviewed source with production signing. Verify identifiers, signing identity, provisioning, app groups, entitlements, minimum OS and upgrade paths on hardware. |
| Android | The test APK requests overlay access. Source now blocks SYSTEM_ALERT_WINDOW and disallows cleartext traffic. Clean Expo prebuild shows the removal directive, disabled cleartext and disabled backups. | Inspect the final merged manifest and confirm the overlay permission is absent. Check legacy storage permissions by API level, recording, notification and camera denial. |
| iOS | The simulator plist disables arbitrary network loads and file sharing, permits local networking and declares encryption. The archive contains 16 privacy manifests. | Verify final privacy declarations against actual SDK use, encryption export answers and extension behavior. The Apple team setting is missing. |
| AI and private services | Both review flows share URL checks, 20-second cancellation, cookie omission, authorization checks and response limits. Signing and workspace requests omit cookies. Server review output length checks mirror mobile checks. | Test with an authorized staging provider. Verify native redirect handling and transport policies. Enforce proxy body limits, quotas and timeouts. The declared response length check alone cannot bound streamed payloads. |
| Local privacy | Vault defaults, secure store options, opt-in wipe, app background locking and encrypted snapshot handling reviewed. Reminder text omits filenames. | Exercise background previews, cache deletion, storage exhaustion, backup exclusions and restoration on devices. Ordinary Folder backups exclude Vault. Shared copies remain outside app control. |
| CI and releases | Pinned five Actions to commit hashes. Read-only jobs stop persisting checkout credentials. The existing screenshot publishing job still requires write access. Removed automatic store submission from release:beta. Added release checks for screenshot fixtures, backup, sharing and SDK key shape. | Review branch protections, workflow write access and secrets with an administrator. Refresh pinned versions deliberately. Run the new workflows before relying on them. |
| Secrets and exposure | A pattern scan of 618 locally reachable historical blobs found no matches for the selected common private key and token formats. Added ignore rules for signing, service account and runtime files. GitHub source is public. GitHub Pages is disabled. Sites reports custom access. | This is not a complete remote history or credential inventory. Check published artifacts, forks, CI logs and provider accounts. Rotate confirmed exposures. Restrict repository access if required. |
| Browser | Reviewed static packaging, organizer policy, user filenames and local processing. The organizer has no network access under its CSP. | Test the actual hosting configuration before any future publication, including TLS, caching, frame protection, content types and download behavior. Treat input PDFs as untrusted. Rewriting a PDF does not sanitize it. |

## Required before release

Run npm run release:check in the actual build environment. Missing here are Expo project ID, Apple team ID, numeric App Store Connect ID and both RevenueCat public SDK keys. Configure them through the appropriate build and account settings. Never commit private credentials. Test purchase, restore, refund, expiry, offline access and entitlement revocation with both stores. Only enable hosted functionality after verifying authorization, data retention, recovery and deletion. Obtain owner approval for each store.

## Verification boundary


Typecheck and lint passed. All 123 Jest tests, four server tests and one configuration test passed. Chromium site and signing checks passed. Store packaging validated 22 entries. Both full and production npm audits reported zero known vulnerabilities. All four workflow YAML files parsed. Clean Expo prebuild generated Android and iOS projects. The release configuration check failed on the five missing inputs listed above.

No production builds, hardware runs, independent penetration test, live provider validation or external deployment were performed in this pass. A clean dependency audit does not certify application security.

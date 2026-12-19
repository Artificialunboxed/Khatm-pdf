# Khatm PDF | Claude Code operating guide

Read AGENTS.md first, then launch/HANDOFF.md. Work from the current Git checkout. Check git status, HEAD and upstream before editing. Preserve owner changes. Do not depend on an earlier cloud workspace, local signing files, cached native builds or chat links.

## Product decisions
- Khatm PDF • Sign it. Stamp it. Done. Keep the existing Paper & Ink palette, typography and System/Light/Dark support. No Inter. No launch login. Preserve offline workflows, device language choice and Arabic RTL.
- Prioritize reliable scan, OCR, autofill, compression, signing and stamping. Keep Quick Edit, Edit, Folder, Vault and Settings. Offer stamp setup after the first signature. Preserve Skip. A single tap selects, dragging and resizing never summon the keyboard. Double tap or Edit opens it.
- Keep Free and Pro. No public Team plan. Preserve legacy entitlements. Keep existing IDs, URL schemes, database, Vault key access and purchase history across upgrades.
- No sensitive documents in logs, analytics, screenshots or fixtures. Use synthetic data. Visual covers are reversible. Only claim permanent redaction for verified sanitized output.

## Local workflow
Use Node 24, npm ci with scripts enabled, Expo SDK 55 dev client and strict TypeScript. Use npm start with an installed dev build. Read scripts/router-compat.cjs before upgrading Expo Router or query-string. Reassess package overrides on upgrades and test deep links with encoded parameters.
Run npm run typecheck && npm run lint && npm test and npm audit. Also run npm run test:site and npm run test:signing for release work. Inspect git diff after generators. Use the browser and graphics prerequisites in README.md and launch/RELEASE.md. Never force dependency upgrades to silence advisories.

## Map
- app/ routes, app/_layout.tsx startup, src/components/Welcome.tsx onboarding, src/theme/ tokens and translations
- src/db/ SQLite, src/store/ session state, src/utils/coordinates.ts normalized ratios, src/engines/ PDF, purchases and optional integrations
- modules/, plugins/ and targets/ native code and extensions. Change the source configuration, verify clean prebuild in a disposable checkout.
- signing/ server and tests, launch/site/ static site, launch/store/ draft metadata, scripts/ packaging and smoke checks

Keep changes small. Record evidence, failures, owner dependencies and next action in the release record. Never commit credentials or customer data. Confirm account, build and owner authorization before any external release, legal declaration or paid action. The handoff itself grants no deployment authority.

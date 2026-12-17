# Private signing service

Run one isolated instance per trusted workspace. Use Node 24 with the repository dependencies and `node signing/server.mjs`. Bind a TLS reverse proxy to the loopback listener on port 8787. Set a 15 MB request limit, rate limits for send and recipient routes, strict transport security, no body or authorization logging and no caching. Disable email click tracking so fragments survive intact. Keep the service and database outside the landing page document root.

| Server variable | Value |
| --- | --- |
| SIGN_ORIGIN | Public HTTPS origin without trailing slash |
| SIGN_KEY | 32 cryptographically random bytes encoded as 64 hex characters, backed up separately |
| SIGN_ACCESS | Independent high-entropy workspace credential, at least 32 characters |
| SIGN_DB | Private persistent SQLite path, default signing/requests.sqlite |
| SIGN_FROM | Verified sender address |
| RESEND_API_KEY | Restricted sending credential |

Only the origin goes into the mobile build as EXPO_PUBLIC_SIGNING_URL. The sender enters SIGN_ACCESS on their own device. It is saved in device secure storage. Anyone holding that credential has workspace sender privileges. Rotate it on team departures. Do not expose multi-tenant public sign-up.

Choose Tools → Request a signature → Upload & email signing link. The service accepts PDFs up to 10 MiB. Delivery means provider acceptance. The signer downloads the PDF, draws a signature and confirms consent. A new page records the signature, recipient email, original hash, reference and timestamp. Recipients should save the signed copy immediately. The sender uses Refresh & download to retrieve the completed copy and audit events. The mail link is a bearer credential. Possession does not prove a particular person's identity. This is an electronic mark with an event log, with no certificate-based signature or independent timestamp authority.

The service stores encrypted envelopes with AES-256-GCM and hashed one-use signer tokens. Expired envelopes are inaccessible after seven days and purged on the next request or hourly. Provider mail history, downloads, sender audit events and backups have separate lifetimes. Keep server logs and database backups within your retention policy. A lost encryption key renders pending requests unrecoverable. Rewriting PDFs may invalidate existing digital signatures. Use disposable fixtures for the test suite. The mail adapter is stubbed during testing.

The signing server loads its two OFL fonts and the signing HTML at startup. Deploy the repository with `launch/site/fonts/` intact, including both license notices. Serve only the signing server through this origin. The HTML response embeds those fonts and pins the packaged script by SHA-256. Disable HTML rewriting at the proxy. Run `npm run test:signing` with Chromium installed to exercise the complete signing flow with a local mail stub.

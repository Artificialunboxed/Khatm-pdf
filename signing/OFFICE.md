# Private office service

The Node 24 server binds to loopback. Use a trusted HTTPS reverse proxy with request limits, rate limits and no request body or Authorization logging. Keep the service isolated from public static hosting. Launch with `node signing/office.mjs` and inject these server-only settings from a secret manager.

| Variable | Value |
| --- | --- |
| TEAM_DB | Path to a persistent SQLite file in a directory accessible only to the service |
| TEAM_KEY | Random 32-byte key encoded as 64 hexadecimal characters |
| TEAM_MEMBERS | JSON array of objects containing team, name, role and token. Generate a unique random 32-byte hex token for each person |
| PORT | Local port, default 8788 |
| AI_URL | Optional HTTPS chat completions endpoint supporting JSON mode |
| AI_MODEL | Optional model identifier |
| AI_SECRET | Server-side provider key, required for online review |

Keep the database key safe and back it up separately. Each shared PDF uses a random AES-256-GCM nonce with the team and file ID as associated data. Filenames, team identifiers, author names and monthly request counters are visible to the operator. This service decrypts files for authorized members. Review operator access, storage quotas, retention and backup deletion before production. The upload size limit is 10 MiB. Treat documents from other members as untrusted.

All roles can list and download PDFs in their own team. Editor and owner can upload. Only owner can delete. Use lowercase role values owner, editor or viewer. Revoke a token by removing the membership and restarting the process. A local domain login does not grant server access. Legacy membership is manually provisioned. No Team plan is offered.

Set the app's EXPO_PUBLIC_TEAM_URL to the HTTPS origin without a trailing slash. Members enter their token in Settings → Team workspace. Distribute credentials privately. Never place a member token, provider key or storage key in a client environment variable.

For optional review set EXPO_PUBLIC_AI_REVIEW_URL to the same origin with /review appended and EXPO_PUBLIC_AI_MEMBER_ACCESS to 1. Members enable AI mode and enter a review key in Settings. The office service accepts the same member token and limits requests to 30 attempts per member per UTC month. Only provision credentials for entitled members. Disable the AI_URL setting until provider retention terms have been approved. The app transmits up to 25,000 document characters plus the question on an explicit online action. The external share action can instead hand a whole document to an app picked by the user. Neither service is necessary for offline OCR or local key-line extraction.

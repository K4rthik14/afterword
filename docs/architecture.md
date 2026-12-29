# Afterword architecture

## Implementation plan

1. Build the bookshelf, Open Library picker and local persistence.
2. Connect recording, transcription, follow-up and editable notes. Keep generated content grounded in reader text.
3. Add progress tracking, timelines and editable multi-session reviews.
4. Add passwordless accounts, server-side persistence, request limits and deployment checks while preserving the local demo.

## Identity and storage

The App Router page reads request headers at runtime. In account mode it checks the Better Auth session before querying PostgreSQL. Signed-out visitors receive the email sign-in page. Only the authenticated reader’s ID, email, journal and revision go to the shelf. Session tokens stay in HttpOnly cookies.

The authentication route accepts same-origin JSON requests for code delivery, code verification and sign-out. Better Auth hashes codes, limits attempts, manages sessions and persists rate limits in PostgreSQL. Resend delivers the code. The IP configuration assumes a trusted proxy that sets `X-Forwarded-For`. Do not expose the application server directly behind an untrusted forwarding header.

Journal writes use the session user ID and a revision. The browser also sends the expected user ID so a stale tab cannot accidentally write into another account. The first save inserts a unique row. Later updates condition on both owner and revision. A missing match returns HTTP 409 and keeps the editor open. Each write contains a complete validated snapshot, capped at 3 MB. The UI reloads other open account tabs on sign-out using BroadcastChannel.

Browser-only development reads and writes `afterword.v1` locally and compares the last serialized value before saving. It is enabled only when account settings are absent outside production and Vercel. Signed-in shelves never hydrate from local storage. Imports require explicit confirmation on an unsaved account. Downloaded JSON includes private text and contains no session credentials.

## Server endpoints

| Endpoint             | Responsibility                                                             |
| -------------------- | -------------------------------------------------------------------------- |
| POST /api/auth/...   | Better Auth sign-in and sign-out with Resend email codes                   |
| POST /api/journal    | Validate the journal, check account and revision, persist an atomic update |
| GET /api/books       | Normalize Open Library results and cache upstream searches                 |
| POST /api/transcribe | Forward a bounded MediaRecorder clip to Saaras                             |
| POST /api/reflect    | Ask Sarvam 105B for a question or a structured selection of sentences      |
| POST /api/speak      | Generate speech for a follow-up using Bulbul                               |

Each application route checks access independently. Deployed writes require the configured origin and a verified session. Valid AI requests increment a PostgreSQL counter atomically before calling the provider. Minute and UTC day counters share one row per account across server instances. Browser-only development restricts API calls to loopback hosts.

## Reader ownership

Audio remains in memory for capture and retry. Users can append more clips, correct the transcript and answer a follow-up. Questions stay separate from the evidence used for notes. The server numbers sentences and resolves model selections against the original text, rejecting duplicated or missing IDs. Reviews use saved note fields across sessions. Readers can edit drafts and saved content or use their own text directly during a provider outage.

## Verification

The CI workflow runs lint, type checking, unit and API tests, local browser tests and a production build. A PostgreSQL service and a local substitute for the Resend API exercise the production authentication and storage paths. The manual deployment checks in the README cover live email delivery, microphone permissions and the Sarvam services.

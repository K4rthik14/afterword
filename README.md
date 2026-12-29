# Afterword

_Say what stayed with you._

Afterword is a multilingual voice journal for the **Read More Books** track of the Sarvam AI Year-End Hackathon 2026. Choose a book, capture a reaction in your own language, answer an optional follow-up, then save an editable note. Later, build a review from your reading sessions.

## Run locally

Use Node.js 24 and npm. The quickest local demo runs without a database. To test sign-in, follow [Account setup](#account-setup) first.

```bash
npm ci
cp .env.example .env.local
```

Set `SARVAM_API_KEY` in `.env.local` to a key from the [Sarvam dashboard](https://dashboard.sarvam.ai/). Keep it server-side and restart Next.js after changing it.

```bash
npm run dev
```

With all five account settings blank, the development server uses browser storage. Open [localhost:3000](http://localhost:3000). A microphone needs localhost or HTTPS and browser permission. Without a key you can still search, track progress, type and edit reflections, and write reviews. Choose **Use my words as-is** to skip AI processing.

## Account setup

Afterword uses [Better Auth email codes](https://better-auth.com/docs/plugins/email-otp), [PostgreSQL](https://better-auth.com/docs/adapters/postgresql) and [Resend](https://resend.com/docs/send-with-nodejs). Entering a valid six-digit code signs you in and creates an account on the first visit. Codes expire after five minutes. Sessions last 14 days. Open **Reader settings** from the initial in the header to sign out.

Set these server-side variables in `.env.local`. Keep all secrets out of Git and client bundles.

| Variable             | Value                                                                                                                    |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `DATABASE_URL`       | PostgreSQL connection URL for a dedicated, private database. Use the provider's TLS settings and a pooled URL on Vercel. |
| `BETTER_AUTH_URL`    | Exact origin without a trailing slash. Use `http://localhost:3000` locally and your canonical HTTPS origin on Vercel.    |
| `BETTER_AUTH_SECRET` | A unique random secret per environment. Generate one with `openssl rand -base64 32`.                                     |
| `RESEND_API_KEY`     | Sending key for Resend.                                                                                                  |
| `EMAIL_FROM`         | Sender on a verified domain, for example `Afterword <hello@your-domain.example>`.                                        |
| `SARVAM_API_KEY`     | Enables speech and AI features. Typed notes and reviews work without it.                                                 |

Run the migration once per database and after authentication schema updates. It creates Better Auth tables, journals and AI usage counters. The command reads `.env.local` and respects an existing shell `DATABASE_URL`. Run it against a dedicated database with schema creation privileges.

```bash
npm run db:migrate
npm run dev
```

Use the exact configured origin. Partial account configuration, production builds and Vercel deployments never fall back to anonymous local mode.

### Bring an existing journal

From **Reader settings**, choose **Download journal** to export a JSON backup. Keep it private because it includes transcripts. Before your first account save, choose **Import a previous journal** and select either the browser copy on the same origin or a downloaded file. Confirm the import to replace the starter shelf. Existing browser data stays on the device. There is no automatic upload or merge.

## Try a session

1. Select **Add book**, search [Open Library](https://openlibrary.org/dev/docs/api/search) by author or title, choose a result and set the reading status. Manual entry is available if search fails.
2. Open **New reflection**. Use auto-detection or choose English, Malayalam, Kannada, Hindi, Tamil, Telugu, Bengali, Marathi, Gujarati or Punjabi.
3. Tap the microphone, speak, then stop. Clips stop automatically after 28 seconds to stay within the 30-second [Saaras REST limit](https://docs.sarvam.ai/api-reference/speech-to-text/transcribe). Record more clips to append to the transcript. Correct any transcription mistakes before continuing.
4. Choose **Ask a follow-up** and **Listen** to hear a question in a supported language. Answer by voice or text, or go straight to **Organize note**. Review your reflection, insight and takeaway, then save.
5. Open the book again to update progress or edit a session. Under **Write review**, select **Generate from reflections**, edit the draft and save. The Reflections tab lists sessions across books, newest first.

The initial shelf includes ten example books with sample progress and no reflections. Select the round initial in the header to remove untouched examples, edit the display name or set the default language.

## Data and AI behavior

- Next.js App Router, TypeScript and Tailwind CSS power the UI. Server-side route handlers call [Saaras](https://docs.sarvam.ai/api-reference/speech-to-text/transcribe), [Sarvam 105B](https://docs.sarvam.ai/api/token-factory/chat-completions) and [Bulbul](https://docs.sarvam.ai/api-reference/text-to-speech/convert).
- The server divides reader text into numbered sentences. For notes and reviews, Sarvam selects sentence IDs. Zod validates output and the server rejects invalid or duplicate IDs. Only the original sentences reach the draft. Questions are kept separate from reader evidence. Check the selection and order before saving, since removing context can change meaning.
- Signed-in readers save books, progress, settings, transcripts, answers, notes and reviews in PostgreSQL. Reload to see edits made on another device. Concurrent edits trigger a conflict message. Copy unsaved text before reloading. The browser-only development mode uses local storage under `afterword.v1`. Clearing site data removes the local copy.
- The app sends audio to Sarvam for transcription, the title and relevant text for questions, notes or reviews, and question text for playback. The application does not archive audio. Failed clips are held in memory for retry. Open Library receives book searches and serves [covers](https://openlibrary.org/dev/docs/api/covers).
- See the [architecture and implementation plan](docs/architecture.md) and [artwork sources](docs/artwork.md).

## Verification

```bash
npm run lint
npm run typecheck
npm test
npx playwright install chromium
npm run test:e2e
npm run build
```

Browser tests use a simulated microphone and mocked provider responses. Run them in browser-only development mode with port 3000 free or a local demo already running. Set `CHROME_PATH` to an installed Chrome executable to use that browser instead.

The account integration test runs the production build on port 3157 with a local email capture server and a disposable PostgreSQL database. It creates test accounts and checks sign-in, isolation, persistence, import, conflicts, quota enforcement and sign-out. Use a fresh test database to avoid sharing rate limits between runs.

```bash
DATABASE_URL="$TEST_DATABASE_URL" npm run db:migrate
npm run test:accounts
```

Export `TEST_DATABASE_URL` first. Never point it at a live database. GitHub Actions provisions PostgreSQL and runs both suites on pushes and pull requests. No provider secrets are required for CI.

## Deploy to Vercel

1. Create a private PostgreSQL database, verify your Resend sender and obtain the provider keys. Run `npm run db:migrate` against the target database from a trusted machine.
2. Import the repository as a Next.js project on Vercel. Add the [environment variables](https://vercel.com/docs/environment-variables) above to the production environment. Use the final HTTPS domain for `BETTER_AUTH_URL`. Give previews a separate database, secret and matching stable origin if enabled.
3. Deploy with the default Next.js build settings. Redeploy after changing variables. Use the configured canonical URL for sign-in.
4. Verify email delivery, sign in, record a reflection, listen to the follow-up and save. In a second browser, sign in with the same email and confirm the note is present. Check that signing out returns to the sign-in page.

Configured servers limit AI requests to 15 per minute and 120 per UTC day per reader. These limits count valid attempts including provider failures. Sign-up is open to anyone with a working email. Set provider spending limits and monitor usage for a public launch. The app stores one versioned JSON journal per reader with a 3 MB request limit.

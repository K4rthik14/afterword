# Afterword

_Say what stayed with you._

Afterword is a multilingual voice journal for the **Read More Books** track of the Sarvam AI Year-End Hackathon 2026. Choose a book, capture a reaction in your own language, answer an optional follow-up, then save an editable note. Later, build a review from your reading sessions.

## Run locally

Use Node.js 22 or newer and npm.

```bash
npm ci
cp .env.example .env.local
```

Set `SARVAM_API_KEY` in `.env.local` to a key from the [Sarvam dashboard](https://dashboard.sarvam.ai/). Keep it server-side and restart Next.js after changing it.

```bash
npm run dev
```

Open [localhost:3000](http://localhost:3000). A microphone needs localhost or HTTPS and browser permission. Without a key you can still search, track progress, type and edit reflections, and write reviews. Choose **Use my words as-is** to skip AI processing.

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
- Books, progress, settings, transcripts, answers, notes and reviews persist in this browser’s local storage under `afterword.v1`. Clearing site data removes them. There are no accounts, backups or device sync. A different deployment URL has its own shelf.
- The app sends audio to Sarvam for transcription, the title and relevant text for questions, notes or reviews, and question text for playback. It keeps no server-side journal or audio archive. Failed clips are held in memory for retry. Open Library receives book searches and serves [covers](https://openlibrary.org/dev/docs/api/covers).
- See the [architecture and implementation plan](docs/architecture.md) and [artwork sources](docs/artwork.md).

## Verification

```bash
npm run lint
npm run typecheck
npm test
npx playwright install chromium
npm run test:e2e
npm run build
npm start
```

Stop the development server before using `npm start` on the same port. To use installed Chrome instead of downloading Chromium, run `CHROME_PATH=/path/to/chrome npm run test:e2e`. Playwright starts a development server if needed. The tests use a simulated microphone and mocked provider responses. They require no API credits. For a live integration check, follow the session walkthrough with a configured key, verify transcription and playback in the chosen language, then reload and check the saved note.

## Vercel

Import the repository as a Next.js project, set `SARVAM_API_KEY` for the intended deployment environments and deploy. Use the HTTPS URL for microphone testing. The API routes have no per-user authentication or quota. For a private hackathon demo, restrict deployment access or configure request limits before sharing a billed key-backed instance widely.

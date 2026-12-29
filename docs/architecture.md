# Afterword architecture and delivery plan

1. Build the shelf and book picker, with an Open Library proxy and local persistence.
2. Complete a single session from microphone to saved note. Verify the provider contracts and protect reader ownership with extractive generation.
3. Add timeline editing, status and progress, spoken follow-ups and an editable multi-session review. Check small screens, failures, lint, types, tests and production compilation.

## Data flow

The Next.js App Router shell hosts a client-side journal. Browser storage holds a versioned, validated collection of books, progress, dated sessions and reviews. A starter shelf makes exploration possible without inventing reflections. No account, server database or cross-device syncing. A failed save must keep the editor open. The browser keeps audio only in memory during capture and retry.

Same-origin Node route handlers isolate network dependencies. GET /api/books normalizes Open Library search results. POST /api/transcribe forwards one bounded MediaRecorder clip to Saaras. Readers can append clips or correct text manually. POST /api/reflect asks Sarvam 105B for a contextual question, note or review. POST /api/speak renders a question with Bulbul on demand. Secrets stay on the server. Use explicit timeouts, request bounds and validated JSON at the provider boundary.

Only reader text is evidence. Questions stay separate from answers. Note sections and reviews consist of model-selected passages verified against the supplied text. The reader can change them before and after saving. A typed or corrected transcript can also be saved directly during an outage. Audio and journal content are never written to server storage by this application.

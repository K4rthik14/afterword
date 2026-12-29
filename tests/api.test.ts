import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { POST as transcribe } from "../app/api/transcribe/route";
import { POST as reflect } from "../app/api/reflect/route";
import { POST as speak } from "../app/api/speak/route";
import { GET as books } from "../app/api/books/route";

const previousKey = process.env.SARVAM_API_KEY;
const originalFetch = global.fetch;
beforeEach(() => {
  process.env.SARVAM_API_KEY = "unit-test-only";
  global.fetch = async () => {
    throw Error("Unexpected fetch");
  };
});
afterEach(() => {
  if (previousKey === undefined) delete process.env.SARVAM_API_KEY;
  else process.env.SARVAM_API_KEY = previousKey;
  global.fetch = originalFetch;
});
function post(data: object) {
  return new Request("http://localhost/", {
    method: "POST",
    body: data instanceof FormData ? data : JSON.stringify(data),
  });
}
test("Saaras receives a multipart clip, output language and secret stay separate", async () => {
  const form = new FormData();
  form.set("file", new Blob(["test"], { type: "audio/webm" }), "x.webm");
  form.set("language", "ml-IN");
  global.fetch = async (url, options) => {
    assert.equal(url, "https://api.sarvam.ai/speech-to-text");
    assert.equal(
      new Headers(options?.headers).get("api-subscription-key"),
      "unit-test-only",
    );
    const body = options?.body as FormData;
    assert.equal(body.get("model"), "saaras:v4");
    assert.equal(body.get("language_code"), "ml-IN");
    assert.equal(body.get("mode"), "transcribe");
    assert.equal((body.get("file") as File).type, "audio/webm");
    return Response.json({
      language_code: "ml-IN",
      transcript: "വായന",
      internal: "secret",
    });
  };
  const response = await transcribe(post(form));
  assert.deepEqual(await response.json(), {
    language_code: "ml-IN",
    transcript: "വായന",
  });
});
test("rejects malformed inputs before calling Sarvam", async () => {
  assert.equal((await transcribe(post(new FormData()))).status, 400);
  assert.equal(
    (await speak(post({ language_code: "bad", text: "a" }))).status,
    400,
  );
  assert.equal(
    (await reflect(post({ task: "review", passages: [] }))).status,
    400,
  );
});
const input = {
  task: "note",
  passages: ["I disagree."],
  language: "unknown",
  title: "Title",
};
test("105B gets a strict schema and returns only resolved reader text", async () => {
  global.fetch = async (url, options) => {
    const body = JSON.parse(String(options?.body));
    assert.equal(url, "https://api.sarvam.ai/v2/chat/completions");
    assert.equal(body.model, "sarvam-105b");
    assert.equal(body.response_format.json_schema.strict, true);
    return Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify({
              reflection: [0],
              insight: [],
              takeaway: [],
            }),
          },
        },
      ],
    });
  };
  assert.deepEqual(await (await reflect(post(input))).json(), {
    reflection: "I disagree.",
    insight: "",
    takeaway: "",
  });
});
test("provider failures and missing keys return actionable errors without exposing upstream content", async () => {
  global.fetch = async () =>
    Response.json({ choices: [{ message: { content: "bad JSON" } }] });
  assert.equal((await reflect(post(input))).status, 502);
  global.fetch = async () => new Response("confidential", { status: 429 });
  const response = await reflect(post(input));
  assert.equal(response.status, 429);
  assert.doesNotMatch(await response.text(), /confidential/);
  delete process.env.SARVAM_API_KEY;
  assert.equal((await reflect(post(input))).status, 503);
});
test("Bulbul speaks the question in the selected language", async () => {
  global.fetch = async (url, options) => {
    assert.equal(url, "https://api.sarvam.ai/text-to-speech");
    assert.deepEqual(JSON.parse(String(options?.body)), {
      text: "ಏಕೆ?",
      language_code: "kn-IN",
      model: "bulbul:v3",
      speaker: "shubh",
      output_audio_codec: "wav",
    });
    return Response.json({ audios: ["YXVkaW8="] });
  };
  assert.deepEqual(
    await (await speak(post({ text: "ಏಕೆ?", language_code: "kn-IN" }))).json(),
    { audio: "YXVkaW8=" },
  );
});
test("Open Library search normalizes partial records", async () => {
  global.fetch = async () =>
    Response.json({
      docs: [{ key: "/works/1", title: "Title" }, { unusable: true }],
    });
  const res = await books(new Request("https://localhost/api/books?q=test"));
  assert.deepEqual(await res.json(), [
    {
      id: "/works/1",
      title: "Title",
      author: "Unknown author",
      cover: null,
      year: null,
    },
  ]);
});

test("deployment cannot fall back to anonymous AI when setup is missing", async () => {
  const previous = process.env.VERCEL;
  try {
    process.env.VERCEL = "1";
    for (const route of [reflect, speak, transcribe]) {
      assert.equal((await route(post(input))).status, 503);
    }
  } finally {
    if (previous === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = previous;
  }
});
test("browser-only mode rejects non-loopback hosts and foreign origins", async () => {
  for (const headers of [
    { host: "afterword.example", origin: "https://afterword.example" },
    { host: "localhost", origin: "https://other.example" },
  ]) {
    const req = new Request("http://localhost/api/reflect", {
      method: "POST",
      headers,
      body: JSON.stringify(input),
    });
    assert.equal((await reflect(req)).status, 403);
  }
});

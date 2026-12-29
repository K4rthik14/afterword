import test from "node:test";
import assert from "node:assert/strict";
import {
  addNote,
  findBook,
  saveJournal,
  withProgress,
  withStatus,
  journalSchema,
} from "../lib/journal";
import { starter } from "../lib/starter";
import { resolveOutput, sentences } from "../lib/reflection";

test("the starter shelf never supplies opinions or reviews", () => {
  assert.ok(journalSchema.safeParse(starter).success);
  assert.ok(
    starter.books.every((b) => !b.review && !b.notes.length && b.sample),
  );
  const book = starter.books[0];
  assert.equal(
    findBook(starter.books, {
      ...book,
      id: "other",
      title: book.title.toLowerCase(),
    }),
    book,
  );
});
test("progress and status remain consistent", () => {
  const done = withProgress(starter.books[0], 100);
  assert.equal(done.status, "finished");
  assert.equal(withStatus(done, "want").progress, 0);
  assert.equal(withStatus(done, "reading").progress, 0);
  assert.equal(withStatus(starter.books[0], "finished").progress, 100);
});
test("sessions accumulate newest first and round-trip through browser storage", () => {
  const original = starter.books.find((b) => b.status === "want")!;
  const note = {
    id: "first",
    date: new Date().toISOString(),
    transcript: "A",
    reflection: "A",
    insight: "",
    takeaway: "",
    question: "",
    answer: "",
  };
  const changed = addNote(addNote(original, note), { ...note, id: "second" });
  assert.equal(original.notes.length, 0);
  assert.equal(changed.status, "reading");
  assert.equal(changed.sample, false);
  let saved = "";
  saveJournal(
    {
      setItem: (_, value) => {
        saved = value;
      },
    },
    { ...starter, books: [changed] },
  );
  assert.deepEqual(
    journalSchema
      .parse(JSON.parse(saved))
      .books[0].notes.map((note) => note.id),
    ["second", "first"],
  );
  assert.throws(
    () =>
      saveJournal(
        {
          setItem() {
            throw Error("quota");
          },
        },
        starter,
      ),
    /quota/,
  );
});
test("extractive generation preserves reader text in multiple languages", () => {
  const source = sentences([
    "ഇത് എനിക്ക് ഇഷ്ടപ്പെട്ടു. ഞാൻ വീണ്ടും വായിക്കും.",
    "ಶೀರ್ಷಿಕೆ ಇಷ್ಟವಾಯಿತು.",
    "I didn't like the ending.",
  ]);
  assert.equal(source.length, 4);
  assert.deepEqual(
    resolveOutput("note", source, {
      reflection: [0],
      takeaway: [1],
      insight: [],
    }),
    { reflection: source[0], takeaway: source[1], insight: "" },
  );
  assert.deepEqual(resolveOutput("review", source, { review: [3, 2] }), {
    review: source[3] + " " + source[2],
  });
});
test("rejects invented, duplicated, empty and out-of-range evidence", () => {
  for (const review of [["I loved it"], [], [-1], [1], [0, 0], [0.5]])
    assert.throws(() => resolveOutput("review", ["x"], { review }));
  assert.throws(() =>
    resolveOutput("note", ["x"], {
      reflection: [0],
      insight: [0],
      takeaway: [],
    }),
  );
  assert.throws(() =>
    resolveOutput("question", ["x"], { question: "Why?", quote: "Invented" }),
  );
});

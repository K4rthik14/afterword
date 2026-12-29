import { z } from "zod";

export const languages = {
  "en-IN": "English",
  "ml-IN": "Malayalam",
  "kn-IN": "Kannada",
  "hi-IN": "Hindi",
  "ta-IN": "Tamil",
  "te-IN": "Telugu",
  "bn-IN": "Bengali",
  "mr-IN": "Marathi",
  "gu-IN": "Gujarati",
  "pa-IN": "Punjabi",
};
export const languageCode = z.enum(
  Object.keys(languages) as [
    keyof typeof languages,
    ...Array<keyof typeof languages>,
  ],
);
export const language = z.union([languageCode, z.literal("unknown")]);
export type Language = z.infer<typeof language>;
export const statuses = {
  reading: "Currently reading",
  finished: "Finished",
  want: "Want to read",
};
export type Status = keyof typeof statuses;
export const sections = {
  reflection: "What stayed with me",
  insight: "Personal insight",
  takeaway: "Takeaway",
};
export type Fields = Record<keyof typeof sections, string>;
const noteSchema = z.object({
  id: z.string(),
  date: z.iso.datetime(),
  transcript: z.string(),
  question: z.string(),
  answer: z.string(),
  reflection: z.string().trim().min(1),
  insight: z.string(),
  takeaway: z.string(),
});
export type Note = z.infer<typeof noteSchema>;
export const bookInfo = z.object({
  id: z.string(),
  title: z.string().min(1).max(500),
  author: z.string().max(500),
  cover: z
    .string()
    .regex(
      /^(\/covers\/[a-z]+\.jpg|https:\/\/covers\.openlibrary\.org\/b\/id\/\d+-L\.jpg\?default=false)$/,
    )
    .nullable(),
  year: z.number().nullable(),
});
export type BookInfo = z.infer<typeof bookInfo>;
const bookSchema = bookInfo.extend({
  status: z.enum(["reading", "finished", "want"]),
  progress: z.number().int().min(0).max(100),
  notes: z.array(noteSchema),
  review: z.string(),
  sample: z.boolean(),
});
export type Book = z.infer<typeof bookSchema>;
export const journalSchema = z.object({
  name: z.string().trim().min(1).max(50),
  language,
  books: z.array(bookSchema),
});
export type Journal = z.infer<typeof journalSchema>;
export const storageKey = "afterword.v1";

export function withProgress(book: Book, progress: number): Book {
  return {
    ...book,
    progress,
    status: progress === 100 ? "finished" : "reading",
    sample: false,
  };
}
export function withStatus(book: Book, status: Status): Book {
  return {
    ...book,
    status,
    progress:
      status === "finished"
        ? 100
        : status === "reading" && book.status === "reading"
          ? book.progress
          : 0,
    sample: false,
  };
}
export function findBook(books: Book[], info: BookInfo) {
  return books.find(
    (b) =>
      b.id === info.id ||
      (b.title.localeCompare(info.title, undefined, { sensitivity: "base" }) ===
        0 &&
        b.author.localeCompare(info.author, undefined, {
          sensitivity: "base",
        }) === 0),
  );
}
export function addNote(book: Book, note: Note): Book {
  const updated = book.status === "want" ? withStatus(book, "reading") : book;
  return { ...updated, sample: false, notes: [note, ...book.notes] };
}
export function newBook(info: BookInfo, status: Status): Book {
  return {
    ...info,
    status,
    progress: status === "finished" ? 100 : 0,
    notes: [],
    review: "",
    sample: false,
  };
}
export function saveJournal(
  storage: Pick<Storage, "setItem">,
  journal: Journal,
) {
  const serialized = JSON.stringify(journalSchema.parse(journal));
  storage.setItem(storageKey, serialized);
  return serialized;
}

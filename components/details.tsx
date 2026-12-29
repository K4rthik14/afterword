import { useState } from "react";
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Mic,
  PenLine,
  Trash2,
} from "lucide-react";
import {
  Book,
  Note,
  sections,
  Status,
  statuses,
  withStatus,
  withProgress,
} from "@/lib/journal";
import { Cover, Dialog, message, request } from "./shared";
import { NoteFields } from "./reflection";

export function Entry({
  book,
  note,
  open,
  update,
}: {
  book: Book;
  note: Note;
  open?: () => void;
  update: (book: Book) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState<Note>();
  return (
    <article className="entry">
      <div className="flex justify-between gap-3 items-center">
        <time dateTime={note.date}>
          {new Date(note.date).toLocaleString(undefined, {
            dateStyle: "medium",
            timeStyle: "short",
          })}
        </time>
        <button className="link" onClick={() => setDraft(note)}>
          <PenLine />
          Edit
        </button>
      </div>
      {open && (
        <button className="entry-title" onClick={open}>
          {book.title}
          <ChevronRight size={19} />
        </button>
      )}
      <p className="prose" dir="auto">
        {note.reflection}
      </p>
      {(["insight", "takeaway"] as const).map(
        (key) =>
          note[key] && (
            <div key={key}>
              <h3>{sections[key]}</h3>
              <p dir="auto">{note[key]}</p>
            </div>
          ),
      )}
      <details>
        <summary>Original transcript</summary>
        <p dir="auto">{note.transcript}</p>
        {note.question && (
          <>
            <p className="italic my-3" dir="auto">
              {note.question}
            </p>
            <p dir="auto">{note.answer}</p>
          </>
        )}
      </details>
      {draft && (
        <Dialog title="Edit reflection" close={() => setDraft(undefined)}>
          <NoteFields
            fields={draft}
            change={(fields) => setDraft({ ...draft, ...fields })}
          />
          <div className="actions">
            <button
              className="link"
              onClick={() => {
                if (confirm("Delete this reflection and its transcript?"))
                  update({
                    ...book,
                    notes: book.notes.filter((item) => item.id !== note.id),
                  });
              }}
            >
              <Trash2 />
              Delete
            </button>
            <button
              disabled={!draft.reflection.trim()}
              className="primary"
              onClick={async () => {
                if (
                  await update({
                    ...book,
                    notes: book.notes.map((item) =>
                      item.id === draft.id ? draft : item,
                    ),
                  })
                )
                  setDraft(undefined);
              }}
            >
              <Check />
              Save changes
            </button>
          </div>
        </Dialog>
      )}
    </article>
  );
}

function Review({
  book,
  update,
}: {
  book: Book;
  update: (book: Book) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState<string>();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  async function generate() {
    if (
      draft &&
      !confirm("Replace this draft with a new selection from your reflections?")
    )
      return;
    setError("");
    setPending(true);
    try {
      const passages = book.notes
        .slice()
        .reverse()
        .flatMap((note) => [note.reflection, note.insight, note.takeaway])
        .filter((s) => s.trim());
      if (
        passages.length > 500 ||
        passages.join("").length > 60000 ||
        passages.some((s) => s.length > 20000)
      )
        throw new Error(
          "These reflections are too long to process together. Please edit the review by hand.",
        );
      const result = await request<{ review: string }>("reflect", {
        task: "review",
        title: book.title,
        language: "unknown",
        passages,
      });
      setDraft(result.review);
    } catch (e) {
      setError(message(e));
    } finally {
      setPending(false);
    }
  }
  return (
    <section className="review">
      <h2>My review</h2>
      {book.review ? (
        <p className="prose" dir="auto">
          {book.review}
        </p>
      ) : (
        <p className="muted">
          Draft a review from your saved reflections or write your own.
        </p>
      )}
      <button
        className="secondary mt-5"
        onClick={() => {
          setDraft(book.review);
          setError("");
        }}
      >
        <PenLine />
        {book.review ? "Edit review" : "Write review"}
      </button>
      {draft !== undefined && (
        <Dialog
          title="My review"
          close={() => {
            if (draft === book.review || confirm("Discard changes?"))
              setDraft(undefined);
          }}
        >
          <p className="muted">
            {book.notes.length
              ? "Sarvam will arrange sentences from your reflections. Check the meaning and edit freely."
              : "Save a reflection to generate a review."}
          </p>
          <button
            className="link mt-4"
            disabled={!book.notes.length || pending}
            onClick={generate}
          >
            {pending ? "Drafting…" : "Generate from reflections"}
          </button>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <label>
            Review
            <textarea
              disabled={pending}
              rows={9}
              dir="auto"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
          </label>
          <div className="actions">
            <button
              className="primary"
              disabled={pending}
              onClick={async () => {
                if (
                  await update({ ...book, review: draft.trim(), sample: false })
                )
                  setDraft(undefined);
              }}
            >
              Save review
            </button>
          </div>
        </Dialog>
      )}
    </section>
  );
}

export function Details({
  book,
  back,
  reflect,
  update,
  remove,
}: {
  book: Book;
  back: () => void;
  reflect: () => void;
  update: (book: Book) => Promise<boolean>;
  remove: () => void;
}) {
  return (
    <main className="container-page details-page">
      <button className="link" onClick={back}>
        <ArrowLeft />
        Bookshelf
      </button>
      <div className="detail-layout">
        <aside>
          <Cover book={book} />
          <div>
            <h1>{book.title}</h1>
            <p className="muted">
              {book.author} {book.year && " · " + book.year}
            </p>
            <label>
              Reading status
              <select
                value={book.status}
                onChange={(e) =>
                  update(withStatus(book, e.target.value as Status))
                }
              >
                {Object.entries(statuses).map(([key, value]) => (
                  <option value={key} key={key}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
            {book.status === "reading" && (
              <ProgressSlider key={book.progress} book={book} update={update} />
            )}
            <button className="primary w-full mt-5" onClick={reflect}>
              <Mic />
              New reflection
            </button>
            <button className="link mt-5" onClick={remove}>
              <Trash2 />
              Remove book
            </button>
          </div>
        </aside>
        <div>
          <h2>Reflections</h2>
          {!book.notes.length && (
            <p className="muted py-6">
              What stayed with you from your last reading session?
            </p>
          )}
          {book.notes.map((note) => (
            <Entry key={note.id} note={note} book={book} update={update} />
          ))}
          <Review book={book} update={update} />
        </div>
      </div>
    </main>
  );
}

function ProgressSlider({
  book,
  update,
}: {
  book: Book;
  update: (next: Book) => Promise<boolean>;
}) {
  const [progress, setProgress] = useState(book.progress);
  async function commit(value: number) {
    if (value !== book.progress && !(await update(withProgress(book, value))))
      setProgress(book.progress);
  }
  return (
    <label>
      Progress <span className="float-right">{progress}%</span>
      <input
        type="range"
        min={0}
        max={100}
        value={progress}
        onChange={(e) => setProgress(Number(e.target.value))}
        onPointerUp={(e) => commit(Number(e.currentTarget.value))}
        onKeyUp={(e) => commit(Number(e.currentTarget.value))}
        onBlur={(e) => commit(Number(e.currentTarget.value))}
      />
    </label>
  );
}

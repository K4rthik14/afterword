"use client";
import { useEffect, useState, useRef } from "react";
import Image from "next/image";
import {
  ArrowDownWideNarrow,
  BookOpen,
  ChevronDown,
  LayoutGrid,
  List,
  Mic,
  NotebookPen,
  Plus,
  Search,
} from "lucide-react";
import {
  addNote,
  Book,
  Journal,
  journalSchema,
  newBook,
  saveJournal,
  Status,
  statuses,
  storageKey,
} from "@/lib/journal";
import { SignOut } from "./account";
import { Backup } from "./backup";
import { request, message, Saving } from "./shared";
import { starter } from "@/lib/starter";
import { Books } from "@/components/books";
import {
  Cover,
  Dialog,
  LanguageSelect,
  Progress,
  StorageError,
} from "@/components/shared";
import { Reflection } from "@/components/reflection";
import { Details, Entry } from "@/components/details";

const filters = { all: "All books", ...statuses };
type Filter = Status | "all";
type Modal = "search" | "pick" | "add" | "reflect" | "settings";
type Account = { id: string; email: string };
function Settings({
  account,
  canImport,
  journal,
  save,
  close,
}: {
  account?: Account;
  canImport: boolean;
  journal: Journal;
  save: (next: Journal) => void;
  close: () => void;
}) {
  const [name, setName] = useState(journal.name);
  const [language, setLanguage] = useState(journal.language);
  const [clear, setClear] = useState(false);
  return (
    <Dialog title="Reader settings" close={close}>
      {account ? (
        <div>
          <p className="muted mb-2 break-all">Signed in as {account.email}</p>
          <SignOut />
        </div>
      ) : (
        <p>Your bookshelf and reflections are saved only in this browser.</p>
      )}
      <label>
        Display name
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={50}
        />
      </label>
      <label>
        Default spoken language
        <LanguageSelect value={language} change={setLanguage} />
      </label>
      {journal.books.some((book) => book.sample) && (
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={clear}
            onChange={(e) => setClear(e.target.checked)}
          />
          Remove untouched starter books
        </label>
      )}
      <Backup journal={journal} save={save} canImport={canImport} />
      <div className="actions">
        <button
          className="primary"
          disabled={!name.trim()}
          onClick={() =>
            save({
              name: name.trim(),
              language,
              books: journal.books.filter((b) => !clear || !b.sample),
            })
          }
        >
          Save settings
        </button>
      </div>
    </Dialog>
  );
}

export default function Shelf({
  account,
  initial,
}: {
  account?: Account;
  initial?: { journal: Journal; revision: number };
}) {
  const [revision, setRevision] = useState(initial?.revision ?? 0);
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);
  const lastSaved = useRef<string | null>(null);
  const [journal, setJournal] = useState<Journal>(initial?.journal ?? starter);
  const [ready, setReady] = useState(!!account);
  const [error, setError] = useState("");
  const [modal, setModal] = useState<Modal>();
  const [selected, setSelected] = useState<string>();
  const [recordId, setRecordId] = useState<string>();
  const [tab, setTab] = useState<Filter>("all");
  const [list, setList] = useState(false);
  const [sort, setSort] = useState("recent");
  const [timeline, setTimeline] = useState(false);
  useEffect(() => {
    function read() {
      try {
        const raw = localStorage.getItem(storageKey);
        lastSaved.current = raw;
        setJournal(
          raw === null ? starter : journalSchema.parse(JSON.parse(raw)),
        );
        setReady(true);
      } catch {
        setError(
          "Your saved bookshelf could not be read. Check browser storage before saving.",
        );
        setReady(false);
      }
    }
    if (!account) read();
    const channel =
      account && "BroadcastChannel" in window
        ? new BroadcastChannel("afterword-account")
        : null;
    if (channel) channel.onmessage = () => window.location.replace("/");
    function restore(e: PageTransitionEvent) {
      if (e.persisted && account) window.location.reload();
    }
    window.addEventListener("pageshow", restore);
    function shortcut(e: KeyboardEvent) {
      if (
        !pending.current &&
        e.key === "/" &&
        !document.querySelector("dialog[open]") &&
        !e.metaKey &&
        !e.ctrlKey
      ) {
        e.preventDefault();
        setModal("search");
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => {
      window.removeEventListener("keydown", shortcut);
      channel?.close();
      window.removeEventListener("pageshow", restore);
    };
  }, [account]);
  async function persist(next: Journal) {
    if (!ready || pending.current) return false;
    if (account) {
      pending.current = true;
      setSaving(true);
      try {
        const result = await request<{ revision: number }>(
          "journal",
          { readerId: account.id, revision, journal: next },
          AbortSignal.timeout(20000),
        );
        setRevision(result.revision);
        setJournal(next);
        setError("");
        return true;
      } catch (err) {
        setError(message(err));
        return false;
      } finally {
        pending.current = false;
        setSaving(false);
      }
    }
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw !== lastSaved.current) {
        setError(
          "This shelf changed in another tab. Copy any unsaved text, then refresh.",
        );
        return false;
      }
      lastSaved.current = saveJournal(localStorage, next);
      setJournal(next);
      setError("");
      return true;
    } catch {
      setError("Unable to save. Check your browser storage and try again.");
      return false;
    }
  }
  function update(book: Book) {
    return persist({
      ...journal,
      books: journal.books.map((b) => (b.id === book.id ? book : b)),
    });
  }
  const books = journal.books;
  const book = books.find((b) => b.id === selected);
  const target = books.find((b) => b.id === recordId);
  const visible = books.filter((b) => tab === "all" || b.status === tab);
  if (sort === "title") visible.sort((a, b) => a.title.localeCompare(b.title));
  if (sort === "author")
    visible.sort((a, b) => a.author.localeCompare(b.author));
  if (sort === "progress") visible.sort((a, b) => b.progress - a.progress);
  const entries = journal.books
    .flatMap((book) => book.notes.map((note) => ({ book, note })))
    .sort((a, b) => b.note.date.localeCompare(a.note.date));
  function close() {
    setModal(undefined);
    if (ready) setError("");
  }
  function open(book?: Book, showTimeline = false) {
    close();
    setSelected(book?.id);
    setTimeline(showTimeline);
    window.scrollTo(0, 0);
  }
  function reflect(current: Book) {
    setRecordId(current.id);
    setModal("reflect");
  }
  const create = () => setModal(books.length ? "pick" : "add");
  return (
    <StorageError.Provider value={error}>
      <Saving.Provider value={saving}>
        {saving && (
          <div className="saving" role="status">
            <span>Saving…</span>
          </div>
        )}
        <header>
          <div className="container-page masthead">
            <button onClick={() => open()} className="wordmark">
              <Image src="/icon.svg" width={37} height={35} alt="" />
              Afterword
            </button>
            <nav>
              <button
                aria-current={!timeline ? "page" : undefined}
                onClick={() => open()}
              >
                <BookOpen />
                Bookshelf
              </button>
              <button
                aria-current={timeline ? "page" : undefined}
                onClick={() => open(undefined, true)}
              >
                <NotebookPen />
                Reflections
              </button>
            </nav>
            <div className="utilities">
              <button
                aria-label="Search books"
                className="find"
                onClick={() => setModal("search")}
              >
                <Search />
                <span>Search books</span>
                <kbd>/</kbd>
              </button>
              <button
                aria-label="Reader settings"
                title="Reader settings"
                className="avatar"
                onClick={() => setModal("settings")}
              >
                {Array.from(journal.name)[0].toUpperCase()}
              </button>
            </div>
          </div>
        </header>
        {error && (
          <p role="alert" className="error storage">
            {error}
          </p>
        )}
        {book ? (
          <Details
            book={book}
            update={update}
            reflect={() => reflect(book)}
            back={() => open()}
            remove={async () => {
              if (
                confirm(
                  "Remove this book, all its reflections and its review?",
                ) &&
                (await persist({
                  ...journal,
                  books: books.filter((b) => b.id !== book.id),
                }))
              )
                open();
            }}
          />
        ) : (
          <main className="container-page">
            <section className="hero">
              <div className="intro">
                <h1>{timeline ? "Reflections" : "My bookshelf"}</h1>
                <p>Say what stayed with you.</p>
                <div className="flex gap-3">
                  <button className="primary" onClick={create}>
                    <Mic />
                    New reflection
                  </button>
                  <button className="secondary" onClick={() => setModal("add")}>
                    <Plus />
                    Add book
                  </button>
                </div>
              </div>
              <Image
                className="landscape"
                src="/reading.webp"
                width={2172}
                height={724}
                alt=""
                unoptimized
                loading="eager"
              />
            </section>
            {timeline ? (
              <div className="timeline">
                {entries.map(({ note, book }) => (
                  <Entry
                    key={note.id}
                    book={book}
                    note={note}
                    update={update}
                    open={() => open(book)}
                  />
                ))}
                {!entries.length && (
                  <div className="empty">
                    <h2>Your journal awaits</h2>
                    <p>
                      Start a reflection to save your first reading session.
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <>
                <div className="toolbar">
                  <div className="tabs">
                    {(Object.keys(filters) as Filter[]).map((key) => (
                      <button
                        key={key}
                        aria-pressed={tab === key}
                        onClick={() => setTab(key)}
                      >
                        {filters[key]}{" "}
                        <span>
                          {key === "all"
                            ? books.length
                            : books.filter((b) => b.status === key).length}
                        </span>
                      </button>
                    ))}
                  </div>
                  <div className="view-options">
                    <div className="sorting">
                      <ArrowDownWideNarrow />
                      <select
                        aria-label="Sort books"
                        value={sort}
                        onChange={(e) => setSort(e.target.value)}
                      >
                        <option value="recent">Recently added</option>
                        <option value="title">Title</option>
                        <option value="author">Author</option>
                        <option value="progress">Progress</option>
                      </select>
                      <ChevronDown />
                    </div>
                    <div className="views">
                      <button
                        aria-label="Grid view"
                        aria-pressed={!list}
                        onClick={() => setList(false)}
                      >
                        <LayoutGrid />
                      </button>
                      <button
                        aria-label="List view"
                        aria-pressed={list}
                        onClick={() => setList(true)}
                      >
                        <List />
                      </button>
                    </div>
                  </div>
                </div>
                <div className={list ? "shelf list-view" : "shelf"}>
                  {visible.map((item) => (
                    <button
                      key={item.id}
                      className="volume"
                      title={item.title}
                      onClick={() => open(item)}
                    >
                      <Cover book={item} />
                      <span className="byline">
                        <strong>{item.title}</strong>
                        <span>{item.author}</span>
                      </span>
                      <Progress book={item} />
                    </button>
                  ))}
                </div>
                {!visible.length && (
                  <div className="empty">
                    <h2>No books here yet</h2>
                    <button
                      className="link mt-4"
                      onClick={() => setModal("add")}
                    >
                      <Plus />
                      Add a book
                    </button>
                  </div>
                )}
                {books.some((b) => b.sample) && (
                  <footer>
                    Includes starter books and sample progress.{" "}
                    <button onClick={() => setModal("settings")}>
                      Manage shelf
                    </button>
                  </footer>
                )}
              </>
            )}
          </main>
        )}
        {modal === "settings" && (
          <Settings
            account={account}
            canImport={!!account && revision === 0}
            journal={journal}
            save={async (next) => {
              if (await persist(next)) {
                setTab("all");
                close();
              }
            }}
            close={close}
          />
        )}
        {(modal === "add" || modal === "pick" || modal === "search") && (
          <Books
            key={modal}
            mode={modal}
            books={books}
            choose={(b) => (modal === "pick" ? reflect(b) : open(b))}
            add={async (info, status) => {
              const b = newBook(info, status);
              if (await persist({ ...journal, books: [b, ...books] })) {
                setTab("all");
                open(b);
              }
            }}
            search={() => setModal("add")}
            close={close}
          />
        )}
        {modal === "reflect" && target && (
          <Reflection
            book={target}
            language={journal.language}
            close={close}
            save={async (note) => {
              if (await update(addNote(target, note))) open(target);
            }}
          />
        )}
      </Saving.Provider>
    </StorageError.Provider>
  );
}

import { useEffect, useState } from "react";
import { Book, BookInfo, findBook, Status, statuses } from "@/lib/journal";
import { Plus, Search, ChevronRight, LoaderCircle } from "lucide-react";
import { BookRow, Dialog, message, request } from "./shared";

export function Books({
  books,
  mode,
  choose,
  add,
  close,
  search,
}: {
  books: Book[];
  mode: "pick" | "add" | "search";
  choose: (book: Book) => void;
  add: (info: BookInfo, status: Status) => void;
  close: () => void;
  search: () => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<BookInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [manual, setManual] = useState(false);
  const [selected, setSelected] = useState<BookInfo>();
  const [status, setStatus] = useState<Status>("reading");
  const term = query.trim();
  const local = books.filter((book) =>
    (book.title + " " + book.author).toLowerCase().includes(term.toLowerCase()),
  );
  useEffect(() => {
    if (mode === "pick" || !term || manual) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      request<BookInfo[]>(
        "books?q=" + encodeURIComponent(term),
        undefined,
        ctrl.signal,
      )
        .then((list) => {
          if (!ctrl.signal.aborted) setResults(list);
        })
        .catch((err) => {
          if (!ctrl.signal.aborted) setError(message(err));
        })
        .finally(() => {
          if (!ctrl.signal.aborted) setLoading(false);
        });
    }, 500);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [term, mode, manual, attempt]);
  function select(info: BookInfo) {
    const book = findBook(books, info);
    if (book) choose(book);
    else setSelected(info);
  }
  if (selected)
    return (
      <Dialog title="Add to bookshelf" close={close}>
        <BookRow book={selected} />
        <label>
          Reading status
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as Status)}
          >
            {Object.entries(statuses).map(([id, title]) => (
              <option value={id} key={id}>
                {title}
              </option>
            ))}
          </select>
        </label>
        <div className="actions">
          <button className="secondary" onClick={() => setSelected(undefined)}>
            Back
          </button>
          <button className="primary" onClick={() => add(selected, status)}>
            <Plus />
            Add book
          </button>
        </div>
      </Dialog>
    );
  if (manual)
    return (
      <Dialog title="Enter book details" close={close}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const title = String(data.get("title")).trim();
            if (title)
              select({
                id: crypto.randomUUID(),
                title,
                author: String(data.get("author")).trim() || "Unknown author",
                cover: null,
                year: null,
              });
          }}
        >
          <label>
            Title
            <input required name="title" defaultValue={query} maxLength={250} />
          </label>
          <label>
            Author
            <input name="author" maxLength={200} />
          </label>
          <div className="actions">
            <button
              type="button"
              className="secondary"
              onClick={() => setManual(false)}
            >
              Back
            </button>
            <button className="primary">Continue</button>
          </div>
        </form>
      </Dialog>
    );
  const matches = results.filter((b) => !findBook(books, b));
  function row(info: BookInfo) {
    return (
      <button className="result" key={info.id} onClick={() => select(info)}>
        <BookRow book={info} />
        {findBook(books, info) ? <ChevronRight /> : <Plus />}
      </button>
    );
  }
  return (
    <Dialog
      title={
        mode === "pick"
          ? "Choose a book"
          : mode === "search"
            ? "Search books"
            : "Add a book"
      }
      close={close}
    >
      <div className="searchbox">
        <Search size={19} />
        <input
          autoFocus
          type="search"
          aria-label="Title or author"
          placeholder="Search by title or author"
          maxLength={160}
          value={query}
          onChange={(e) => {
            if (term !== e.target.value.trim()) {
              setLoading(true);
              setResults([]);
              setError("");
            }
            setQuery(e.target.value);
          }}
        />
      </div>
      {mode === "pick" || (mode === "search" && local.length > 0) ? (
        <>
          <h3>On your shelf</h3>
          {local.map(row)}
          {!local.length && <p>No matching books.</p>}
        </>
      ) : null}
      {mode === "pick" ? (
        <button className="link mt-5" onClick={search}>
          <Plus />
          Add a book
        </button>
      ) : (
        <>
          <h3>Open Library</h3>
          {!term ? (
            <p className="muted">
              Search millions of books to add to your shelf.
            </p>
          ) : loading ? (
            <p role="status" className="flex gap-2">
              <LoaderCircle className="animate-spin" />
              Searching…
            </p>
          ) : error ? (
            <>
              <p role="alert" className="error">
                {error}
              </p>
              <button
                className="link mt-3 block!"
                onClick={() => {
                  setError("");
                  setLoading(true);
                  setAttempt(attempt + 1);
                }}
              >
                Retry search
              </button>
            </>
          ) : (
            <>
              {mode === "add" &&
                results.filter((b) => findBook(books, b)).map(row)}
              {matches.map(row)}
              {!results.length && (
                <p>No books found. Try a different spelling.</p>
              )}
            </>
          )}
          <button className="link mt-5" onClick={() => setManual(true)}>
            <Plus />
            Enter book manually
          </button>
        </>
      )}
    </Dialog>
  );
}

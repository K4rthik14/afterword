import Image from "next/image";
import { useRef, useEffect, useState, createContext, useContext } from "react";
import { X, BookOpen, Bookmark, Check } from "lucide-react";
import { BookInfo, Book, Language, languages, statuses } from "@/lib/journal";

export function Cover({ book }: { book: BookInfo }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="cover">
      {book.cover && !failed ? (
        <Image
          unoptimized
          src={book.cover}
          alt=""
          fill
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="cloth" aria-hidden="true">
          <BookOpen />
          {book.title}
          <small>{book.author}</small>
        </span>
      )}
    </span>
  );
}
export function BookRow({ book }: { book: BookInfo }) {
  return (
    <span className="book-row">
      <Cover book={book} />
      <span>
        <strong>{book.title}</strong>
        <span className="muted block">
          {book.author}
          {book.year ? " · " + book.year : ""}
        </span>
      </span>
    </span>
  );
}
export function Progress({ book }: { book: Book }) {
  return book.status === "reading" ? (
    <span className="progress">
      <span>
        <i style={{ width: book.progress + "%" }} />
      </span>
      {book.progress}%
    </span>
  ) : (
    <span className={"status " + book.status}>
      {book.status === "finished" ? (
        <Check size={15} />
      ) : (
        <Bookmark size={14} />
      )}
      {statuses[book.status]}
    </span>
  );
}
export const Saving = createContext(false);
export const StorageError = createContext("");
export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const error = useContext(StorageError);
  const saving = useContext(Saving);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = ref.current!;
    element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!saving) close();
      }}
    >
      <fieldset disabled={saving} className="min-w-0">
        <div className="modal-heading">
          <h2 id="dialog-title">{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X size={21} />
          </button>
        </div>
        {children}
      </fieldset>
      {saving && (
        <p role="status" className="sticky bottom-0 bg-[var(--paper)] py-2">
          Saving…
        </p>
      )}
      {error && (
        <p className="error sticky bottom-0" role="alert">
          {error}
        </p>
      )}
    </dialog>
  );
}
export function LanguageSelect({
  value,
  change,
  disabled,
}: {
  value: Language;
  change: (code: Language) => void;
  disabled?: boolean;
}) {
  return (
    <select
      aria-label="Spoken language"
      disabled={disabled}
      value={value}
      onChange={(e) => change(e.target.value as Language)}
    >
      <option value="unknown">Auto-detect</option>
      {Object.entries(languages).map(([code, name]) => (
        <option value={code} key={code}>
          {name}
        </option>
      ))}
    </select>
  );
}
export function message(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}
export async function request<T>(
  path: string,
  data?: object,
  signal?: AbortSignal,
): Promise<T> {
  const res = await fetch("/api/" + path, {
    method: data ? "POST" : "GET",
    signal,
    headers:
      data && !(data instanceof FormData)
        ? { "Content-Type": "application/json" }
        : undefined,
    body: data instanceof FormData ? data : JSON.stringify(data),
  });
  const result = await res.json().catch(() => null);
  if (!res.ok || result === null)
    throw new Error(result?.error || "Request failed. Please try again.");
  return result;
}

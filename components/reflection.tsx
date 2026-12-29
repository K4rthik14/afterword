import { useEffect, useState, useRef } from "react";
import { Check, Volume2, ArrowRight, LoaderCircle } from "lucide-react";
import { Book, Note, Fields, sections, Language } from "@/lib/journal";
import { BookRow, Dialog, LanguageSelect, message, request } from "./shared";
import { useRecording } from "./recording";

export function NoteFields({
  fields,
  change,
}: {
  fields: Fields;
  change: (fields: Fields) => void;
}) {
  return (
    <>
      {(Object.keys(sections) as (keyof Fields)[]).map((k) => (
        <label key={k}>
          {sections[k]}
          {k !== "reflection" && <small> · optional</small>}
          <textarea
            dir="auto"
            rows={k === "reflection" ? 4 : 2}
            value={fields[k]}
            onChange={(e) => change({ ...fields, [k]: e.target.value })}
          />
        </label>
      ))}
    </>
  );
}

export function Reflection({
  book,
  language,
  close,
  save,
}: {
  book: Book;
  language: Language;
  close: () => void;
  save: (note: Note) => void;
}) {
  const [code, setCode] = useState(language);
  const [detected, setDetected] = useState<Language>("unknown");
  const [text, setText] = useState("");
  const [spoken, setSpoken] = useState<Language>("unknown");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Fields>();
  const audio = useRef<HTMLAudioElement | null>(null);
  const live = useRef(false);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
      audio.current?.pause();
    };
  }, []);
  const effective = code === "unknown" ? detected : code;
  const recording = useRecording((clip, lang) => {
    if (lang) setDetected(lang);
    const update = question ? setAnswer : setText;
    update((prev) => [prev.trim(), clip].filter(Boolean).join(" "));
  });
  const busy = !!pending || recording.stage !== "idle";
  const passages = [text.trim(), answer.trim()].filter(Boolean);
  async function process(task: "question" | "note" | "speak") {
    setError("");
    setPending(
      task === "question"
        ? "Finding a question…"
        : task === "note"
          ? "Organizing your thoughts…"
          : "Preparing audio…",
    );
    try {
      if (task === "speak") {
        audio.current?.pause();
        const { audio: base64 } = await request<{ audio: string }>("speak", {
          text: question,
          language_code: spoken,
        });
        if (live.current) {
          audio.current = new Audio("data:audio/wav;base64," + base64);
          await audio.current.play();
        }
      } else {
        const data = { task, title: book.title, language: effective, passages };
        if (task === "question") {
          const result = await request<{
            question: string;
            language: Language;
          }>("reflect", data);
          setSpoken(effective === "unknown" ? result.language : effective);
          setQuestion(result.question);
        } else setFields(await request<Fields>("reflect", data));
        recording.reset();
      }
    } catch (e) {
      setError(message(e));
    } finally {
      setPending("");
    }
  }
  function exit() {
    if ((text || answer || busy) && !confirm("Discard this reflection?"))
      return;
    close();
  }
  return (
    <Dialog title={fields ? "Edit reflection" : "New reflection"} close={exit}>
      <BookRow book={book} />
      {fields ? (
        <>
          <NoteFields fields={fields} change={setFields} />
          <div className="actions">
            <button
              className="secondary"
              onClick={() => {
                if (
                  confirm(
                    "Return to the transcript and discard these note edits?",
                  )
                )
                  setFields(undefined);
              }}
            >
              Back
            </button>
            <button
              className="primary"
              disabled={!fields.reflection.trim()}
              onClick={() =>
                save({
                  ...fields,
                  id: crypto.randomUUID(),
                  date: new Date().toISOString(),
                  transcript: text,
                  question,
                  answer,
                })
              }
            >
              <Check />
              Save reflection
            </button>
          </div>
        </>
      ) : (
        <>
          {question && (
            <>
              <details>
                <summary>Your transcript</summary>
                <p dir="auto">{text}</p>
              </details>
              <h3>Follow-up question</h3>
              <p className="prompt" dir="auto">
                {question}
              </p>
              {spoken !== "unknown" && (
                <button
                  className="link mt-2"
                  disabled={busy}
                  onClick={() => process("speak")}
                >
                  <Volume2 />
                  Listen
                </button>
              )}
            </>
          )}
          <div className="flex items-center justify-between mt-5 gap-3">
            <span className="font-medium">Spoken language</span>
            <LanguageSelect value={code} disabled={busy} change={setCode} />
          </div>
          <div
            onClickCapture={() => {
              audio.current?.pause();
              setError("");
            }}
          >
            {recording.controls(code, !!pending)}
          </div>
          <label>
            {question ? "Your answer" : "Your transcript"}
            <textarea
              rows={4}
              dir="auto"
              disabled={!!pending}
              value={question ? answer : text}
              placeholder={
                question
                  ? "Speak or type your answer…"
                  : "What stayed with you? Speak or type here…"
              }
              onChange={(e) => (question ? setAnswer : setText)(e.target.value)}
            />
          </label>
          <small>
            Sarvam processes recordings and any text you ask it to organize.
            Audio is discarded after transcription.
          </small>
          {pending && (
            <div className="flex items-center gap-2 mt-3" role="status">
              <LoaderCircle className="animate-spin" size={17} />
              {pending}
            </div>
          )}
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <div className="actions">
            {question ? (
              <button
                className="secondary"
                disabled={busy}
                onClick={() => {
                  if (answer && !confirm("Discard your answer?")) return;
                  audio.current?.pause();
                  setQuestion("");
                  setAnswer("");
                  recording.reset();
                  setError("");
                }}
              >
                Back
              </button>
            ) : (
              <button
                className="secondary"
                disabled={busy || !text.trim()}
                onClick={() => process("question")}
              >
                Ask a follow-up
              </button>
            )}
            <button
              className="primary"
              disabled={busy || !text.trim()}
              onClick={() => {
                audio.current?.pause();
                void process("note");
              }}
            >
              Organize note
              <ArrowRight />
            </button>
          </div>
          <button
            className="link mt-4"
            disabled={busy || !text.trim()}
            onClick={() => {
              audio.current?.pause();
              setError("");
              setFields({
                reflection: passages.join("\n\n"),
                insight: "",
                takeaway: "",
              });
            }}
          >
            Use my words as-is
          </button>
        </>
      )}
    </Dialog>
  );
}

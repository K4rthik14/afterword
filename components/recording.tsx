import { useEffect, useRef, useState } from "react";
import { Mic, Square, LoaderCircle, RotateCcw } from "lucide-react";
import { Language, languageCode } from "@/lib/journal";
import { message, request } from "./shared";

type Stage = "idle" | "requesting" | "recording" | "transcribing";
export function useRecording(onText: (text: string, code?: Language) => void) {
  const [stage, setStage] = useState<Stage>("idle");
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState<Blob>();
  const active = useRef<MediaRecorder | null>(null);
  const mounted = useRef(false);
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clearInterval(timer.current);
      const recorder = active.current;
      if (recorder) {
        recorder.onstop = null;
        if (recorder.state !== "inactive") recorder.stop();
        recorder.stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);
  async function upload(blob: Blob, language: Language) {
    setStage("transcribing");
    setError("");
    setRetry(undefined);
    try {
      const data = new FormData();
      data.append("file", blob, "reflection");
      data.append("language", language);
      const result = await request<{
        transcript: string;
        language_code: string | null;
      }>("transcribe", data);
      onText(
        result.transcript,
        languageCode.safeParse(result.language_code).data,
      );
    } catch (e) {
      setError(message(e));
      setRetry(blob);
    } finally {
      setStage("idle");
    }
  }
  async function start(language: Language) {
    setError("");
    setRetry(undefined);
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setError(
        "Recording needs HTTPS or localhost and a browser with microphone support. You can type below.",
      );
      return;
    }
    setStage("requesting");
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const mimeType = [
        "audio/webm;codecs=opus",
        "audio/mp4",
        "audio/ogg;codecs=opus",
        "audio/webm",
      ].find((type) => MediaRecorder.isTypeSupported(type));
      if (!mimeType) throw new Error("Unsupported audio");
      const recorder = new MediaRecorder(stream, { mimeType });
      active.current = recorder;
      const chunks: Blob[] = [];
      let failed = false;
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      recorder.onerror = () => {
        failed = true;
      };
      recorder.onstop = () => {
        clearInterval(timer.current);
        recorder.stream.getTracks().forEach((track) => track.stop());
        active.current = null;
        if (failed || !chunks.length) {
          setStage("idle");
          setError("No audio captured. Check your microphone and try again.");
          return;
        }
        void upload(
          new Blob(chunks, { type: mimeType.split(";")[0] }),
          language,
        );
      };
      recorder.start();
      setSeconds(0);
      setStage("recording");
      const started = Date.now();
      timer.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - started) / 1000);
        setSeconds(elapsed);
        if (elapsed >= 28 && recorder.state === "recording") recorder.stop();
      }, 200);
    } catch (e) {
      stream?.getTracks().forEach((track) => track.stop());
      setStage("idle");
      setError(
        e instanceof DOMException && e.name === "NotAllowedError"
          ? "Microphone access was denied. Allow access in your browser settings, or type below."
          : "Cannot record. Check your microphone or type below.",
      );
    }
  }
  function controls(language: Language, disabled: boolean) {
    const recording = stage === "recording";
    return (
      <div className="recorder">
        <button
          className={"record " + (recording ? "live" : "")}
          disabled={disabled || (!recording && stage !== "idle")}
          aria-label={recording ? "Stop recording" : "Start recording"}
          onClick={() => {
            if (recording) {
              if (active.current?.state === "recording") active.current.stop();
            } else void start(language);
          }}
        >
          {recording ? (
            <Square fill="currentColor" />
          ) : stage === "idle" ? (
            <Mic size={30} />
          ) : (
            <LoaderCircle className="animate-spin" />
          )}
        </button>
        <p role="status">
          {recording
            ? "Stop recording · 0:" + String(seconds).padStart(2, "0")
            : stage === "transcribing"
              ? "Transcribing…"
              : stage === "requesting"
                ? "Waiting for microphone…"
                : "Tap to record"}
        </p>
        <small>28 seconds per clip · Record again to add more</small>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {retry && (
          <button
            className="link mt-2"
            disabled={disabled}
            onClick={() => upload(retry, language)}
          >
            <RotateCcw />
            Retry transcription
          </button>
        )}
      </div>
    );
  }
  return {
    stage,
    controls,
    reset() {
      setError("");
      setRetry(undefined);
    },
  };
}

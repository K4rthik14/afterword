"use client";
import Image from "next/image";
import { useState, useEffect } from "react";
import { ArrowRight, LogOut, Mail, LoaderCircle } from "lucide-react";

async function authenticate(path: string, data: object) {
  const response = await fetch("/api/auth/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (response.status === 429)
    throw new Error("Too many attempts. Please wait a minute and try again.");
  if (!response.ok)
    throw new Error(
      path === "sign-in/email-otp" && response.status === 400
        ? "That code is invalid or expired. Check your email or request a new code."
        : "We couldn’t complete this request. Please try again.",
    );
}

export function SignIn({ unavailable }: { unavailable?: string }) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [delay, setDelay] = useState(0);
  useEffect(() => {
    if (delay > 0) {
      const timer = setTimeout(() => setDelay(delay - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [delay]);
  async function submit(verify: boolean) {
    setError("");
    setBusy(true);
    try {
      if (verify) {
        await authenticate("sign-in/email-otp", { email, otp: code });
        window.location.replace("/");
        return;
      }
      await authenticate("email-otp/send-verification-otp", {
        email: email.trim(),
        type: "sign-in",
      });
      setEmail(email.trim());
      setCode("");
      setSent(true);
      setDelay(45);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Check your connection and try again.",
      );
    }
    setBusy(false);
  }
  return (
    <main className="account-page container-page">
      <div className="wordmark">
        <Image src="/icon.svg" width={37} height={35} alt="" />
        Afterword
      </div>
      <div className="account-layout">
        <section className="account-art">
          <h1>
            Say what stayed
            <br />
            <em>with you.</em>
          </h1>
          <Image
            src="/reading.webp"
            unoptimized
            width={2172}
            height={724}
            alt=""
            loading="eager"
          />
        </section>
        <section className="account-form">
          <h2>
            {unavailable
              ? "Journal unavailable"
              : sent
                ? "Check your inbox"
                : "Open your journal"}
          </h2>
          {unavailable ? (
            <>
              <p className="muted">{unavailable}</p>
              <button className="secondary" onClick={() => location.reload()}>
                Try again
              </button>
            </>
          ) : (
            <>
              <p className="muted">
                {sent ? (
                  <>
                    Enter the six-digit code sent to <strong>{email}</strong>.
                    It expires in five minutes.
                  </>
                ) : (
                  "Sign in or create an account with your email. Your books and reflections will follow you across devices."
                )}
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void submit(sent);
                }}
              >
                {sent ? (
                  <label>
                    Sign-in code
                    <input
                      key="code"
                      autoFocus
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      pattern="[0-9]{6}"
                      placeholder="000000"
                      maxLength={6}
                      required
                      value={code}
                      onChange={(e) =>
                        setCode(e.target.value.replace(/\D/g, ""))
                      }
                    />
                  </label>
                ) : (
                  <label>
                    Email address
                    <input
                      key="email"
                      type="email"
                      required
                      maxLength={254}
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                    />
                  </label>
                )}
                {error && (
                  <p className="error" role="alert">
                    {error}
                  </p>
                )}
                <button className="primary w-full mt-5" disabled={busy}>
                  {busy ? (
                    <LoaderCircle className="animate-spin" />
                  ) : sent ? (
                    <ArrowRight />
                  ) : (
                    <Mail />
                  )}
                  {sent ? "Verify and sign in" : "Email me a code"}
                </button>
              </form>
              {sent && (
                <div className="flex justify-between mt-5 gap-4">
                  <button
                    onClick={() => {
                      setSent(false);
                      setError("");
                      setCode("");
                    }}
                    className="link"
                    disabled={busy}
                  >
                    Change email
                  </button>
                  <button
                    className="link"
                    disabled={busy || delay > 0}
                    onClick={() => submit(false)}
                  >
                    Resend code{delay > 0 ? " (" + delay + "s)" : ""}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </main>
  );
}

export function SignOut() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  return (
    <>
      <button
        className="link"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await authenticate("sign-out", {});
            if ("BroadcastChannel" in window) {
              const channel = new BroadcastChannel("afterword-account");
              channel.postMessage("signed-out");
              channel.close();
            }
            window.location.replace("/");
          } catch {
            setError(true);
            setBusy(false);
          }
        }}
      >
        <LogOut />
        {busy ? "Signing out…" : "Sign out"}
      </button>
      {error && (
        <p className="error" role="alert">
          Sign-out failed. Check your connection and try again.
        </p>
      )}
    </>
  );
}

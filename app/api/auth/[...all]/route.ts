import { toNextJsHandler } from "better-auth/next-js";
import { auth, accountMode } from "@/lib/auth";

const endpoints = new Set([
  "/api/auth/email-otp/send-verification-otp",
  "/api/auth/sign-in/email-otp",
  "/api/auth/sign-out",
]);
export async function POST(req: Request) {
  const path = new URL(req.url).pathname;
  if (!endpoints.has(path)) return new Response(null, { status: 404 });
  if (accountMode() !== "account") return new Response(null, { status: 503 });
  if (req.headers.get("origin") !== process.env.BETTER_AUTH_URL)
    return new Response(null, { status: 403 });
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return new Response(null, { status: 415 });
  if (path.endsWith("send-verification-otp")) {
    const data = await req
      .clone()
      .json()
      .catch(() => null);
    if (data?.type !== "sign-in") return new Response(null, { status: 400 });
  }
  const response = await toNextJsHandler(auth()).POST(req);
  // Keep the session token in its HttpOnly cookie. The UI needs only the status.
  const headers = new Headers({ "Cache-Control": "no-store" });
  for (const value of response.headers.getSetCookie())
    headers.append("Set-Cookie", value);
  const retry = response.headers.get("retry-after");
  if (retry) headers.set("Retry-After", retry);
  return new Response(null, { status: response.status, headers });
}

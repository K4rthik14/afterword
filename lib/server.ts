import { z } from "zod";
export class RequestError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export async function handle(action: () => Promise<unknown>) {
  try {
    return Response.json(await action(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof RequestError)
      return Response.json({ error: error.message }, { status: error.status });
    if (
      error instanceof Error &&
      ["TimeoutError", "AbortError"].includes(error.name)
    )
      return Response.json(
        { error: "This took too long. Please try again." },
        { status: 504 },
      );
    return Response.json(
      {
        error:
          "The service could not return a usable response. Please try again.",
      },
      { status: 502 },
    );
  }
}
export async function body<T>(
  request: Request,
  schema: z.ZodType<T>,
  maxBytes = 1000000,
): Promise<T> {
  if (Number(request.headers.get("content-length")) > maxBytes)
    throw new RequestError("The request is too large to save.", 413);
  const raw = await request.text();
  if (Buffer.byteLength(raw) > maxBytes)
    throw new RequestError("The request is too large to save.", 413);
  const result = schema.safeParse(parse(raw));
  if (!result.success)
    throw new RequestError("Check your text and language and try again.");
  return result.data;
}
export function parse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}
export async function sarvam(
  path: string,
  data: FormData | Record<string, unknown>,
) {
  const key = process.env.SARVAM_API_KEY;
  if (!key)
    throw new RequestError(
      "Sarvam is not configured. Set SARVAM_API_KEY on the server or continue by hand.",
      503,
    );
  const headers = new Headers({ "api-subscription-key": key });
  if (!(data instanceof FormData))
    headers.set("Content-Type", "application/json");
  const res = await fetch("https://api.sarvam.ai" + path, {
    method: "POST",
    headers,
    body: data instanceof FormData ? data : JSON.stringify(data),
    signal: AbortSignal.timeout(45000),
    cache: "no-store",
  });
  if (!res.ok) {
    if (res.status === 429)
      throw new RequestError(
        "Sarvam is busy. Please try again in a minute.",
        429,
      );
    if ([401, 402, 403].includes(res.status))
      throw new RequestError("Check the server’s Sarvam key and credits.", 503);
    if (res.status === 400 && path === "/speech-to-text")
      throw new RequestError(
        "Could not read this audio. Try a shorter recording or type your thoughts.",
      );
    throw new RequestError(
      "Sarvam could not complete this request. Try again or continue by hand.",
      502,
    );
  }
  return res.json() as Promise<unknown>;
}

import { accountMode, reader } from "./auth";
import { database } from "./database";
import { RequestError } from "./server";

export async function authorize(request: Request) {
  const mode = accountMode();
  if (mode === "local") {
    const url = new URL(request.url);
    const host = request.headers.get("host") ?? url.host;
    const origin = url.protocol + "//" + host;
    if (
      !/^(127\.0\.0\.1|localhost|\[::1\])(:[0-9]+)?$/.test(host) ||
      (request.headers.has("origin") &&
        request.headers.get("origin") !== origin)
    )
      throw new RequestError("Open Afterword on localhost.", 403);
    return null;
  }
  if (mode !== "account")
    throw new RequestError("Reader accounts are unavailable.", 503);
  if (
    request.method !== "GET" &&
    request.headers.get("origin") !== process.env.BETTER_AUTH_URL
  )
    throw new RequestError("Use the configured Afterword site.", 403);
  const user = await reader(request.headers);
  if (!user)
    throw new RequestError(
      "Your session has expired. Sign in again in a new tab, then retry.",
      401,
    );
  return user;
}

// One atomic PostgreSQL write across instances. Keep one counter row per reader.
export async function chargeUsage(userId: string) {
  const result = await database().query(
    `
 INSERT INTO ai_usage AS u (user_id, day_start, daily_count, minute_start, minute_count)
 VALUES ($1,(now() at time zone 'UTC')::date,1,date_trunc('minute',now()),1)
 ON CONFLICT(user_id) DO UPDATE SET
 daily_count=CASE WHEN u.day_start=excluded.day_start THEN u.daily_count+1 ELSE 1 END,
 day_start=excluded.day_start,
 minute_count=CASE WHEN u.minute_start=excluded.minute_start THEN u.minute_count+1 ELSE 1 END,
 minute_start=excluded.minute_start
 WHERE (u.day_start<>excluded.day_start OR u.daily_count<120)
 AND (u.minute_start<>excluded.minute_start OR u.minute_count<15)
 `,
    [userId],
  );
  if (!result.rowCount)
    throw new RequestError(
      "Your AI request limit was reached. Try again next minute or after midnight UTC for the daily limit. You can still write by hand.",
      429,
    );
}

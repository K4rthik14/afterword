import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { once } from "node:events";
import { randomBytes, randomUUID } from "node:crypto";
import { chromium, expect, type Page } from "@playwright/test";
import { Pool } from "pg";

test("production sign-in, private synced notes, conflict handling, usage limits and logout", async (t) => {
  const connectionString = process.env.TEST_DATABASE_URL;
  assert.ok(
    connectionString,
    "Set TEST_DATABASE_URL to a migrated disposable database.",
  );
  const db = new Pool({ connectionString });
  t.after(() => db.end());
  const codes = new Map<string, string>();
  const mail = createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const { to, text } = JSON.parse(raw);
    const code = text.match(/\b\d{6}\b/)?.[0];
    codes.set(Array.isArray(to) ? to[0] : to, code);
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ id: randomUUID() }));
  });
  mail.listen(0, "127.0.0.1");
  await once(mail, "listening");
  t.after(() => {
    mail.close();
  });
  const address = mail.address();
  assert.ok(address && typeof address === "object");
  const origin = "http://127.0.0.1:3157";
  const server = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "-p",
      "3157",
      "-H",
      "127.0.0.1",
    ],
    {
      env: {
        ...process.env,
        NODE_ENV: "production",
        VERCEL: "",
        DATABASE_URL: connectionString,
        BETTER_AUTH_URL: origin,
        BETTER_AUTH_SECRET: randomBytes(40).toString("base64"),
        EMAIL_FROM: "Afterword <test@example.test>",
        SARVAM_API_KEY: "",
        RESEND_API_KEY: "test-only",
        RESEND_BASE_URL: "http://127.0.0.1:" + address.port,
      },
      stdio: "inherit",
    },
  );
  t.after(() => {
    server.kill();
  });
  for (let attempt = 0; attempt < 60; attempt++) {
    if (server.exitCode !== null) throw new Error("Production server stopped.");
    if (
      await fetch(origin)
        .then((res) => res.ok)
        .catch(() => false)
    )
      break;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH,
  });
  t.after(() => browser.close());
  const first = await browser.newPage();
  const second = await browser.newPage({
    viewport: { width: 390, height: 844 },
  });
  const email = randomUUID() + "@example.test";
  const other = randomUUID() + "@example.test";
  async function login(page: Page, address: string) {
    await page.goto(origin);
    if (process.env.TEST_SCREENSHOT_DIRECTORY)
      await page.screenshot({
        path:
          process.env.TEST_SCREENSHOT_DIRECTORY +
          "/login-" +
          page.viewportSize()?.width +
          ".png",
      });
    await page.getByLabel("Email address").fill(address);
    await page.getByRole("button", { name: "Email me a code" }).click();
    await expect(page.getByLabel("Sign-in code")).toBeVisible();
    const code = codes.get(address);
    assert.ok(code);
    await page.getByLabel("Sign-in code").fill(code);
    await page.getByText("Verify and sign in").click();
    await expect(page.getByText("My bookshelf")).toBeVisible();
  }
  const post = (page: Page, path: string, data: object) =>
    page.request.post(origin + "/api/" + path, { headers: { origin }, data });
  for (const route of ["journal", "transcribe", "reflect", "speak"])
    assert.equal((await post(first, route, {})).status(), 401);
  await login(first, email);
  const cookies = await first.context().cookies();
  assert.ok(
    cookies.some(
      (cookie) => cookie.httpOnly && cookie.name.includes("session_token"),
    ),
  );
  const readerId = (
    await db.query('SELECT id FROM "user" WHERE email=$1', [email])
  ).rows[0].id;
  await first.getByText("Norwegian Wood").click();
  await first.getByText("New reflection").click();
  await first
    .getByLabel("Your transcript")
    .fill("I want to read this chapter twice.");
  await first.getByText("Use my words as-is").click();
  await first.getByText("Save reflection").click();
  await expect(first.locator("article .prose")).toHaveText(
    "I want to read this chapter twice.",
  );
  assert.equal(
    await first.evaluate(() => localStorage.getItem("afterword.v1")),
    null,
  );
  const { data: journal } = (
    await db.query("select data from journals where user_id=$1", [readerId])
  ).rows[0];
  assert.equal(
    (await post(first, "journal", { readerId, revision: 0, journal })).status(),
    409,
  );
  assert.equal(
    (
      await first.request.post(origin + "/api/journal", {
        headers: { origin: "https://example.test" },
        data: {},
      })
    ).status(),
    403,
  );
  await db.query(
    "INSERT INTO ai_usage VALUES ($1,(now() at time zone 'UTC')::date,120,now(),0)",
    [readerId],
  );
  assert.equal(
    (
      await post(first, "speak", {
        text: "What stayed with you?",
        language_code: "en-IN",
      })
    ).status(),
    429,
  );
  await login(second, other);
  await second.evaluate(() =>
    localStorage.setItem(
      "afterword.v1",
      JSON.stringify({ name: "Sana", language: "ml-IN", books: [] }),
    ),
  );
  await second.getByLabel("Reader settings").click();
  await expect(second.getByLabel("Display name")).toHaveValue("Reader");
  await second.getByText("Import a previous journal").click();
  second.once("dialog", (d) => d.accept());
  await second.getByText("Import from this browser").click();
  await expect(second.getByLabel("Reader settings")).toHaveText("S");
  await second.reload();
  await expect(second.getByLabel("Reader settings")).toHaveText("S");
  await second.getByRole("navigation").getByText("Reflections").click();
  await expect(second.getByText("Your journal awaits")).toBeVisible();
  assert.equal(
    (
      await post(second, "journal", { readerId, revision: 1, journal })
    ).status(),
    403,
  );
  await first.getByLabel("Reader settings").click();
  await first.getByText("Sign out", { exact: true }).click();
  await expect(first.getByLabel("Email address")).toBeVisible();
  assert.equal((await post(first, "journal", {})).status(), 401);
  const third = await browser.newPage();
  await login(third, email);
  await third.getByRole("navigation").getByText("Reflections").click();
  await expect(third.locator(".prose")).toHaveText(
    "I want to read this chapter twice.",
  );
});

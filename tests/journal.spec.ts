import { test, expect } from "@playwright/test";

test("add, record, refine, persist and edit a review", async ({ page }) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.route("**/api/books?*", (route) =>
    route.fulfill({
      json: [
        {
          id: "/works/test",
          title: "A test book",
          year: 1980,
          author: "Author",
          cover: null,
        },
      ],
    }),
  );
  let initial = true;
  await page.route("**/api/transcribe", async (route) => {
    const payload = route.request().postDataBuffer();
    expect(payload?.length).toBeGreaterThan(500);
    expect(payload?.includes("ml-IN")).toBeTruthy();
    if (initial) {
      initial = false;
      return route.fulfill({ status: 429, json: { error: "Try again" } });
    }
    await route.fulfill({
      json: { transcript: "ഞാൻ വീണ്ടും വായിക്കും.", language_code: "ml-IN" },
    });
  });
  const text = "ഞാൻ വീണ്ടും വായിക്കും.";
  await page.route("**/api/reflect", (route) => {
    const data = route.request().postDataJSON();
    const { task, passages } = data;
    expect(passages).toContain(text);
    if (task === "note")
      expect(passages).toEqual([text, "The pace worked for me."]);
    const json =
      task === "question"
        ? { question: "എന്തുകൊണ്ട്?", language: "ml-IN" }
        : task === "note"
          ? { reflection: text, insight: passages[1], takeaway: "" }
          : { review: text };
    return route.fulfill({ json });
  });
  await page.route("**/api/speak", (route) => {
    expect(route.request().postDataJSON()).toEqual({
      text: "എന്തുകൊണ്ട്?",
      language_code: "ml-IN",
    });
    return route.fulfill({
      status: 503,
      json: { error: "Speech unavailable" },
    });
  });
  await page.goto("/");
  await button("Add book").click();
  await page.getByLabel("Title or author").fill("test");
  await page.getByRole("button", { name: /A test book/ }).click();
  await page.getByRole("dialog").getByText("Add book", { exact: true }).click();
  await button("New reflection").click();
  await page
    .getByLabel("Spoken language", { exact: true })
    .selectOption("ml-IN");
  await button("Start recording").click();
  await expect(button("Stop recording")).toBeVisible();
  await page.waitForTimeout(800);
  await button("Stop recording").click();
  await button("Retry transcription").click();
  await expect(page.getByLabel("Your transcript")).toHaveValue(text);
  await button("Ask a follow-up").click();
  await expect(page.getByText("എന്തുകൊണ്ട്?")).toBeVisible();
  await button("Listen").click();
  await expect(page.getByText("Speech unavailable")).toBeVisible();
  await page.getByLabel("Your answer").fill("The pace worked for me.");
  await button("Organize note").click();
  await page.getByLabel(/Takeaway/).fill("Read it again.");
  await button("Save reflection").click();
  await expect(page.getByText("Read it again.")).toBeVisible();
  await button("Write review").click();
  await button("Generate from reflections").click();
  await expect(page.getByRole("textbox")).toHaveValue(text);
  await page.getByRole("textbox").fill("My revised review");
  await button("Save review").click();
  await page.reload();
  await page.locator(".volume").filter({ hasText: "A test book" }).click();
  await expect(page.getByText("My revised review")).toBeVisible();
  await expect(page.getByText("Read it again.")).toBeVisible();
  await button("Edit").click();
  await page.getByLabel(/Takeaway/).fill("Updated.");
  await button("Save changes").click();
  await expect(page.getByText("Updated.")).toBeVisible();
});

test("mobile microphone denial and storage failure keep typed notes recoverable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 770 });
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException("denied", "NotAllowedError");
    };
    const save = Storage.prototype.setItem;
    let fail = true;
    Storage.prototype.setItem = function (k, v) {
      if (fail && k === "afterword.v1") {
        fail = false;
        throw new DOMException("full", "QuotaExceededError");
      }
      save.call(this, k, v);
    };
  });
  await page.goto("/");
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(375);
  await page.getByText("Norwegian Wood").click();
  await page.getByText("New reflection").click();
  await page.getByLabel("Start recording").click();
  await expect(page.getByText(/Microphone access was denied/)).toBeVisible();
  await page.getByLabel("Your transcript").fill("Keep these words.");
  await page.getByText("Use my words as-is").click();
  await page.getByText("Save reflection").click();
  await expect(
    page.getByRole("dialog").getByText(/Unable to save/),
  ).toBeVisible();
  await expect(page.getByLabel("What stayed with me")).toHaveValue(
    "Keep these words.",
  );
  await page.getByText("Save reflection").click();
  await expect(page.locator("article .prose")).toHaveText("Keep these words.");
});

import { test, expect } from "@playwright/test";

// Real frontend (no Tauri runtime). Verifies welcome rendering, CTA wiring (the
// fix/welcome-deadend change), graceful degradation when the desktop shell is absent,
// console health, and responsive layout. Each test gets a fresh context (clean localStorage).

function collectConsole(page: import("@playwright/test").Page) {
  const errors: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  return errors;
}

// Two CTAs, not three: "Take the tour" was removed in fix/welcome-deadend because
// the app ships no tour (the Help overlay is orphaned), so a tour button would be a
// fake control. The remaining two CTAs are both real.
test("welcome screen renders headline and two real CTAs", async ({ page }) => {
  const errors = collectConsole(page);
  await page.goto("/");
  await expect(page.locator(".fs-headline")).toBeVisible();
  await expect(page.getByRole("button", { name: /Open a fresh page/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /Import a notebook/i })).toBeVisible();
  await page.screenshot({ path: ".artifacts/shots/welcome-desktop.png", fullPage: true });
  expect(errors, `console errors: ${errors.join("\n")}`).toHaveLength(0);
});

test("'Open a fresh page' dismisses welcome and lands on the workspace prompt (no Tauri)", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Open a fresh page/i }).click();
  // Welcome is gone; onboarding flag persisted.
  await expect(page.locator(".fs-headline")).toHaveCount(0);
  await expect(page.getByText(/Choose workspace folder/i)).toBeVisible();
  const onboarded = await page.evaluate(() => localStorage.getItem("fluxslate-onboarded"));
  expect(onboarded).toBe("1");
});

// The "Take the tour" control was removed (no tour feature exists). Assert it is
// gone so the fake control can't regress back in.
test("'Take the tour' control is removed (no fake tour CTA)", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".fs-headline")).toBeVisible();
  await expect(page.getByRole("button", { name: /Take the tour/i })).toHaveCount(0);
});

// First run: the shelf has no real history, so it shows an honest empty state with
// a way forward — never the old fabricated entries presented as real history.
test("first-run shelf shows an honest empty state, not fabricated rows", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".fs-recent-row")).toHaveCount(0);
  const empty = page.locator(".fs-recent-empty");
  await expect(empty).toBeVisible();
  await expect(empty).toContainText(/Your shelf is empty/i);
  // The empty state is a real CTA, not a dead-end: it opens the folder picker flow.
  await empty.click();
  await expect(page.locator(".fs-headline")).toHaveCount(0);
  await expect(page.getByText(/Choose workspace folder/i)).toBeVisible();
});

// When real recents exist (persisted by the workspace store), a row renders that
// real entry and clicking it commits navigation (dismisses welcome). No Tauri shell
// here, so the open degrades gracefully — the click is still honestly wired.
test("a real recent-shelf row opens it and dismisses welcome (not a dead-end)", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "fluxslate.recentFiles",
      JSON.stringify([
        { name: "field-notes.md", path: "/workspace/field-notes.md", root: "/workspace", openedAt: Date.now() },
      ]),
    );
  });
  await page.goto("/");
  const row = page.locator(".fs-recent-row");
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("field-notes.md");
  await row.first().click();
  await expect(page.locator(".fs-headline")).toHaveCount(0);
});

test("?started query param skips welcome and shows the editor-first empty state", async ({ page }) => {
  const errors = collectConsole(page);
  await page.goto("/?started");
  await expect(page.locator(".fs-headline")).toHaveCount(0);
  await expect(page.getByText(/Notes, documents, markdown, and code/i)).toBeVisible();
  expect(errors, `console errors: ${errors.join("\n")}`).toHaveLength(0);
});

test("hover on a recent row does not commit navigation (hover-never-commits)", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "fluxslate.recentFiles",
      JSON.stringify([
        { name: "field-notes.md", path: "/workspace/field-notes.md", root: "/workspace", openedAt: Date.now() },
        { name: "kelp.md", path: "/workspace/kelp.md", root: "/workspace", openedAt: Date.now() - 1000 },
      ]),
    );
  });
  await page.goto("/");
  await page.locator(".fs-recent-row").nth(1).hover();
  // Hover only toggles local annotation styling; welcome must remain.
  await expect(page.locator(".fs-headline")).toBeVisible();
});

test("a persisted workspace root skips the welcome (key matches workspaceSlice)", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("fluxslate.workspace.root", "/some/workspace"));
  await page.goto("/");
  await expect(page.locator(".fs-headline")).toHaveCount(0);
});

test("responsive: narrow viewport hides marginalia/ribbon", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator(".fs-headline")).toBeVisible();
  await expect(page.locator(".fs-margin")).toBeHidden();
  await expect(page.locator(".fs-ribbon")).toBeHidden();
  await page.screenshot({ path: ".artifacts/shots/welcome-mobile.png", fullPage: true });
});

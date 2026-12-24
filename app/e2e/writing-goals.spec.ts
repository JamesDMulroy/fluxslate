import { test, expect } from "@playwright/test";
import { installTauriFs, defaultSeed } from "./fixtures/tauri-fs";

// Real-UI coverage for WRITING GOALS (components/WritingGoal.tsx, rendered in
// StatusBar for both rich and code tabs; lib/wordCount.ts). Sets a per-file goal
// from the index-card popover, types into the real editor and watches the live
// counter climb, then confirms the completion accent state appears once the count
// reaches the target. Hover never commits — only Set/Clear (or Enter) writes.

test.beforeEach(async ({ page }) => {
  await installTauriFs(page, defaultSeed);
  await page.addInitScript(() => localStorage.setItem("fluxslate-onboarded", "1"));
});

async function openWorkspace(page: import("@playwright/test").Page) {
  await page.goto("/?started");
  await page.getByRole("banner").getByRole("button", { name: /^Open folder$/i }).click();
  await expect(page.getByText("Welcome.md")).toBeVisible();
}

function countFromStatus(text: string | null): number {
  const m = /(\d+)\s*\/\s*(\d+)/.exec(text ?? "");
  return m ? Number(m[1]) : NaN;
}

test("set a goal, type, and the live counter climbs toward the target", async ({ page }) => {
  await openWorkspace(page);
  await page.getByText("Welcome.md").click();
  await expect(page.locator(".ProseMirror").first()).toBeVisible();

  const trigger = page.getByTestId("writing-goal-trigger");
  const status = page.getByTestId("writing-goal-status");
  await expect(trigger).toBeVisible();
  // No goal yet — the control reads "Goal".
  await expect(status).toHaveText("Goal");

  // Open the index-card popover (never a browser prompt) and set a high goal.
  await trigger.click();
  await expect(page.getByTestId("writing-goal-popover")).toBeVisible();
  await page.getByTestId("writing-goal-input").fill("999");
  await page.getByTestId("writing-goal-set").click();
  await expect(page.getByTestId("writing-goal-popover")).toHaveCount(0);

  // Now shows count/goal against 999, and is not yet complete.
  await expect(status).toHaveText(/\/999$/);
  await expect(trigger).not.toHaveAttribute("aria-label", /reached/);
  const before = countFromStatus(await status.textContent());
  expect(Number.isNaN(before)).toBe(false);

  // Type real words into the editor; the counter is derived from the live tab content.
  await page.locator(".ProseMirror").first().click();
  await page.keyboard.type(" alpha beta gamma delta epsilon");

  await expect.poll(async () => countFromStatus(await status.textContent()), { timeout: 8000 })
    .toBeGreaterThan(before);
  await page.screenshot({ path: ".artifacts/shots/writing-goal-live.png", fullPage: true });
});

test("the goal popover is a real positioned overlay within the viewport, and the meter fill has width at partial progress", async ({ page }) => {
  await openWorkspace(page);
  await page.getByText("Welcome.md").click();
  await expect(page.locator(".ProseMirror").first()).toBeVisible();

  const trigger = page.getByTestId("writing-goal-trigger");
  await trigger.click();
  const popover = page.getByTestId("writing-goal-popover");
  await expect(popover).toBeVisible();

  // A genuine overlay, not an element in normal document flow: it must be
  // positioned (position !== 'static') AND sit fully inside the viewport. This is
  // the assertion the previous suite lacked — toBeVisible() passed even when the
  // "popover" had no CSS and rendered inline inside the status bar.
  const box = await popover.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return {
      position: getComputedStyle(el).position,
      left: r.left,
      top: r.top,
      right: r.right,
      bottom: r.bottom,
      vw: window.innerWidth,
      vh: window.innerHeight,
    };
  });
  expect(box.position).not.toBe("static");
  expect(["absolute", "fixed"]).toContain(box.position);
  // Fully within the viewport (1px tolerance for sub-pixel rounding).
  expect(box.left).toBeGreaterThanOrEqual(-1);
  expect(box.top).toBeGreaterThanOrEqual(-1);
  expect(box.right).toBeLessThanOrEqual(box.vw + 1);
  expect(box.bottom).toBeLessThanOrEqual(box.vh + 1);

  // Set a goal the seeded note only partially meets so the meter is mid-fill.
  await page.getByTestId("writing-goal-input").fill("40");
  await page.getByTestId("writing-goal-set").click();
  await expect(popover).toHaveCount(0);

  // The meter fill must actually render with a non-zero width (it was invisible
  // before — the .fs-goal-meter/.fs-goal-fill classes had no CSS at all).
  const fill = page.locator(".fs-goal-fill").first();
  await expect(fill).toBeVisible();
  const fillBox = await fill.boundingBox();
  expect(fillBox, "meter fill has a layout box").not.toBeNull();
  expect(fillBox!.width).toBeGreaterThan(0);
  // Partial, not complete — the completed-state class is absent.
  await expect(page.locator(".fs-goal-fill.is-complete")).toHaveCount(0);
  await page.screenshot({ path: ".artifacts/shots/writing-goal-overlay.png", fullPage: true });
});

test("completion accent state appears once the count reaches the goal", async ({ page }) => {
  await openWorkspace(page);
  await page.getByText("Welcome.md").click();
  await expect(page.locator(".ProseMirror").first()).toBeVisible();

  const trigger = page.getByTestId("writing-goal-trigger");
  await trigger.click();
  await expect(page.getByTestId("writing-goal-popover")).toBeVisible();
  // A goal of 1 is already met by the seeded note's content — completion is immediate.
  await page.getByTestId("writing-goal-input").fill("1");
  // Enter commits (keyboard path), never hover.
  await page.getByTestId("writing-goal-input").press("Enter");
  await expect(page.getByTestId("writing-goal-popover")).toHaveCount(0);

  // Completion is a gentle accent: the trigger announces "(reached)", the meter fill
  // flips to its completed class, and the completed count/goal is shown. (The fill is a
  // thin decorative aria-hidden bar, so assert on its completed state, not pixel size.)
  await expect(trigger).toHaveAttribute("aria-label", /reached/);
  await expect(page.locator(".fs-goal-fill.is-complete")).toHaveCount(1);
  await expect(page.getByTestId("writing-goal-status")).toHaveText(/\/1$/);
  await page.screenshot({ path: ".artifacts/shots/writing-goal-complete.png", fullPage: true });
});

test("clearing a goal returns the control to its unset state", async ({ page }) => {
  await openWorkspace(page);
  await page.getByText("Welcome.md").click();

  const trigger = page.getByTestId("writing-goal-trigger");
  const status = page.getByTestId("writing-goal-status");

  await trigger.click();
  await page.getByTestId("writing-goal-input").fill("500");
  await page.getByTestId("writing-goal-set").click();
  await expect(status).toHaveText(/\/500$/);

  // Reopen and clear — control returns to "Goal".
  await trigger.click();
  await page.getByTestId("writing-goal-clear").click();
  await expect(status).toHaveText("Goal");
});

import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
import { expect } from "@playwright/test";

const catalog = process.env.TYTER_DS_URL || "http://127.0.0.1:4177/";
const editor = process.env.TYTER_EDITOR_URL || "http://127.0.0.1:4178/";
const evidence = process.env.TYTER_QA_EVIDENCE;
if (evidence) await mkdir(evidence, { recursive: true });

const browser = await chromium.launch({ channel: "msedge", headless: true });
const output = [];
const timeout = { timeout: 5500 };

async function check(name, run, options) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.setDefaultTimeout(6500);
  try {
    await run(page);
    output.push({ name, result: "PASS" });
  } catch (error) {
    output.push({ name, result: "FAIL", error: error.message });
  } finally {
    await context.close();
  }
}

const fixtures = (comments = []) => ({
  name: "qa.tyt",
  mimeType: "application/vnd.tyter+json",
  buffer: Buffer.from(JSON.stringify({
    format: "tyter", version: 1,
    document: {
      id: "qa-screenplay",
      title: "Проверка сценария",
      components: [{ id: "anna-component", name: "Анна", type: "character" }],
      comments,
      sceneShots: {},
      content: {
        type: "doc",
        content: [["intro", "plain", "Пролог с Анной"], ["heading", "scene", "ИНТ. КАФЕ"], ["line", "action", "Анна входит"]].map(
          ([blockId, format, text]) => ({ type: "paragraph", attrs: { blockId, format }, content: [{ type: "text", text }] }),
        ),
      },
    },
  })),
});

async function openTyt(page, mode, fixture) {
  const url = new URL("/ds/multiplayer/" + mode + "/", editor);
  const response = await page.goto(url.href, { waitUntil: "domcontentloaded" });
  assert.equal(response.status(), 200);
  await expect(page.locator(".workbench")).toHaveAttribute("data-mode", mode, timeout);
  await expect(page.locator(".project-switcher__trigger")).toBeEnabled(timeout);
  await page.getByLabel("Выберите файл TYT").setInputFiles(fixture);
  await expect(page.locator(".editor-deck h1")).toHaveText("Проверка сценария", timeout);
}

await check("Loading cursor and unavailable action", async (page) => {
  await page.goto(catalog + "#buttons", { waitUntil: "domcontentloaded" });
  const state = page.locator(".buttons-controls select").last();
  await state.selectOption("loading");
  const busy = page.locator(".buttons-stage [aria-busy=true]");
  await expect(busy).toHaveCSS("cursor", "default", timeout);
  await expect(busy).toHaveAttribute("aria-disabled", "true", timeout);
  await expect(busy.locator(".tyter-button__spinner")).toBeVisible(timeout);
  await state.selectOption("disabled");
  await expect(page.locator(".buttons-stage :disabled")).toHaveCSS("cursor", "not-allowed", timeout);
});

await check("Sidebar keyboard rail, search scope, back and Escape restore focus", async (page) => {
  await page.goto(catalog + "#sidebar", { waitUntil: "domcontentloaded" });
  const specimen = page.locator(".specimen").first();
  const search = specimen.locator('[data-tool="search"]');
  await search.focus();
  await page.keyboard.press("End");
  await expect(specimen.locator('[data-tool="comments"]')).toBeFocused(timeout);
  await page.keyboard.press("Home");
  await page.keyboard.press("Enter");
  const input = specimen.locator(".tyter-panel input").first();
  await expect(input).toBeFocused(timeout);
  await input.fill("Ann");
  await expect(specimen.locator(".tyter-panel__result")).toHaveCount(2, timeout);
  await specimen.locator(".tyter-panel__filter").click();
  await specimen.getByRole("button", { name: "Components", exact: true }).click();
  const result = specimen.locator(".tyter-panel__result");
  await expect(result).toHaveCount(1, timeout);
  await result.click();
  await expect(specimen.locator('[data-view="component"]')).toBeVisible(timeout);
  await page.keyboard.press("Escape");
  await expect(result).toBeFocused(timeout);
  await page.keyboard.press("Escape");
  await expect(search).toBeFocused(timeout);
});

await check("Sidebar components, description, comments and reduced motion at 390px", async (page) => {
  await page.goto(catalog + "#sidebar", { waitUntil: "domcontentloaded" });
  const specimen = page.locator(".specimen").first();
  await specimen.locator('[data-tool="components"]').tap();
  const panel = specimen.locator(".tyter-panel");
  await panel.locator('[data-entry="component-anna"]').tap();
  await panel.locator('[data-entry="description"]').tap();
  await panel.locator("textarea").fill("QA description");
  await panel.locator(".tyter-panel__header button").tap();
  await expect(panel.locator('[data-entry="description"]')).toContainText("QA description", timeout);
  if (evidence) await panel.screenshot({ path: path.join(evidence, "sidebar-mobile-component.png") });
  await panel.locator(".tyter-panel__header button").tap();
  await panel.locator(".tyter-panel__header button").tap();
  await specimen.locator('[data-tool="comments"]').tap();
  await panel.locator('[data-entry="thread-anna"]').tap();
  await panel.locator("textarea").fill("QA comment");
  await panel.getByRole("button", { name: "Add comment", exact: true }).tap();
  await expect(panel.getByRole("log")).toContainText("QA comment", timeout);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
}, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: "reduce" });

await check("Sidebar at 320px: search and filter stay within the viewport", async (page) => {
  await page.goto(catalog + "#sidebar", { waitUntil: "domcontentloaded" });
  const sample = page.locator(".specimen").first();
  const rail = sample.locator('[data-tool="search"]');
  const box = await rail.boundingBox();
  assert(box.width >= 44 && box.height >= 44);
  await rail.tap();
  const panel = sample.locator(".tyter-panel");
  await panel.locator(".tyter-panel__filter").tap();
  await expect(panel.getByRole("button", { name: "Screenplay", exact: true })).toBeVisible(timeout);
  const width = await panel.boundingBox();
  assert(width.x >= 0 && width.x + width.width <= 320.5);
  if (evidence) await panel.screenshot({ path: path.join(evidence, "sidebar-320-search-filter.png") });
}, { viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true });

await check("Free: empty comment gutter, canvas and text shortcuts, persistent edits", async (page) => {
  await openTyt(page, "free", fixtures());
  const workbench = page.locator(".workbench");
  await expect(workbench.getByRole("button", { name: "Раскадровка", exact: true })).toHaveCount(0, timeout);
  await expect(page.locator(".script-line__comment-count")).toHaveCount(0, timeout);
  await expect(page.locator(".script-line__letter")).toHaveText("1 A", timeout);
  const row = page.locator('[data-block-id="intro"]');
  await row.locator(".script-line__content").click();
  await page.keyboard.press("Control+Alt+ArrowRight");
  await expect(row).toHaveAttribute("data-format", "scene", timeout);
  await page.locator(".editor-deck__header h1").click();
  await page.keyboard.press("Control+Alt+ArrowLeft");
  await expect(row).toHaveAttribute("data-format", "plain", timeout);
  await row.locator(".script-line__content").click();
  await page.keyboard.press("Control+Alt+ArrowRight");
  await expect(row).toHaveAttribute("data-format", "scene", timeout);
  await page.keyboard.press("Control+s");
  await expect(page.locator(".workbench__toast")).toHaveText("Изменения сохранены локально.", timeout);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(row).toHaveAttribute("data-format", "scene", timeout);
  const pro = new URL("/ds/multiplayer/pro/", editor);
  await page.goto(pro.href, { waitUntil: "domcontentloaded" });
  await expect(page.locator(".workbench")).toHaveAttribute("data-mode", "pro", timeout);
  await expect(page.getByRole("button", { name: "Добавить сценарий", exact: true })).toBeVisible(timeout);
});

const annotated = fixtures([
  { id: "c1", blockId: "intro", text: "Первый комментарий" },
  { id: "c2", blockId: "intro", text: "Второй комментарий" },
  { id: "c3", blockId: "missing", text: "У комментария нет привязки" },
]);
await check("PRO: real comment count opens the right thread, storyboard is available", async (page) => {
  await openTyt(page, "pro", annotated);
  const badge = page.locator(".script-line__comment-count");
  await expect(badge).toHaveText("2", timeout);
  await badge.click();
  await expect(page.locator(".tyter-panel [role=log]")).toContainText("Второй комментарий", timeout);
  await expect(page.locator(".tyter-panel [role=log]")).not.toContainText("У комментария нет привязки", timeout);
  await page.locator(".editor-deck").getByRole("button", { name: "Раскадровка", exact: true }).click();
  await expect(page.locator(".storyboard")).toBeVisible(timeout);
});

await check("View: read-only import and comments; no saved editor workspace", async (page) => {
  await openTyt(page, "view", annotated);
  await expect(page.locator(".screenplay__text")).toHaveAttribute("contenteditable", "false", timeout);
  await expect(page.locator(".format-dock")).toHaveCount(0, timeout);
  await expect(page.getByRole("button", { name: "Новый сценарий", exact: true })).toHaveCount(0, timeout);
  await page.locator(".script-line__comment-count").click();
  await expect(page.locator(".tyter-panel [role=log]")).toContainText("Первый комментарий", timeout);
  await expect(page.locator(".tyter-panel textarea")).toHaveCount(0, timeout);
  assert.equal(await page.evaluate(async () => (await indexedDB.databases()).length), 0);
});

await browser.close();
for (const entry of output) {
  console.log(entry.result, entry.name, entry.error ? "\n" + entry.error : "");
}
if (output.some(({ result }) => result !== "PASS")) process.exitCode = 1;

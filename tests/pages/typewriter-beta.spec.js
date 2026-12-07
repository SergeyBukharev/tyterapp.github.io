import { expect, test } from "@playwright/test";

test.use({ launchOptions: { args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"] } });

const header = (blockId, text, sceneVariant = "A") => ({
  type: "paragraph", attrs: { blockId, format: "scene", sceneVariant }, content: [{ type: "text", text }],
});
const action = (blockId, text) => ({
  type: "paragraph", attrs: { blockId, format: "action" }, content: [{ type: "text", text }],
});

async function importScript(page) {
  const blocks = [
    header("main", "ИНТ. КАФЕ — ДЕНЬ"),
    action("start", "Текст варианта A"),
    header("next", "НАТ. ПАРК — ВЕЧЕР"),
    ...Array.from({ length: 65 }, (_, i) => action("line-" + i, "Строка " + i)),
  ];
  await page.goto("/beta");
  await expect(page.locator(".workbench")).toHaveAttribute("data-mode", "beta");
  await expect(page.locator('.project-switcher__trigger')).toBeEnabled();
  await page.getByLabel("Выберите файл TYT").setInputFiles({
    name: "typewriter.tyt", mimeType: "application/vnd.tyter+json",
    buffer: Buffer.from(JSON.stringify({
      format: "tyter", version: 1,
      document: {
        title: "Проверка Typewriter", id: "typewriter", content: { type: "doc", content: blocks },
        sceneVariants: { main: { B: [header("main", "ИНТ. КАФЕ — НОЧЬ", "B"), action("version-b", "Текст варианта B")] } },
        sceneShots: { main: { A: { frames: [{ id: "shared-frame", durationMs: 5000, image: "" }] } } },
        tyterExample: { shots: { "shared-frame": { title: "Общий кадр" } } },
      },
    })),
  });
  await expect(page.locator(".editor-deck h1")).toHaveText("Проверка Typewriter");
}

test("fullscreen holds the screenplay and Typewriter settings start off", async ({ page }) => {
  await importScript(page);
  await expect(page.getByLabel("Печатная машинка", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Развернуть во весь экран" }).click();
  const focus = page.getByRole("main", { name: "Полноэкранный редактор" });
  await expect(focus).toBeVisible();
  await expect(page.getByRole("main", { name: "Рабочий холст" })).toHaveCount(0);
  const toggle = focus.getByLabel("Печатная машинка", { exact: true });
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await toggle.click();
  await expect(focus.locator(".typewriter-rig")).toBeVisible();
  const lamp = focus.getByRole("button", { name: "Подсветка печатной машинки" });
  const sound = focus.getByRole("button", { name: "Звук печатной машинки" });
  await expect(focus.getByRole("group", { name: "Режим подсветки" })).toHaveCount(0);
  await lamp.click();
  await expect(focus.getByRole("group", { name: "Режим подсветки" })).toBeVisible();
  await focus.getByRole("button", { name: "Static", exact: true }).click();
  await expect(focus.locator('img[data-renderer="Static"]')).toBeVisible();
  await expect.poll(() => focus.locator('img[data-renderer="Static"]').evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
  await expect(focus.locator("[data-typewriter-lit]").first()).toBeVisible();
  await sound.click();
  await expect(sound).toHaveAttribute("aria-pressed", "true");
  await focus.getByRole("button", { name: "Закрыть настройки печатной машинки" }).click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(focus.locator(".typewriter-rig")).toBeVisible();
  await focus.getByRole("button", { name: "Вернуться на канвас" }).click();
  await expect(page.getByRole("main", { name: "Рабочий холст" })).toBeVisible();
  await page.getByRole("button", { name: "Развернуть во весь экран" }).click();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
});

test("page separators scroll and scene versions share the same shot", async ({ page }) => {
  await importScript(page);
  const scene = page.getByLabel("Версия сцены 1");
  await expect(page.getByRole("button", { name: /Общий кадр/ })).toBeVisible();
  await scene.selectOption("B");
  await expect(page.getByText("Текст варианта B")).toBeVisible();
  await expect(page.getByText("Текст варианта A")).toHaveCount(0);
  await expect(page.getByText("НАТ. ПАРК — ВЕЧЕР").first()).toBeVisible();
  await expect(page.getByRole("button", { name: /Общий кадр/ })).toBeVisible();
  await page.getByRole("button", { name: "Развернуть во весь экран" }).click();
  const body = page.locator(".screenplay__body");
  await expect(body.getByLabel("Страница 2")).toHaveCount(1);
  await body.evaluate((element) => { element.scrollTop = element.scrollHeight; });
  await expect.poll(() => body.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  await scene.selectOption("A");
  await expect(page.getByText("Текст варианта A")).toBeVisible();
});

test("Tyter UI documents Typewriter and removes cinema history from the brand page", async ({ page }) => {
  await page.goto("/ds/#typewriter");
  await expect(page.getByRole("heading", { name: "Typewriter", level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Печатная машинка", exact: true }).click();
  await expect(page.getByRole("button", { name: "Звук печатной машинки" })).toBeVisible();
  await page.goto("/ds/#brand");
  await expect(page.locator("#brand-history")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "История кино" })).toHaveCount(0);
});


test("lamp draws the beam with WebGL and recovers from context loss", async ({ page }) => {
  await importScript(page);
  await page.getByRole("button", { name: "Развернуть во весь экран" }).click();
  await page.getByRole("button", { name: "Печатная машинка", exact: true }).click();
  await page.getByRole("button", { name: "Подсветка печатной машинки" }).click();
  const beam = page.locator('canvas[data-renderer="WebGL"]');
  await expect(beam).toBeVisible();
  await expect.poll(() => beam.evaluate((canvas) => {
    const gl = canvas.getContext("webgl");
    return gl?.getProgramParameter(gl.getParameter(gl.CURRENT_PROGRAM), gl.LINK_STATUS) === true;
  })).toBe(true);
  await beam.evaluate((canvas) => {
    canvas.getContext("webgl").getExtension("WEBGL_lose_context").loseContext();
  });
  await expect(page.getByRole("button", { name: "Static", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('img[data-renderer="Static"]')).toBeVisible();
});

test.describe("Touch viewport", () => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 740 } });
  test("Typewriter settings fit the fullscreen screenplay on a narrow touch viewport", async ({ page }) => {
    await importScript(page);
    await page.getByRole("button", { name: "Развернуть во весь экран" }).tap();
    await page.getByRole("button", { name: "Печатная машинка", exact: true }).tap();
    await page.getByRole("button", { name: "Подсветка печатной машинки" }).tap();
    const panel = page.getByRole("region", { name: "Typewriter" });
    await expect(panel).toBeVisible();
    const bounds = await panel.boundingBox();
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(390);
    expect(bounds.y).toBeGreaterThanOrEqual(0);
    await page.getByRole("button", { name: "Закрыть настройки печатной машинки" }).tap();
    await expect(page.getByRole("button", { name: "Вернуться на канвас" })).toBeVisible();
  });
});

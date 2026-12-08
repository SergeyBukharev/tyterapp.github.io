import { expect, test } from "@playwright/test";

async function seedCanvas(page, objects) {
  await page.goto("/beta/");
  await expect(page.locator(".project-switcher__trigger")).toBeEnabled();
  await page.evaluate(async (items) => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open("tyter-editor-example", 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    await new Promise((resolve, reject) => {
      const transaction = db.transaction("workspace", "readwrite");
      transaction.oncomplete = resolve;
      transaction.onabort = () => reject(transaction.error);
      transaction.objectStore("workspace").put({
        activeCanvasId: "test-canvas",
        canvases: [{ id: "test-canvas", title: "Медиа", activeId: null, scripts: [], objects: items }],
      }, "beta");
    });
    db.close();
  }, objects);
}

test("canvas image scans in while the resource is pending and clears on load or error", async ({ page }) => {
  await seedCanvas(page, [
    { id: "wide", type: "image", title: "Панорама", source: "./sample/platform-wide.jpg", x: -200, y: 0 },
    { id: "detail", type: "image", title: "Деталь", source: "./sample/platform-detail.jpg", x: 200, y: 0 },
  ]);

  let releaseImages;
  const pending = new Promise((resolve) => { releaseImages = resolve; });
  await page.route("**/sample/platform-wide.jpg", async (route) => {
    await pending;
    await route.continue();
  });
  await page.route("**/sample/platform-detail.jpg", async (route) => {
    await pending;
    await route.abort();
  });

  await page.reload({ waitUntil: "domcontentloaded" });
  const good = page.getByRole("region", { name: "Панорама" });
  const broken = page.getByRole("region", { name: "Деталь" });
  try {
    const loader = good.locator(".canvas-skeleton");
    await expect(loader).toBeVisible({ timeout: 3000 });
    await expect(loader).toHaveAttribute("aria-hidden", "true");
    await expect(good.locator('[aria-busy="true"]')).toBeVisible();
    await expect(broken.locator(".canvas-skeleton")).toBeVisible();
    await expect.poll(() => loader.evaluate((element) =>
      getComputedStyle(element, "::after").animationName,
    )).toBe("canvas-skeleton-scan");

    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(() => loader.evaluate((element) =>
      getComputedStyle(element, "::after").animationName,
    )).toBe("none");
    await page.emulateMedia({ reducedMotion: "no-preference" });
  } finally {
    releaseImages();
  }
  await expect(good.getByRole("img", { name: "Панорама" })).toBeVisible();
  await expect(good.locator('[aria-busy="true"], .canvas-skeleton')).toHaveCount(0);
  await expect(broken.getByText("Не удалось загрузить изображение")).toBeVisible();
  await expect(broken.locator(".canvas-skeleton")).toHaveCount(0);
});

test("a pending text import shows a skeleton inside a card and releases it when the note is ready", async ({ page }) => {
  await page.addInitScript(() => {
    const read = Blob.prototype.text;
    Blob.prototype.text = async function () {
      if (this.name === "scene-notes.md") {
        await new Promise((resolve) => { window.releaseNote = resolve; });
      }
      return read.call(this);
    };
  });
  await page.goto("/beta/");
  await expect(page.locator(".project-switcher__trigger")).toBeEnabled();
  await page.getByLabel("Выберите файлы для проекта").setInputFiles({
    name: "scene-notes.md", mimeType: "text/markdown", buffer: Buffer.from("Пометки к сцене"),
  });
  const loading = page.locator(".canvas-object--pending");
  await expect(loading).toContainText("scene-notes.md");
  await expect(loading.locator(".canvas-skeleton")).toBeVisible();
  await page.evaluate(() => window.releaseNote());
  await expect(loading).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: "Текст заметки" })).toHaveValue("Пометки к сцене");
});

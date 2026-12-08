import { expect, test } from "@playwright/test";

async function seedCanvas(page, objects) {
  await page.route("**/beta/", route => route.fulfill({ contentType: "text/html", body: "<title>Seed workspace</title>" }), { times: 1 });
  await page.goto("/beta/");
  await page.evaluate(async (items) => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open("tyter-editor-example", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("workspace");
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

test("a portrait image reserves the size of its final canvas card while importing", async ({ page }) => {
  await page.addInitScript(() => {
    const OriginalWorker = window.Worker;
    window.Worker = class extends OriginalWorker {
      constructor(url, options) {
        super(url, options);
        if (!String(url).includes("image-import-worker")) return;
        let release = false;
        this.addEventListener("message", event => {
          if (!event.data.image || release) return;
          event.stopImmediatePropagation();
          window.releasePortrait = () => {
            release = true;
            this.dispatchEvent(new MessageEvent("message", { data: event.data }));
          };
        });
      }
    };
  });
  await page.goto("/beta/");
  await expect(page.locator(".project-switcher__trigger")).toBeEnabled();
  const png = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 960;
    const context = canvas.getContext("2d");
    context.fillStyle = "#3238c6";
    context.fillRect(0, 0, 600, 960);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
    return Array.from(new Uint8Array(await blob.arrayBuffer()));
  });
  await page.getByLabel("Выберите файлы для проекта").setInputFiles({
    name: "portrait.png", mimeType: "image/png", buffer: Buffer.from(png),
  });
  await page.waitForFunction(() => typeof window.releasePortrait === "function");
  const placeholder = page.locator(".canvas-object--pending .canvas-object__placeholder");
  await expect.poll(async () => {
    const { width, height } = await placeholder.boundingBox();
    return Math.abs(height - width * 960 / 600);
  }, { timeout: 3500 }).toBeLessThan(2);

  const pending = await placeholder.boundingBox();
  await page.evaluate(() => window.releasePortrait());
  const image = page.getByRole("img", { name: "portrait.png" });
  await expect(image).toBeVisible();
  const ready = await image.boundingBox();
  expect(Math.abs(ready.height - pending.height)).toBeLessThan(2);
  expect(Math.abs(ready.width - pending.width)).toBeLessThan(2);
});

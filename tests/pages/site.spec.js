import { test, expect } from "@playwright/test";
import { parseProAccessList } from "../../src/pro-access.js";
import { readFile } from "node:fs/promises";

test("landing products disclosure and PRO remain usable on narrow screens and keyboard", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const products = page.getByRole("button", { name: "Продукты", exact: true });
  const uniter = page.getByRole("link", { name: "Uniter", exact: true });
  await expect(products).toHaveAttribute("aria-expanded", "false");
  await expect(uniter).toBeHidden();
  await products.focus();
  await page.keyboard.press("Enter");
  await expect(products).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Tab");
  await expect(uniter).toBeFocused();
  await expect(uniter).toHaveAttribute("href", "/uniter/");
  await page.keyboard.press("Escape");
  await expect(uniter).toBeHidden();
  await expect(products).toBeFocused();

  await page.setViewportSize({ width: 390, height: 844 });
  await products.click();
  await expect(uniter).toBeVisible();
  await expect(products.locator("canvas")).toHaveCount(0);
  const pro = page.getByRole("link", { name: "Купить PRO", exact: true }).first();
  await expect(pro).toHaveAttribute("href", "/pro");
  await pro.click();
  await expect(uniter).toBeHidden();
  await expect(page).toHaveURL(/\/pro\/?$/);
});

test("Uniter opens on the Tyter origin and preserves calculator settings", async ({ page }) => {
  await page.route("https://cdnjs.cloudflare.com/**", (route) => route.abort());
  await page.goto("/");
  await page.getByRole("button", { name: "Продукты", exact: true }).click();
  await page.getByRole("link", { name: "Uniter", exact: true }).click();
  await expect(page).toHaveURL(/\/uniter\/$/);
  await expect(page).toHaveTitle(/Uniter.*калькулятор/);
  await expect(page.locator(".metric .val").first()).toContainText("$");

  await page.locator("#editTitle").click();
  const titleInput = page.locator("#titleInput");
  await titleInput.fill("Тестовый расчёт");
  await titleInput.press("Enter");
  await page.reload();
  await expect(page.locator("#docTitle")).toHaveText("Тестовый расчёт");
});

test("Products and PRO use Master sizing and emit particles beyond the button", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...options) {
      return type === "webgl2" ? null : original.call(this, type, ...options);
    };
  });
  await page.goto("/");

  const products = page.getByRole("button", { name: "Продукты", exact: true });
  const pro = page.getByRole("link", { name: "Купить PRO", exact: true }).first();
  const free = page.getByRole("link", { name: "Попробовать бесплатно", exact: true }).first();
  for (const button of [products, pro, free]) {
    expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(60);
  }

  const sky = page.locator(".site-button-particles");
  await expect(sky).toBeHidden();
  for (const button of [products, pro]) {
    await button.hover({ position: { x: 28, y: 17 } });
    const box = await button.boundingBox();
    await expect(sky).toBeVisible();
    await expect(button.locator(".site-accent-button__ripple").first()).toBeAttached();
    await expect.poll(() => button.evaluate((node) => (
      Number.parseFloat(node.style.getPropertyValue("--site-accent-lift"))
    ))).toBeLessThan(-1);
    await expect.poll(() => sky.evaluate((canvas, { x, y, width }) => {
      const dpr = canvas.width / innerWidth;
      const pixels = canvas.getContext("2d").getImageData(
        Math.max(0, (x - 40) * dpr),
        Math.max(0, (y - 70) * dpr),
        (width + 80) * dpr,
        67 * dpr,
      ).data;
      return pixels.some((value, index) => index % 4 === 3 && value > 20);
    }, box)).toBe(true);
    await page.mouse.move(2, 2);
    await expect(sky).toBeHidden({ timeout: 5000 });
  }

  await page.emulateMedia({ reducedMotion: "reduce" });
  await pro.hover();
  await expect(sky).toBeHidden();
  await expect(pro).toHaveCSS("transform", "none");
});

test("social previews and route-specific SEO exist in the static HTML without JavaScript", async ({
  request,
}) => {
  for (const [route, title] of [
    ["/", "Tyter — сценарий без хаоса"],
    ["/b", "Tyter PRO — 600 ₽ в месяц"],
    ["/help", "Помощь Tyter"],
    ["/blog", "Блог Tyter — о сценариях и работе с историей"],
    ["/blog/standarty-v-kino", "Сценарный формат: с чего начать — Tyter"],
  ]) {
    const response = await request.get(route);
    expect(response.status()).toBe(200);
    const html = await response.text();
    expect(html).toContain(`<title>${title}</title>`);
    expect(html).toMatch(
      new RegExp(`<meta\\s+property="og:title"\\s+content="${title}"`),
    );
    expect(html).toMatch(
      new RegExp(
        `<link\\s+rel="canonical"\\s+href="https://tyter.app${route}"`,
      ),
    );
    expect(html).toMatch(
      /property="og:image"\s+content="https:\/\/tyter\.app\/brand\/tyter-social-cover.png"/,
    );
    expect(html).toMatch(/name="twitter:card"\s+content="summary_large_image"/);
    const description = html.match(/name="description"\s+content="([^"]+)"/)[1];
    expect(html.match(/property="og:description"\s+content="([^"]+)"/)[1]).toBe(
      description,
    );
  }
  const cover = await request.get("/brand/tyter-social-cover.png");
  expect(cover.status()).toBe(200);
  const bytes = await cover.body();
  expect(
    bytes.equals(
      await readFile(
        new URL("../../public/brand/tyter-social-cover.png", import.meta.url),
      ),
    ),
  ).toBe(true);
  expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([
    2400, 1260,
  ]);
  expect(await (await request.get("/robots.txt")).text()).toContain(
    "Sitemap: https://tyter.app/sitemap.xml",
  );
  expect(await (await request.get("/sitemap.xml")).text()).toContain(
    "<loc>https://tyter.app/b</loc>",
  );
});

test("Pages serves the landing and direct editor routes without an API", async ({
  page,
  request,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Сценарий без хаоса" }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("link", { name: "Попробовать бесплатно", exact: true })
      .first(),
  ).toHaveAttribute("href", "/free");
  for (const route of ["/free", "/free/", "/app/"]) {
    await page.goto(route);
    await expect(
      page.getByRole("textbox", { name: "Screenplay editor" }),
    ).toBeVisible();
    if (route.startsWith("/free")) await expect(page).toHaveURL(/\/free\/?$/);
    await page.reload();
    await expect(
      page.getByRole("textbox", { name: "Screenplay editor" }),
    ).toBeVisible();
  }
  for (const route of ["/pro", "/pro/", "/pay"]) {
    const response = await page.goto(route);
    expect(response.status()).toBe(200);
    await expect(
      page.getByRole("heading", { name: "Вход в Pro" }),
    ).toBeVisible();
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Вход в Pro" }),
    ).toBeVisible();
  }
  for (const route of ["/beta", "/beta/"]) {
    expect((await page.goto(route)).status()).toBe(200);
    await expect(page.locator(".workbench")).toHaveAttribute("data-mode", "beta");
    await expect(page.getByRole("main", { name: "Рабочий холст" })).toBeVisible();
  }
  const codes = await request.get("/codes-for-pro.txt");
  expect(codes.status()).toBe(200);
  expect(codes.headers()["content-type"]).toContain("text/plain");
  const published = await codes.text();
  expect(parseProAccessList(published).version).toBe(1);
  expect(published).not.toContain("@");
  expect(published).not.toMatch(/\[[A-Za-z0-9]{6}\]\[/);
  expect((await request.get("/api/pro/session")).status()).toBe(404);
  expect((await request.post("/api/pro/session", { data: {} })).status()).toBe(
    405,
  );
  expect(errors).toEqual([]);
});

test("Pages serves the 404 route and uses the same page for unknown URLs", async ({
  page,
  request,
}, testInfo) => {
  for (const route of [
    "/404",
    "/404/",
    "/404.html",
    "/missing-page",
    "/missing/nested-page",
  ]) {
    const response = await page.goto(route);
    expect(response.status()).toBe(route.startsWith("/404") ? 200 : 404);
    await expect(page.getByText("404", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Страница не найдена", level: 1 }),
    ).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      "noindex",
    );
    await expect(
      page.getByRole("link", { name: "Бесплатная версия", exact: true }),
    ).toHaveAttribute("href", "/free");
    await expect(
      page.getByRole("link", { name: "Открыть PRO", exact: true }),
    ).toHaveAttribute("href", "/pro");
  }
  const head = await request.head("/missing-page");
  expect(head.status()).toBe(404);
  expect(head.headers()["content-type"]).toContain("text/html");
  expect((await head.body()).length).toBe(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/404/");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.screenshot({ path: testInfo.outputPath("not-found-mobile.png") });
  await page.getByRole("button", { name: "Включить тёмную тему" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "ENG" }).click();
  await expect(
    page.getByRole("heading", { name: "Page not found", level: 1 }),
  ).toBeVisible();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(
    page.getByRole("heading", { name: "Page not found", level: 1 }),
  ).toBeVisible();
  await page.getByRole("button", { name: "RU", exact: true }).click();
  await page.getByRole("link", { name: "На главную", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Сценарий без хаоса" }),
  ).toBeVisible();
});

test("film history is discoverable and reads as one chronological article", async ({
  page,
  request,
}) => {
  const route = "/blog/istoriya-kino";
  const response = await request.get(route);
  expect(response.status()).toBe(200);
  expect(await response.text()).toContain(
    "<title>История кино — Tyter</title>",
  );
  expect(await (await request.get("/sitemap.xml")).text()).toContain(
    `<loc>https://tyter.app${route}</loc>`,
  );

  await page.goto("/blog/");
  const card = page.getByRole("link", { name: /История кино/ });
  await expect(card).toBeVisible();
  const cover = card.locator("img");
  await expect
    .poll(() => cover.evaluate((img) => img.naturalWidth))
    .toBeGreaterThan(0);
  await card.click();
  await expect(page).toHaveURL(/\/blog\/istoriya-kino\/$/);
  await expect(
    page.getByRole("heading", { name: "История кино", level: 1 }),
  ).toBeVisible();
  const timeline = page.locator(".cinema-timeline");
  const entries = timeline.locator(":scope > li");
  await expect(entries.first()).toBeVisible();
  const years = await entries
    .locator(".cinema-timeline__date")
    .allTextContents();
  expect(years.length).toBeGreaterThan(20);
  expect(years).toContain("1895");
  expect(years).toContain("1995");
  expect(years.at(-1)).toBe("2026");
  expect(years.slice(0, 7)).toEqual([
    "Палеолит", "IV век до н. э.", "1376", "1599", "1832–1833", "1853", "1878",
  ]);
  const numberedYears = years.slice(2).map((year) => Number.parseInt(year, 10));
  expect(numberedYears).toEqual([...numberedYears].sort((a, b) => a - b));
  const editorialEntries = [
    ["1957", /12 разгневанных мужчин/, /12 Angry Men/],
    ["1964", /Билл Пит/, /Bill Peet/],
    ["1986", /Иллюзия убийства/, /F\/X/],
    ["2023", /Нифариус/, /Nefarious/],
  ];
  for (const [year, title] of editorialEntries) {
    const entry = entries.filter({ has: page.getByRole("heading", { name: title }) });
    await expect(entry.locator(".cinema-timeline__date")).toHaveText(year);
    await expect(entry.locator(".cinema-timeline__thumbnail")).toHaveCount(0);
  }
  const thumbnails = entries.locator(".cinema-timeline__thumbnail");
  await expect(thumbnails).toHaveCount(years.length - editorialEntries.length);
  const stills = entries.locator("img.cinema-timeline__thumbnail");
  const videos = entries.locator("video.cinema-timeline__thumbnail");
  const urls = await stills.evaluateAll((images) =>
    images.flatMap((image) =>
      image.srcset.split(",").map((source) => source.trim().split(" ")[0]),
    ),
  );
  const posters = await videos.evaluateAll((clips) => clips.map((clip) => clip.poster));
  expect(new Set(urls).size).toBe((await stills.count()) * 2);
  for (const url of [...urls, ...posters]) {
    const file = await request.head(url);
    expect(file.status(), url).toBe(200);
    expect(file.headers()["content-type"], url).toBe("image/webp");
  }
  await expect
    .poll(() => thumbnails.first().evaluate((image) => image.naturalWidth))
    .toBeGreaterThan(0);
  await expect(entries.filter({ hasNot: page.getByRole("link") })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("navigation", { name: "Категории блога" }),
  ).toHaveCount(0);

  const date = entries.first().locator(".cinema-timeline__date");
  const title = entries.first().getByRole("heading");
  expect((await date.boundingBox()).x).toBeLessThan(
    (await title.boundingBox()).x,
  );

  expect((await thumbnails.first().boundingBox()).width).toBe(112);
  for (const width of [320, 360, 430, 600]) {
    await page.setViewportSize({ width, height: 800 });
    const dateBox = await date.boundingBox();
    const imageBox = await thumbnails.first().boundingBox();
    const titleBox = await title.boundingBox();
    expect(imageBox.y).toBeGreaterThanOrEqual(dateBox.y + dateBox.height);
    expect(imageBox.x).toBeCloseTo(dateBox.x, 0);
    expect(imageBox.width).toBeCloseTo(Math.min(titleBox.width, 420), 0);
    expect(imageBox.height).toBeCloseTo((imageBox.width * 9) / 16, 0);
    expect(imageBox.y + imageBox.height).toBeLessThan(titleBox.y);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  }
  await page.getByRole("button", { name: "ENG" }).click();
  await expect(
    page.getByRole("heading", { name: "A History of Cinema", level: 1 }),
  ).toBeVisible();
  await expect(entries.last().getByRole("heading")).toContainText("Academy");
  await expect(entries.nth(1)).toContainText("Theater at Epidaurus");
  await expect(entries.nth(2)).toContainText("York Mystery Plays");
  await expect(entries.nth(3)).toContainText("Shakespeare’s Globe Theatre");
  for (const [year, , title] of editorialEntries) {
    const entry = entries.filter({ has: page.getByRole("heading", { name: title }) });
    await expect(entry.locator(".cinema-timeline__date")).toHaveText(year);
  }
});

test("film history plays archive covers in view and honors reduced motion", async ({
  page,
  request,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/blog/istoriya-kino/");
  const gif = page.getByAltText(/Галоп Салли Гарднер/);
  const clip = page.locator("video.cinema-timeline__thumbnail");
  await gif.scrollIntoViewIfNeeded();
  await expect.poll(() => gif.evaluate((image) => image.currentSrc)).toMatch(
    /\/muybridge(?:-528)?\.webp$/,
  );
  await clip.scrollIntoViewIfNeeded();
  await expect(clip).toHaveJSProperty("paused", true);
  await expect(clip).toHaveJSProperty("currentTime", 0);

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(clip).toHaveJSProperty("muted", true);
  await expect.poll(() => clip.evaluate((video) => video.currentTime)).toBeGreaterThan(0);
  await page.locator(".cinema-timeline__entry").first().scrollIntoViewIfNeeded();
  await expect(clip).toHaveJSProperty("paused", true);
  await gif.scrollIntoViewIfNeeded();
  await expect.poll(() => gif.evaluate((image) => image.currentSrc)).toMatch(
    /\/muybridge\.gif$/,
  );

  await expect(page.getByText(/Prince of Persia \(1989\)/)).toBeVisible();
  await expect(page.getByRole("heading", { name: /профессии художника по VFX/ })).toBeVisible();
  for (const [file, type] of [["muybridge.gif", "image/gif"], ["melies-moon.mp4", "video/mp4"]]) {
    const response = await request.head(`/brand/cinema-history/${file}`);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toBe(type);
  }
});

test("the English Paleolithic label clears the timeline marker on desktop", async ({ page }) => {
  await page.goto("/blog/istoriya-kino/");
  await page.getByRole("button", { name: "ENG" }).click();
  const date = page.getByText("Paleolithic", { exact: true });
  await expect(date).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [768, 1024, 1440, 2048]) {
    await page.setViewportSize({ width, height: 900 });
    const clearance = await date.evaluate((element) => {
      const entry = element.closest("li");
      const marker = getComputedStyle(entry, "::after");
      const markerCenter = entry.getBoundingClientRect().left + parseFloat(marker.left);
      const range = document.createRange();
      range.selectNodeContents(element);
      return markerCenter - range.getBoundingClientRect().right;
    });
    expect(clearance, `Clearance at ${width}px`).toBeGreaterThanOrEqual(12);
  }
});

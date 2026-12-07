import { expect, test } from "@playwright/test";

test("icon previews share reversible background and size controls", async ({ page }) => {
  await page.goto("/ds/#icons");
  const background = page.getByRole("checkbox", { name: /Фон иконок|Icon background/ });
  const size = page.getByRole("combobox", { name: /Размер контейнера|Container size/ });
  const tiles = page.locator(".icon-card__tile");
  const download = page.locator(".icon-card a[download]").first();
  const svg = await download.getAttribute("href");

  await expect(background).toBeVisible();
  await expect(background).not.toBeChecked();
  await expect(tiles.first()).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(tiles.first()).toHaveCSS("width", "32px");
  await background.check();
  await expect(tiles.last()).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  for (const pixels of [16, 22, 24, 32, 44, 64]) {
    await size.selectOption(String(pixels));
    await expect(tiles.first()).toHaveCSS("width", pixels + "px");
    await expect(tiles.last()).toHaveCSS("height", pixels + "px");
  }
  await expect(download).toHaveAttribute("href", svg);
  await background.uncheck();
  await page.getByRole("searchbox").fill("trash");
  await expect(tiles.first()).toHaveCSS("width", "64px");
  await expect(tiles.first()).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
});

test("transparent previews preserve legibility across themes and fit a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/ds/#icons");
  await page.getByRole("combobox", { name: "Язык" }).selectOption("en");
  await page.getByRole("searchbox", { name: "Search icons" }).fill("back.svg");
  const card = page.locator(".icon-card").filter({ hasText: "back.svg" }).first();
  const original = await card.locator("a[download]").getAttribute("href");
  const preview = card.locator(".icon-card__image");
  await expect(preview).not.toHaveAttribute("src", original);
  await page.getByRole("button", { name: "Dark theme" }).click();
  await expect(preview).toHaveAttribute("src", original);
  await page.getByRole("combobox", { name: "Container size" }).selectOption("64");
  await expect(card.locator(".icon-card__tile")).toHaveCSS("width", "64px");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

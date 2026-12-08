import { expect, test } from "@playwright/test";

async function openFunnel(page) {
  await page.goto("/uniter/#nmtFunnel");
  await expect(page.getByRole("heading", { name: "Воронка клиента" })).toBeVisible();
  await page.locator("#nmtFunnelSegment").selectOption({ index: 1 });
}

test("Uniter preserves legacy data and keeps counts with their stages when reordering", async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem("uniter-unit-economy-v1")) return;
    localStorage.setItem("uniter-unit-economy-v1", JSON.stringify({
      model: "nmt", nmt: { funnelStageLabels: ["Переходы", "Регистрации"], segments: [{
        name: "Реклама", funnelVisitors: 1000, funnelLeads: 400, funnelActivations: 100, funnelNewCustomers: 25,
      }] },
    }));
  });
  await openFunnel(page);
  const stages = page.locator("#nmtFunnelEditor .nmt-funnel__editor-stage");
  const counts = page.locator("#nmtFunnelStages .nmt-funnel__count");
  await expect(counts).toHaveText(["1 000", "400", "100", "25"]);
  await page.getByRole("button", { name: "Добавить этап", exact: true }).click({ timeout: 3500 });
  await expect(stages).toHaveCount(5);
  await stages.last().getByRole("textbox").fill("Продление");
  await stages.last().getByRole("spinbutton").fill("10");
  await stages.last().getByRole("button", { name: /Поднять этап/ }).click();
  await expect(counts).toHaveText(["1 000", "400", "100", "10", "25"]);
  await expect(page.locator("#nmtFunnelSummary")).toContainText("больше");
  await stages.nth(3).getByRole("button", { name: /Опустить этап/ }).click();
  await expect(page.locator("#nmtFunnelSummary")).toContainText(/1\s*%/);
  await page.reload();
  await expect(counts).toHaveText(["1 000", "400", "100", "25", "10"]);
});

test("Uniter forecast calculates a goal backwards without overwriting actuals", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openFunnel(page);
  const panel = page.locator("#nmtFunnel");
  const editor = panel.locator("#nmtFunnelEditor");
  await panel.getByLabel("Посетители", { exact: true }).fill("427");
  await panel.getByRole("button", { name: "Прогноз", exact: true }).click({ timeout: 3500 });
  await editor.getByLabel("Посетители", { exact: true }).fill("501");
  const inputs = editor.getByRole("spinbutton");
  for (const [index, rate] of ["50", "20", "10"].entries()) await inputs.nth(index + 1).fill(rate);
  await panel.getByLabel("Цель на последнем этапе").fill("6");
  await expect(panel.locator(".nmt-funnel__count")).toHaveText(["501", "250", "50", "5"]);
  await expect(panel.locator("#nmtFunnelRequired")).toHaveText("600");
  await inputs.nth(3).fill("0");
  await expect(panel.locator("#nmtFunnelRequired")).toHaveText("Недостижима");
  await panel.getByRole("button", { name: "Факт", exact: true }).click();
  await expect(editor.getByLabel("Посетители", { exact: true })).toHaveValue("427");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("Uniter totals only complete segment data and exports the edited stage order", async ({ page }) => {
  await openFunnel(page);
  const panel = page.locator("#nmtFunnel");
  const stages = panel.locator(".nmt-funnel__editor-stage");
  const counts = panel.locator(".nmt-funnel__count");
  for (const [index, count] of ["100", "70", "30", "10"].entries()) {
    await stages.nth(index).getByRole("spinbutton").fill(count);
  }
  await panel.getByRole("button", { name: "Добавить сегмент" }).click();
  await stages.first().getByRole("spinbutton").fill("300");
  await panel.getByLabel("Сегмент воронки").selectOption("all");
  await expect(counts).toHaveText(["400", "—", "—", "—"]);
  await expect(panel.getByText("Данные по 1 из 2 сегментов").first()).toBeVisible();
  await panel.getByText("Сравнить сегменты").click();
  await expect(panel.getByRole("row", { name: /Новый сегмент/ })).toContainText("10%");
  await stages.nth(1).getByRole("button", { name: "Удалить этап 2" }).click();
  await expect(stages).toHaveCount(3);
  const downloadPromise = page.waitForEvent("download");
  await page.locator("#csv").evaluate(button => button.click());
  const download = await downloadPromise;
  const stream = await download.createReadStream();
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  const csv = Buffer.concat(chunks).toString("utf8");
  expect(csv).toContain('"Сегмент";"Посетители";"Активации";"Новые платящие";"Общая конверсия, %"');
  expect(csv).toContain('"Новый сегмент";"100";"30";"10";"10"');
});

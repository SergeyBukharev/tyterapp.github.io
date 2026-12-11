import { expect, test } from "@playwright/test";

async function openFunnel(page) {
  await page.goto("/uniter/#nmtFunnel");
  await expect(page.getByRole("heading", { name: "Воронка продаж" })).toBeVisible();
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

test("Funnel is a separate workspace and leaves the project model intact", async ({ page }) => {
  await page.goto("/uniter/");
  const tool = page.locator("#nmtFunnel");
  await expect(tool).toBeHidden();
  await page.getByRole("link", { name: "Воронка продаж" }).click();
  await expect(tool).toBeVisible();
  await expect(page.locator("#financeMetrics")).toBeHidden();
  await expect(page.locator("#nmtWorkspace")).toBeHidden();
  await expect(page.locator("#modelType")).toHaveValue("saas");
  await tool.getByRole("button", { name: "Подставить пример" }).click();
  await expect(tool.locator("#nmtFunnelEntry")).toHaveText("12 500");
  await expect(tool.locator("#nmtFunnelConversion")).toHaveText("8%");
  await tool.locator(".nmt-funnel__jump").first().click();
  await expect(tool.getByLabel("Посетители", { exact: true })).toBeFocused();
  await tool.getByLabel("Посетители", { exact: true }).fill("20000");
  await expect(tool.locator("#nmtFunnelConversion")).toHaveText("5%");
  await page.goBack();
  await expect(page.locator("#financeMetrics")).toBeVisible();
  await expect(tool).toBeHidden();
  await page.goForward();
  await expect(tool.locator("#nmtFunnelEntry")).toHaveText("20 000");
  await page.reload();
  await expect(tool.locator("#nmtFunnelEntry")).toHaveText("20 000");
  await page.locator("#modelToggle").click();
  await page.locator('[data-model-choice="nmt"]').click();
  await expect(tool).toBeHidden();
  await page.getByRole("link", { name: "Воронка продаж" }).click();
  await expect(tool.locator("#nmtFunnelEntry")).toHaveText("20 000");
  await page.locator("#brandHome").click();
  await expect(page.locator("#nmtWorkspace")).toBeVisible();
  await expect(tool).toBeHidden();
});

test("Funnel chart tracks edits, including missing and zero values, with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 700 });
  await openFunnel(page);
  const tool = page.locator("#nmtFunnel");
  const stages = tool.locator(".nmt-funnel__stage");
  await expect(stages).toHaveCount(4);
  await tool.getByLabel("Посетители", { exact: true }).fill("100");
  await tool.getByLabel("Заявки", { exact: true }).fill("25");
  const shape = stages.nth(1).locator("svg path").first();
  const before = await shape.getAttribute("d");
  await tool.getByLabel("Заявки", { exact: true }).fill("0");
  await expect(stages.nth(1).locator(".nmt-funnel__count")).toHaveText("0");
  expect(await shape.getAttribute("d")).not.toBe(before);
  await tool.getByLabel("Заявки", { exact: true }).fill("");
  await tool.getByLabel("Посетители", { exact: true }).focus();
  await expect(stages.nth(1).locator(".nmt-funnel__count")).toHaveText("—");
  await expect(tool.getByLabel("Заявки", { exact: true })).toHaveValue("");
  expect(await tool.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("Funnel segment names and undo survive layout changes and experiment navigation", async ({ page }) => {
  await openFunnel(page);
  const tool = page.locator("#nmtFunnel");
  await tool.getByRole("button", { name: "Настройки воронки" }).click();
  const name = tool.getByLabel("Название сегмента");
  await name.fill("Контекстная реклама");
  await name.blur();
  await tool.getByRole("button", { name: "Полосы" }).click();
  await expect(page.locator("#nmtFunnelStages")).toHaveAttribute("data-layout", "bars");
  await page.locator("#undo").click();
  await expect(page.locator("#nmtFunnelStages")).toHaveAttribute("data-layout", "funnel");
  await expect(name).toHaveValue("Контекстная реклама");
  await page.locator(".side-banner").click();
  await expect(page.locator("#experiments")).toBeVisible();
  await expect(tool).toBeHidden();
  await page.goBack();
  await expect(tool).toBeVisible();
  await expect(page.locator("#experiments")).toBeHidden();
  await expect(name).toHaveValue("Контекстная реклама");
});

test("Funnel animates the same slice on input and offers a mobile way back", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 390, height: 844 });
  await openFunnel(page);
  const panel = page.locator("#nmtFunnel");
  await expect(page.locator(".side")).toBeHidden();
  await panel.getByRole("button", { name: "Подставить пример" }).click();
  const cap = panel.locator(".nmt-funnel__stage").nth(1).locator("ellipse").first();
  // 5,000 of 12,500 participants, radius proportional to the square root of the share.
  await expect.poll(async () => Number(await cap.getAttribute("rx"))).toBeCloseTo(156 * Math.sqrt(0.4));
  const radii = await panel.getByLabel("Заявки", { exact: true }).evaluate(async field => {
    const slice = document.querySelectorAll("#nmtFunnelStages li")[1].querySelector("ellipse");
    const samples = [Number(slice.getAttribute("rx"))];
    field.value = "3125";
    field.dispatchEvent(new Event("input", { bubbles: true }));
    for (let i = 0; i < 5; i++) {
      await new Promise(requestAnimationFrame);
      samples.push(Number(slice.getAttribute("rx")));
    }
    return samples;
  });
  expect(radii.some(r => r < radii[0] && r > 156 * Math.sqrt(0.25))).toBeTruthy();
  await expect.poll(async () => Number(await cap.getAttribute("rx"))).toBeCloseTo(156 * Math.sqrt(0.25));
  await panel.getByRole("link", { name: "К обзору проекта" }).click();
  await expect(page.locator(".side")).toBeVisible();
  await expect(panel).toBeHidden();
});

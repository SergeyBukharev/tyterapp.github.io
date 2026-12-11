import { expect, test } from "@playwright/test";

async function openFunnel(page) {
  await page.goto("/uniter/#nmtFunnel");
  await expect(page.getByRole("heading", { name: "Воронка продаж" })).toBeVisible();
  await expect(page.locator("#nmtFunnelSegment [aria-pressed=true]")).toHaveCount(1);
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
  await page.getByRole("button", { name: "Настроить этапы" }).click();
  const stages = page.locator("#nmtFunnelStructure li");
  const counts = page.locator("#nmtFunnelStages .nmt-funnel__count");
  await expect(counts).toHaveText(["1 000", "400", "100", "25"]);
  await page.getByRole("button", { name: "Добавить этап", exact: true }).click({ timeout: 3500 });
  await expect(stages).toHaveCount(5);
  await stages.last().getByRole("textbox").fill("Продление");
  await page.getByRole("spinbutton", { name: "Продление" }).fill("10");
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
  const stages = panel.locator("#nmtFunnelEditor li");
  const counts = panel.locator(".nmt-funnel__count");
  for (const [index, count] of ["100", "70", "30", "10"].entries()) {
    await stages.nth(index).getByRole("spinbutton").fill(count);
  }
  await panel.getByRole("button", { name: "Добавить сегмент" }).click();
  await panel.getByLabel("Название нового сегмента").fill("Реклама");
  await panel.getByRole("button", { name: "Создать сегмент" }).click();
  await stages.first().getByRole("spinbutton").fill("300");
  await panel.getByRole("button", { name: "Все сегменты" }).click();
  await expect(counts).toHaveText(["400", "—", "—", "—"]);
  await expect(panel.getByText("Данные по 1 из 2 сегментов").first()).toBeVisible();
  await panel.getByText("Сравнить сегменты").click();
  await expect(panel.getByRole("row", { name: /Новый сегмент/ })).toContainText("10%");
  await panel.getByRole("button", { name: "Настроить этапы" }).click();
  await panel.getByRole("button", { name: "Удалить этап 2" }).click();
  await expect(panel.locator("#nmtFunnelStructure li")).toHaveCount(3);
  await expect(counts).toHaveCount(3);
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
  await expect(tool.locator(".nmt-funnel__badge:visible")).toHaveCount(3);
  await page.goBack();
  await expect(page.locator("#financeMetrics")).toBeVisible();
  await expect(tool).toBeHidden();
  await page.goForward();
  await expect(tool.locator("#nmtFunnelEntry")).toHaveText("20 000");
  await page.reload();
  await expect(tool.locator(".nmt-funnel__badge:visible")).toHaveCount(3);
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

test("Funnel shows one editable segment, then explains totals and directs edits to their source", async ({ page }) => {
  await openFunnel(page);
  const funnel = page.locator("#nmtFunnel");
  const scopes = funnel.locator("#nmtFunnelSegment");
  const all = scopes.getByRole("button", { name: "Все сегменты" });
  await expect(all).toHaveCount(0);
  await funnel.getByLabel("Название сегмента", { exact: true }).fill("Поиск");
  await funnel.getByLabel("Посетители", { exact: true }).fill("100");
  await funnel.getByLabel("Заявки", { exact: true }).fill("30");
  await expect(funnel.locator("#nmtFunnelReportTitle")).toHaveText("Поиск");
  await funnel.getByRole("button", { name: "Добавить сегмент" }).click();
  const name = funnel.getByLabel("Название нового сегмента");
  await name.fill("Реклама");
  await name.press("Enter");
  await expect(funnel.getByLabel("Посетители", { exact: true })).toHaveValue("");
  await funnel.getByLabel("Посетители", { exact: true }).fill("200");
  await all.click();
  await expect(funnel.locator("#nmtFunnelEntry")).toHaveText("300");
  const breakdown = funnel.locator("#nmtFunnelBreakdown details");
  await expect(breakdown.first()).toContainText("Поиск");
  await expect(breakdown.first()).toContainText("100");
  await expect(breakdown.first()).toContainText("200");
  await funnel.locator(".nmt-funnel__jump").nth(1).click();
  await breakdown.nth(1).getByRole("button", { name: /Реклама/ }).click();
  const leads = funnel.getByLabel("Заявки", { exact: true });
  await expect(leads).toBeFocused();
  await expect(funnel.locator("#nmtFunnelReportTitle")).toHaveText("Реклама");
  await leads.fill("50");
  await all.click();
  await expect(funnel.locator(".nmt-funnel__count").nth(1)).toHaveText("80");
  await scopes.getByRole("button", { name: "Поиск" }).click();
  await expect(leads).toHaveValue("30");
  await page.reload();
  await expect(funnel.locator("#nmtFunnelReportTitle")).toHaveText("Поиск");
});

test("Uniter opens a segment from NMT and explains the sources of actuals and forecasts", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("uniter-unit-economy-v1", JSON.stringify({
    model: "nmt", nmt: { segments: [{ name: "Поиск" }, { name: "Реклама", clients: 120 }] },
  })));
  await page.goto("/uniter/#nmtSegments");
  await page.getByRole("link", { name: "Воронка сегмента" }).last().click();
  const tool = page.locator("#nmtFunnel");
  await expect(tool.locator("#nmtFunnelReportTitle")).toHaveText("Реклама");
  await expect(tool.locator("#nmtFunnelEntry")).toHaveText("—");
  await expect(tool.locator("#nmtFunnelFieldsHint")).toContainText("вручную");
  await expect(tool.locator("#nmtFunnelToChart")).toBeHidden();
  await tool.getByRole("button", { name: "Подставить пример" }).click();
  await expect(tool.locator("#nmtFunnelFieldsHint")).toContainText("пример");
  await tool.getByRole("button", { name: "Прогноз", exact: true }).click();
  await expect(tool.locator("#nmtFunnelFieldsHint")).toContainText("процент");
  await expect(tool.locator("#nmtFunnelEntry")).toHaveText("—");
});

test("Uniter keeps toolbar controls and menus within narrow screens", async ({ page }) => {
  await openFunnel(page);
  for (const width of [320, 360, 390, 430]) {
    await page.setViewportSize({ width, height: 740 });
    const controls = page.locator("body > header").locator("button:visible, a:visible");
    const rects = await controls.evaluateAll(items => items.map(el => {
      const rect = el.getBoundingClientRect();
      return [rect.left, rect.right, rect.width, rect.height, el.scrollWidth - el.clientWidth];
    }));
    expect(rects.length).toBe(7);
    for (const [i, [left, right, w, h, overflow]] of rects.entries()) {
      expect(left).toBeGreaterThanOrEqual(rects[i-1]?.[1] ?? 0);
      expect(right).toBeLessThanOrEqual(width);
      expect(Math.min(w, h)).toBeGreaterThanOrEqual(40);
      expect(overflow).toBeLessThanOrEqual(1);
    }
    for (const id of ["history", "export"]) {
      const trigger = page.locator(`#${id}Toggle`);
      await trigger.click();
      const menu = page.locator(`#${id}Menu`);
      await expect(menu).toBeVisible();
      const box = await menu.boundingBox();
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      await trigger.click();
    }
    await expect(page.locator("#nmtFunnelShortcut")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await page.setViewportSize({ width: 320, height: 740 });
  await page.locator("#brandHome").click();
  await expect(page.locator(".hero .tabs")).toBeVisible();
  expect(await page.locator(".hero .tabs button").evaluateAll(items =>
    items.every(item => item.scrollWidth <= item.clientWidth + 1))).toBe(true);
});

test("Uniter guide demonstrates segment totals without changing the project", async ({ page }) => {
  await page.setViewportSize({width: 320, height: 720});
  await openFunnel(page);
  await page.locator("#nmtFunnel").getByLabel("Посетители", { exact: true }).fill("427");
  await page.getByRole("link", { name: "Откуда берутся данные?" }).click();
  await expect(page).toHaveURL(/guide\.html#funnel$/);
  const demo = page.locator("#funnel");
  await demo.getByRole("button", { name: "Поиск" }).click();
  await expect(demo.locator("output")).toHaveText("10%");
  await demo.getByRole("button", { name: "Все сегменты" }).click();
  await expect(demo.locator("output")).toHaveText("7%");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await demo.getByRole("link", { name: "Открыть воронку" }).click();
  await expect(page.locator("#nmtFunnelEntry")).toHaveText("427");
  await page.locator("header").getByRole("link", { name: "Гайд по Uniter" }).click();
  await expect(page.getByRole("heading", { name: "Как работать в Uniter" })).toBeVisible();
});

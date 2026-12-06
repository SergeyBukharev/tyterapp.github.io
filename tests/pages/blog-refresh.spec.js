import { expect, test } from "@playwright/test";

test("reloading only the homepage fetches the latest blog without changing saved state", async ({
  page,
}) => {
  const requests = [];
  let title = "Первая публикация";
  await page.route("**/blog-index.json*", async (route) => {
    requests.push(new URL(route.request().url()));
    await route.fulfill({
      headers: { "cache-control": "max-age=600" },
      json: [
        {
          slug: "sample",
          versions: {
            ru: {
              title,
              summary: "Материал для главной",
              category: "cinema",
              minutes: 1,
            },
          },
        },
      ],
    });
  });

  await page.goto("/");
  const feed = page.locator(".landing-blog");
  await expect(feed.getByRole("link", { name: title })).toBeVisible();
  await page.evaluate(() => {
    localStorage.setItem("tyter.webPro.session.v2", "qa-session-sentinel");
    sessionStorage.setItem("tyter.qa.keep", "keep");
  });

  title = "Обновлённая публикация";
  await page.reload();
  await expect(feed.getByRole("link", { name: title })).toBeVisible();
  expect(requests).toHaveLength(2);
  expect(requests[0].search).not.toBe("");
  expect(requests[0].search).not.toBe(requests[1].search);
  expect(
    await page.evaluate(() => [
      localStorage.getItem("tyter.webPro.session.v2"),
      sessionStorage.getItem("tyter.qa.keep"),
    ]),
  ).toEqual(["qa-session-sentinel", "keep"]);

  await page.goto("/blog/");
  await expect(
    page.locator(".blog-card").getByRole("heading", { name: title }),
  ).toBeVisible();
  expect(requests.at(-1).search).toBe("");
  expect((await page.request.get("/article_edit/")).status()).toBe(404);
});

export const BLOG_CATEGORIES = [
  { id: "all", ru: "Все статьи", en: "All articles" },
  { id: "format", ru: "Сценарный формат", en: "Screenplay format" },
  { id: "workflow", ru: "Работа в Tyter", en: "Using Tyter" },
  { id: "cinema", ru: "Кино", en: "Cinema" },
  { id: "tutorials", ru: "Уроки", en: "Tutorials" },
  { id: "documentation", ru: "Документация", en: "Documentation" },
  { id: "release-notes", ru: "Заметки о релизах", en: "Release notes" },
];

export const ARTICLE_FILE = /^([a-z0-9]+(?:-[a-z0-9]+)*)\.(ru|en)\.md$/;
export const BLOG_ROUTE = /^\/blog\/([a-z0-9]+(?:-[a-z0-9]+)*)$/;

export function parseArticle(markdown) {
  const normalized = markdown.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(normalized);
  if (!match) throw new Error("Expected a metadata block between --- lines.");
  const fields = new Map();
  for (const line of match[1].split("\n")) {
    const colon = line.indexOf(":");
    if (colon > 0)
      fields.set(line.slice(0, colon), line.slice(colon + 1).trim());
  }
  const title = fields.get("title");
  const category = fields.get("category");
  if (!title || !BLOG_CATEGORIES.slice(1).some(({ id }) => id === category))
    throw new Error("Set a title and a valid category in the metadata.");
  const body = match[2].trim();
  const summary = fields.get("summary") || "";
  const minutes = Math.max(
    1,
    Number(fields.get("minutes")) || Math.ceil(body.split(/\s+/).length / 200),
  );
  const date = fields.get("date") || "";
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date))
    throw new Error("Use YYYY-MM-DD for the date.");
  const cover = fields.get("cover");
  return {
    title,
    category,
    summary,
    minutes,
    body,
    date,
    ...(/^\/[a-z0-9_/-]+\.(webp|png|jpe?g)$/i.test(cover ?? "") && { cover }),
    ...(fields.get("layout") === "cinema-timeline" && { timeline: true }),
  };
}

export const articleVersion = (article, language) =>
  article.versions[language] ?? article.versions.ru ?? article.versions.en;

export async function fetchBlogCatalog({ fresh = false, signal } = {}) {
  const url = fresh
    ? "/blog-index.json?landing=" + Date.now()
    : "/blog-index.json";
  const response = await fetch(url, {
    cache: fresh ? "no-store" : "no-cache",
    signal,
  });
  if (!response.ok) throw new Error("Blog catalog unavailable");
  return response.json();
}

export function prefetchBlogPage(slug) {
  if (navigator.connection?.saveData) return;
  const path = slug ? `/blog/${slug}/` : "/blog/";
  if (document.head.querySelector(`link[rel="prefetch"][href="${path}"]`)) return;
  const hint = document.createElement("link");
  hint.rel = "prefetch";
  hint.href = path;
  document.head.append(hint);
}

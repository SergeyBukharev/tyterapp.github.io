import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ARTICLE_FILE, parseArticle } from "../src/blog-content.js";

export const articlesDirectory = fileURLToPath(
  new URL("../src/articles/", import.meta.url),
);

export function readBlogFiles(directory = articlesDirectory) {
  return readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isFile() && ARTICLE_FILE.test(entry.name))
    .map((entry) => entry.name)
    .sort();
}

export function readBlogCatalog(directory = articlesDirectory) {
  const articles = new Map();
  for (const file of readBlogFiles(directory)) {
    const [, slug, language] = ARTICLE_FILE.exec(file);
    const article = articles.get(slug) ?? { slug, versions: {} };
    try {
      article.versions[language] = parseArticle(
        readFileSync(path.join(directory, file), "utf8"),
      );
    } catch (error) {
      throw new Error(file + ": " + error.message, { cause: error });
    }
    articles.set(slug, article);
  }
  const dateOf = ({ versions }) => versions.ru?.date || versions.en?.date || "";
  return [...articles.values()].sort(
    (a, b) =>
      dateOf(b).localeCompare(dateOf(a)) || a.slug.localeCompare(b.slug),
  );
}

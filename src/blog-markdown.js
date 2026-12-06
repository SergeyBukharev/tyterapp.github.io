import MarkdownIt from "markdown-it";
import { articleVersion } from "./blog-content.js";

const md = new MarkdownIt({ html: false });

function articleTokens(body) {
  const tokens = md.parse(body, {});
  tokens.forEach((token, index) => {
    if (token.type === "inline" && tokens[index - 1]?.nesting === 1)
      tokens[index - 1].attrSet("id", "blog-block-" + index);
  });
  return tokens;
}

export function renderBlogMarkdown(body) {
  return md.renderer.render(articleTokens(body), md.options, {});
}

export function findBlogMatches(articles, language, query, categories) {
  const needle = query.trim().toLocaleLowerCase();
  if (!needle || !categories.length) return [];
  return articles.flatMap((article) => {
    const version = articleVersion(article, language);
    if (!categories.includes(version.category)) return [];
    const sections = [
      [version.title, "article-title"],
      [version.summary, "article-summary"],
    ];
    articleTokens(version.body).forEach((token, i) => {
      if (token.type === "inline")
        sections.push([
          token.children
            .map(({ type, content }) =>
              type.endsWith("break") ? " " : content,
            )
            .join(""),
          "blog-block-" + i,
        ]);
    });
    return sections.flatMap(([text, anchor]) => {
      const at = text.toLocaleLowerCase().indexOf(needle);
      if (at === -1) return [];
      return [
        {
          key: article.slug + "#" + anchor,
          title: version.title,
          text,
          at,
          href: "/blog/" + article.slug + "#" + anchor,
        },
      ];
    });
  });
}

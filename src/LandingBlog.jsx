import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { t, useLanguage } from "./i18n.js";
import { articleVersion, fetchBlogCatalog, prefetchBlogPage } from "./blog-content.js";
import SiteSkeleton from "./SiteSkeleton.jsx";
import "./landing-blog.css";

export default function LandingBlog() {
  const language = useLanguage();
  const [articles, setArticles] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetchBlogCatalog({ fresh: true, signal: controller.signal })
      .then((catalog) => {
        if (!controller.signal.aborted) setArticles(catalog.slice(0, 3));
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, []);

  return (
    <section className="landing-blog" aria-labelledby="landing-blog-title">
      <div className="landing-blog__header">
        <h2 id="landing-blog-title">{t("Блог Tyter")}</h2>
        <a className="site-text-link" href="/blog/" onPointerEnter={() => prefetchBlogPage()} onFocus={() => prefetchBlogPage()}>
          {t("Все статьи")} <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      </div>
      {articles?.length ? (
        <ul className="landing-blog__list" role="list">
          {articles.map((article) => {
            const { title, summary } = articleVersion(article, language);
            return (
              <li key={article.slug}>
                <a
                  className="landing-blog__card"
                  href={"/blog/" + article.slug + "/"}
                  onPointerEnter={() => prefetchBlogPage(article.slug)}
                  onFocus={() => prefetchBlogPage(article.slug)}
                >
                  <h3>{title}</h3>
                  {summary && <p>{summary}</p>}
                </a>
              </li>
            );
          })}
        </ul>
      ) : failed ? (
        <p role="status">
          {language === "en"
            ? "Could not load articles."
            : "Не удалось загрузить статьи."}
        </p>
      ) : articles === null ? (
        <SiteSkeleton variant="cards" />
      ) : null}
    </section>
  );
}

import { lazy, Suspense, useEffect, useState } from "react";
import { ArrowLeft, ArrowUpRight, FileText } from "lucide-react";
import { t, useLanguage } from "./i18n.js";
import SiteLayout from "./SiteLayout.jsx";
import NotFoundPage from "./NotFoundPage.jsx";
import {
  BLOG_CATEGORIES,
  BLOG_ROUTE,
  articleVersion,
  fetchBlogCatalog,
} from "./blog-content.js";
import { renderBlogMarkdown } from "./blog-markdown.js";

const CinemaTimeline = lazy(() => import("./CinemaTimeline.jsx"));

export default function BlogPage() {
  const language = useLanguage();
  const en = language === "en";
  const slug = BLOG_ROUTE.exec(location.pathname.replace(/\/+$/, ""))?.[1];
  const [articles, setArticles] = useState(null);
  const [failed, setFailed] = useState(false);
  const initial = new URLSearchParams(location.search).get("category");
  const [category, setCategory] = useState(
    BLOG_CATEGORIES.some(({ id }) => id === initial) ? initial : "all",
  );
  const article = articles?.find((item) => item.slug === slug);
  const version = article && articleVersion(article, language);
  useEffect(() => {
    let active = true;
    fetchBlogCatalog().then(
      (items) => {
        if (active) setArticles(items);
      },
      () => {
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (!version) return;
    document.title = version.title + " — Tyter";
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, [version]);
  if (slug && articles && !article) return <NotFoundPage />;
  return (
    <SiteLayout
      page="blog"
      title={
        version?.timeline
          ? version.title
          : en
            ? "The story starts here"
            : "История начинается здесь"
      }
      showActions={!version?.timeline}
      description={
        version?.timeline
          ? version.summary
          : en
            ? "Notes on screenplays, cinema and working in Tyter."
            : "Заметки о сценариях, кино и работе в Tyter."
      }
      feedLabel={t("Блог Tyter")}
    >
      {!slug && (
        <nav className="blog-categories" aria-label={t("Категории блога")}>
          {BLOG_CATEGORIES.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={category === item.id}
              onClick={() => setCategory(item.id)}
            >
              {item[en ? "en" : "ru"]}
            </button>
          ))}
        </nav>
      )}
      {failed && (
        <p role="alert">
          {en ? "Could not load articles." : "Не удалось загрузить статьи."}
        </p>
      )}
      {!articles && !failed && (
        <p role="status">{en ? "Loading…" : "Загрузка…"}</p>
      )}
      {version ? (
        <article className="blog-article">
          <a className="site-text-link" href="/blog">
            <ArrowLeft size={18} aria-hidden="true" />
            {t("Все статьи")}
          </a>
          {version.timeline ? (
            <Suspense fallback={null}>
              <CinemaTimeline copy={(values) => values[en ? 1 : 0]} />
            </Suspense>
          ) : (
            <>
              <h2 id="article-title">{version.title}</h2>
              {version.summary && (
                <p id="article-summary" className="blog-article-lead">
                  {version.summary}
                </p>
              )}
              <div
                className="blog-article__markdown"
                dangerouslySetInnerHTML={{
                  __html: renderBlogMarkdown(version.body),
                }}
              />
            </>
          )}
        </article>
      ) : (
        articles &&
        !slug && (
          <div className="blog-list">
            {articles.map((item) => {
              const translated = articleVersion(item, language);
              if (category !== "all" && category !== translated.category)
                return null;
              const label = BLOG_CATEGORIES.find(
                ({ id }) => id === translated.category,
              );
              return (
                <a
                  className="blog-card"
                  href={"/blog/" + item.slug}
                  key={item.slug}
                >
                  {translated.cover ? (
                    <img
                      className="blog-card-cover"
                      src={translated.cover}
                      alt=""
                    />
                  ) : (
                    <div
                      className={"blog-card-art is-" + translated.category}
                      aria-hidden="true"
                    >
                      <FileText size={62} />
                      <span>
                        {translated.category === "format"
                          ? "INT. / EXT."
                          : item.slug === "sohranenie-i-oflayn"
                            ? ".TYT"
                            : "A → B → C"}
                      </span>
                    </div>
                  )}
                  <div className="blog-card-copy">
                    <span className="site-eyebrow">
                      {label[en ? "en" : "ru"]} · {translated.minutes}{" "}
                      {en ? "min" : "мин"}
                    </span>
                    <h2>{translated.title}</h2>
                    <p>{translated.summary}</p>
                    <span className="site-text-link">
                      {t("Читать статью")}{" "}
                      <ArrowUpRight size={18} aria-hidden="true" />
                    </span>
                  </div>
                </a>
              );
            })}
          </div>
        )
      )}
    </SiteLayout>
  );
}

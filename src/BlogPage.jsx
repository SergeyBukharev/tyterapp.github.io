import { lazy, Suspense, useEffect, useState } from "react";
import { ArrowLeft, ArrowUpRight, FileText } from "lucide-react";
import { t, useLanguage } from "./i18n.js";
import SiteLayout from "./SiteLayout.jsx";
import SiteSkeleton from "./SiteSkeleton.jsx";
import NotFoundPage from "./NotFoundPage.jsx";
import {
  BLOG_CATEGORIES,
  BLOG_ROUTE,
  articleVersion,
  fetchBlogCatalog,
  prefetchBlogPage,
} from "./blog-content.js";
import { renderBlogMarkdown } from "./blog-markdown.js";
import { BlogCover } from "./BlogCover.jsx";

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
  const cards = articles
    ?.map((item) => ({ ...articleVersion(item, language), slug: item.slug }))
    .filter((item) => category === "all" || category === item.category);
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
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, [version]);
  if (slug && articles && !article) return <NotFoundPage />;
  return (
    <SiteLayout
      page="blog"
      layout={slug === "istoriya-kino" ? "cinema" : undefined}
      title={
        version?.title ??
        (en ? "The story starts here" : "История начинается здесь")
      }
      titleContent={version && <h1 id="article-title">{version.title}</h1>}
      showActions={!slug}
      description={
        version ? (
          <span id="article-summary">{version.summary}</span>
        ) : en ? (
          "Notes on screenplays, cinema and working in Tyter."
        ) : (
          "Заметки о сценариях, кино и работе в Tyter."
        )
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
        <SiteSkeleton variant={slug ? "article" : "cards"} />
      )}
      {version ? (
        <article
          className={`blog-article${version.timeline ? " blog-article--timeline" : ""}`}
          aria-labelledby="article-title"
        >
          <a className="site-text-link blog-article__back" href="/blog">
            <ArrowLeft size={18} aria-hidden="true" />
            {t("Все статьи")}
          </a>
          {version.timeline ? (
            <Suspense fallback={<SiteSkeleton />}>
              <CinemaTimeline copy={(values) => values[en ? 1 : 0]} />
            </Suspense>
          ) : (
            <div
              className="blog-article__markdown"
              dangerouslySetInnerHTML={{
                __html: renderBlogMarkdown(version.body),
              }}
            />
          )}
        </article>
      ) : (
        cards &&
        !slug &&
        (cards.length ? (
          <div className="blog-list">
            {cards.map((translated) => {
              const label = BLOG_CATEGORIES.find(
                ({ id }) => id === translated.category,
              );
              return (
                <article className="blog-card" key={translated.slug}>
                  <BlogCover slug={translated.slug} en={en} fallback={translated.cover ? (
                    <img
                      className="blog-card-cover"
                      src={translated.cover}
                      alt=""
                      loading="lazy"
                      decoding="async"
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
                          : translated.slug === "sohranenie-i-oflayn"
                            ? ".TYT"
                            : "A → B → C"}
                      </span>
                    </div>
                  )} />
                  <a
                    className="blog-card-copy"
                    href={"/blog/" + translated.slug}
                    onPointerEnter={() => prefetchBlogPage(translated.slug)}
                    onFocus={() => prefetchBlogPage(translated.slug)}
                  >
                    <span className="site-eyebrow">
                      {label[en ? "en" : "ru"]} · {translated.minutes}{" "}
                      {en ? "min" : "мин"}
                    </span>
                    <h2>{translated.title}</h2>
                    <p>{translated.summary}</p>
                    <span className="blog-card__action">
                      {t("Читать статью")}
                      <ArrowUpRight size={18} aria-hidden="true" />
                    </span>
                  </a>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="blog-message" role="status">
            {en
              ? "There are no articles in this category yet."
              : "В этой категории пока нет статей."}
          </p>
        ))
      )}
    </SiteLayout>
  );
}

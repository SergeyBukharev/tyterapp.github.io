import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUpRight, ExternalLink, Moon, Send, Sun } from "lucide-react";
import { t, useLanguage } from "./i18n.js";
import LanguageSwitch from "./LanguageSwitch.jsx";
import { useEditorPreferences } from "./editor-preferences.js";
import { loadCasePage } from "./case-loader.js";
import BrandContextMenu from "./BrandContextMenu.jsx";
import LandingProducts, { ButtonFluid } from "./LandingProducts.jsx";
import { attachButtonMotion } from "./button-motion.js";
import { prefetchBlogPage } from "./blog-content.js";

export const BOOSTY_URL = "https://boosty.to/sergeybuharev";

// Matches the single-column layout in landing.css.
const COMPACT_SITE_QUERY = "(max-width: 900px)";

function SiteLegalNavigation({ language, section }) {
  return (
    <nav
      className="site-legal-switch"
      aria-label={language === "en" ? "Legal documents" : "Правовые документы"}
    >
      <span>
        {[
          ["license", "Лицензия", "License"],
          ["agreement", "Пользовательское соглашение", "User agreement"],
        ].map(([id, ru, en]) => (
          <a
            key={id}
            href={section ? `#${id}` : `/license#${id}`}
            aria-current={section === id ? "page" : undefined}
          >
            {language === "en" ? en : ru}
          </a>
        ))}
      </span>
    </nav>
  );
}
export function ProLink({
  alternate = false,
  fluid = false,
  children,
  className = "site-button purple",
  ...props
}) {
  return (
    <a
      href={alternate ? BOOSTY_URL : "/pro"}
      className={fluid ? "site-accent-button site-accent-button--pro" : className}
      {...(alternate ? { target: "_blank", rel: "noreferrer" } : {})}
      {...props}
    >
      {fluid ? (
        <span className="site-accent-button__surface">
          <ButtonFluid />
          <span className="site-accent-button__content">
            <span className="site-accent-button__label">
              {children || t("Купить PRO")}
            </span>
            <span className="site-accent-button__icon" aria-hidden="true">
              <ArrowUpRight size={19} />
            </span>
          </span>
        </span>
      ) : (
        children || (
          <>
            {t("Купить PRO")}
            <ExternalLink size={22} aria-hidden="true" />
          </>
        )
      )}
    </a>
  );
}

export default function SiteLayout({
  page = "product",
  alternate = false,
  title,
  titleContent,
  description,
  showActions = page !== "missing",
  children,
  feedRef,
  feedLabel,
  legalSection,
  layout,
}) {
  const language = useLanguage();
  const [preferences, updatePreferences] = useEditorPreferences();
  const dark = preferences.theme === "dark";
  const usesSiteDesign = ["product", "blog", "help", "legal"].includes(page);
  const [compact, setCompact] = useState(
    () => matchMedia(COMPACT_SITE_QUERY).matches,
  );
  const footerAtBottom = usesSiteDesign && compact;
  const [brandMenu, setBrandMenu] = useState(null);
  const shell = useRef(null);
  const closeBrandMenu = useCallback(() => setBrandMenu(null), []);
  useEffect(() => {
    const viewport = matchMedia(COMPACT_SITE_QUERY);
    const sync = () => setCompact(viewport.matches);
    viewport.addEventListener("change", sync);
    sync();
    return () => viewport.removeEventListener("change", sync);
  }, []);
  useEffect(() => {
    if (page === "product") {
      return attachButtonMotion(
        shell.current.querySelectorAll(".site-accent-button"),
      );
    }
  }, [page, footerAtBottom]);
  useEffect(() => {
    document.title =
      page === "product"
        ? t("Tyter — редактор киносценариев")
        : `${title} — Tyter`;
  }, [language, title, page]);

  const footer = (
    <footer
      className={`site-footer${footerAtBottom ? " site-footer--bottom" : ""}`}
    >
      {page === "product" && <LandingProducts language={language} />}
      <div className="site-controls">
        <LanguageSwitch />
        <button
          className="site-theme"
          type="button"
          onClick={() => updatePreferences({ theme: dark ? "light" : "dark" })}
          aria-label={t(
            dark ? "Включить светлую тему" : "Включить тёмную тему",
          )}
          aria-pressed={dark}
        >
          <Sun
            className={`site-theme-icon${dark ? " is-visible" : ""}`}
            size={22}
            aria-hidden="true"
          />
          <Moon
            className={`site-theme-icon${!dark ? " is-visible" : ""}`}
            size={22}
            aria-hidden="true"
          />
        </button>
      </div>
      <div className="site-credits">
        <span className="site-credit-author">
          {language === "en"
            ? "Made by Sergey Buharev"
            : "Сделал Сергей Бухарев"}{" "}
          <a
            className="site-copyright"
            href="/license"
            aria-label={
              language === "en"
                ? "Application license and user agreement"
                : "Лицензия приложения и пользовательское соглашение"
            }
          >
            ©
          </a>{" "}
          2026
        </span>
        <a href="https://t.me/ultraproduct" target="_blank" rel="noreferrer">
          {t("Чат бета-тестеров в Телеграме")}
          <Send size={18} aria-hidden="true" />
        </a>
      </div>
      {footerAtBottom && page !== "legal" && (
        <SiteLegalNavigation language={language} />
      )}
    </footer>
  );

  return (
    <div
      ref={shell}
      className={`site-shell${usesSiteDesign ? " site-design" : ""}${page === "product" ? " site-landing" : ""}${layout === "cinema" ? " site-layout--cinema" : ""}`}
    >
      {brandMenu && (
        <BrandContextMenu
          position={brandMenu}
          onClose={closeBrandMenu}
          items={[
            ["/design", "Дизайн"],
            ["/case", "Кейс", () => loadCasePage().catch(() => {})],
          ]}
        />
      )}
      <aside className="site-fixed">
        <header className="site-nav">
          <a
            className={`site-logo${usesSiteDesign ? " is-landing-logo" : ""}`}
            href="/"
            aria-label={t("Tyter — главная")}
            onContextMenu={(event) => {
              event.preventDefault();
              setBrandMenu({ left: event.clientX, top: event.clientY });
            }}
            onKeyDown={(event) => {
              if (
                event.key === "ContextMenu" ||
                (event.shiftKey && event.key === "F10")
              ) {
                event.preventDefault();
                const rect = event.currentTarget.getBoundingClientRect();
                setBrandMenu({ left: rect.left, top: rect.bottom });
              }
            }}
          >
            <img
              src={
                usesSiteDesign
                  ? "/brand/landing-logo.svg"
                  : "/brand/tyter-logo.svg"
              }
              alt=""
              width="64"
              height="64"
            />
          </a>
          <nav aria-label={t("Основная навигация")}>
            {[
              ["product", "/", "Продукт"],
              ["blog", "/blog", "Блог"],
              ["help", "/help", "Помощь"],
            ].map(([id, href, label]) => (
              <a
                key={id}
                href={href}
                onPointerEnter={id === "blog" ? () => prefetchBlogPage() : undefined}
                onFocus={id === "blog" ? () => prefetchBlogPage() : undefined}
                aria-current={page === id ? "page" : undefined}
              >
                {t(label)}
              </a>
            ))}
          </nav>
        </header>
        <section className="site-intro">
          {titleContent || <h1>{title || t("Сценарий без хаоса")}</h1>}
          <p>
            {description ||
              t(
                "Tyter помогает организовать сцены, карточки и детали истории, чтобы вы могли сосредоточиться на тексте.",
              )}
          </p>
          {showActions && !(footerAtBottom && page === "blog") && (
            <div className="site-actions">
              <a className="site-button site-button--accent-4" href="/free">
                {t("Попробовать бесплатно")}
              </a>
              <ProLink alternate={alternate} fluid={page === "product"} />
            </div>
          )}
        </section>
        {!footerAtBottom && footer}
      </aside>
      <main
        ref={feedRef}
        className="site-feed"
        tabIndex={0}
        aria-label={feedLabel || t("Функции Tyter")}
      >
        {(page === "legal" || (page === "product" && !footerAtBottom)) && (
          <SiteLegalNavigation
            language={language}
            section={page === "legal" ? legalSection : undefined}
          />
        )}
        {children}
      </main>
      {footerAtBottom && footer}
    </div>
  );
}

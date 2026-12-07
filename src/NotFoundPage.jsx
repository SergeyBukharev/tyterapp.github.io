import { ArrowLeft, ArrowUpRight, Clapperboard, Moon, Sun } from "lucide-react";
import { t, useLanguage } from "./i18n.js";
import LanguageSwitch from "./LanguageSwitch.jsx";
import { useEditorPreferences } from "./editor-preferences.js";
import "./not-found.css";

export default function NotFoundPage() {
  useLanguage();
  const [preferences, updatePreferences] = useEditorPreferences();
  const dark = preferences.theme === "dark";
  const ThemeIcon = dark ? Sun : Moon;

  return (
    <div className="not-found">
      <header className="not-found__header">
        <a
          className="not-found__logo"
          href="/"
          aria-label={t("Tyter — главная")}
        >
          <img src="/brand/landing-logo.svg" alt="" width="44" height="44" />
        </a>
        <div className="not-found__preferences site-controls">
          <LanguageSwitch />
          <button
            className="site-theme"
            type="button"
            aria-label={t(
              dark ? "Включить светлую тему" : "Включить тёмную тему",
            )}
            aria-pressed={dark}
            onClick={() =>
              updatePreferences({ theme: dark ? "light" : "dark" })
            }
          >
            <ThemeIcon size={20} aria-hidden="true" />
          </button>
        </div>
      </header>

      <main className="not-found__card" aria-labelledby="not-found-title">
        <div className="not-found__frame" aria-hidden="true">
          <Clapperboard className="not-found__frame-icon" size={28} />
          <span className="not-found__code">404</span>
        </div>
        <div className="not-found__content">
          <h1 id="not-found-title">{t("Страница не найдена")}</h1>
          <p>{t("Проверьте адрес или вернитесь к своей истории.")}</p>
          <div className="not-found__actions">
            <a
              className="not-found__action not-found__action--primary"
              href="/"
            >
              <ArrowLeft size={19} aria-hidden="true" />
              {t("На главную")}
            </a>
            <div className="not-found__editors">
              <a className="not-found__action" href="/free">
                {t("Бесплатная версия")}
              </a>
              <a className="not-found__action" href="/pro">
                {t("Открыть PRO")}
                <ArrowUpRight size={17} aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

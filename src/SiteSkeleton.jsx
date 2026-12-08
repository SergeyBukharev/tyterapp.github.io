import { useLanguage } from "./i18n.js";

export default function SiteSkeleton({ variant = "article" }) {
  const label =
    useLanguage() === "en" ? "Loading content" : "Загрузка материалов";
  return (
    <div
      className={`site-skeleton site-skeleton--${variant}`}
      role="status"
      aria-busy="true"
      aria-label={label}
    >
      {Array.from({ length: variant === "cards" ? 3 : 1 }, (_, index) => (
        <div className="site-skeleton__card" aria-hidden="true" key={index}>
          {variant !== "compact" && <span className="site-skeleton__media" />}
          <span className="site-skeleton__title" />
          <span className="site-skeleton__line" />
          <span className="site-skeleton__line site-skeleton__line--short" />
        </div>
      ))}
    </div>
  );
}

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { blogCoverArt } from "./blog-cover-art.js";
import "./blog-cover.css";

export function BlogCover({ slug, en, fallback }) {
  const figure = blogCoverArt[slug];
  const wrapper = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!figure) return;
    if (typeof IntersectionObserver !== "function") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(wrapper.current);
    return () => observer.disconnect();
  }, [figure]);

  if (!figure) return fallback;
  const label = figure.label[en ? 1 : 0];
  return (
    <div
      className={`blog-cover blog-cover--${figure.kind}`}
      ref={wrapper}
      data-active={playing && visible || undefined}
    >
      <svg
        className="blog-cover__figure"
        viewBox={`0 0 ${figure.width} ${figure.height}`}
        role="img"
        aria-label={label}
        dangerouslySetInnerHTML={{ __html: figure.body }}
      />
      <button
        type="button"
        className="blog-cover__toggle"
        aria-label={en ? `${label} animation` : `Анимация · ${label}`}
        title={playing ? (en ? "Pause animation" : "Пауза") : (en ? "Play animation" : "Запустить анимацию")}
        aria-pressed={playing}
        onClick={() => setPlaying((previous) => !previous)}
      >
        {playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
      </button>
    </div>
  );
}

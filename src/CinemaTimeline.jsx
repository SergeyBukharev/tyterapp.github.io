import { useEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { CINEMA_TIMELINE } from "./cinema-timeline.js";

function CinemaThumbnail({ imagePath, motion, copy }) {
  const media = useRef(null);
  const [showGif, setShowGif] = useState(false);
  const isVideo = motion?.format === "mp4";
  const alt = motion ? copy(motion.alt) : "";

  useEffect(() => {
    if (!motion || !("IntersectionObserver" in window)) return;
    const element = media.current;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    let started = false;

    function updatePlayback() {
      const canAnimate = visible && !reducedMotion.matches;
      if (!isVideo) {
        setShowGif(canAnimate);
        return;
      }
      if (!canAnimate) element.pause();
      else if (!started) {
        started = true;
        element.play().catch(() => {
          // The native controls remain available if autoplay is blocked.
        });
      }
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.intersectionRatio >= 0.35;
        updatePlayback();
      },
      { threshold: 0.35 },
    );
    observer.observe(element);
    reducedMotion.addEventListener("change", updatePlayback);
    return () => {
      observer.disconnect();
      reducedMotion.removeEventListener("change", updatePlayback);
      if (isVideo) element.pause();
    };
  }, [motion, isVideo]);

  if (isVideo) {
    return (
      <video
        ref={media}
        className="cinema-timeline__thumbnail"
        src={`${imagePath}.mp4`}
        poster={`${imagePath}.webp`}
        aria-label={alt}
        width="320"
        height="180"
        preload="none"
        controls
        muted
        playsInline
      />
    );
  }

  const still = (
    <img
      className="cinema-timeline__thumbnail"
      src={`${imagePath}.webp`}
      srcSet={`${imagePath}.webp 320w, ${imagePath}-528.webp 528w`}
      sizes="auto, (max-width: 700px) min(420px, calc(100vw - 82px)), 112px"
      alt={alt}
      width="320"
      height="180"
      loading={showGif ? "eager" : "lazy"}
      decoding="async"
    />
  );
  if (!motion) return still;

  return (
    <picture ref={media} className="cinema-timeline__motion">
      {showGif && <source srcSet={`${imagePath}.gif`} type="image/gif" />}
      {still}
    </picture>
  );
}

export default function CinemaTimeline({ copy }) {
  return (
    <>
      <ol className="cinema-timeline" role="list">
        {CINEMA_TIMELINE.map(
          ({ year, image, motion, title, body, sources }) => {
            const date = typeof year === "string" ? year : copy(year);
            return (
              <li key={title[1]} className="cinema-timeline__entry">
                <div className="cinema-timeline__meta">
                  <span className="cinema-timeline__date">{date}</span>
                  {image && (
                    <CinemaThumbnail
                      imagePath={`/brand/cinema-history/${image}`}
                      motion={motion}
                      copy={copy}
                    />
                  )}
                </div>
                <div className="cinema-timeline__event">
                  <h2 className="cinema-timeline__title">{copy(title)}</h2>
                  <p className="cinema-timeline__description">{copy(body)}</p>
                  <ul className="cinema-timeline__sources" role="list">
                    {sources.map(([ru, en, url]) => (
                      <li key={url}>
                        <a className="cinema-timeline__source" href={url}>
                          {copy([ru, en])}
                          <ArrowUpRight size={14} aria-hidden="true" />
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              </li>
            );
          },
        )}
      </ol>
      <p className="cinema-timeline__note">
        {copy([
          "Часть иллюстраций — художественные реконструкции.",
          "Some illustrations are artistic reconstructions.",
        ])}
      </p>
    </>
  );
}

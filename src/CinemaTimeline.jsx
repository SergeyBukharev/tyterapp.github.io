import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Maximize2,
  RotateCcw,
  X,
} from "lucide-react";
import { CINEMA_TIMELINE } from "./cinema-timeline.js";
import "./cinema-timeline.css";

const coverPath = (image) => `/brand/cinema-history/${image}`;
const gallery = CINEMA_TIMELINE.filter(({ image }) => image);
const periods = new Map();
for (const [index, { year }] of CINEMA_TIMELINE.entries()) {
  const date = Number.parseInt(year, 10);
  const decade = date >= 1900 ? Math.floor(date / 10) * 10 : 0;
  if (!periods.has(decade)) periods.set(decade, index);
}

function CinemaMedia({ entry, copy, animate, expanded = false }) {
  const frame = useRef(null);
  const video = useRef(null);
  const [visible, setVisible] = useState(expanded);
  const [gifLoaded, setGifLoaded] = useState(false);
  const [gifFailed, setGifFailed] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const { motion, image } = entry;
  const path = coverPath(image);
  const alt = copy(motion?.alt || entry.title);
  const moving = motion && animate && visible && !videoFailed;
  const showVideo = moving && gifFailed;

  useEffect(() => {
    if (!motion) return;
    if (!("IntersectionObserver" in window)) {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { threshold: 0.01 },
    );
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, [motion]);

  useEffect(() => {
    if (!moving || gifLoaded || gifFailed) return;
    const timeout = setTimeout(() => setGifFailed(true), 4000);
    return () => clearTimeout(timeout);
  }, [moving, gifLoaded, gifFailed]);

  function replay() {
    if (!video.current) return;
    video.current.currentTime = 0;
    video.current.play().catch(() => {});
  }

  return (
    <div className="cinema-cover" ref={frame}>
      {showVideo ? (
        <video
          className="cinema-timeline__thumbnail"
          ref={video}
          src={`${path}.mp4`}
          poster={`${path}.webp`}
          aria-label={alt}
          autoPlay
          muted
          playsInline
          loop
          controls={expanded}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onError={() => setVideoFailed(true)}
        />
      ) : moving ? (
        <img
          key="gif"
          className="cinema-timeline__thumbnail"
          src={`${path}.gif`}
          alt={alt}
          onLoad={() => setGifLoaded(true)}
          onError={() => setGifFailed(true)}
          decoding="async"
        />
      ) : (
        <img
          key="poster"
          className="cinema-timeline__thumbnail"
          src={`${path}.webp`}
          srcSet={`${path}.webp 320w, ${path}-528.webp 528w`}
          sizes={
            expanded
              ? "(max-width: 560px) 90vw, 528px"
              : "(max-width: 700px) min(420px, 90vw), min(280px, 26vw)"
          }
          alt={alt}
          width="320"
          height="180"
          loading={expanded ? "eager" : "lazy"}
          decoding="async"
        />
      )}
      {expanded && showVideo && (
        <button
          type="button"
          className="cinema-gallery__replay"
          onClick={replay}
        >
          <RotateCcw size={16} aria-hidden="true" />
          {playing
            ? copy(["С начала", "Restart"])
            : copy(["Воспроизвести", "Play"])}
        </button>
      )}
    </div>
  );
}

function CinemaGallery({ selected, copy, animate, onClose, onChange }) {
  const dialog = useRef(null);
  const closeButton = useRef(null);
  const entry = gallery[selected];
  const previous = (selected + gallery.length - 1) % gallery.length;
  const next = (selected + 1) % gallery.length;

  useEffect(() => {
    dialog.current.showModal();
  }, []);

  useEffect(() => {
    if (navigator.connection?.saveData) return;
    for (const index of [previous, next]) {
      const image = new Image();
      image.src = `${coverPath(gallery[index].image)}-528.webp`;
    }
  }, [previous, next]);

  return (
    <dialog
      className="cinema-gallery"
      ref={dialog}
      aria-labelledby="cinema-gallery-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) dialog.current.close();
      }}
      onKeyDown={(event) => {
        if (event.target instanceof HTMLVideoElement) return;
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        closeButton.current.focus();
        onChange(event.key === "ArrowLeft" ? previous : next);
      }}
    >
      <div className="cinema-gallery__panel">
        <header className="cinema-gallery__header">
          <div>
            <p aria-live="polite">
              {selected + 1} / {gallery.length}
            </p>
            <h2 id="cinema-gallery-title">{copy(entry.title)}</h2>
          </div>
          <button
            autoFocus
            ref={closeButton}
            type="button"
            aria-label={copy(["Закрыть галерею", "Close gallery"])}
            onClick={() => dialog.current.close()}
          >
            <X size={22} />
          </button>
        </header>
        <CinemaMedia
          key={entry.image}
          entry={entry}
          copy={copy}
          animate={animate}
          expanded
        />
        <nav
          className="cinema-gallery__navigation"
          aria-label={copy(["Обложки", "Covers"])}
        >
          <button
            type="button"
            onClick={() => onChange(previous)}
            aria-label={copy(["Предыдущая обложка", "Previous cover"])}
          >
            <ArrowLeft size={22} />
          </button>
          <button
            type="button"
            onClick={() => onChange(next)}
            aria-label={copy(["Следующая обложка", "Next cover"])}
          >
            <ArrowRight size={22} />
          </button>
        </nav>
      </div>
    </dialog>
  );
}

export default function CinemaTimeline({ copy }) {
  const [selected, setSelected] = useState(null);
  const [motionOverride, setMotionOverride] = useState(null);
  const [reducedMotion, setReducedMotion] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const opener = useRef(null);
  const animate = motionOverride ?? !reducedMotion;

  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(preference.matches);
    preference.addEventListener("change", sync);
    return () => preference.removeEventListener("change", sync);
  }, []);

  return (
    <>
      <div className="cinema-toolbar">
        <label className="cinema-toolbar__period">
          {copy(["Период", "Period"])}
          <select
            defaultValue=""
            onChange={(event) => {
              document
                .getElementById(`cinema-${event.currentTarget.value}`)
                ?.scrollIntoView();
              event.currentTarget.value = "";
            }}
          >
            <option value="" disabled>
              {copy(["Перейти к периоду", "Jump to a period"])}
            </option>
            {Array.from(periods, ([period, index]) => (
              <option key={period} value={index}>
                {period
                  ? copy([`${period}-е`, `${period}s`])
                  : copy(["До 1900 года", "Before 1900"])}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          aria-pressed={animate}
          onClick={() => setMotionOverride(!animate)}
        >
          {copy(["Анимация", "Motion"])}
        </button>
      </div>
      <ol className="cinema-timeline" role="list">
        {CINEMA_TIMELINE.map((entry, index) => {
          const { year, image, title, body, sources } = entry;
          return (
            <li
              key={title[1]}
              className="cinema-timeline__entry"
              id={`cinema-${index}`}
            >
              <span className="cinema-timeline__date">
                {typeof year === "string" ? year : copy(year)}
              </span>
              {image && (
                <button
                  className="cinema-timeline__cover"
                  type="button"
                  aria-label={copy([
                    `Открыть обложку «${title[0]}»`,
                    `Open cover: ${title[1]}`,
                  ])}
                  onClick={(event) => {
                    opener.current = event.currentTarget;
                    setSelected(gallery.indexOf(entry));
                  }}
                >
                  <CinemaMedia
                    entry={entry}
                    copy={copy}
                    animate={animate && selected === null}
                  />
                  <span className="cinema-timeline__zoom" aria-hidden="true">
                    <Maximize2 size={17} />
                  </span>
                </button>
              )}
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
        })}
      </ol>
      <p className="cinema-timeline__note">
        {copy([
          "Часть иллюстраций — художественные реконструкции.",
          "Some illustrations are artistic reconstructions.",
        ])}
      </p>
      {selected !== null && (
        <CinemaGallery
          selected={selected}
          copy={copy}
          animate={animate}
          onChange={setSelected}
          onClose={() => {
            setSelected(null);
            opener.current?.focus();
          }}
        />
      )}
    </>
  );
}

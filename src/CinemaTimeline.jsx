import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Maximize2,
  RotateCcw,
  X,
} from "lucide-react";
import AppSelect from "./AppSelect.jsx";
import { CINEMA_TIMELINE } from "./cinema-timeline.js";
import "./cinema-timeline.css";

const coverPath = (image) => `/brand/cinema-history/${image}`;
const gallery = CINEMA_TIMELINE.filter(({ image }) => image);
const galleryIndex = (index, direction) =>
  (index + gallery.length + direction) % gallery.length;
const displayYear = (year, copy) =>
  typeof year === "string" ? year : copy(year);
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
  const moving = motion && animate && visible && !videoFailed;
  const alt = copy(moving ? motion.alt : entry.alt);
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
  const heading = useRef(null);
  const entry = gallery[selected];
  const previous = galleryIndex(selected, -1);
  const next = galleryIndex(selected, 1);

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    heading.current.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const element = dialog.current;
    let wheelDirection = 0;
    let wheelDistance = 0;
    let lastInput = -Infinity;
    let lastStep = -Infinity;

    function onWheel(event) {
      if (
        event.ctrlKey ||
        event.metaKey ||
        !event.deltaY ||
        Math.abs(event.deltaX) > Math.abs(event.deltaY)
      )
        return;
      const direction = Math.sign(event.deltaY);
      const scrollRoom =
        direction > 0
          ? element.scrollHeight - element.clientHeight - element.scrollTop
          : element.scrollTop;
      if (scrollRoom > 1) return;

      event.preventDefault();
      if (direction !== wheelDirection || event.timeStamp - lastInput > 180) {
        wheelDirection = direction;
        wheelDistance = 0;
        lastStep = -Infinity;
      }
      lastInput = event.timeStamp;
      const unit =
        event.deltaMode === 1
          ? 16
          : event.deltaMode === 2
            ? element.clientHeight
            : 1;
      wheelDistance += Math.abs(event.deltaY) * unit;
      if (wheelDistance < 36 || event.timeStamp - lastStep < 150) return;

      wheelDistance = 0;
      lastStep = event.timeStamp;
      if (
        element.querySelector(".cinema-cover").contains(document.activeElement)
      ) {
        heading.current.focus({ preventScroll: true });
      }
      onChange((index) => galleryIndex(index, direction));
    }

    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [onChange]);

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
        heading.current.focus({ preventScroll: true });
        onChange(event.key === "ArrowLeft" ? previous : next);
      }}
    >
      <div className="cinema-gallery__panel">
        <header className="cinema-gallery__header">
          <div>
            <p aria-live="polite">
              {selected + 1} / {gallery.length}
            </p>
            <h2 id="cinema-gallery-title" ref={heading} tabIndex={-1}>
              {copy(entry.title)}
            </h2>
          </div>
          <button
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
          <span className="cinema-gallery__year">
            {displayYear(entry.year, copy)}
          </span>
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
  const [period, setPeriod] = useState(null);
  const [toolbarStuck, setToolbarStuck] = useState(false);
  const toolbarStart = useRef(null);
  const opener = useRef(null);
  const animate = motionOverride ?? !reducedMotion;

  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(preference.matches);
    preference.addEventListener("change", sync);
    return () => preference.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(([entry]) => {
      setToolbarStuck(entry.boundingClientRect.bottom <= 0);
    });
    observer.observe(toolbarStart.current);
    return () => observer.disconnect();
  }, []);

  const periodOptions = Array.from(periods, ([decade, index]) => ({
    value: String(index),
    label: decade
      ? copy([`${decade}-е`, `${decade}s`])
      : copy(["До 1900 года", "Before 1900"]),
  }));

  function jumpToPeriod(index) {
    setPeriod(index);
    document.getElementById(`cinema-${index}`)?.scrollIntoView({
      behavior: reducedMotion ? "instant" : "smooth",
      block: "start",
    });
  }

  return (
    <>
      <span
        className="cinema-toolbar__sentinel"
        ref={toolbarStart}
        aria-hidden="true"
      />
      <div className="cinema-toolbar" data-stuck={toolbarStuck || undefined}>
        <div className="cinema-toolbar__period">
          <span aria-hidden="true">{copy(["Период", "Period"])}</span>
          <AppSelect
            value={period}
            options={periodOptions}
            label={copy(["Период", "Period"])}
            onChange={jumpToPeriod}
            className="cinema-toolbar__selector"
            menuClassName="site-dropdown__panel site-dropdown__panel--listbox"
            optionHeight={44}
            renderValue={() => (
              <span>
                {periodOptions.find((option) => option.value === period)
                  ?.label ?? copy(["Перейти к периоду", "Jump to a period"])}
              </span>
            )}
          />
        </div>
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
                {displayYear(year, copy)}
              </span>
              {image && (
                <button
                  className="cinema-timeline__cover"
                  type="button"
                  aria-label={copy([
                    `Открыть обложку «${title[0]}»`,
                    `Open cover: ${title[1]}`,
                  ])}
                  aria-describedby={`cinema-cover-description-${index}`}
                  onClick={(event) => {
                    opener.current = event.currentTarget;
                    setSelected(gallery.indexOf(entry));
                  }}
                >
                  <span id={`cinema-cover-description-${index}`} hidden>
                    {copy(entry.alt)}
                  </span>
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

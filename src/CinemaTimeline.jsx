import { ArrowUpRight } from "lucide-react";
import { CINEMA_TIMELINE } from "./cinema-timeline.js";

export default function CinemaTimeline({ copy }) {
  return (
    <ol className="cinema-timeline" role="list">
      {CINEMA_TIMELINE.map(({ year, title, body, sources }) => {
        const date = typeof year === "string" ? year : copy(year);
        return (
          <li key={date} className="cinema-timeline__entry">
            <span className="cinema-timeline__date">{date}</span>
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
  );
}

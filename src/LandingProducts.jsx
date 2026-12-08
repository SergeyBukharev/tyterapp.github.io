import { useEffect, useId, useRef, useState } from "react";
import { ArrowUpRight, ChevronUp, LayoutGrid } from "lucide-react";
import { attachButtonFluid } from "./button-fluid.js";

export function ButtonFluid() {
  const layer = useRef(null);

  useEffect(() => {
    const surface = layer.current;
    const button = surface.parentElement;
    const motion = window.matchMedia(
      "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
    );
    let dispose;
    function start(event) {
      if (dispose || !motion.matches || event.pointerType === "touch") return;
      const canvas = document.createElement("canvas");
      surface.append(canvas);
      dispose = attachButtonFluid(button, canvas, event);
    }
    button.addEventListener("pointerenter", start);
    button.addEventListener("pointermove", start);
    return () => {
      button.removeEventListener("pointerenter", start);
      button.removeEventListener("pointermove", start);
      dispose?.();
      surface.replaceChildren();
    };
  }, []);

  return (
    <span
      ref={layer}
      className="site-accent-button__effect"
      aria-hidden="true"
    />
  );
}

export default function LandingProducts({ language }) {
  const [open, setOpen] = useState(false);
  const disclosure = useRef(null);
  const trigger = useRef(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    function closeOutside(event) {
      if (!disclosure.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [open]);

  return (
    <div
      ref={disclosure}
      className="site-products"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        event.preventDefault();
        setOpen(false);
        trigger.current.focus();
      }}
    >
      <button
        ref={trigger}
        type="button"
        className="site-accent-button site-products__trigger"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((shown) => !shown)}
      >
        <ButtonFluid />
        <span className="site-accent-button__content">
          <span className="site-accent-button__label">
            {language === "en" ? "Products" : "Продукты"}
          </span>
          <ChevronUp
            className="site-products__chevron"
            size={16}
            aria-hidden="true"
          />
          <span className="site-accent-button__icon" aria-hidden="true">
            <LayoutGrid size={19} />
          </span>
        </span>
      </button>
      <div
        className="site-products__panel site-dropdown__panel"
        id={panelId}
        hidden={!open}
      >
        <a
          className="site-products__link site-dropdown__option"
          href="/uniter/"
          aria-labelledby={`${panelId}-uniter`}
          aria-describedby={`${panelId}-description`}
        >
          <span>
            <strong id={`${panelId}-uniter`}>Uniter</strong>
            <small id={`${panelId}-description`}>
              {language === "en"
                ? "Unit economics calculator"
                : "Калькулятор юнит-экономики"}
            </small>
          </span>
          <ArrowUpRight size={18} aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { ArrowUpRight, ChevronUp, LayoutGrid } from "lucide-react";
import { attachButtonFluid } from "./button-fluid.js";

export function ButtonFluid() {
  const layer = useRef(null);

  useEffect(() => {
    const surface = layer.current;
    const button = surface.closest(".site-accent-button");
    const motion = window.matchMedia(
      "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
    );
    let dispose;
    let touchPointer;
    function start(event) {
      if (dispose || !motion.matches || event.pointerType === "touch") return;
      const canvas = document.createElement("canvas");
      surface.append(canvas);
      dispose = attachButtonFluid(button, canvas, event);
    }
    function press(event) {
      if (event.pointerType !== "touch" || !event.isPrimary) return;
      touchPointer = event.pointerId;
      button.setAttribute("data-touch-pressed", "");
    }
    function release(event) {
      if (event.pointerId !== touchPointer) return;
      touchPointer = undefined;
      button.removeAttribute("data-touch-pressed");
    }
    function handleContextMenu(event) {
      if (event.pointerType === "touch" || touchPointer !== undefined) {
        event.preventDefault();
      }
    }
    button.addEventListener("pointerenter", start);
    button.addEventListener("pointermove", start);
    button.addEventListener("pointerdown", press);
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
    button.addEventListener("contextmenu", handleContextMenu);
    return () => {
      button.removeEventListener("pointerenter", start);
      button.removeEventListener("pointermove", start);
      button.removeEventListener("pointerdown", press);
      button.removeEventListener("pointerup", release);
      button.removeEventListener("pointercancel", release);
      button.removeEventListener("lostpointercapture", release);
      button.removeEventListener("contextmenu", handleContextMenu);
      button.removeAttribute("data-touch-pressed");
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
  const panel = useRef(null);
  const panelId = useId();

  useLayoutEffect(() => {
    if (!open) return;
    const button = trigger.current;
    const menu = panel.current;
    const gap = 8;

    function positionMenu() {
      const anchor = button.getBoundingClientRect();
      const viewportWidth = document.documentElement.clientWidth;
      const viewportHeight = document.documentElement.clientHeight;
      const availableHeight = anchor.top - gap * 2;
      const left = Math.min(anchor.left, viewportWidth - menu.offsetWidth - gap);
      menu.style.left = `${Math.max(gap, left)}px`;
      menu.style.bottom = `${viewportHeight - anchor.top + gap}px`;
      menu.style.maxHeight = `${Math.max(0, availableHeight)}px`;
      menu.style.visibility = availableHeight > 0 ? "" : "hidden";
    }

    const anchor = button.getBoundingClientRect();
    if (
      anchor.top < menu.offsetHeight + gap * 2 ||
      anchor.bottom > document.documentElement.clientHeight
    ) {
      button.scrollIntoView({ block: "end", inline: "nearest", behavior: "instant" });
    }

    positionMenu();
    window.addEventListener("resize", positionMenu);
    window.addEventListener("scroll", positionMenu, true);
    return () => {
      window.removeEventListener("resize", positionMenu);
      window.removeEventListener("scroll", positionMenu, true);
      menu.removeAttribute("style");
    };
  }, [open]);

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
        className="site-products__trigger"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((shown) => !shown)}
      >
        <span>{language === "en" ? "Products" : "Продукты"}</span>
        <span className="site-products__icons" aria-hidden="true">
          <ChevronUp className="site-products__chevron" size={16} />
          <LayoutGrid size={18} />
        </span>
      </button>
      <div
        ref={panel}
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

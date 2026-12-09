"use client";

import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { site } from "@/data/site";
import EnquireButton from "./ui/EnquireButton";

/** Sections with a light background, where the bar switches to dark ink. */
const LIGHT = ["story", "solitaire", "philosophy"];
/** A line through the middle of the bar, used to find the section behind it. */
const PROBE = 40;

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [solid, setSolid] = useState(false);
  const [light, setLight] = useState(false);

  // The bar never moves; only its colours follow what is behind it.
  useEffect(() => {
    const sections = Array.from(document.querySelectorAll<HTMLElement>("main section[id]"));
    const stage = document.querySelector<HTMLElement>(".journey");
    let frame = 0;
    const update = () => {
      frame = 0;
      // measured from geometry: hit-testing the page would just return the bar itself
      const under = sections.find((el) => {
        const r = el.getBoundingClientRect();
        return r.top <= PROBE && r.bottom > PROBE;
      })?.id;
      const inJourney = under === "journey";
      setSolid(window.scrollY > 40 && !inJourney);
      setLight(inJourney ? stage?.dataset.tone === "light" : LIGHT.includes(under ?? ""));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    // the journey turns ivory a moment after scrolling stops, so watch its tone too
    const tone = new MutationObserver(schedule);
    if (stage) tone.observe(stage, { attributes: true, attributeFilter: ["data-tone"] });
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      tone.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    document.documentElement.style.overflow = open ? "hidden" : "";
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);

  const ink = light && !open ? "text-charcoal" : "text-ivory";
  const bg = solid && !open ? (light ? "bg-ivory/90 backdrop-blur-md" : "bg-charcoal/85 backdrop-blur-md") : "";

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-[background-color,color] duration-500 ${ink} ${bg}`}
    >
      <nav aria-label="Primary" className="flex h-20 items-center justify-between px-6 md:px-[4vw]">
        <a href="#top" onClick={() => setOpen(false)} className="relative z-10 font-display text-2xl tracking-[0.38em]">
          {site.name}
        </a>
        <ul className="hidden items-center gap-9 lg:flex">
          {site.nav.map((l) => (
            <li key={l.href}>
              <a href={l.href} className="nav-link eyebrow">
                {l.label}
              </a>
            </li>
          ))}
        </ul>
        <div className="hidden lg:block">
          <EnquireButton subject="A private viewing" className="cta-small">
            Enquire
          </EnquireButton>
        </div>
        <button
          type="button"
          className="relative z-10 -mr-2 p-2 lg:hidden"
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? <X strokeWidth={1.25} /> : <Menu strokeWidth={1.25} />}
        </button>
      </nav>

      <div
        id="mobile-menu"
        className={`fixed inset-0 -z-0 flex h-dvh flex-col justify-center overflow-y-auto bg-charcoal px-8 transition-[opacity,visibility] duration-500 lg:hidden ${
          open ? "visible opacity-100" : "invisible opacity-0"
        }`}
      >
        <ul className="space-y-5">
          {site.nav.map((l) => (
            <li key={l.href}>
              <a href={l.href} onClick={() => setOpen(false)} className="font-display text-4xl font-light text-ivory">
                {l.label}
              </a>
            </li>
          ))}
        </ul>
        <div onClick={() => setOpen(false)} className="mt-10">
          <EnquireButton subject="A private viewing">Book a private viewing</EnquireButton>
        </div>
      </div>
    </header>
  );
}

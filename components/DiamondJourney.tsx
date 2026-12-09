"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import dynamic from "next/dynamic";
import Image from "next/image";
import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import { journeyState, STAGES } from "@/lib/journey";
import { usePrefersReducedMotion } from "@/lib/hooks";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/** Scroll length of the journey in screen heights: raise it to slow the story down. */
const SCREENS = 11;

const DiamondCanvas = dynamic(() => import("@/3d/DiamondCanvas"), { ssr: false });

/** If WebGL fails, the story continues with the rendered still. */
class CanvasBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

const hasWebGL = () => {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
};

export default function DiamondJourney() {
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const trigger = useRef<ScrollTrigger | null>(null);
  const reduced = usePrefersReducedMotion();
  const [mounted, setMounted] = useState(false);
  const [active, setActive] = useState(false);
  const [webgl, setWebgl] = useState(true);
  const [ready, setReady] = useState(false);
  const [still, setStill] = useState(0); // reduced-motion chapter

  // lazy-load the 3D bundle shortly before it is needed; pause when off screen
  useEffect(() => {
    setWebgl(hasWebGL());
    const el = section.current!;
    const near = new IntersectionObserver(([e]) => e.isIntersecting && setMounted(true), { rootMargin: "150% 0px" });
    const visible = new IntersectionObserver(([e]) => setActive(e.isIntersecting), { rootMargin: "5% 0px" });
    near.observe(el);
    visible.observe(el);
    return () => {
      near.disconnect();
      visible.disconnect();
    };
  }, []);

  useEffect(() => {
    if (reduced) journeyState.progress = STAGES[still].still;
  }, [reduced, still]);

  useGSAP(
    () => {
      if (reduced) return;
      stage.current!.dataset.tone = "dark";
      const q = gsap.utils.selector(section);
      const proxy = { p: 0 };
      const chapters = q<HTMLElement>("[data-chapter]");
      const marks = q<HTMLElement>("[data-mark]");
      const fill = q<HTMLElement>("[data-fill]")[0];

      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: stage.current,
          start: "top top",
          end: () => `+=${window.innerHeight * SCREENS}`,
          pin: true,
          scrub: 1.6,
          anticipatePin: 1,
          invalidateOnRefresh: true,
        },
        onUpdate() {
          journeyState.progress = proxy.p;
          const i = Math.min(4, Math.floor(proxy.p * 5));
          marks.forEach((m, k) => m.setAttribute("aria-current", k === i ? "step" : "false"));
          stage.current!.dataset.tone = proxy.p > 0.91 ? "light" : "dark";
        },
      });
      trigger.current = tl.scrollTrigger!;

      // the timeline is exactly 1 unit long, so positions equal scroll progress
      tl.to(proxy, { p: 1, duration: 1 }, 0).fromTo(fill, { scaleY: 0 }, { scaleY: 1, duration: 1 }, 0);

      chapters.forEach((c, i) => {
        const start = i * 0.2;
        const end = i === 4 ? 0.9 : start + 0.19;
        tl.fromTo(
          c.children,
          { autoAlpha: 0, y: 28 },
          { autoAlpha: 1, y: 0, duration: 0.025, stagger: 0.006, ease: "power2.out" },
          start + (i === 0 ? 0.025 : 0.005),
        ).to(c.children, { autoAlpha: 0, y: -18, duration: 0.018, stagger: 0.002 }, end - 0.016);
      });

      tl.to(q("[data-chrome]"), { autoAlpha: 0, duration: 0.02 }, 0.9).fromTo(
        q("[data-reveal] > *"),
        { autoAlpha: 0, y: 30 },
        { autoAlpha: 1, y: 0, duration: 0.035, stagger: 0.012, ease: "power2.out" },
        0.935,
      );
      tl.to({}, { duration: 0.001 }, 0.999);

      return () => {
        trigger.current = null;
      };
    },
    { scope: section, dependencies: [reduced], revertOnUpdate: true },
  );

  const jump = (i: number) => {
    if (reduced) return setStill(i);
    const st = trigger.current;
    if (st) window.scrollTo({ top: st.start + (st.end - st.start) * (i * 0.2 + 0.11), behavior: "smooth" });
  };

  const finale = reduced && still === 4;

  return (
    <section ref={section} id="journey" aria-label="The journey of a natural diamond" className="relative bg-charcoal">
      <div ref={stage} data-tone={reduced && still === 4 ? "light" : "dark"} className="journey group relative h-svh min-h-[34rem] w-full overflow-hidden">
        <div className="absolute inset-0">
          {webgl ? (
            <CanvasBoundary fallback={<Fallback />}>
              {mounted && <DiamondCanvas active={active} instant={reduced} onReady={() => setReady(true)} />}
            </CanvasBoundary>
          ) : (
            <Fallback />
          )}
        </div>

        {webgl && !ready && (
          <p className="eyebrow absolute inset-0 grid place-items-center text-champagne/70">Descending…</p>
        )}

        {/* keeps the copy legible over bright geometry */}
        <div data-chrome className={`journey-scrim pointer-events-none absolute inset-0 ${finale ? "hidden" : ""}`} />

        {/* chapter copy */}
        <div className="pointer-events-none absolute inset-0">
          {STAGES.map((s, i) => (
            <div
              key={s.id}
              data-chapter
              className={`absolute bottom-[7svh] left-6 right-16 max-w-sm md:bottom-[12vh] md:left-[6vw] ${
                reduced && (still !== i || i === 4) ? "hidden" : ""
              }`}
            >
              <p className={`eyebrow text-champagne ${reduced ? "" : "invisible"}`}>
                {s.numeral} — {s.kicker}
              </p>
              <h2
                className={`mt-3 font-display text-5xl font-light leading-none text-ivory md:text-7xl ${reduced ? "" : "invisible"}`}
              >
                {s.title}
              </h2>
              <p className={`mt-4 text-sm leading-7 text-ivory/70 ${reduced ? "" : "invisible"}`}>{s.text}</p>
            </div>
          ))}
        </div>

        {/* closing title card */}
        <div
          data-reveal
          className={`pointer-events-none absolute inset-x-0 bottom-[8svh] flex flex-col items-center px-6 text-center ${
            reduced && !finale ? "hidden" : ""
          }`}
        >
          <p
            className={`font-display text-[clamp(3rem,11vw,8rem)] font-light leading-none tracking-[0.28em] text-earth [margin-right:-0.28em] ${reduced ? "" : "invisible"}`}
          >
            AURELLE
          </p>
          <span className={`mt-5 block h-px w-16 bg-champagne ${reduced ? "" : "invisible"}`} />
          <p className={`eyebrow mt-5 text-earth ${reduced ? "" : "invisible"}`}>Born beneath. Made to last.</p>
        </div>

        {/* progress rail */}
        <div data-chrome className="absolute right-4 top-1/2 -translate-y-1/2 md:right-8">
          <span className="absolute right-[3px] top-0 h-full w-px bg-ivory/15">
            <span data-fill className="block h-full w-full origin-top bg-champagne" />
          </span>
          <ol className="relative flex flex-col gap-7">
            {STAGES.map((s, i) => (
              <li key={s.id}>
                <button
                  type="button"
                  data-mark
                  aria-current={reduced ? (still === i ? "step" : "false") : i === 0 ? "step" : "false"}
                  aria-label={`Chapter ${s.numeral}: ${s.title}`}
                  onClick={() => jump(i)}
                  className="mark flex w-full items-center justify-end gap-4 py-1"
                >
                  <span className="mark-label eyebrow hidden md:block">{s.title}</span>
                  <span className="mark-dot" />
                </button>
              </li>
            ))}
          </ol>
        </div>

        {!reduced && (
          <a data-chrome href="#story" className="eyebrow absolute right-6 top-24 text-ivory/50 transition-colors hover:text-champagne md:right-8">
            Skip the journey
          </a>
        )}
      </div>
    </section>
  );
}

function Fallback() {
  return (
    <div className="relative h-full w-full">
      <Image src="/images/solitaire.jpg" alt="A finished AURELLE solitaire ring" fill sizes="100vw" className="object-contain opacity-80" />
    </div>
  );
}

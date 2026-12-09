"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef } from "react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/**
 * One scroll-motion controller for the editorial sections, driven by data
 * attributes so the sections themselves can stay server components:
 *   data-reveal-text  rise and fade
 *   data-reveal-image unveil with a slow settle
 *   data-parallax     gentle scrubbed drift
 */
export default function Motion({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const q = gsap.utils.selector(root);
        q<HTMLElement>("[data-reveal-text]").forEach((el) => {
          gsap.from(el, {
            autoAlpha: 0,
            y: 34,
            duration: 2,
            ease: "power2.out",
            scrollTrigger: { trigger: el, start: "top 88%", once: true },
          });
        });
        q<HTMLElement>("[data-reveal-image]").forEach((el) => {
          const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: "top 82%", once: true } });
          tl.from(el, { clipPath: "inset(100% 0% 0% 0%)", duration: 2.4, ease: "power3.inOut" }).from(
            el.querySelector("img"),
            { scale: 1.18, duration: 3.2, ease: "power2.out" },
            0.1,
          );
        });
        q<HTMLElement>("[data-parallax]").forEach((el) => {
          gsap.fromTo(
            el,
            { yPercent: -5 },
            { yPercent: 5, ease: "none", scrollTrigger: { trigger: el.parentElement, scrub: true } },
          );
        });
      });
    },
    { scope: root },
  );

  return <div ref={root}>{children}</div>;
}

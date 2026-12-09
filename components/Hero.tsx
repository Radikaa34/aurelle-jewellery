import Image from "next/image";

/** Server component: the opening transition is pure CSS, so it needs no JS. */
export default function Hero() {
  return (
    <section id="top" className="hero relative h-svh min-h-[36rem] overflow-hidden bg-charcoal text-ivory">
      <div className="hero-image absolute inset-x-0 top-0 h-[68%] md:h-full">
        <Image
          src="/images/hero.jpg"
          alt="A rough natural diamond crystal resting in dark rock threaded with glowing mineral veins"
          fill
          preload
          sizes="(max-aspect-ratio: 1/1) 125vh, 100vw"
          className="object-cover object-[79%_50%] md:object-center"
        />
      </div>
      <div className="absolute inset-x-0 top-0 h-[68%] bg-gradient-to-t from-charcoal via-transparent to-charcoal/40 md:h-full md:bg-gradient-to-r md:from-charcoal/85 md:via-charcoal/25 md:to-transparent" />

      <div className="relative flex h-full flex-col justify-end px-6 pb-28 md:justify-center md:px-[6vw] md:pb-0">
        <p className="hero-line eyebrow text-champagne [animation-delay:0.9s]">Aurelle · Natural diamonds</p>
        <h1 className="mt-5 font-display text-[clamp(3.1rem,6.8vw,7.5rem)] font-light leading-[0.95]">
          <span className="hero-line block [animation-delay:1.1s]">Every diamond</span>
          <span className="hero-line block italic [animation-delay:1.3s]">has a beginning.</span>
        </h1>
        <p className="hero-line mt-7 max-w-xs text-sm leading-7 text-ivory/75 [animation-delay:1.6s] md:max-w-none">
          Born beneath the Earth. Crafted to last forever.
        </p>
      </div>

      <a href="#journey" className="hero-line absolute bottom-7 left-1/2 -translate-x-1/2 [animation-delay:2.1s]">
        <span className="flex flex-col items-center gap-3">
          <span className="eyebrow text-ivory/70">Scroll to descend</span>
          <span className="scroll-line" />
        </span>
      </a>
      <div aria-hidden className="hero-curtain pointer-events-none absolute inset-0 grid place-items-center bg-charcoal">
        <span className="font-display text-3xl tracking-[0.6em] text-champagne [margin-right:-0.6em]">AURELLE</span>
      </div>
    </section>
  );
}

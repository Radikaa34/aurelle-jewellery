import Image from "next/image";
import { collections } from "@/data/collections";
import { solitaire } from "@/data/site";
import EnquireButton from "./ui/EnquireButton";
import ViewCollectionButton from "./ui/ViewCollectionButton";

function Photo({
  src,
  alt,
  className,
  sizes,
}: {
  src: string;
  alt: string;
  className: string;
  sizes: string;
}) {
  return (
    <div data-reveal-image className={`relative overflow-hidden ${className}`}>
      <Image src={src} alt={alt} fill sizes={sizes} className="object-cover" />
    </div>
  );
}

export function Story() {
  return (
    <section id="story" className="bg-ivory px-6 py-28 text-charcoal md:px-[6vw] md:py-44">
      <p data-reveal-text className="eyebrow text-champagne-deep">
        Our story
      </p>
      <h2 data-reveal-text className="display mt-6 max-w-[12ch]">
        Nature creates. <em>We preserve.</em>
      </h2>

      <div className="mt-20 grid gap-y-14 md:grid-cols-12 md:gap-x-8">
        <Photo
          src="/images/story-rough.jpg"
          alt="A rough octahedral diamond on a fragment of dark host rock"
          className="aspect-[4/5] md:col-span-6"
          sizes="(min-width: 768px) 50vw, 100vw"
        />
        <div className="md:col-span-4 md:col-start-8 md:self-end">
          <p data-reveal-text className="font-display text-3xl font-light leading-snug md:text-4xl">
            A natural diamond is carbon that has been waiting for more than a billion years.
          </p>
          <p data-reveal-text className="body mt-8">
            Most formed some 150 to 200 kilometres below the surface, where heat and pressure persuade carbon into the
            tightest, most orderly lattice it knows. Rare volcanic eruptions carried a few of them upward. Each arrives
            with its own habit, its own inclusions, its own history.
          </p>
          <p data-reveal-text className="body mt-5">
            We cannot improve on that history. Our work is to read it carefully, to cut only what must be cut, and to set
            what remains so that it can be worn, loved and handed on.
          </p>
        </div>

        <figure className="md:col-span-7 md:col-start-4 md:mt-24">
          <Photo
            src="/images/rough-and-brilliant.jpg"
            alt="A polished round brilliant beside a rough diamond crystal"
            className="aspect-[4/3]"
            sizes="(min-width: 768px) 58vw, 100vw"
          />
          <figcaption data-reveal-text className="eyebrow mt-5 opacity-60">
            The same element, before and after the hand
          </figcaption>
        </figure>
      </div>
    </section>
  );
}

export function Collections() {
  return (
    <section id="collections" className="bg-charcoal text-ivory">
      <header className="px-6 pb-16 pt-28 text-center md:pb-24 md:pt-44">
        <p data-reveal-text className="eyebrow text-champagne">
          The collections
        </p>
        <h2 data-reveal-text className="display mt-6">
          Four ways <em>to hold light</em>
        </h2>
        <ul data-reveal-text className="mt-12 flex flex-wrap justify-center gap-x-10 gap-y-4">
          {collections.map((c) => (
            <li key={c.id}>
              <a href={`#${c.id}`} className="nav-link eyebrow">
                {c.name}
              </a>
            </li>
          ))}
        </ul>
      </header>

      {collections.map((c) => {
        const light = c.tone === "light";
        const right = c.layout === "right";
        return (
          <article
            key={c.id}
            id={c.id}
            className={`grid md:min-h-screen md:grid-cols-12 ${light ? "bg-champagne-pale text-earth" : right ? "bg-earth" : "bg-charcoal"}`}
          >
            <div className={`group relative aspect-[4/5] overflow-hidden md:col-span-7 md:aspect-auto ${right ? "md:order-2" : ""}`}>
              <div data-reveal-image className="absolute inset-0 overflow-hidden">
                <Image
                  src={c.image}
                  alt={c.alt}
                  fill
                  sizes="(min-width: 768px) 58vw, 100vw"
                  className="object-cover transition-[scale] duration-[1800ms] ease-out group-hover:scale-[1.045]"
                />
              </div>
            </div>
            <div className="flex flex-col justify-center px-6 py-16 md:col-span-5 md:px-[5vw]">
              <p data-reveal-text className="font-display text-xl italic opacity-60">
                {c.numeral}
              </p>
              <h3 data-reveal-text className="mt-4 font-display text-[clamp(3.5rem,7vw,7rem)] font-light leading-none">
                {c.name}
              </h3>
              <p data-reveal-text className={`eyebrow mt-6 ${light ? "text-earth" : "text-champagne"}`}>
                {c.line}
              </p>
              <p data-reveal-text className="body mt-6 max-w-sm">
                {c.description}
              </p>
              <div data-reveal-text className="mt-10">
                <ViewCollectionButton id={c.id} name={c.name} />
              </div>
            </div>
          </article>
        );
      })}
    </section>
  );
}

export function Solitaire() {
  return (
    <section id="solitaire" className="bg-ivory text-charcoal">
      <div className="grid lg:grid-cols-2">
        <div className="relative aspect-[4/5] overflow-hidden lg:sticky lg:top-0 lg:h-screen lg:aspect-auto">
          <div data-parallax className="absolute -inset-y-[6%] inset-x-0">
            <Image
              src="/images/solitaire.jpg"
              alt="The Origin Solitaire: a round brilliant diamond in a six-claw platinum setting"
              fill
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="object-cover"
            />
          </div>
        </div>
        <div className="px-6 py-24 md:px-[6vw] lg:py-40">
          <p data-reveal-text className="eyebrow text-champagne-deep">
            Featured solitaire
          </p>
          <h2 data-reveal-text className="display mt-6">
            The Origin <em>Solitaire</em>
          </h2>
          <p data-reveal-text className="body mt-8 max-w-md">
            {solitaire.description}
          </p>
          <dl className="mt-14 border-t border-charcoal/15">
            {solitaire.specs.map(([k, v]) => (
              <div data-reveal-text key={k} className="flex items-baseline justify-between gap-6 border-b border-charcoal/15 py-5">
                <dt className="eyebrow opacity-55">{k}</dt>
                <dd className="text-right font-display text-xl">{v}</dd>
              </div>
            ))}
          </dl>
          <div data-reveal-text className="mt-12">
            <EnquireButton subject={solitaire.name}>Request a private viewing</EnquireButton>
          </div>
        </div>
      </div>
    </section>
  );
}

const CRAFT = [
  ["Reading the rough", "Before a single cut, the crystal is studied for its grain and inclusions. The plan decides how much beauty survives."],
  ["Placing the facets", "A round brilliant has 57 or 58 facets. A fraction of a degree changes the way light returns to the eye."],
  ["Finishing the setting", "Claws are shaped and burnished by hand until they hold with certainty and all but disappear."],
];

export function Craftsmanship() {
  return (
    <section id="craftsmanship" className="bg-earth px-6 py-28 text-ivory md:px-[6vw] md:py-44">
      <div className="grid gap-10 md:grid-cols-12">
        <div className="md:col-span-7">
          <p data-reveal-text className="eyebrow text-champagne">
            Craftsmanship
          </p>
          <h2 data-reveal-text className="display mt-6 max-w-[11ch]">
            Perfection is <em>never accidental.</em>
          </h2>
        </div>
        <p data-reveal-text className="body md:col-span-4 md:col-start-9 md:self-end">
          Fine jewellery is a long chain of small decisions, each made slowly. Precision is how we show respect for a
          material that cannot be made again in any human span of time.
        </p>
      </div>

      <div className="mt-20 grid items-start gap-8 md:grid-cols-12">
        <Photo
          src="/images/craft-polishing.jpg"
          alt="A diamond held in a brass dop against a polishing wheel"
          className="aspect-[4/3] md:col-span-8"
          sizes="(min-width: 768px) 66vw, 100vw"
        />
        <Photo
          src="/images/craft-setting.jpg"
          alt="Close view of six platinum claws holding a round brilliant diamond"
          className="aspect-[4/5] md:col-span-4 md:mt-32"
          sizes="(min-width: 768px) 33vw, 100vw"
        />
      </div>

      <ol className="mt-24 grid border-t border-ivory/15 md:grid-cols-3">
        {CRAFT.map(([title, text], i) => (
          <li data-reveal-text key={title} className="border-b border-ivory/15 py-10 md:border-b-0 md:border-l md:px-10 md:first:border-l-0 md:first:pl-0">
            <span className="font-display text-xl italic text-champagne">{["i.", "ii.", "iii."][i]}</span>
            <h3 className="mt-5 font-display text-3xl font-light">{title}</h3>
            <p className="body mt-4">{text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Philosophy() {
  return (
    <section id="philosophy" className="bg-champagne-pale px-6 py-32 text-center text-earth md:py-52">
      <p data-reveal-text className="eyebrow">
        Our philosophy
      </p>
      <h2 data-reveal-text className="display mx-auto mt-8">
        <span className="block">Beyond brilliance.</span>
        <em className="block">Beyond time.</em>
      </h2>
      <p data-reveal-text className="mx-auto mt-12 max-w-2xl font-display text-2xl font-light leading-relaxed md:text-3xl">
        Fashion asks to be replaced. We would rather make the thing that stays: quiet in its design, exact in its making,
        and as beautiful to the person who inherits it as to the one who first chose it.
      </p>
      <ul className="mx-auto mt-24 grid max-w-5xl gap-12 md:grid-cols-3">
        {[
          ["Restraint", "Design that steps back so the stone can speak."],
          ["Mastery", "Work done by hand wherever the hand does it best."],
          ["Permanence", "Pieces built to be serviced, resized and passed on."],
        ].map(([t, d]) => (
          <li data-reveal-text key={t}>
            <h3 className="font-display text-4xl font-light italic">{t}</h3>
            <p className="body mt-4">{d}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function FinalReveal() {
  return (
    <section id="reveal" className="overflow-hidden bg-charcoal text-center text-ivory">
      <div data-reveal-image className="relative aspect-[4/5] w-full overflow-hidden sm:aspect-video">
        <Image
          src="/images/finale.jpg"
          alt="The finished AURELLE solitaire standing on polished black stone"
          fill
          sizes="(max-width: 640px) 230vw, 100vw"
          className="object-cover"
        />
        <div className="absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-t from-charcoal to-transparent" />
        <div className="absolute inset-x-0 top-0 h-1/6 bg-gradient-to-b from-charcoal to-transparent" />
      </div>
      <div className="px-6 pb-24 pt-10">
        <h2 data-reveal-text className="font-display text-[clamp(3rem,12vw,10rem)] font-light leading-none tracking-[0.28em] [margin-right:-0.28em]">
          AURELLE
        </h2>
        <p data-reveal-text className="eyebrow mt-6 text-champagne">
          Born beneath. Made to last.
        </p>
        <div data-reveal-text className="mt-10">
          <EnquireButton subject="A private viewing">Book a private viewing</EnquireButton>
        </div>
      </div>
    </section>
  );
}

import { ArrowUp } from "lucide-react";
import { collections } from "@/data/collections";
import { site } from "@/data/site";
import EnquireButton from "./ui/EnquireButton";

export default function Footer() {
  return (
    <footer className="border-t border-ivory/10 bg-charcoal px-6 pb-10 pt-20 text-ivory md:px-[6vw]">
      <div className="grid gap-12 sm:grid-cols-2 lg:grid-cols-[1.7fr_1fr_1fr_1fr_1.4fr] lg:gap-8">
        <div>
          <p className="font-display text-3xl tracking-[0.38em]">{site.name}</p>
          <p className="eyebrow mt-4 text-champagne">{site.tagline}</p>
        </div>
        <FooterList title="Explore" links={site.nav} />
        <FooterList
          title="Collections"
          links={collections.map((c) => ({ label: c.name, href: `#${c.id}` }))}
        />
        <FooterList
          title="About"
          links={[
            { label: "Our story", href: "#story" },
            { label: "Craftsmanship", href: "#craftsmanship" },
            { label: "Philosophy", href: "#philosophy" },
          ]}
        />
        <div>
          <h2 className="eyebrow opacity-50">Contact</h2>
          <ul className="mt-6 space-y-3 text-sm">
            <li>
              <a className="nav-link break-words" href={`mailto:${site.email}`}>
                {site.email}
              </a>
            </li>
            <li>
              <EnquireButton subject="A private viewing" className="cta-text">
                Private viewings
              </EnquireButton>
            </li>
          </ul>
        </div>
      </div>

      <div className="mt-20 flex flex-col gap-6 border-t border-ivory/10 pt-8 text-xs md:flex-row md:items-center md:justify-between">
        <p className="opacity-55">© {new Date().getFullYear()} AURELLE. All rights reserved.</p>
        <ul className="flex gap-8">
          {site.social.map((s) => (
            <li key={s.label}>
              <a className="nav-link eyebrow" href={s.href} target="_blank" rel="noreferrer">
                {s.label}
              </a>
            </li>
          ))}
        </ul>
        <a href="#top" className="nav-link eyebrow inline-flex items-center gap-2 self-start">
          Return to the surface <ArrowUp size={14} strokeWidth={1.25} aria-hidden />
        </a>
      </div>
    </footer>
  );
}

function FooterList({ title, links }: { title: string; links: { label: string; href: string }[] }) {
  return (
    <nav aria-label={title}>
      <h2 className="eyebrow opacity-50">{title}</h2>
      <ul className="mt-6 space-y-3 text-sm">
        {links.map((l) => (
          <li key={l.label}>
            <a className="nav-link" href={l.href}>
              {l.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

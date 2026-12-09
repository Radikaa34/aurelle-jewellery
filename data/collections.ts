export interface Collection {
  id: string;
  numeral: string;
  name: string;
  line: string;
  description: string;
  image: string;
  alt: string;
  /** editorial placement on large screens */
  layout: "left" | "right";
  tone: "dark" | "light";
}

export const collections: Collection[] = [
  {
    id: "rings",
    numeral: "01",
    name: "Rings",
    line: "A single point of light",
    description:
      "Solitaires and eternity bands, drawn as finely as the setting will allow, so that the stone appears to rest on the hand by itself.",
    image: "/images/collection-rings.jpg",
    alt: "A platinum solitaire standing behind a gold diamond eternity band",
    layout: "left",
    tone: "dark",
  },
  {
    id: "necklaces",
    numeral: "02",
    name: "Necklaces",
    line: "Light that follows the line of the body",
    description:
      "Graduated rivières, each stone matched by eye and set to move independently, gathering to a single brilliant at the centre.",
    image: "/images/collection-necklaces.jpg",
    alt: "A graduated diamond rivière necklace with a round brilliant drop",
    layout: "right",
    tone: "dark",
  },
  {
    id: "earrings",
    numeral: "03",
    name: "Earrings",
    line: "Brilliance in motion",
    description:
      "Articulated drops ringed in small brilliants. The slightest turn of the head sets them alight.",
    image: "/images/collection-earrings.jpg",
    alt: "A pair of diamond halo drop earrings",
    layout: "left",
    tone: "light",
  },
  {
    id: "bracelets",
    numeral: "04",
    name: "Bracelets",
    line: "An unbroken river",
    description:
      "Stone after stone in open four-claw baskets, supple enough to forget and bright enough never to be overlooked.",
    image: "/images/collection-bracelets.jpg",
    alt: "A diamond line bracelet resting on black lacquer",
    layout: "right",
    tone: "dark",
  },
];

/** Shared, non-reactive scroll state: GSAP writes it, the render loop reads it. */
export const journeyState = {
  progress: 0,
  active: false,
};

export const STAGES = [
  {
    id: "formation",
    numeral: "I",
    title: "Formation",
    kicker: "150 kilometres below",
    text: "Under immense heat and pressure, carbon atoms lock into a lattice — one layer, one facet at a time.",
    still: 0.18,
  },
  {
    id: "discovery",
    numeral: "II",
    title: "Discovery",
    kicker: "The ascent",
    text: "An ancient eruption carries the crystal upward. The rock that sheltered it finally lets go.",
    still: 0.36,
  },
  {
    id: "cutting",
    numeral: "III",
    title: "Cutting",
    kicker: "Geometry",
    text: "The cutter reads the rough, then removes whatever does not belong. Each plane is placed for light.",
    still: 0.53,
  },
  {
    id: "polishing",
    numeral: "IV",
    title: "Polishing",
    kicker: "Brilliance",
    text: "Against a turning wheel dressed with diamond dust, every facet is brought to a mirror.",
    still: 0.78,
  },
  {
    id: "creation",
    numeral: "V",
    title: "Creation",
    kicker: "The setting",
    text: "Platinum rises to meet the stone. Six claws close, and a journey of ages comes to rest.",
    still: 0.99,
  },
] as const;

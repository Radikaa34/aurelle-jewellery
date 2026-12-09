/**
 * The catalogue shown in each collection pop-up.
 * SAMPLE DATA: names, specifications and prices are placeholders. Replace them
 * with real stock before the site takes orders.
 */
export interface Product {
  id: string;
  name: string;
  description: string;
  details: string;
  metal: string;
  /** whole rupees */
  price: number;
  image: string;
}

const img = (id: string) => `/images/product-${id}.jpg`;

export const products: Record<string, Product[]> = {
  rings: [
    { id: "ring-solitaire", name: "Origin Solitaire", description: "One round brilliant in six slender claws.", details: "1.50 ct · E · VS1", metal: "Platinum 950", price: 1245000, image: img("ring-solitaire") },
    { id: "ring-eternity", name: "Meridian Eternity Band", description: "An unbroken circle of matched brilliants.", details: "1.80 ct total · F · VS", metal: "18k yellow gold", price: 285000, image: img("ring-eternity") },
    { id: "ring-halo", name: "Aurora Halo Ring", description: "A central stone framed by a ring of light.", details: "1.00 ct centre · F · VS2", metal: "18k rose gold", price: 640000, image: img("ring-halo") },
  ],
  necklaces: [
    { id: "necklace-riviera", name: "Rivière Graduée", description: "Graduated stones, each set to move on its own.", details: "12.00 ct total · F · VS", metal: "Platinum 950", price: 1850000, image: img("necklace-riviera") },
    { id: "necklace-pendant", name: "Solstice Pendant", description: "A single brilliant on a fine chain.", details: "1.00 ct · E · VS2", metal: "18k yellow gold", price: 425000, image: img("necklace-pendant") },
    { id: "necklace-halo", name: "Corona Pendant", description: "A halo pendant with a soft rose warmth.", details: "1.10 ct total · F · VS2", metal: "18k rose gold", price: 360000, image: img("necklace-halo") },
  ],
  earrings: [
    { id: "earrings-studs", name: "Origin Studs", description: "The essential pair, in four claws.", details: "2.00 ct pair · F · VS2", metal: "Platinum 950", price: 690000, image: img("earrings-studs") },
    { id: "earrings-drops", name: "Cascade Drops", description: "Articulated halo drops that follow every turn.", details: "3.20 ct pair · F · VS", metal: "Platinum 950", price: 975000, image: img("earrings-drops") },
    { id: "earrings-halo", name: "Corona Studs", description: "Brilliants encircled, set in warm gold.", details: "1.40 ct pair · G · VS2", metal: "18k yellow gold", price: 480000, image: img("earrings-halo") },
  ],
  bracelets: [
    { id: "bracelet-tennis", name: "River Line Bracelet", description: "Stone after stone in open four-claw baskets.", details: "7.00 ct total · F · VS", metal: "Platinum 950", price: 1180000, image: img("bracelet-tennis") },
    { id: "bracelet-gold", name: "Soleil Line Bracelet", description: "Larger stones in a warmer setting.", details: "9.00 ct total · G · VS", metal: "18k yellow gold", price: 1340000, image: img("bracelet-gold") },
    { id: "bracelet-station", name: "Constellation Bracelet", description: "Nine brilliants spaced along a slender line.", details: "2.00 ct total · F · VS2", metal: "18k rose gold", price: 240000, image: img("bracelet-station") },
  ],
};

export const formatPrice = (price: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(price);

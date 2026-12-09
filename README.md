# AURELLE

**Born beneath. Made to last.** A cinematic, single-page website for a natural diamond jewellery brand, built around a scroll-controlled 3D journey from formation to finished ring.

## Run it

Requires **Node.js 20.9 or newer**.

```bash
npm install
npm run dev        # http://localhost:3000
```

Production:

```bash
npm run build
npm start
```

`npm run typecheck` runs TypeScript on its own (run `npm run build` once first so Next.js generates its types).

## Stack

Next.js (App Router) · TypeScript · Tailwind CSS · Three.js · React Three Fiber · Drei · GSAP + ScrollTrigger · Lucide React. Cormorant Garamond and Manrope (the Google Fonts) are self-hosted through Fontsource, so no request goes to a font CDN.

## Structure

```
app/            layout, page, global styles, icon
components/     Navbar, Hero, DiamondJourney, Sections, Footer, ui/
3d/             DiamondCanvas and its scene parts (separate from page components)
  CrystalRig    the hero stone: growth, cutting, polishing, setting
  Cave          rock, magma veins, fragments, dust
  Lattice       carbon atoms assembling into the diamond-cubic lattice
  Atelier       cutting guides and polishing wheel
  Ring          platinum band and six-claw head
  timeline.ts   scroll progress → every phase and camera position
  shaders/      diamond optics and rock
lib/            facet geometry, shared scroll state, helpers
data/           collections.ts, products.ts (pop-up catalogue and prices), site.ts
public/         images/ (rendered), textures/, models/
scripts/        render_assets.py, export-models.mjs
```

## How the journey works

- One GSAP timeline, pinned and scrubbed by ScrollTrigger, runs for eleven screen heights (`SCREENS` in `DiamondJourney.tsx`). It writes a single progress value; the render loop reads it without React re-renders. Scrolling backwards reverses everything.
- The stone is never swapped between models. It is an intersection of planes: the rough crystal is one set, and each of the 73 brilliant facets (including 16 girdle flats) is a plane that travels inwards, slicing the rough.
- A custom shader ray-traces light inside those same planes: refraction (IOR 2.42), total internal reflection and dispersion. Its lighting environments are generated in code.

| Progress | Chapter   |
|----------|-----------|
| 0–20%    | Formation |
| 20–40%   | Discovery |
| 40–60%   | Cutting   |
| 60–80%   | Polishing |
| 80–100%  | Creation and brand reveal |

## Performance and accessibility

- 3D code loads only as the journey approaches; rendering pauses when it is off screen.
- Pixel ratio is capped and lowered automatically if frame rate drops; touch and small screens get fewer particles and light bounces.
- With *reduced motion* enabled there is no pinning or scrubbing: the five chapters become buttons that show still states.
- Without WebGL 2 a rendered photograph is shown instead.

## Before going live

1. **Products and prices** in `data/products.ts` are samples (shown in Indian rupees). "Order now" prepares an email; there is no payment or order database.
2. **Contact and social links** in `data/site.ts` are placeholders (`atelier@aurelle.example` and the social platforms' home pages).
3. **Solitaire specifications** (1.50 ct, E, VS1, platinum 950) are illustrative. Match them to real stock.
4. **Product claims** and copy should be reviewed by the business. No certification or sourcing claims are made.
5. **Enquiry form** opens the visitor's email app. Connect it to your own endpoint in `components/ui/EnquiryDialog.tsx` if you need server-side delivery.
6. **Photography** is computer-rendered concept imagery. Replace it with photographs of the real pieces before selling them.

## Regenerating assets (optional)

The images are already included. To re-render them you need Python and Blender's module:

```bash
pip install bpy numpy pillow     # use the Python version bpy supports
python scripts/render_assets.py            # all shots (CPU rendering, roughly 3–5 min each)
python scripts/render_assets.py hero ring  # selected shots
QUALITY=2 python scripts/render_assets.py  # higher resolution and samples
```

If the facet geometry changes, re-export the models first:

```bash
npx esbuild scripts/export-models.mjs --bundle --platform=node --format=esm | node --input-type=module
```

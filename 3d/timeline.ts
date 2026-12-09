/** Every visual value of the journey is a pure function of scroll progress. */
import { journeyState } from "@/lib/journey";
import { lerp, smooth } from "@/lib/math";

/** Damped copy of the scroll progress shared by all scene parts. */
export const view = { p: 0 };

export function phases(p: number) {
  const cave = 1 - smooth(0.375, 0.44, p);
  const ivory = smooth(0.878, 0.935, p);
  return {
    reveal: smooth(0.0, 0.14, p),
    growth: smooth(0.012, 0.19, p),
    /** the solid crystal, which starts once the atomic lattice has assembled */
    crystal: smooth(0.1, 0.192, p),
    fracture: smooth(0.2, 0.335, p),
    rise: smooth(0.265, 0.43, p),
    cave,
    ivory,
    studio: Math.max(0, 1 - cave - ivory),
    guides: smooth(0.41, 0.445, p) * (1 - smooth(0.588, 0.62, p)),
    wheelIn: smooth(0.598, 0.645, p),
    wheelOut: smooth(0.748, 0.797, p),
    polish: smooth(0.63, 0.758, p),
    ringIn: smooth(0.797, 0.845, p),
    seat: smooth(0.825, 0.878, p),
    claws: smooth(0.874, 0.902, p),
    present: smooth(0.895, 0.945, p),
    scroll: journeyState.progress,
  };
}

type Key = [p: number, distance: number, elevation: number, azimuth: number, targetY: number];

const KEYS: Key[] = [
  [0.0, 11.0, 0.02, -0.45, 0],
  [0.09, 8.0, 0.08, -0.15, -0.05],
  [0.19, 9.0, 0.14, 0.2, 0],
  [0.28, 10.8, 0.02, 0.42, 0],
  [0.4, 10.2, -0.12, 0.1, 0.1],
  [0.47, 8.2, 0.42, -0.12, 0.05],
  [0.595, 7.4, 0.46, 0.14, 0.05],
  [0.66, 10.4, 0.36, 0.1, 0],
  [0.735, 9.0, 0.3, -0.14, 0],
  [0.79, 8.2, 0.5, 0.0, 0],
  [0.835, 11.5, 0.24, 0.12, -0.2],
  [0.89, 11.0, 0.34, -0.1, -0.35],
  [0.945, 22.0, 0.24, 0.0, -2.55],
  [1.0, 23.0, 0.24, 0.0, -2.55],
];

export function cameraAt(p: number) {
  let i = 0;
  while (i < KEYS.length - 2 && p > KEYS[i + 1][0]) i++;
  const a = KEYS[i];
  const b = KEYS[i + 1];
  const t = smooth(a[0], b[0], p);
  return {
    distance: lerp(a[1], b[1], t),
    elevation: lerp(a[2], b[2], t),
    azimuth: lerp(a[3], b[3], t),
    targetY: lerp(a[4], b[4], t),
  };
}

/**
 * Diamond geometry as an intersection of half-spaces (n · p <= d).
 *
 * The same representation drives the whole journey: the rough crystal is one set
 * of planes, and each facet of the round brilliant is another plane that starts
 * outside the stone and travels inwards — which is literally what cutting does.
 * The optics shader ray-traces against the very same planes.
 */
import { Vector3 } from "three";
import { seeded } from "./math";

export type FacetGroup = "table" | "bezel" | "star" | "upper" | "girdle" | "main" | "lower" | "rough";

export interface Plane {
  n: Vector3;
  d: number;
  group: FacetGroup;
  /** index within the group, used to stagger cutting and polishing */
  i: number;
}

const DEG = Math.PI / 180;
const G = 0.03; // half girdle thickness (girdle radius = 1)
const TABLE_R = 0.56;
const CROWN = 34.5 * DEG;
const PAVILION = 40.75 * DEG;

const ringPoint = (azimuth: number, r: number, y: number) =>
  new Vector3(Math.cos(azimuth) * r, y, Math.sin(azimuth) * r);

function planeThrough(a: Vector3, b: Vector3, c: Vector3, group: FacetGroup, i: number): Plane {
  const n = new Vector3().subVectors(b, a).cross(new Vector3().subVectors(c, a)).normalize();
  if (n.dot(a) < 0) n.negate();
  return { n, d: n.dot(a), group, i };
}

function tilted(azimuth: number, angle: number, up: 1 | -1) {
  return new Vector3(Math.sin(angle) * Math.cos(azimuth), up * Math.cos(angle), Math.sin(angle) * Math.sin(azimuth));
}

/** 73-facet round brilliant with near-ideal proportions. */
export function brilliantPlanes(): Plane[] {
  const planes: Plane[] = [];
  const tableY = G + (1 - TABLE_R) * Math.tan(CROWN);
  planes.push({ n: new Vector3(0, 1, 0), d: tableY, group: "table", i: 0 });

  for (let k = 0; k < 8; k++) {
    const th = k * 45 * DEG;
    const mid = th + 22.5 * DEG;
    const next = th + 45 * DEG;

    const bezelN = tilted(th, CROWN, 1);
    const bezelD = bezelN.dot(ringPoint(th, 1, G));
    planes.push({ n: bezelN, d: bezelD, group: "bezel", i: k });

    // star tip lies on the bezel facet
    const sr = 0.74;
    const sy = (bezelD - Math.sin(CROWN) * sr * Math.cos(22.5 * DEG)) / Math.cos(CROWN);
    const starTip = ringPoint(mid, sr, sy);
    planes.push(planeThrough(ringPoint(th, TABLE_R, tableY), ringPoint(next, TABLE_R, tableY), starTip, "star", k));
    planes.push(planeThrough(ringPoint(th, 1, G), ringPoint(mid, 1, G), starTip, "upper", k * 2));
    planes.push(planeThrough(ringPoint(mid, 1, G), ringPoint(next, 1, G), starTip, "upper", k * 2 + 1));

    const mainN = tilted(th, PAVILION, -1);
    const mainD = mainN.dot(ringPoint(th, 1, -G));
    planes.push({ n: mainN, d: mainD, group: "main", i: k });

    const lr = 0.23;
    const ly = -(mainD - Math.sin(PAVILION) * lr * Math.cos(22.5 * DEG)) / Math.cos(PAVILION);
    const lowTip = ringPoint(mid, lr, ly);
    planes.push(planeThrough(ringPoint(th, 1, -G), ringPoint(mid, 1, -G), lowTip, "lower", k * 2));
    planes.push(planeThrough(ringPoint(mid, 1, -G), ringPoint(next, 1, -G), lowTip, "lower", k * 2 + 1));
  }

  for (let k = 0; k < 16; k++) {
    const a = (k * 22.5 + 11.25) * DEG;
    planes.push({ n: new Vector3(Math.cos(a), 0, Math.sin(a)), d: Math.cos(11.25 * DEG), group: "girdle", i: k });
  }
  return planes;
}

export interface Face {
  plane: number;
  verts: Vector3[];
}

/** Clip a large quad on every plane by all other planes → exact convex hull faces. */
export function buildFaces(planes: { n: Vector3; d: number }[]): Face[] {
  const faces: Face[] = [];
  const u = new Vector3();
  const v = new Vector3();
  for (let i = 0; i < planes.length; i++) {
    const { n, d } = planes[i];
    u.set(Math.abs(n.y) < 0.9 ? 0 : 1, Math.abs(n.y) < 0.9 ? 1 : 0, 0).cross(n).normalize();
    v.crossVectors(n, u);
    const S = 8;
    let poly = [
      [1, 1],
      [-1, 1],
      [-1, -1],
      [1, -1],
    ].map(([a, b]) => new Vector3().copy(n).multiplyScalar(d).addScaledVector(u, a * S).addScaledVector(v, b * S));

    for (let j = 0; j < planes.length && poly.length; j++) {
      if (j === i) continue;
      const q = planes[j];
      // coincident duplicates: keep only the first
      if (j < i && q.n.dot(n) > 0.99999 && Math.abs(q.d - d) < 1e-5) {
        poly = [];
        break;
      }
      const out: Vector3[] = [];
      for (let k = 0; k < poly.length; k++) {
        const a = poly[k];
        const b = poly[(k + 1) % poly.length];
        const da = q.n.dot(a) - q.d;
        const db = q.n.dot(b) - q.d;
        if (da <= 1e-7) out.push(a);
        if ((da > 1e-7 && db < -1e-7) || (da < -1e-7 && db > 1e-7)) out.push(a.clone().lerp(b, da / (da - db)));
      }
      poly = out;
    }
    if (poly.length >= 3) faces.push({ plane: i, verts: poly });
  }
  return faces;
}

const support = (verts: Vector3[], n: Vector3) => verts.reduce((m, p) => Math.max(m, n.dot(p)), -Infinity);

export interface StoneModel {
  rough: Plane[];
  facets: Plane[];
  /** for every facet: the distance at which it does not yet touch the rough */
  facetStart: number[];
  /** centre of the rough crystal */
  centre: Vector3;
}

/** An irregular octahedral crystal guaranteed to contain the finished brilliant. */
export function createStone(): StoneModel {
  const rnd = seeded(7);
  const facets = brilliantPlanes();
  const brilliantVerts = buildFaces(facets).flatMap((f) => f.verts);
  const centre = new Vector3(0, -0.16, 0);
  const rough: Plane[] = [];

  const add = (nx: number, ny: number, nz: number, radius: number, jitter: number, i: number) => {
    const n = new Vector3(nx, ny, nz)
      .normalize()
      .add(new Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(jitter))
      .normalize();
    const min = support(brilliantVerts, n) + 0.035;
    const d = Math.max(min, radius + n.dot(centre) + (rnd() - 0.5) * 0.05);
    rough.push({ n, d, group: "rough", i });
  };

  let i = 0;
  // the eight octahedral faces
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) add(x, y, z, 0.98, 0.03, i++);
  // rounded, stepped edges typical of natural crystals
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      add(a, b, 0, 1.2, 0.08, i++);
      add(a, 0, b, 1.2, 0.08, i++);
      add(0, a, b, 1.2, 0.08, i++);
    }
  for (const s of [-1, 1]) {
    add(s, 0, 0, 1.46, 0.12, i++);
    add(0, s, 0, 1.38, 0.12, i++);
    add(0, 0, s, 1.46, 0.12, i++);
  }
  for (let k = 0; k < 14; k++) add(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5, 1.17, 0.1, i++);

  const roughVerts = buildFaces(rough).flatMap((f) => f.verts);
  const facetStart = facets.map((f) => support(roughVerts, f.n) + 0.002);
  return { rough, facets, facetStart, centre };
}

"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Group,
  LineBasicMaterial,
  LineSegments,
  Quaternion,
  Vector3,
} from "three";
import { createStone, type FacetGroup, type Plane } from "@/lib/diamond";
import { clamp01, lerp, seeded, smooth } from "@/lib/math";
import { Lattice } from "./Lattice";
import { Stone, type StonePlane } from "./Stone";
import { phases, view } from "./timeline";

/** [start, end] of each facet family during cutting, in scroll progress. */
const CUT: Record<Exclude<FacetGroup, "rough">, [number, number, number]> = {
  table: [0.432, 0.466, 1],
  bezel: [0.458, 0.503, 8],
  main: [0.49, 0.532, 8],
  girdle: [0.518, 0.55, 16],
  star: [0.54, 0.566, 8],
  upper: [0.552, 0.584, 16],
  lower: [0.566, 0.598, 16],
};

const POLISH_ORDER: Record<FacetGroup, number> = {
  main: 0,
  lower: 0.14,
  girdle: 0.3,
  bezel: 0.4,
  upper: 0.58,
  star: 0.7,
  table: 0.82,
  rough: 0,
};

const cutAmount = (f: Plane, p: number) => {
  if (f.group === "rough") return 0;
  const [a, b, count] = CUT[f.group];
  const span = (b - a) * 0.55;
  const start = a + ((b - a - span) * f.i) / Math.max(count - 1, 1);
  return smooth(start, start + span, p);
};

const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
const PAV = (40.75 * Math.PI) / 180;
export const SEAT_Y = 0;

/** The hero stone: carbon atoms → rough crystal → brilliant → set in the ring. */
export function CrystalRig({ bounces }: { bounces: number }) {
  const model = useMemo(createStone, []);
  const stone = useMemo(() => new Stone(bounces), [bounces]);
  const group = useRef<Group>(null);
  const dop = useRef<Group>(null);
  const holder = useRef<Group>(null);
  const signature = useRef("");
  const stagger = useMemo(() => {
    const rnd = seeded(31);
    return model.rough.map(() => rnd());
  }, [model]);

  // gold outline that follows whichever facet is being cut
  const cutLines = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(900 * 3), 3));
    g.setDrawRange(0, 0);
    const m = new LineBasicMaterial({
      color: "#ffd99a",
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    });
    const l = new LineSegments(g, m);
    l.frustumCulled = false;
    l.scale.setScalar(1.004);
    return l;
  }, []);

  useEffect(
    () => () => {
      stone.dispose();
      cutLines.geometry.dispose();
      (cutLines.material as LineBasicMaterial).dispose();
    },
    [stone, cutLines],
  );

  const qA = useMemo(() => new Quaternion(), []);
  const qB = useMemo(() => new Quaternion(), []);
  const qC = useMemo(() => new Quaternion(), []);

  useFrame(({ camera, clock }) => {
    const p = view.p;
    const t = clock.elapsedTime;
    const f = phases(p);
    const g = f.crystal;

    /* ---------- shape ---------- */
    const sig = [
      g.toFixed(4),
      clamp01((p - 0.43) / 0.17).toFixed(4),
      f.polish.toFixed(4),
    ].join();
    if (sig !== signature.current) {
      signature.current = sig;
      const size = lerp(0.62, 1, g);
      const planes: StonePlane[] = model.rough.map((r, i) => {
        const base = r.n.dot(model.centre);
        // facets sharpen one after another as the surface closes over the lattice
        const form = smooth(0.12 + stagger[i] * 0.45, 0.5 + stagger[i] * 0.5, g);
        const wobble = 0.92 + stagger[(i * 7) % stagger.length] * 0.22;
        return { n: r.n, d: base + size * lerp(wobble, r.d - base, form), polish: 0 };
      });
      const active: number[] = [];
      if (p > 0.43) {
        model.facets.forEach((facet, i) => {
          const c = cutAmount(facet, p);
          if (c <= 0) return;
          const order = POLISH_ORDER[facet.group] + (facet.i % 16) * 0.008;
          const pol = clamp01((f.polish * 1.18 - order) / 0.16);
          if (c < 0.995) active.push(planes.length);
          planes.push({ n: facet.n, d: lerp(model.facetStart[i], facet.d, c), polish: lerp(0.62, 1, pol) });
        });
      }
      stone.setPlanes(planes);

      const pos = cutLines.geometry.getAttribute("position") as BufferAttribute;
      let v = 0;
      for (const face of stone.faces) {
        if (!active.includes(face.plane)) continue;
        for (let k = 0; k < face.verts.length && v + 2 <= 900; k++) {
          const a = face.verts[k];
          const b = face.verts[(k + 1) % face.verts.length];
          pos.setXYZ(v++, a.x, a.y, a.z);
          pos.setXYZ(v++, b.x, b.y, b.z);
        }
      }
      pos.needsUpdate = true;
      cutLines.geometry.setDrawRange(0, v);
    }

    /* ---------- pose ---------- */
    const node = group.current!;
    const wheel = f.wheelIn * (1 - f.wheelOut);

    // free rotation while growing, rising and being cut
    qA.setFromAxisAngle(Y, p * 7.5 + t * 0.07);
    qB.setFromAxisAngle(Z, 0.16 * (1 - smooth(0.4, 0.45, p)));
    qA.premultiply(qB);

    // indexed against the wheel: one pavilion facet faces down at a time
    const step = clamp01((p - 0.645) / 0.1) * 5;
    const index = Math.floor(step) + smooth(0.62, 1, step % 1);
    qB.setFromAxisAngle(Z, -PAV);
    qC.setFromAxisAngle(Y, (index * Math.PI) / 4 + Math.PI * 2);
    qC.premultiply(qB);
    qA.slerp(qC, wheel);

    // final presentation, upright and turning with the ring
    qB.setFromAxisAngle(Y, ringYaw(p, t));
    qA.slerp(qB, smooth(0.765, 0.82, p));
    node.quaternion.copy(qA);

    // vertical choreography
    const formationY = lerp(0.1, 0, g);
    const cutY = 0.22 * smooth(0.41, 0.45, p) * (1 - f.wheelIn);
    const contactBob = wheel * Math.sin(t * 9) * 0.004;
    const hover = lerp(0, 2.15, smooth(0.78, 0.822, p)) * (1 - f.seat);
    node.position.set(0, formationY + cutY + contactBob + hover, 0);

    if (holder.current) {
      holder.current.visible = wheel > 0.001;
      holder.current.position.copy(node.position);
    }
    if (dop.current) dop.current.position.y = (1 - wheel) * 7;

    /* ---------- light ---------- */
    const u = stone.material.uniforms;
    const solid = smooth(0.108, 0.168, p);
    u.uOpacity.value = solid;
    stone.material.transparent = solid < 1;
    stone.mesh.visible = solid > 0.001;
    u.uTime.value = t;
    u.uSpin.value = p * 5 + smooth(0.62, 0.8, p) * 4 + Math.sin(t * 0.23) * 0.25;
    u.uMood.value.set(f.cave, f.studio, f.ivory);
    u.uGlow.value = (1 - smooth(0.17, 0.3, p)) * lerp(1.5, 0.55, g);
    u.uClarity.value = smooth(0.43, 0.62, p);
    u.uExposure.value = lerp(0.35, 1, f.reveal) * lerp(1, 1.12, smooth(0.7, 0.8, p));
    (cutLines.material as LineBasicMaterial).opacity = f.guides;
    cutLines.visible = f.guides > 0.01;

    stone.sync(camera);
  });

  return (
    <>
      <group ref={group}>
        <primitive object={stone.mesh} />
        <primitive object={cutLines} />
        <Lattice />
      </group>

      {/* the dop: holds the stone from the crown side against the wheel */}
      <group ref={holder} visible={false}>
        <group rotation={[0, 0, -PAV]}>
          <group ref={dop}>
            <mesh position={[0, 0.54, 0]}>
              <cylinderGeometry args={[0.44, 0.36, 0.44, 48, 1, true]} />
              <meshStandardMaterial color="#b89158" metalness={1} roughness={0.28} side={2} />
            </mesh>
            <mesh position={[0, 0.92, 0]}>
              <cylinderGeometry args={[0.3, 0.44, 0.34, 48]} />
              <meshStandardMaterial color="#a8854f" metalness={1} roughness={0.32} />
            </mesh>
            <mesh position={[0, 4.1, 0]}>
              <cylinderGeometry args={[0.17, 0.17, 6.1, 32]} />
              <meshStandardMaterial color="#8d8a86" metalness={1} roughness={0.3} />
            </mesh>
          </group>
        </group>
      </group>
    </>
  );
}

export function ringYaw(p: number, t: number) {
  const present = smooth(0.9, 1, p);
  return -0.55 + smooth(0.8, 0.9, p) * 0.35 + present * 0.92 + Math.sin(t * 0.35) * 0.14 * present;
}

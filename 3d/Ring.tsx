"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Group,
  MeshPhysicalMaterial,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from "three";
import { lerp } from "@/lib/math";
import { ringYaw } from "./CrystalRig";
import { phases, view } from "./timeline";

const R = 2.5; // centre-line radius of the band
const CENTRE_Y = -1.0 - R - 0.12;

/** Tapered court-profile shank: slender at the shoulders, fuller at the base. */
function bandGeometry(segments = 220, sides = 36) {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const top = (Math.cos(a - Math.PI / 2) + 1) / 2; // 1 at the head
    const radial = lerp(0.17, 0.13, top);
    const width = lerp(0.3, 0.2, Math.pow(top, 2));
    for (let j = 0; j <= sides; j++) {
      const b = (j / sides) * Math.PI * 2;
      const c = Math.cos(b);
      const s = Math.sin(b);
      // super-ellipse gives crisp yet soft edges
      const x = Math.sign(c) * Math.pow(Math.abs(c), 0.75) * radial;
      const z = Math.sign(s) * Math.pow(Math.abs(s), 0.8) * width;
      pos.push(Math.cos(a) * (R + x), Math.sin(a) * (R + x), z);
    }
  }
  for (let i = 0; i < segments; i++)
    for (let j = 0; j < sides; j++) {
      const a = i * (sides + 1) + j;
      const b = a + sides + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** One claw, drawn in the radial plane and rotated into place. */
function clawGeometry() {
  const curve = new CatmullRomCurve3(
    [
      [0.16, -1.2],
      [0.4, -0.98],
      [0.66, -0.66],
      [0.94, -0.28],
      [1.065, -0.02],
      [1.055, 0.13],
      [0.945, 0.225],
    ].map(([r, y]) => new Vector3(r, y, 0)),
  );
  return new TubeGeometry(curve, 60, 0.068, 18, false);
}

export function Ring() {
  const root = useRef<Group>(null);
  const claws = useRef<(Group | null)[]>([]);

  const res = useMemo(() => {
    return {
      band: bandGeometry(),
      claw: clawGeometry(),
      tip: new SphereGeometry(0.075, 24, 18),
      metal: new MeshPhysicalMaterial({
        color: "#f1eee9",
        metalness: 1,
        roughness: 0.14,
        clearcoat: 0.6,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.25,
      }),
    };
  }, []);

  useEffect(() => () => Object.values(res).forEach((r) => r.dispose()), [res]);

  useFrame(({ clock }) => {
    const p = view.p;
    const f = phases(p);
    const g = root.current!;
    g.visible = f.ringIn > 0.001;
    if (!g.visible) return;
    g.position.y = -(1 - f.ringIn) * 7;
    g.rotation.y = ringYaw(p, clock.elapsedTime);
    // claws open to receive the stone, then close over the crown
    const open = (1 - f.claws) * 0.2;
    claws.current.forEach((c) => c && (c.rotation.z = -open));
  });

  return (
    <group ref={root} visible={false}>
      <mesh geometry={res.band} material={res.metal} position={[0, CENTRE_Y, 0]} />
      {Array.from({ length: 6 }, (_, i) => (
        <group key={i} rotation={[0, (i / 6) * Math.PI * 2 + Math.PI / 6, 0]}>
          <group position={[0.16, -1.2, 0]}>
            <group
              ref={(c) => {
                claws.current[i] = c;
              }}
            >
              <group position={[-0.16, 1.2, 0]}>
                <mesh geometry={res.claw} material={res.metal} />
                <mesh geometry={res.tip} material={res.metal} position={[0.945, 0.225, 0]} />
              </group>
            </group>
          </group>
        </group>
      ))}
      {/* gallery rails under the pavilion */}
      <mesh material={res.metal} position={[0, -0.62, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.67, 0.048, 20, 96]} />
      </mesh>
      <mesh material={res.metal} position={[0, -0.99, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.39, 0.06, 20, 72]} />
      </mesh>
    </group>
  );
}

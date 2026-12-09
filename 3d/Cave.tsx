"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Object3D,
  ShaderMaterial,
  Vector3,
} from "three";
import { seeded, smooth, lerp } from "@/lib/math";
import { rockFragment, rockVertex } from "./shaders/rock";
import { phases, view } from "./timeline";

interface Chunk {
  base: Vector3;
  out: Vector3;
  scale: Vector3;
  rot: Vector3;
  spin: Vector3;
  travel: number;
}

function craggy(seed: number, detail: number) {
  const g = new IcosahedronGeometry(1, detail);
  const pos = g.getAttribute("position") as BufferAttribute;
  const rnd = seeded(seed);
  const dirs = Array.from({ length: 11 }, () => new Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize());
  const cuts = dirs.map(() => 0.62 + rnd() * 0.3);
  const v = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    // planar breaks plus deterministic ridged noise
    dirs.forEach((d, k) => {
      const over = v.dot(d) - cuts[k];
      if (over > 0) v.addScaledVector(d, -over);
    });
    const n =
      Math.sin(v.x * 7.1 + seed) * Math.sin(v.y * 8.3) * Math.sin(v.z * 6.7) * 0.1 +
      Math.sin(v.x * 17 + v.y * 13) * Math.sin(v.z * 19 + seed) * 0.045;
    v.multiplyScalar(1 + n);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeBoundingSphere();
  return g;
}

function layout() {
  const rnd = seeded(12);
  const chunks: Chunk[] = [];
  const front = new Vector3(0, 0.1, 1).normalize();
  const add = (base: Vector3, size: number, travel: number) => {
    chunks.push({
      base,
      out: base.clone().normalize(),
      scale: new Vector3(size * (0.8 + rnd() * 0.7), size * (0.55 + rnd() * 0.6), size * (0.8 + rnd() * 0.5)),
      rot: new Vector3(rnd() * 6, rnd() * 6, rnd() * 6),
      spin: new Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5),
      travel,
    });
  };
  const dir = () => new Vector3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize();

  // cradle: matrix rock the crystal grows out of
  for (let i = 0; i < 46; ) {
    const d = dir();
    if (d.y > -0.25 || d.dot(front) > 0.72) continue;
    add(d.multiplyScalar(1.85 + rnd() * 0.7), 0.42 + rnd() * 0.38, 3 + rnd() * 3);
    i++;
  }
  // vault: larger masses around the cavity
  for (let i = 0; i < 90; ) {
    const d = dir();
    if (d.dot(front) > 0.45) continue;
    add(d.multiplyScalar(4.1 + rnd() * 3.4), 0.9 + rnd() * 1.15, 2.5 + rnd() * 5);
    i++;
  }
  // near framing rocks for depth
  for (const [x, y, z, s] of [
    [-6.2, -2.6, 2.5, 2.0],
    [6.4, 2.9, 1.5, 1.9],
    [5.6, -3.4, 3.4, 1.5],
    [-6.6, 3.5, 0.5, 2.1],
    [0.4, -5.2, 2.8, 2.2],
  ])
    add(new Vector3(x, y, z), s, 5 + rnd() * 2);
  return chunks;
}

const makeRockMaterial = (wall: number) =>
  new ShaderMaterial({
    vertexShader: rockVertex,
    fragmentShader: rockFragment,
    transparent: wall === 1,
    uniforms: {
      uTime: { value: 0 },
      uReveal: { value: 0 },
      uFade: { value: 1 },
      uRise: { value: 0 },
      uCore: { value: 0 },
      uVein: { value: 1 },
      uWall: { value: wall },
    },
  });

const dustVertex = /* glsl */ `
attribute float aSeed;
uniform float uTime;
uniform float uRise;
uniform float uSize;
varying float vSeed;
void main() {
  vec3 p = position;
  p.x += sin(uTime * 0.17 + aSeed * 31.0) * 0.35;
  p.y = mod(p.y + uTime * 0.06 * (0.5 + aSeed) - uRise * 40.0 * (0.4 + aSeed) + 9.0, 18.0) - 9.0;
  p.z += cos(uTime * 0.13 + aSeed * 17.0) * 0.35;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = uSize * (0.3 + aSeed * aSeed * 1.6) * (10.0 / -mv.z);
  gl_Position = projectionMatrix * mv;
  vSeed = aSeed;
}
`;
const dustFragment = /* glsl */ `
uniform float uOpacity;
varying float vSeed;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  vec3 col = mix(vec3(1.0, 0.55, 0.22), vec3(0.8, 0.82, 0.9), step(0.55, vSeed));
  gl_FragColor = vec4(col, a * a * uOpacity);
}
`;

export function Cave({ lowPower }: { lowPower: boolean }) {
  const root = useRef<Group>(null);
  const chunks = useMemo(layout, []);
  const geos = useMemo(() => [craggy(3, lowPower ? 3 : 4), craggy(8, lowPower ? 3 : 4), craggy(21, lowPower ? 3 : 4)], [lowPower]);
  const shardGeo = useMemo(() => craggy(5, 0), []);
  const rock = useMemo(() => makeRockMaterial(0), []);
  const wall = useMemo(() => {
    const m = makeRockMaterial(1);
    m.side = BackSide;
    return m;
  }, []);
  const meshes = useRef<(InstancedMesh | null)[]>([]);
  const shards = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const last = useRef(-1);

  const SHARDS = lowPower ? 90 : 220;
  const shardData = useMemo(() => {
    const rnd = seeded(99);
    return Array.from({ length: SHARDS }, () => ({
      // biased behind and beside the crystal so nothing blocks the view of it
      dir: new Vector3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 1.2 - 1.0).normalize(),
      r0: 1.3 + rnd() * 1.4,
      speed: 0.8 + rnd() * 4,
      size: 0.025 + Math.pow(rnd(), 3) * 0.17,
      delay: rnd() * 0.35,
      spin: rnd() * 12,
    }));
  }, [SHARDS]);

  const dust = useMemo(() => {
    const count = lowPower ? 350 : 900;
    const rnd = seeded(44);
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos.set([(rnd() - 0.5) * 16, (rnd() - 0.5) * 18, (rnd() - 0.6) * 12], i * 3);
      seed[i] = rnd();
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(pos, 3));
    geometry.setAttribute("aSeed", new BufferAttribute(seed, 1));
    const material = new ShaderMaterial({
      vertexShader: dustVertex,
      fragmentShader: dustFragment,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uRise: { value: 0 }, uSize: { value: 6 }, uOpacity: { value: 0 } },
    });
    return { geometry, material };
  }, [lowPower]);

  useEffect(
    () => () => {
      geos.forEach((g) => g.dispose());
      shardGeo.dispose();
      rock.dispose();
      wall.dispose();
      dust.geometry.dispose();
      dust.material.dispose();
    },
    [geos, shardGeo, rock, wall, dust],
  );

  useLayoutEffect(() => {
    last.current = -1;
  }, [chunks]);

  useFrame(({ clock }) => {
    const p = view.p;
    const f = phases(p);
    const visible = f.cave > 0.001;
    root.current!.visible = visible;
    if (!visible) return;
    const t = clock.elapsedTime;

    for (const m of [rock, wall]) {
      m.uniforms.uTime.value = t;
      m.uniforms.uReveal.value = (0.06 + f.reveal * 0.94) * f.cave;
      m.uniforms.uRise.value = f.rise;
      m.uniforms.uCore.value = smooth(0.0, 0.1, p) * (1 + f.fracture);
      m.uniforms.uVein.value = lerp(0.55, 1.5, f.growth) * (1 + f.fracture * (1 - f.rise));
    }
    wall.uniforms.uFade.value = f.cave;

    if (Math.abs(p - last.current) > 0.00005) {
      last.current = p;
      const counts = [0, 0, 0];
      chunks.forEach((c, i) => {
        const which = i % 3;
        const mesh = meshes.current[which];
        if (!mesh) return;
        const push = f.fracture * c.travel * 0.85;
        const fall = Math.pow(f.rise, 1.6) * (14 + c.travel * 4);
        dummy.position.copy(c.base).addScaledVector(c.out, push);
        dummy.position.y -= fall;
        const turn = f.fracture * 1.4 + f.rise * 2;
        dummy.rotation.set(c.rot.x + c.spin.x * turn, c.rot.y + c.spin.y * turn, c.rot.z + c.spin.z * turn);
        dummy.scale.copy(c.scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(counts[which]++, dummy.matrix);
      });
      meshes.current.forEach((m) => m && (m.instanceMatrix.needsUpdate = true));

      shardData.forEach((s, i) => {
        const k = smooth(0.205 + s.delay * 0.1, 0.4, p);
        dummy.position.copy(s.dir).multiplyScalar(s.r0 + k * s.speed);
        dummy.position.y -= Math.pow(f.rise, 1.4) * (5 + s.speed * 3);
        dummy.rotation.set(s.spin + k * s.spin, s.spin * 2 + k * 4, 0);
        dummy.scale.setScalar(s.size * smooth(0, 0.08, k));
        dummy.updateMatrix();
        shards.current!.setMatrixAt(i, dummy.matrix);
      });
      shards.current!.instanceMatrix.needsUpdate = true;
    }

    dust.material.uniforms.uTime.value = t;
    dust.material.uniforms.uRise.value = f.rise;
    dust.material.uniforms.uOpacity.value = 0.65 * f.reveal * f.cave;
  });

  const perGeo = [0, 1, 2].map((k) => chunks.filter((_, i) => i % 3 === k).length);

  return (
    <group ref={root}>
      <mesh material={wall} renderOrder={-5}>
        <icosahedronGeometry args={[27, 5]} />
      </mesh>
      {geos.map((g, k) => (
        <instancedMesh
          key={k}
          ref={(m) => {
            meshes.current[k] = m;
          }}
          args={[g, rock, perGeo[k]]}
          frustumCulled={false}
        />
      ))}
      <instancedMesh ref={shards} args={[shardGeo, rock, SHARDS]} frustumCulled={false} />
      <points geometry={dust.geometry} material={dust.material} frustumCulled={false} />
    </group>
  );
}

"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  MeshBasicMaterial,
  Object3D,
  Points,
  ShaderMaterial,
  Vector2,
  Vector3,
} from "three";
import { clamp01, seeded, smooth } from "@/lib/math";
import { view } from "./timeline";

/** Edge of the cubic unit cell, in scene units. */
const CELL = 0.6;
const FLIGHT = 0.055; // scroll progress one atom spends travelling

/**
 * Carbon sites of a real diamond-cubic lattice (every atom bonded to four
 * neighbours), trimmed to the octahedron that the natural crystal grows into.
 */
function buildLattice() {
  const basis = [
    [0, 0, 0], [0, 2, 2], [2, 0, 2], [2, 2, 0],
    [1, 1, 1], [1, 3, 3], [3, 1, 3], [3, 3, 1],
  ];
  const sites: Vector3[] = [];
  for (let x = -3; x < 3; x++)
    for (let y = -3; y < 3; y++)
      for (let z = -3; z < 3; z++)
        for (const [a, b, c] of basis) {
          const p = new Vector3(x + a / 4, y + b / 4, z + c / 4).multiplyScalar(CELL);
          if (Math.abs(p.x) + Math.abs(p.y) + Math.abs(p.z) <= 1.4) sites.push(p);
        }

  const bondLength = (CELL * Math.sqrt(3)) / 4;
  const bonds: [number, number][] = [];
  for (let i = 0; i < sites.length; i++)
    for (let j = i + 1; j < sites.length; j++)
      if (sites[i].distanceTo(sites[j]) < bondLength * 1.05) bonds.push([i, j]);

  // drop stray atoms on the boundary that would float unbonded
  const used = new Set(bonds.flat());
  const index = new Map<number, number>();
  const atoms: Vector3[] = [];
  sites.forEach((p, i) => {
    if (!used.has(i)) return;
    index.set(i, atoms.length);
    atoms.push(p);
  });
  return { atoms, bonds: bonds.map(([i, j]) => [index.get(i)!, index.get(j)!] as const) };
}

const vertex = /* glsl */ `
attribute float aAlpha;
attribute float aFlash;
uniform vec2 uRes;
varying float vAlpha;
varying float vFlash;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  // sprite covers the atom (radius 0.044) plus its halo, at any screen size
  gl_PointSize = 0.044 * 2.6 * uRes.y * projectionMatrix[1][1] / -mv.z;
  vAlpha = aAlpha;
  vFlash = aFlash;
}
`;

const fragment = /* glsl */ `
varying float vAlpha;
varying float vFlash;
void main() {
  vec2 q = (gl_PointCoord - 0.5) * 2.6;
  q.y = -q.y;
  float r = length(q);
  float body = 1.0 - smoothstep(0.9, 1.02, r);
  vec3 n = vec3(q, sqrt(max(1.0 - r * r, 0.0)));
  float key = max(dot(n, normalize(vec3(0.5, 0.7, 0.55))), 0.0);
  float rim = pow(1.0 - n.z, 2.0);
  // dark carbon core, cool highlight, warm light from the magma below
  vec3 col = vec3(0.09, 0.1, 0.12) + vec3(0.75, 0.82, 0.95) * (key * 0.7 + pow(key, 24.0))
           + vec3(0.95, 0.6, 0.28) * rim * (0.9 + 0.6 * max(-n.y, 0.0));
  col += vec3(1.0, 0.85, 0.6) * vFlash * 0.9;
  float halo = exp(-max(r - 1.0, 0.0) * 3.2) * (1.0 - body) * (0.28 + 0.5 * vFlash);
  vec3 outCol = mix(vec3(1.0, 0.62, 0.25), col, body);
  gl_FragColor = vec4(outCol, (body + halo) * vAlpha);
  #include <colorspace_fragment>
}
`;

/** Free carbon atoms drift in, lock into place and bond, from the core outwards. */
export function Lattice() {
  const root = useRef<Group>(null);
  const bondMesh = useRef<InstancedMesh>(null);

  const data = useMemo(() => {
    const { atoms, bonds } = buildLattice();
    const rnd = seeded(61);
    const reach = Math.max(...atoms.map((a) => a.length()));
    const flights = atoms.map((site) => ({
      site,
      from: new Vector3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 1.4 - 0.7)
        .normalize()
        .multiplyScalar(2.2 + rnd() * 2.6),
      start: 0.006 + (site.length() / reach) * 0.062 + rnd() * 0.01,
      swirl: 1.2 + rnd() * 1.8,
      phase: rnd() * 6.28,
    }));

    const geometry = new BufferGeometry();
    const position = new BufferAttribute(new Float32Array(atoms.length * 3), 3);
    const alpha = new BufferAttribute(new Float32Array(atoms.length), 1);
    const flash = new BufferAttribute(new Float32Array(atoms.length), 1);
    for (const a of [position, alpha, flash]) a.setUsage(DynamicDrawUsage);
    geometry.setAttribute("position", position);
    geometry.setAttribute("aAlpha", alpha);
    geometry.setAttribute("aFlash", flash);

    const material = new ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: { uRes: { value: new Vector2(1, 1) } },
    });
    const points = new Points(geometry, material);
    points.frustumCulled = false;
    points.renderOrder = 6;

    const bondGeometry = new CylinderGeometry(0.011, 0.011, 1, 6, 1, true);
    const bondMaterial = new MeshBasicMaterial({
      color: new Color("#d9b77a"),
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: AdditiveBlending,
    });

    return { flights, bonds, points, geometry, material, bondGeometry, bondMaterial, now: atoms.map(() => new Vector3()) };
  }, []);

  useEffect(
    () => () => {
      data.geometry.dispose();
      data.material.dispose();
      data.bondGeometry.dispose();
      data.bondMaterial.dispose();
    },
    [data],
  );

  const tmp = useMemo(() => ({ dummy: new Object3D(), dir: new Vector3(), up: new Vector3(0, 1, 0) }), []);

  useFrame(({ clock, gl }) => {
    const p = view.p;
    // the lattice dissolves into the finished crystal surface
    const fade = smooth(0.004, 0.02, p) * (1 - smooth(0.142, 0.178, p));
    root.current!.visible = fade > 0.001;
    if (fade <= 0.001) return;

    const t = clock.elapsedTime;
    gl.getDrawingBufferSize(data.material.uniforms.uRes.value);
    data.material.uniforms.uRes.value.multiplyScalar(0.5);

    const position = data.geometry.getAttribute("position") as BufferAttribute;
    const alpha = data.geometry.getAttribute("aAlpha") as BufferAttribute;
    const flash = data.geometry.getAttribute("aFlash") as BufferAttribute;

    data.flights.forEach((f, i) => {
      const k = clamp01((p - f.start) / FLIGHT);
      const e = k * k * (3 - 2 * k);
      const away = 1 - e;
      const here = data.now[i].copy(f.from).sub(f.site).multiplyScalar(away).add(f.site);
      here.applyAxisAngle(tmp.up, away * away * f.swirl);
      // restless while free, almost still once bonded
      const jitter = 0.006 + away * 0.12;
      here.x += Math.sin(t * 1.7 + f.phase) * jitter;
      here.y += Math.cos(t * 1.3 + f.phase * 2) * jitter;
      here.z += Math.sin(t * 1.1 + f.phase * 3) * jitter;
      position.setXYZ(i, here.x, here.y, here.z);
      alpha.setX(i, fade * (0.45 + 0.55 * e));
      flash.setX(i, Math.exp(-Math.pow((p - f.start - FLIGHT) / 0.006, 2)));
    });
    position.needsUpdate = alpha.needsUpdate = flash.needsUpdate = true;

    data.bonds.forEach(([i, j], n) => {
      const a = data.flights[i];
      const b = data.flights[j];
      const formed = smooth(0, 0.012, p - Math.max(a.start, b.start) - FLIGHT * 0.86);
      tmp.dir.subVectors(data.now[j], data.now[i]);
      const length = tmp.dir.length();
      // a bond reaches out from one atom to the other
      tmp.dummy.position.copy(data.now[i]).addScaledVector(tmp.dir, formed * 0.5);
      tmp.dummy.quaternion.setFromUnitVectors(tmp.up, tmp.dir.normalize());
      tmp.dummy.scale.set(formed > 0 ? 1 : 0, Math.max(length * formed, 0.0001), formed > 0 ? 1 : 0);
      tmp.dummy.updateMatrix();
      bondMesh.current!.setMatrixAt(n, tmp.dummy.matrix);
    });
    bondMesh.current!.instanceMatrix.needsUpdate = true;
    data.bondMaterial.opacity = 0.7 * fade;
  });

  return (
    // same centre as the rough crystal, so it forms exactly around the atoms
    <group ref={root} position={[0, -0.16, 0]} visible={false}>
      <instancedMesh
        ref={bondMesh}
        args={[data.bondGeometry, data.bondMaterial, data.bonds.length]}
        frustumCulled={false}
        renderOrder={5}
      />
      <primitive object={data.points} />
    </group>
  );
}

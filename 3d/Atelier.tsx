"use client";

import { useTexture } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  BufferGeometry,
  Group,
  LineBasicMaterial,
  LineSegments,
  SRGBColorSpace,
  Vector3,
} from "three";
import { brilliantPlanes, buildFaces } from "@/lib/diamond";
import { asset } from "../lib/asset";
import { lerp, smooth } from "@/lib/math";
import { phases, view } from "./timeline";

function segments(points: Vector3[], color: string) {
  const geometry = new BufferGeometry().setFromPoints(points);
  const material = new LineBasicMaterial({
    color,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  return new LineSegments(geometry, material);
}

const circle = (r: number, y: number, n = 128, from = 0, to = Math.PI * 2) => {
  const pts: Vector3[] = [];
  for (let i = 0; i < n; i++) {
    for (const k of [i, i + 1]) {
      const a = from + ((to - from) * k) / n;
      pts.push(new Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
    }
  }
  return pts;
};

/** Drafting guides for the cutter: target wireframe, girdle gauge, angle arcs. */
export function CuttingGuides() {
  const root = useRef<Group>(null);
  const spin = useRef<Group>(null);
  const scan = useRef<Group>(null);

  const lines = useMemo(() => {
    const wire: Vector3[] = [];
    for (const f of buildFaces(brilliantPlanes()))
      f.verts.forEach((v, i) => wire.push(v, f.verts[(i + 1) % f.verts.length]));

    const ticks: Vector3[] = [];
    for (let i = 0; i < 96; i++) {
      const a = (i / 96) * Math.PI * 2;
      const r = i % 12 === 0 ? 2.2 : i % 4 === 0 ? 2.08 : 2.0;
      ticks.push(new Vector3(Math.cos(a) * 1.93, 0, Math.sin(a) * 1.93), new Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
    }

    const angles: Vector3[] = [];
    const arc = (cx: number, cy: number, r: number, a0: number, a1: number) => {
      for (let i = 0; i < 24; i++)
        for (const k of [i, i + 1]) {
          const a = lerp(a0, a1, k / 24);
          angles.push(new Vector3(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0));
        }
    };
    const crown = (34.5 * Math.PI) / 180;
    const pav = (40.75 * Math.PI) / 180;
    for (const s of [1, -1]) {
      angles.push(new Vector3(s * 1.05, 0, 0), new Vector3(s * 2.2, 0, 0));
      angles.push(new Vector3(s, 0, 0), new Vector3(s * (1 + Math.cos(crown) * 1.0), -Math.sin(crown) * 1.0, 0));
      angles.push(new Vector3(s, 0, 0), new Vector3(s * (1 + Math.cos(pav) * 1.0), Math.sin(pav) * 1.0, 0));
      arc(s, 0, 0.62, s > 0 ? -crown : Math.PI, s > 0 ? 0 : Math.PI + crown);
      arc(s, 0, 0.78, s > 0 ? 0 : Math.PI - pav, s > 0 ? pav : Math.PI);
    }
    angles.push(new Vector3(0, 1.0, 0), new Vector3(0, 1.8, 0), new Vector3(0, -1.2, 0), new Vector3(0, -1.9, 0));

    return {
      wire: segments(wire, "#c6a46a"),
      gauge: segments([...circle(1.93, 0), ...ticks], "#c6a46a"),
      angles: segments(angles, "#e9edf2"),
      floor: segments([2.6, 3.1, 4.4].flatMap((r) => circle(r, -1.7)), "#8a7350"),
      scan: segments([...circle(1.55, 0, 96), new Vector3(-1.9, 0, 0), new Vector3(-1.55, 0, 0), new Vector3(1.55, 0, 0), new Vector3(1.9, 0, 0)], "#ffe2ad"),
    };
  }, []);

  useEffect(
    () => () =>
      Object.values(lines).forEach((l) => {
        l.geometry.dispose();
        (l.material as LineBasicMaterial).dispose();
      }),
    [lines],
  );

  useFrame(({ clock }) => {
    const p = view.p;
    const g = phases(p).guides;
    root.current!.visible = g > 0.001;
    if (g <= 0.001) return;
    const set = (l: LineSegments, o: number) => ((l.material as LineBasicMaterial).opacity = o * g);
    set(lines.wire, lerp(0.42, 0.1, smooth(0.47, 0.58, p)));
    set(lines.gauge, 0.55);
    set(lines.angles, 0.28);
    set(lines.floor, 0.3);
    set(lines.scan, 0.5);
    // the wireframe tracks the stone's rotation so the plan stays registered
    spin.current!.rotation.y = p * 7.5 + clock.elapsedTime * 0.07;
    scan.current!.position.y = Math.sin(p * 190) * 0.55 - 0.25;
  });

  return (
    <group ref={root} position={[0, 0.22, 0]} visible={false}>
      <group ref={spin}>
        <primitive object={lines.wire} />
        <primitive object={lines.gauge} />
      </group>
      <primitive object={lines.angles} />
      <primitive object={lines.floor} />
      <group ref={scan}>
        <primitive object={lines.scan} />
      </group>
    </group>
  );
}

/** The scaife: a cast-iron wheel charged with diamond dust. */
export function PolishingWheel() {
  const root = useRef<Group>(null);
  const disc = useRef<Group>(null);
  const map = useTexture(asset("/textures/polishing-lap.jpg"), (t) => {
    const tex = Array.isArray(t) ? t[0] : t;
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 8;
  });
  const angle = useRef(0);

  useFrame((_, dt) => {
    const f = phases(view.p);
    const show = f.wheelIn * (1 - f.wheelOut);
    root.current!.visible = show > 0.001;
    if (show <= 0.001) return;
    angle.current += Math.min(dt, 0.05) * 7;
    disc.current!.rotation.y = -angle.current;
    root.current!.position.y = -0.69 - (1 - show) * 5.5;
  });

  return (
    <group ref={root} position={[-2.3, -0.69, -1.0]} visible={false}>
      <group ref={disc}>
        <mesh position={[0, -0.2, 0]}>
          <cylinderGeometry args={[3.7, 3.7, 0.4, 128]} />
          <meshStandardMaterial attach="material-0" color="#77716a" metalness={1} roughness={0.28} />
          <meshStandardMaterial attach="material-1" map={map} roughnessMap={map} metalness={0.85} roughness={0.62} color="#8d877f" />
          <meshStandardMaterial attach="material-2" color="#222" metalness={0.8} roughness={0.6} />
        </mesh>
      </group>
      <mesh position={[0, 0.09, 0]}>
        <cylinderGeometry args={[0.3, 0.42, 0.18, 48]} />
        <meshStandardMaterial color="#9c968c" metalness={1} roughness={0.22} />
      </mesh>
      <mesh position={[0, -0.55, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[4.05, 0.07, 16, 160]} />
        <meshStandardMaterial color="#c6a46a" metalness={1} roughness={0.3} />
      </mesh>
    </group>
  );
}

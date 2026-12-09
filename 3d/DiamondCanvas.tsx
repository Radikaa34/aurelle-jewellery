"use client";

import { Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useState } from "react";
import { ACESFilmicToneMapping, MathUtils, PerspectiveCamera } from "three";
import { journeyState } from "@/lib/journey";
import { lerp, smooth } from "@/lib/math";
import { CuttingGuides, PolishingWheel } from "./Atelier";
import { Backdrop } from "./Backdrop";
import { Cave } from "./Cave";
import { CrystalRig } from "./CrystalRig";
import { Ring } from "./Ring";
import { cameraAt, phases, view } from "./timeline";

/** Runs before every other frame callback: damps progress and flies the camera. */
function Director({ instant }: { instant: boolean }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;

  useFrame(({ size, clock }, dt) => {
    const target = journeyState.progress;
    view.p = instant ? target : MathUtils.damp(view.p, target, 4.5, Math.min(dt, 0.1));
    if (Math.abs(view.p - target) < 0.00005) view.p = target;

    const p = view.p;
    const k = cameraAt(p);
    const aspect = size.width / size.height;
    const portrait = Math.max(1, 0.92 / aspect);
    const distance = k.distance * (1 + (portrait - 1) * 0.85);
    const az = k.azimuth + Math.sin(clock.elapsedTime * 0.21) * 0.025;
    camera.position.set(
      Math.sin(az) * Math.cos(k.elevation) * distance,
      k.targetY + Math.sin(k.elevation) * distance,
      Math.cos(az) * Math.cos(k.elevation) * distance,
    );
    camera.lookAt(0, k.targetY, 0);

    // keep the subject clear of the chapter copy and the closing wordmark
    const finale = smooth(0.915, 0.95, p);
    const wide = aspect > 1;
    const ox = wide ? lerp(-0.1, 0, finale) : 0;
    const oy = wide ? lerp(0, 0.15, finale) : lerp(0.11, 0.13, finale);
    camera.setViewOffset(size.width, size.height, ox * size.width, oy * size.height, size.width, size.height);
  }, -1);

  return null;
}

function StudioLights() {
  // platinum is only as bright as what it reflects: open up the studio for the reveal
  useFrame(({ scene }) => {
    scene.environmentIntensity = lerp(1, 1.75, phases(view.p).ivory);
  });
  return (
    <>
      <directionalLight position={[4, 6, 5]} intensity={1.1} color="#fff4e2" />
      <directionalLight position={[-6, 2, -3]} intensity={0.7} color="#cfd9ea" />
      <Environment resolution={256} frames={1}>
        <color attach="background" args={["#5c554d"]} />
        <Lightformer form="rect" intensity={6} position={[3, 5, 4]} scale={[5, 3, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={4.5} position={[-6, 1, 2]} scale={[1.2, 8, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={3.5} position={[6, -1, -2]} scale={[1, 8, 1]} color="#f4dfba" target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.8} position={[0, 3, -6]} scale={[9, 1.2, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.2} position={[0, -5, 3]} scale={[7, 2, 1]} color="#efe5d4" target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={2.6} position={[4, 0, 6]} scale={[2, 7, 1]} target={[0, 0, 0]} />
        <Lightformer form="ring" intensity={1.4} position={[-2, 2, 7]} scale={2} target={[0, 0, 0]} />
      </Environment>
    </>
  );
}

export interface DiamondCanvasProps {
  /** pause rendering when the journey is off screen */
  active: boolean;
  /** jump between states instead of damping (reduced motion) */
  instant?: boolean;
  onReady?: () => void;
}

export default function DiamondCanvas({ active, instant = false, onReady }: DiamondCanvasProps) {
  const [lowPower] = useState(
    () => window.matchMedia("(max-width: 820px), (pointer: coarse)").matches,
  );
  const maxDpr = Math.min(window.devicePixelRatio || 1, lowPower ? 1.35 : 1.75);
  const [dpr, setDpr] = useState(maxDpr);

  return (
    <Canvas
      frameloop={active ? "always" : "never"}
      dpr={dpr}
      camera={{ fov: 30, near: 0.1, far: 90, position: [0, 0, 14] }}
      gl={{ antialias: true, powerPreference: "high-performance", toneMapping: ACESFilmicToneMapping }}
      onCreated={() => {
        view.p = journeyState.progress;
        onReady?.();
      }}
      aria-hidden
    >
      <PerformanceMonitor
        onDecline={() => setDpr((d) => Math.max(0.7, d - 0.25))}
        onIncline={() => setDpr((d) => Math.min(maxDpr, d + 0.25))}
        flipflops={3}
        onFallback={() => setDpr(Math.min(1, maxDpr))}
      />
      <Director instant={instant} />
      <Backdrop />
      <StudioLights />
      <Cave lowPower={lowPower} />
      <CuttingGuides />
      <CrystalRig bounces={lowPower ? 3 : 5} />
      <Ring />
      <Suspense fallback={null}>
        <PolishingWheel />
      </Suspense>
    </Canvas>
  );
}

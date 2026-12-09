"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { ShaderMaterial, Vector2, Vector3 } from "three";
import { phases, view } from "./timeline";

/** Screen-space backdrop that grades from the deep earth to warm ivory. */
export function Backdrop() {
  const material = useMemo(
    () =>
      new ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: { uMood: { value: new Vector3() }, uRes: { value: new Vector2(1, 1) } },
        vertexShader: `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uMood; uniform vec2 uRes;
          void main() {
            vec2 uv = gl_FragCoord.xy / uRes;
            vec2 q = (uv - vec2(0.5, 0.56)) * vec2(uRes.x / uRes.y, 1.0);
            float r = length(q);
            // colours are authored in sRGB
            vec3 cave = mix(vec3(0.07, 0.045, 0.035), vec3(0.022, 0.018, 0.018), smoothstep(0.0, 0.8, r));
            vec3 studio = mix(vec3(0.15, 0.14, 0.135), vec3(0.047), smoothstep(0.0, 0.85, r));
            vec3 ivory = mix(vec3(0.985, 0.968, 0.94), vec3(0.85, 0.775, 0.655), smoothstep(0.05, 1.15, r));
            vec3 col = cave * uMood.x + studio * uMood.y + ivory * uMood.z;
            col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 160.0;
            gl_FragColor = vec4(col, 1.0);
          }`,
      }),
    [],
  );
  useEffect(() => () => material.dispose(), [material]);

  useFrame(({ gl }) => {
    const f = phases(view.p);
    material.uniforms.uMood.value.set(f.cave, f.studio, f.ivory);
    gl.getDrawingBufferSize(material.uniforms.uRes.value);
  });

  return (
    <mesh renderOrder={-10} frustumCulled={false} material={material}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}

import { noiseGLSL } from "./noise";

export const rockVertex = /* glsl */ `
varying vec3 vWorld;
varying vec3 vObj;
void main() {
  vec4 local = vec4(position, 1.0);
  #ifdef USE_INSTANCING
    local = instanceMatrix * local;
    vObj = position * 1.7 + vec3(instanceMatrix[3]) ;
  #else
    vObj = position * 0.22;
  #endif
  vec4 w = modelMatrix * local;
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

export const rockFragment = /* glsl */ `
uniform float uTime;
uniform float uReveal;
uniform float uFade;
uniform float uRise;
uniform float uCore;
uniform float uVein;
uniform float uWall;
varying vec3 vWorld;
varying vec3 vObj;
${noiseGLSL}

void main() {
  vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  vec3 V = normalize(cameraPosition - vWorld);
  if (dot(n, V) < 0.0) n = -n;

  vec3 q = mix(vObj * 1.3, vObj * 1.6 + vec3(0.0, uRise * 9.0, 0.0), uWall);
  float grain = fbm(q * 5.0);
  // grain-scale bump
  float e = 0.04;
  vec3 g = vec3(fbm((q + vec3(e,0,0)) * 3.0), fbm((q + vec3(0,e,0)) * 3.0), fbm((q + vec3(0,0,e)) * 3.0)) - fbm(q * 3.0);
  n = normalize(n - g * 5.0);

  float warpN = fbm(q * 0.7);
  float strata = vnoise(vec3(0.0, (vWorld.y + uRise * 26.0) * 1.15 + warpN * 2.4, 3.0));
  vec3 albedo = mix(vec3(0.016, 0.012, 0.011), vec3(0.105, 0.062, 0.042), strata);
  albedo = mix(albedo, vec3(0.045, 0.05, 0.048), smoothstep(0.55, 0.8, warpN));
  albedo *= 0.45 + 1.15 * grain;

  // light: faint cool key, warm up-light from below, and the crystal itself
  float key = max(dot(n, normalize(vec3(0.5, 0.7, 0.6))), 0.0);
  float under = max(dot(n, normalize(vec3(-0.2, -1.0, 0.2))), 0.0);
  vec3 toCore = -vWorld;
  float dist = length(toCore);
  float core = max(dot(n, toCore / dist), 0.0) * uCore * 7.0 / (1.0 + dist * dist);
  vec3 col = albedo * (vec3(0.42, 0.52, 0.75) * key * 0.7 + vec3(1.0, 0.45, 0.16) * under * 0.35
                       + vec3(1.0, 0.75, 0.5) * core + 0.035);
  float spec = pow(max(dot(reflect(-V, n), normalize(vec3(0.4, 0.5, 0.7))), 0.0), 40.0);
  col += vec3(0.7, 0.65, 0.6) * spec * step(0.62, grain) * 0.25;
  // daylight approaching from above during the ascent
  col += albedo * vec3(1.4, 1.1, 0.75) * max(n.y, 0.0) * smoothstep(0.35, 1.0, uRise) * 3.0;

  // molten mineral veins
  vec3 vq = q * mix(0.75, 0.55, uWall) + vec3(warpN * 1.3);
  float ridge = 1.0 - abs(fbm(vq) * 2.0 - 1.0);
  float vein = pow(ridge, 46.0) + pow(ridge, 11.0) * 0.045;
  float mask = smoothstep(0.5, 0.74, vnoise(q * 0.55 + 9.0));
  float pulse = 0.75 + 0.25 * sin(uTime * 1.1 + warpN * 18.0);
  col += mix(vec3(0.9, 0.2, 0.03), vec3(1.5, 0.85, 0.3), smoothstep(0.6, 1.0, vein)) * vein * mask * pulse * uVein;

  // carbon-rich graphite glints
  vec3 gl = vObj * 34.0;
  col += vec3(0.3, 0.36, 0.46) * step(0.992, hash13(floor(gl))) * smoothstep(0.45, 0.1, length(fract(gl) - 0.5)) * key;

  float fog = exp(-max(length(cameraPosition - vWorld) - 9.0, 0.0) * 0.055);
  float alpha = uFade;
  // pool of light around the crystal, the cavern falls away into black
  float pool = mix(0.16, 1.0, exp(-max(length(vWorld) - 2.2, 0.0) * 0.27));
  col *= uReveal * fog * pool;
  col += vec3(0.9, 0.35, 0.08) * vein * mask * (1.0 - uReveal) * 0.12;
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

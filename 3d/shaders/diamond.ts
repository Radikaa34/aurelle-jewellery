import { noiseGLSL } from "./noise";

export const MAX_PLANES = 96;

export const diamondVertex = /* glsl */ `
attribute float aPolish;
attribute vec3 aNormal;
varying vec3 vPos;
varying vec3 vNormal;
varying float vPolish;
varying vec3 vEye;
uniform vec3 uCamLocal;
void main() {
  vPos = position;
  vNormal = aNormal;
  vPolish = aPolish;
  vEye = uCamLocal;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

/**
 * Ray-traces light inside the convex stone: refraction at entry, up to BOUNCES
 * internal reflections (with total internal reflection), and per-channel exit
 * refraction for dispersion. Surroundings are an analytic studio/cave/atelier
 * environment so no external HDR files are needed.
 */
export const diamondFragment = /* glsl */ `
uniform vec4 uPlanes[${MAX_PLANES}];
uniform int uCount;
uniform mat3 uToWorld;
uniform float uTime;
uniform float uSpin;      // rotates the light rig: travelling highlights
uniform vec3 uMood;       // weights: cave, studio, ivory
uniform float uGlow;      // internal light during growth
uniform float uExposure;
uniform float uClarity;   // 0 rough .. 1 finished
uniform float uOpacity;   // fades the crystal in around the atoms

varying vec3 vPos;
varying vec3 vNormal;
varying float vPolish;
varying vec3 vEye;

${noiseGLSL}

float box(vec3 d, vec3 c, vec2 size, float soft) {
  c = normalize(c);
  vec3 u = normalize(cross(abs(c.y) > 0.95 ? vec3(1,0,0) : vec3(0,1,0), c));
  vec3 v = cross(c, u);
  float z = dot(d, c);
  if (z <= 0.0) return 0.0;
  vec2 q = vec2(dot(d, u), dot(d, v)) / z;
  vec2 e = smoothstep(size + soft, size - soft, abs(q));
  return e.x * e.y;
}

vec3 studioEnv(vec3 d) {
  vec3 col = mix(vec3(0.012, 0.013, 0.016), vec3(0.16, 0.17, 0.2), smoothstep(-0.2, 1.0, d.y));
  col += vec3(5.0, 5.0, 5.2) * box(d, vec3(0.5, 0.75, 0.45), vec2(0.28, 0.2), 0.015);
  col += vec3(3.2, 3.3, 3.6) * box(d, vec3(-0.85, 0.35, 0.25), vec2(0.07, 0.62), 0.01);
  col += vec3(3.0, 2.6, 2.0) * box(d, vec3(0.9, 0.1, -0.35), vec2(0.05, 0.55), 0.01);
  col += vec3(2.4) * box(d, vec3(-0.15, 0.55, -0.85), vec2(0.45, 0.07), 0.02);
  col += vec3(1.5, 1.6, 1.8) * box(d, vec3(0.0, 1.0, -0.05), vec2(0.25), 0.1);
  col += vec3(1.1) * box(d, vec3(0.1, 0.15, 1.0), vec2(0.5, 0.05), 0.01);
  col += vec3(0.9, 0.75, 0.55) * box(d, vec3(-0.4, -0.6, 0.7), vec2(0.2, 0.12), 0.05);
  // fine point sources give the "scintillation" of a real stone
  vec3 g = d * 7.0;
  float s = step(0.86, hash13(floor(g))) * smoothstep(0.42, 0.12, length(fract(g) - 0.5));
  col += vec3(3.5) * s * smoothstep(-0.3, 0.5, d.y);
  return col;
}

vec3 caveEnv(vec3 d) {
  float n = fbm(d * 2.4);
  vec3 col = vec3(0.012, 0.008, 0.007) + vec3(0.09, 0.055, 0.04) * n * n;
  float vein = pow(1.0 - abs(fbm(d * 3.1 + 4.0) * 2.0 - 1.0), 14.0);
  col += vec3(3.2, 1.15, 0.25) * vein * smoothstep(0.4, -0.5, d.y + 0.2);
  col += vec3(2.2, 2.3, 2.6) * box(d, vec3(0.45, 0.8, 0.4), vec2(0.2, 0.14), 0.08);
  col += vec3(0.7, 0.9, 1.3) * box(d, vec3(-0.8, 0.2, 0.5), vec2(0.1, 0.4), 0.06);
  col += vec3(1.6, 0.6, 0.2) * box(d, vec3(0.2, -0.8, -0.5), vec2(0.35), 0.2);
  return col;
}

vec3 ivoryEnv(vec3 d) {
  vec3 col = mix(vec3(0.2, 0.15, 0.1), vec3(0.78, 0.74, 0.68), smoothstep(-0.7, 0.8, d.y));
  // black cards: contrast is what makes a stone read against a pale set
  vec3 cell = floor(d * 3.3);
  col *= mix(0.14, 1.0, step(0.36, hash13(cell + 5.0)));
  col *= 1.0 - 0.9 * box(d, vec3(0.0, 0.2, 1.0), vec2(0.34, 0.34), 0.08);
  col *= 1.0 - 0.85 * box(d, vec3(-0.7, -0.1, -0.7), vec2(0.5, 0.6), 0.08);
  col *= 1.0 - 0.8 * box(d, vec3(0.9, 0.3, 0.2), vec2(0.18, 0.7), 0.03);
  col += vec3(4.0) * box(d, vec3(0.5, 0.75, 0.45), vec2(0.22, 0.16), 0.015);
  col += vec3(2.6, 2.5, 2.4) * box(d, vec3(-0.85, 0.35, 0.3), vec2(0.07, 0.55), 0.01);
  col += vec3(2.2) * box(d, vec3(-0.1, 0.6, -0.8), vec2(0.4, 0.08), 0.02);
  vec3 g = d * 7.0;
  col += vec3(3.0) * step(0.88, hash13(floor(g))) * smoothstep(0.4, 0.12, length(fract(g) - 0.5));
  return col;
}

vec3 envLocal(vec3 dl) {
  vec3 d = normalize(uToWorld * dl);
  float c = cos(uSpin), s = sin(uSpin);
  d.xz = mat2(c, -s, s, c) * d.xz;
  vec3 col = vec3(0.0);
  if (uMood.x > 0.001) col += caveEnv(d) * uMood.x;
  if (uMood.y > 0.001) col += studioEnv(d) * uMood.y;
  if (uMood.z > 0.001) col += ivoryEnv(d) * uMood.z;
  return col;
}

float fresnel(float cosI, float eta) {
  float sinT2 = eta * eta * (1.0 - cosI * cosI);
  if (sinT2 >= 1.0) return 1.0;
  float cosT = sqrt(1.0 - sinT2);
  float rs = (eta * cosI - cosT) / (eta * cosI + cosT);
  float rp = (cosI - eta * cosT) / (cosI + eta * cosT);
  return 0.5 * (rs * rs + rp * rp);
}

vec3 trace(vec3 p, vec3 dir) {
  vec3 acc = vec3(0.0);
  float energy = 1.0;
  for (int b = 0; b < BOUNCES; b++) {
    float tMin = 1e5;
    vec3 n = vec3(0.0, 1.0, 0.0);
    for (int i = 0; i < ${MAX_PLANES}; i++) {
      if (i >= uCount) break;
      vec4 pl = uPlanes[i];
      float denom = dot(pl.xyz, dir);
      if (denom > 1e-5) {
        float t = (pl.w - dot(pl.xyz, p)) / denom;
        if (t < tMin) { tMin = t; n = pl.xyz; }
      }
    }
    p += dir * max(tMin, 0.0);
    float cosI = clamp(dot(dir, n), 0.0, 1.0);
    float F = fresnel(cosI, 2.42);
    if (F < 1.0) {
      vec3 outR = refract(dir, -n, 2.385);
      vec3 outG = refract(dir, -n, 2.42);
      vec3 outB = refract(dir, -n, 2.465);
      vec3 base = envLocal(dot(outG, outG) > 0.0 ? outG : reflect(dir, n));
      vec3 c = base;
      if (dot(outR, outR) > 0.0 && dot(outB, outB) > 0.0) {
        c.r = mix(base.r, envLocal(outR).r, 0.8);
        c.b = mix(base.b, envLocal(outB).b, 0.8);
      }
      acc += c * energy * (1.0 - F);
    }
    energy *= F;
    dir = reflect(dir, n);
    if (energy < 0.02) return acc;
  }
  return acc + envLocal(dir) * energy * 0.7;
}

void main() {
  vec3 V = normalize(vPos - vEye);
  vec3 N = normalize(vNormal);
  float frost = 1.0 - vPolish;
  float matteAmt = smoothstep(0.0, 1.0, frost);

  // natural surface: growth steps, trigons and micro-pitting on unpolished faces
  vec3 np = N;
  // only untouched crystal skin is pitted; ground facets stay flat and satin
  float skin = smoothstep(0.45, 0.95, frost);
  if (skin > 0.001) {
    vec3 q = vPos * 5.0;
    vec3 bump = vec3(fbm(q), fbm(q + 17.0), fbm(q + 41.0)) - 0.47;
    vec3 t1 = normalize(cross(N, abs(N.y) > 0.9 ? vec3(1,0,0) : vec3(0,1,0)));
    vec2 uv = vec2(dot(vPos, t1), dot(vPos, cross(N, t1))) * 7.0;
    vec2 sk = vec2(uv.x + uv.y * 0.57735, uv.y * 1.1547);
    vec2 f = fract(sk);
    float tri = min(min(f.x, f.y), abs(1.0 - f.x - f.y));
    float trigon = smoothstep(0.09, 0.0, tri) * step(0.62, hash13(vec3(floor(sk), floor(dot(N, vec3(7.0)) ))));
    np = normalize(N + bump * 0.75 * skin + t1 * trigon * 0.3 * skin);
  }
  if (dot(np, V) > -0.02) np = N;

  float cosI = clamp(-dot(V, np), 0.0, 1.0);
  float F = fresnel(cosI, 1.0 / 2.42);
  vec3 refl = envLocal(reflect(V, np));
  vec3 inside = refract(V, np, 1.0 / 2.42);
  vec3 body = trace(vPos, inside) * (1.0 - F);
  vec3 col = refl * F + body;

  if (matteAmt > 0.001) {
    // translucent, milky body with veils of colourless carbon
    vec3 deep = vPos + inside * 0.45;
    float veil = fbm(deep * 3.2);
    float veil2 = fbm((vPos + inside * 0.9) * 6.0);
    vec3 wN = normalize(uToWorld * np);
    float key = max(dot(wN, normalize(vec3(0.5, 0.7, 0.5))), 0.0);
    float rim = pow(1.0 - cosI, 2.5);
    vec3 tone = mix(vec3(0.36, 0.41, 0.46), vec3(0.6, 0.56, 0.47), veil2);
    vec3 milk = tone * (0.02 + 0.3 * key + 0.34 * veil * veil) + vec3(0.7, 0.78, 0.9) * rim * 0.35;
    vec3 warm = vec3(1.0, 0.45, 0.12) * uMood.x * max(-wN.y, 0.0) * 0.28;
    vec3 rough = mix(body * 0.9, milk + warm, 0.2 + mix(0.18, 0.42 * veil * veil, skin)) + refl * (F * 0.9 + 0.05);
    col = mix(col, rough, matteAmt * (1.0 - uClarity * 0.4));
  }

  // translucent edges catch the light: distance to the neighbouring plane
  float edge = 1e5;
  for (int i = 0; i < ${MAX_PLANES}; i++) {
    if (i >= uCount) break;
    vec4 pl = uPlanes[i];
    if (dot(pl.xyz, N) > 0.9999) continue;
    edge = min(edge, (pl.w - dot(pl.xyz, vPos)) / max(length(cross(pl.xyz, N)), 0.05));
  }
  float aa = max(fwidth(edge), 0.0015);
  float line = 1.0 - smoothstep(0.0, aa * 1.6 + 0.006 * matteAmt, edge);
  float catchLight = 0.25 + 0.75 * pow(abs(sin(dot(vPos, vec3(2.1, 3.3, 1.7)) + uSpin * 1.7)), 3.0);
  col += vec3(0.85, 0.9, 1.0) * line * catchLight * (0.22 + 0.3 * matteAmt);

  // internal light while the crystal grows
  if (uGlow > 0.001) {
    vec3 mid = vPos + inside * 0.6;
    float core = exp(-dot(mid, mid) * 1.8);
    float filaments = pow(fbm(mid * 4.0 + vec3(0.0, uTime * 0.12, 0.0)), 3.0) * 3.0;
    col += mix(vec3(1.0, 0.55, 0.18), vec3(0.75, 0.85, 1.0), core) * (core * 0.34 + filaments * 0.22) * uGlow;
    col += vec3(0.9, 0.8, 0.65) * pow(1.0 - cosI, 3.0) * uGlow * 0.35;
  }

  gl_FragColor = vec4(col * uExposure, uOpacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

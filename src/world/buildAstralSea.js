import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { Constants } from '@babylonjs/core/Engines/constants.js';
import { Effect } from '@babylonjs/core/Materials/effect.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { GeoBuilder } from '../utils/geoBuilder.js';
import { createRng } from '../utils/rng.js';
import { ASTRAL } from './astralSeaState.js';
import { emitStarPortalArch } from './buildNecropolis.js';

const PI = Math.PI;

function registerAstralShaders() {
  if (Effect.ShadersStore.astralSkyVertexShader) return;

  // Infinite-feeling otherworldly sky dome: indigo-obsidian zenith, turquoise/opal auroras,
  // sweeping star river, and a giant fractured eclipse moon mirrored over the sanctuary.
  Effect.ShadersStore.astralSkyVertexShader = `
    precision highp float;
    attribute vec3 position;
    uniform mat4 world;
    uniform mat4 viewProjection;
    varying vec3 vDir;
    void main() {
      vec4 wp = world * vec4(position, 1.0);
      vDir = position;
      gl_Position = viewProjection * wp;
    }
  `;
  Effect.ShadersStore.astralSkyFragmentShader = `
    precision highp float;
    uniform float uTime;
    varying vec3 vDir;

    float aHash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }
    float aNoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(aHash(i), aHash(i + vec2(1.0, 0.0)), f.x),
        mix(aHash(i + vec2(0.0, 1.0)), aHash(i + vec2(1.0, 1.0)), f.x),
        f.y
      );
    }
    float aFbm(vec2 p) {
      float v = 0.0, a = 0.5;
      mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
      for (int i = 0; i < 4; i++) {
        v += a * aNoise(p);
        p = m * p * 2.03 + vec2(2.3, -1.7);
        a *= 0.5;
      }
      return v;
    }
    float starBand(vec2 p, float thr, float tMul) {
      vec2 c = floor(p);
      float h = aHash(c);
      vec2 o = vec2(aHash(c + 4.7), aHash(c - 11.3)) * 0.6 + 0.2;
      float d = length(fract(p) - o);
      float tw = 0.68 + 0.32 * sin(uTime * tMul + h * 62.0);
      return (1.0 - smoothstep(0.02, 0.14, d)) * step(thr, h) * tw;
    }
    void main() {
      vec3 d = normalize(vDir);
      float up = clamp(d.y, -1.0, 1.0);
      float hMask = smoothstep(-0.08, 0.22, up);

      // Deep otherworldly cosmic indigo rising from luminous teal-slate horizon mist
      vec3 horizonCol = vec3(0.075, 0.165, 0.245);
      vec3 midCol = vec3(0.024, 0.056, 0.125);
      vec3 zenithCol = vec3(0.008, 0.015, 0.042);
      vec3 col = mix(horizonCol, midCol, smoothstep(0.0, 0.32, max(up, 0.0)));
      col = mix(col, zenithCol, smoothstep(0.28, 0.88, max(up, 0.0)));

      // Mirror-sky underside blend right below the horizon line
      vec3 subCol = vec3(0.022, 0.052, 0.088);
      col = mix(subCol, col, smoothstep(-0.22, 0.02, up));

      // Sweeping star-river nebula arching overhead (seamless 3D coordinates — zero seam anywhere!)
      vec2 dXZ = d.xz;
      float river = exp(-5.2 * pow(d.x * 0.62 + d.y * 0.22 - 0.16, 2.0));
      vec2 sUv = vec2(d.x * 2.6 + d.z * 1.4, up * 3.8 + d.z * 1.1);
      float n1 = aFbm(sUv * 1.4 + vec2(uTime * 0.006, 0.0));
      float n2 = aFbm(sUv * 2.6 - vec2(0.0, uTime * 0.008));
      col += mix(vec3(0.05, 0.20, 0.34), vec3(0.18, 0.14, 0.36), n2) * river * (0.28 + 0.55 * n1) * hMask;

      // Flowing turquoise-opal & pale violet astral auroras wrapping seamlessly 360°
      float aWave = sin(d.x * 2.3 + d.z * 1.9 + uTime * 0.08) * 0.075
                  + cos(d.x * 1.2 - d.z * 2.7 - uTime * 0.05) * 0.035;
      float aBand = exp(-9.2 * pow(up - 0.35 - aWave, 2.0));
      float curtains = aFbm(dXZ * 3.4 + vec2(uTime * 0.025, -uTime * 0.035) + vec2(up * 1.1, -up * 0.8));
      float curtains2 = aFbm(dXZ * 5.6 - vec2(uTime * 0.018, uTime * 0.022) + vec2(4.1, -2.3));
      vec3 aurCol = mix(vec3(0.10, 0.62, 0.68), vec3(0.40, 0.32, 0.78), smoothstep(0.32, 0.74, curtains2));
      col += aurCol * aBand * smoothstep(0.28, 0.78, curtains) * 0.76;

      // Second faint upper ribbon arcing across the zenith
      float aBand2 = exp(-11.0 * pow(up - 0.58 + cos(d.x * 2.1 - d.z * 1.7 - uTime * 0.06) * 0.07, 2.0));
      col += vec3(0.16, 0.50, 0.66) * aBand2 * smoothstep(0.38, 0.80, curtains2) * 0.40;

      // Dense crisp starfield (seamless across horizon)
      if (up > -0.02) {
        vec2 domeUv = dXZ / max(0.32 + abs(up), 0.35);
        float s1 = starBand(domeUv * 28.0 + 3.1, 0.885, 1.3);
        float s2 = starBand(domeUv * 15.0 - 17.4, 0.92, 0.9);
        col += (vec3(0.72, 0.92, 1.0) * s1 * 0.85 + vec3(1.0, 0.94, 0.80) * s2 * 1.15) * hMask;
      }

      // Giant fractured eclipse moon hanging north behind the rotating sanctuary rings
      vec3 moonDir = normalize(vec3(0.08, 0.34, -0.935));
      vec3 mDiff = d - moonDir;
      float md = length(mDiff);
      // Clean diagonal fracture rift splitting the silver-blue disc
      float crack = abs(mDiff.x * 0.76 + mDiff.y * 0.65 - 0.011 * sin(mDiff.y * 42.0));
      float disc = 1.0 - smoothstep(0.106, 0.111, md);
      float shardSplit = smoothstep(0.005, 0.014, crack);
      float rim = exp(-pow((md - 0.110) / 0.010, 2.0));
      float halo = exp(-md * md * 42.0);
      float crater = aFbm(mDiff.xy * 26.0 + 5.2);
      vec3 moonFace = mix(vec3(0.32, 0.56, 0.70), vec3(0.84, 0.94, 1.0), smoothstep(0.28, 0.78, crater));
      col += vec3(0.11, 0.38, 0.56) * halo * 0.62;
      col += moonFace * disc * shardSplit * 0.95;
      col += vec3(0.46, 0.92, 0.98) * rim * 0.45;
      // Glowing cyan rift burning inside the fracture seam
      float riftGlow = disc * (1.0 - shardSplit) * exp(-crack * 115.0);
      col += vec3(0.36, 0.98, 1.0) * riftGlow * 1.25;
      // 3 crisp detached moon fragments drifting near the crack mouth
      float f1 = 1.0 - smoothstep(0.011, 0.014, length(mDiff.xy - vec2(-0.105, 0.115)));
      float f2 = 1.0 - smoothstep(0.007, 0.010, length(mDiff.xy - vec2(-0.132, 0.088)));
      float f3 = 1.0 - smoothstep(0.008, 0.011, length(mDiff.xy - vec2(0.112, -0.095)));
      col += vec3(0.76, 0.96, 1.0) * (f1 + f2 + f3) * 0.85;

      // Subtle atmospheric horizon band tying sea & sky together seamlessly
      float hFog = exp(-pow(up / 0.105, 2.0));
      col = mix(col, vec3(0.068, 0.165, 0.235), hFog * 0.65);

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  // Endless black mirror sea reflecting auroras, fractured moon, and concentric island ripples.
  Effect.ShadersStore.astralSeaVertexShader = `
    precision highp float;
    attribute vec3 position;
    uniform mat4 world;
    uniform mat4 viewProjection;
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = world * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = viewProjection * wp;
    }
  `;
  Effect.ShadersStore.astralSeaFragmentShader = `
    precision highp float;
    uniform float uTime;
    uniform vec3 uCameraPos;
    varying vec3 vWorldPos;

    float wHash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }
    float wNoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(wHash(i), wHash(i + vec2(1.0, 0.0)), f.x),
        mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), f.x),
        f.y
      );
    }
    void main() {
      vec2 q = vWorldPos.xz;
      vec2 rel = q - vec2(260.0, -260.0);
      float distFromCam = length(uCameraPos - vWorldPos);

      // Concentric calm ripples breathing outward under each of the 4 floating islands
      float dC = length(q - vec2(260.0, -260.0));
      float dE = length(q - vec2(260.0, -245.5));
      float dW = length(q - vec2(243.5, -262.8));
      float dEa = length(q - vec2(276.5, -263.2));
      float rip = sin(dC * 2.2 - uTime * 1.15) * exp(-max(dC - 5.5, 0.0) * 0.14) * 0.016
                + sin(dE * 2.4 - uTime * 1.05) * exp(-max(dE - 4.0, 0.0) * 0.18) * 0.012
                + sin(dW * 2.6 - uTime * 1.25) * exp(-max(dW - 3.6, 0.0) * 0.20) * 0.011
                + sin(dEa * 2.5 - uTime * 0.95) * exp(-max(dEa - 3.6, 0.0) * 0.20) * 0.011;
      vec2 nOff = vec2(
        wNoise(q * 0.35 + vec2(uTime * 0.06, -uTime * 0.04)) - 0.5,
        wNoise(q * 0.35 - vec2(uTime * 0.05, uTime * 0.07)) - 0.5
      ) * 0.032 + normalize(rel + vec2(0.001)) * rip;
      vec3 N = normalize(vec3(nOff.x, 1.0, nOff.y));
      vec3 V = normalize(uCameraPos - vWorldPos);
      vec3 R = reflect(-V, N);

      float fres = 0.08 + 0.92 * pow(1.0 - max(dot(N, V), 0.0), 3.4);
      vec3 baseWater = vec3(0.006, 0.014, 0.028);

      // Analytic seamless aurora & star-sky reflection shimmering across the black mirror
      float aWave = 0.5 + 0.5 * sin(R.x * 3.1 + R.z * 2.4 + uTime * 0.18 + wNoise(R.xz * 3.2) * 2.4);
      float aVert = exp(-6.5 * pow(max(R.y, 0.0) - 0.32, 2.0));
      vec3 skyRefl = mix(vec3(0.018, 0.048, 0.095), vec3(0.11, 0.44, 0.50), aVert * aWave);
      skyRefl += vec3(0.24, 0.19, 0.46) * aVert * (1.0 - aWave) * 0.45;

      // Mirror glint path straight toward the fractured northern moon
      vec3 moonDir = normalize(vec3(0.08, 0.34, -0.935));
      float moonGlint = pow(max(dot(R, moonDir), 0.0), 96.0) * 1.45
                      + pow(max(dot(R, moonDir), 0.0), 16.0) * 0.28;
      skyRefl += vec3(0.56, 0.90, 0.98) * moonGlint;

      // Subtle glowing star specks reflected in the still mirror water
      vec2 sp = (R.xz / max(0.25 + max(R.y, 0.0), 0.25)) * 16.0;
      float sh = wHash(floor(sp));
      float sd = length(fract(sp) - 0.5);
      skyRefl += vec3(0.65, 0.88, 1.0) * step(0.92, sh) * (1.0 - smoothstep(0.05, 0.22, sd)) * 0.55;

      // Soft glowing turquoise ring hugging directly beneath the floating stone islands
      float glowC = exp(-pow((dC - 6.8) / 2.6, 2.0)) * 0.22;
      float glowE = exp(-pow((dE - 4.9) / 2.2, 2.0)) * 0.16;
      float glowW = exp(-pow((dW - 4.3) / 2.0, 2.0)) * 0.18;
      float glowEa = exp(-pow((dEa - 4.2) / 2.0, 2.0)) * 0.14;
      vec3 islandRing = vec3(0.14, 0.58, 0.68) * (glowC + glowE + glowW + glowEa);

      vec3 col = mix(baseWater, skyRefl, fres * 0.92) + islandRing;

      // Seamless turquoise-indigo horizon fog merging sea into sky
      float fog = 1.0 - exp(-pow(distFromCam * 0.0085, 2.0));
      col = mix(col, vec3(0.068, 0.165, 0.235), clamp(fog, 0.0, 1.0));
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  // Textured otherworldly basalt & pale coral bark lit by cold moon zenith + teal sea bounce.
  Effect.ShadersStore.astralSolidVertexShader = `
    precision highp float;
    attribute vec3 position;
    attribute vec3 normal;
    attribute vec2 uv;
    uniform mat4 world;
    uniform mat4 viewProjection;
    varying vec3 vWorldPos;
    varying vec3 vNormal;
    varying vec2 vUV;
    void main() {
      vec4 wp = world * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      vNormal = normalize(mat3(world) * normal);
      vUV = uv;
      gl_Position = viewProjection * wp;
    }
  `;
  Effect.ShadersStore.astralSolidFragmentShader = `
    precision highp float;
    uniform sampler2D uTex;
    uniform vec3 uTint;
    uniform vec3 uGlowTint;
    uniform float uGlowAmt;
    uniform float uTime;
    uniform vec3 uCameraPos;
    varying vec3 vWorldPos;
    varying vec3 vNormal;
    varying vec2 vUV;
    void main() {
      vec3 tex = texture2D(uTex, vUV).rgb;
      vec3 N = normalize(vNormal);
      vec3 V = normalize(uCameraPos - vWorldPos);

      vec3 moonL = normalize(vec3(0.08, 0.52, -0.85));
      float ndl = max(dot(N, moonL), 0.0);
      float skyUp = 0.5 + 0.5 * N.y;
      float seaBounce = clamp(-N.y * 0.75 + 0.25, 0.0, 1.0);

      // Soft warm-silver key off central Sanctuary monolith
      vec3 toCore = vec3(260.0, 2.5, -260.0) - vWorldPos;
      float cDist = length(toCore);
      float coreAtt = 1.0 / (1.0 + cDist * cDist * 0.025);
      float coreDot = max(dot(N, toCore / max(cDist, 0.01)), 0.0);

      vec3 light = mix(vec3(0.11, 0.22, 0.30), vec3(0.28, 0.38, 0.56), skyUp)
                 + vec3(0.56, 0.78, 0.94) * ndl * 0.65
                 + vec3(0.12, 0.48, 0.58) * seaBounce * 0.42
                 + vec3(0.32, 0.88, 0.92) * coreDot * coreAtt * 1.45;

      vec3 H = normalize(moonL + V);
      float spec = pow(max(dot(N, H), 0.0), 22.0) * 0.26 * (0.4 + 0.6 * tex.b);
      float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.22;

      // Subtle living pulse riding turquoise mineral veins inside the dark basalt
      float vein = smoothstep(0.34, 0.65, tex.b - tex.r * 0.55);
      float pulse = 0.68 + 0.32 * sin(uTime * 1.6 + vWorldPos.x * 0.3 + vWorldPos.z * 0.25);

      vec3 col = tex * uTint * light
               + uGlowTint * (vein * uGlowAmt * pulse + rim * 0.35)
               + vec3(0.60, 0.88, 0.98) * spec;

      float dist = length(uCameraPos - vWorldPos);
      float fog = 1.0 - exp(-pow(dist * 0.0085, 2.0));
      col = mix(col, vec3(0.068, 0.165, 0.235), clamp(fog, 0.0, 1.0));
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  // Luminous faceted crystal & glowing astral ring shader with crisp lunar highlights & depth.
  Effect.ShadersStore.astralCrystalVertexShader = `
    precision highp float;
    attribute vec3 position;
    attribute vec3 normal;
    uniform mat4 world;
    uniform mat4 viewProjection;
    varying vec3 vWorldPos;
    varying vec3 vNormal;
    varying float vLocalY;
    void main() {
      vec4 wp = world * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      vLocalY = position.y;
      vNormal = normalize(mat3(world) * normal);
      gl_Position = viewProjection * wp;
    }
  `;
  Effect.ShadersStore.astralCrystalFragmentShader = `
    precision highp float;
    uniform vec3 uBaseColor;
    uniform vec3 uRimColor;
    uniform float uTime;
    uniform float uPulse;
    uniform vec3 uCameraPos;
    varying vec3 vWorldPos;
    varying vec3 vNormal;
    varying float vLocalY;
    void main() {
      vec3 N = normalize(vNormal);
      vec3 V = normalize(uCameraPos - vWorldPos);
      vec3 moonL = normalize(vec3(0.14, 0.56, -0.82));
      vec3 keyL = normalize(vec3(-0.62, 0.44, 0.65));
      float ndl = max(dot(N, moonL), 0.0);
      float fill = max(dot(N, keyL), 0.0);
      vec3 H = normalize(moonL + V);
      float spec = pow(max(dot(N, H), 0.0), 34.0);
      float fres = pow(1.0 - abs(dot(N, V)), 2.3);
      float hGrad = clamp(0.32 + 0.52 * (vLocalY * 0.28 + 0.5), 0.15, 1.0);
      float breath = 1.0 + uPulse * sin(uTime * 1.9 + vWorldPos.y * 0.55 + vWorldPos.x * 0.22);

      // Rich deep-sapphire shaded facets contrasting with moonlit opal ridges & sharp specular glints
      vec3 col = mix(uBaseColor * 0.45, uBaseColor * 1.35, 0.22 + 0.55 * ndl + 0.23 * fill) * hGrad;
      col += uRimColor * (fres * 0.85 + spec * 0.92 + ndl * 0.12);
      col *= breath;

      float dist = length(uCameraPos - vWorldPos);
      float fog = 1.0 - exp(-pow(dist * 0.0075, 2.0));
      col = mix(col, vec3(0.068, 0.165, 0.235), clamp(fog, 0.0, 1.0));
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  // Upward reverse-gravity spores & luminous drops rising endlessly from the mirror sea!
  Effect.ShadersStore.astralMoteVertexShader = `
    precision highp float;
    attribute vec3 position;
    attribute vec3 normal; // (size, speed, phase)
    attribute vec2 uv;
    attribute vec4 color;  // (r, g, b, heightSpan)
    uniform mat4 viewProjection;
    uniform vec3 uCameraPos;
    uniform float uTime;
    varying vec2 vUV;
    varying vec3 vCol;
    varying float vAlpha;
    void main() {
      float size = normal.x;
      float speed = normal.y;
      float phase = normal.z;
      float hSpan = color.a;
      float t = fract(uTime * speed + phase);
      vec3 base = position;
      base.y += t * hSpan;
      base.x += sin(uTime * 0.7 + phase * 19.0 + t * 4.0) * 0.45;
      base.z += cos(uTime * 0.6 + phase * 23.0 + t * 3.5) * 0.45;

      vec3 fwd = normalize(uCameraPos - base);
      vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), fwd));
      vec3 up = cross(fwd, right);
      vec2 c = uv - 0.5;
      vec3 wp = base + right * (c.x * size) + up * (c.y * size);

      vUV = uv;
      vCol = color.rgb;
      vAlpha = sin(t * 3.14159) * (0.65 + 0.35 * sin(uTime * 3.2 + phase * 41.0));
      gl_Position = viewProjection * vec4(wp, 1.0);
    }
  `;
  Effect.ShadersStore.astralMoteFragmentShader = `
    precision highp float;
    varying vec2 vUV;
    varying vec3 vCol;
    varying float vAlpha;
    void main() {
      float d = length(vUV - 0.5) * 2.0;
      float core = exp(-d * d * 5.2);
      gl_FragColor = vec4(vCol * core * vAlpha, core * vAlpha);
    }
  `;
}

function addHangingMoss(buf, x, y, z, len, swaySeed) {
  const w = 0.032 + (swaySeed % 3) * 0.008;
  buf.addQuad(
    [x - w, y, z], [x + w, y, z],
    [x + w * 0.25, y - len, z + 0.02], [x - w * 0.25, y - len, z + 0.02],
    [0, 0, 1], [[0, 1], [1, 1], [1, 0], [0, 0]],
  );
  buf.addQuad(
    [x, y, z - w], [x, y, z + w],
    [x + 0.02, y - len, z + w * 0.25], [x + 0.02, y - len, z - w * 0.25],
    [1, 0, 0], [[0, 1], [1, 1], [1, 0], [0, 0]],
  );
}

function addFloatingIsland(stoneBuf, glowBuf, x, y, z, r, rng, sides = 10, depth = 3.8) {
  // Irregular polygonal plateau cap + craggy tapered underside root cone hanging over the mirror sea
  const topRing = [];
  const rimRing = [];
  const underRing = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * PI * 2;
    const jit = 0.88 + rng() * 0.20;
    const rr = r * jit;
    topRing.push([x + Math.cos(a) * rr, y, z + Math.sin(a) * rr]);
    rimRing.push([x + Math.cos(a) * (rr + 0.14), y - 0.24, z + Math.sin(a) * (rr + 0.14)]);
    const ur = rr * (0.58 + rng() * 0.18);
    underRing.push([x + Math.cos(a) * ur, y - 1.15 - rng() * 0.55, z + Math.sin(a) * ur]);
  }
  const tip = [x + (rng() - 0.5) * 0.6, y - depth, z + (rng() - 0.5) * 0.6];

  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    // Flat walkable basalt top surface
    stoneBuf.addTri(
      [x, y, z], topRing[j], topRing[i], [0, 1, 0],
      [[0.5, 0.5], [0.5 + (topRing[j][0] - x) * 0.22, 0.5 + (topRing[j][2] - z) * 0.22], [0.5 + (topRing[i][0] - x) * 0.22, 0.5 + (topRing[i][2] - z) * 0.22]],
    );
    // Bevelled edge lip
    const nx = (topRing[i][0] + topRing[j][0]) * 0.5 - x;
    const nz = (topRing[i][2] + topRing[j][2]) * 0.5 - z;
    const nl = Math.hypot(nx, nz) || 1;
    stoneBuf.addQuad(
      topRing[i], topRing[j], rimRing[j], rimRing[i],
      [nx / nl, 0.28, nz / nl], [[0, 1], [1, 1], [1, 0.7], [0, 0.7]],
    );
    // Craggy tapered basalt underside root faces
    stoneBuf.addQuad(
      rimRing[i], rimRing[j], underRing[j], underRing[i],
      [nx / nl, -0.38, nz / nl], [[0, 0.7], [1, 0.7], [0.85, 0.25], [0.15, 0.25]],
    );
    stoneBuf.addTri(
      underRing[i], underRing[j], tip,
      [nx / nl, -0.68, nz / nl], [[0, 0.25], [1, 0.25], [0.5, 0]],
    );
    // Thin glowing turquoise fissure band tracing the floating plateau edge
    glowBuf.addStrut(
      [topRing[i][0], y + 0.015, topRing[i][2]],
      [topRing[j][0], y + 0.015, topRing[j][2]],
      0.022, 0.022, 4,
    );
  }
}

function addCoralTree(barkBuf, mossBuf, glowBuf, x, y, z, scale, rng, rotOffset = 0) {
  // Graceful weeping astral willow-coral: sinusoidal curved trunk + drooping sweeping boughs + curtain wisps
  const dirX = Math.cos(rotOffset), dirZ = Math.sin(rotOffset);
  const px = -dirZ, pz = dirX;
  const trunk = [];
  for (let s = 0; s <= 6; s++) {
    const t = s / 6;
    const sway = Math.sin(t * PI * 0.92) * 0.42 * scale;
    const twist = Math.sin(t * PI * 1.65) * 0.16 * scale;
    trunk.push([
      x + dirX * sway + px * twist,
      y - 0.14 + t * 3.75 * scale,
      z + dirZ * sway + pz * twist,
    ]);
  }
  barkBuf.addSweptTube(trunk, 0.175 * scale, { sides: 7, smooth: true, capEnd: true });
  // Graceful flaring root knees gripping the basalt
  for (let r = 0; r < 3; r++) {
    const ra = rotOffset + (r * PI * 2) / 3 + 0.4;
    barkBuf.addSweptTube([
      [x + Math.cos(ra) * 0.08, y + 0.65 * scale, z + Math.sin(ra) * 0.08],
      [x + Math.cos(ra) * 0.46 * scale, y + 0.16 * scale, z + Math.sin(ra) * 0.46 * scale],
      [x + Math.cos(ra) * 0.72 * scale, y - 0.08, z + Math.sin(ra) * 0.72 * scale],
    ], 0.068 * scale, { sides: 5, smooth: true, capEnd: true });
  }
  // 6 arching & gently drooping weeping coral boughs with secondary curved twigs + glowing curtain tendrils
  for (let b = 0; b < 6; b++) {
    const ba = rotOffset + (b * PI * 2) / 6 + (rng() - 0.5) * 0.28;
    const bx = Math.cos(ba), bz = Math.sin(ba);
    const sx = -bz, sz = bx;
    const idx = b < 2 ? 4 : (b < 4 ? 5 : 6);
    const root = trunk[idx];
    const reach = (1.85 + rng() * 0.75) * scale;
    const archH = (0.78 + rng() * 0.52) * scale;
    const droop = (0.48 + rng() * 0.42) * scale;
    const pts = [];
    for (let k = 0; k <= 5; k++) {
      const u = k / 5;
      const lat = Math.sin(u * PI) * 0.18 * (b % 2 === 0 ? 1 : -1) * scale;
      const py = root[1] + Math.sin(u * PI * 0.78) * archH - u * u * droop;
      pts.push([root[0] + bx * reach * u + sx * lat, py, root[2] + bz * reach * u + sz * lat]);
    }
    barkBuf.addSweptTube(pts, 0.068 * scale, { sides: 6, smooth: true, capEnd: true });
    // Secondary curving twig branching off mid-bough
    const m = pts[3];
    const twA = ba + (b % 2 === 0 ? 0.42 : -0.42);
    const twTip = [m[0] + Math.cos(twA) * 0.78 * scale, m[1] - 0.28 * scale, m[2] + Math.sin(twA) * 0.78 * scale];
    barkBuf.addSweptTube([m, [m[0] + Math.cos(twA) * 0.40 * scale, m[1] + 0.14 * scale, m[2] + Math.sin(twA) * 0.40 * scale], twTip], 0.036 * scale, { sides: 5, smooth: true, capEnd: true });
    // Cascading bioluminescent moss veil strands along the drooping arch
    for (const k of [2, 3, 4, 5]) {
      const p = pts[k];
      addHangingMoss(mossBuf, p[0], p[1], p[2], (0.68 + rng() * 0.72) * scale, b + k);
    }
    addHangingMoss(mossBuf, twTip[0], twTip[1], twTip[2], (0.75 + rng() * 0.45) * scale, b + 2);
    glowBuf.addLathe(pts[5][0], pts[5][1] - 0.06, pts[5][2], [
      [0.01, 0], [0.058 * scale, 0.045 * scale], [0.01, 0.125 * scale],
    ], 6, { capBottom: true, capTop: true });
  }
}

function addBridgeSteppingStones(stoneBuf, glowBuf, br, rng) {
  const count = 6;
  const dx = br.x1 - br.x0;
  const dz = br.z1 - br.z0;
  const len = Math.hypot(dx, dz) || 1;
  const ux = dx / len, uz = dz / len;
  const yaw = Math.atan2(ux, uz);
  // Continuous gently arched basalt spine running smoothly under the floating slabs (replaces lumpy cones)
  const spinePts = [];
  for (let s = 0; s <= 6; s++) {
    const t = s / 6;
    const sm = t * t * (3 - 2 * t);
    const sy = br.y0 + (br.y1 - br.y0) * sm - 0.28 - Math.sin(t * PI) * 0.42;
    spinePts.push([br.x0 + dx * t, sy, br.z0 + dz * t]);
  }
  stoneBuf.addSweptTube(spinePts, 0.36, { sides: 6, smooth: false, capEnd: false });
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const s = t * t * (3 - 2 * t);
    const sx = br.x0 + dx * t;
    const sz = br.z0 + dz * t;
    const sy = br.y0 + (br.y1 - br.y0) * s;
    const slabW = br.hw * 1.92;
    const slabD = (len / count) * 0.80;
    stoneBuf.addBox(sx, sy - 0.14, sz, slabW, 0.28, slabD, yaw, 1.4, 0.0);
    // Edge rune glow markers guiding the player across the dark mirror sea
    const px = -uz * (br.hw - 0.08);
    const pz = ux * (br.hw - 0.08);
    for (const side of [-1, 1]) {
      if (i % 2 === 0) {
        stoneBuf.addLathe(sx + px * side, sy, sz + pz * side, [
          [0.08, 0], [0.062, 0.48], [0.02, 0.58],
        ], 6, { capBottom: true, capTop: true });
        glowBuf.addLathe(sx + px * side, sy + 0.56, sz + pz * side, [
          [0.014, 0], [0.048, 0.06], [0.01, 0.15],
        ], 6, { capBottom: true, capTop: true });
      }
    }
  }
}

function addTorusRing(buf, radius, tube, sides = 40, tubeSides = 8) {
  const start = buf.positions.length / 3;
  for (let i = 0; i <= sides; i++) {
    const u = (i / sides) * PI * 2;
    const cu = Math.cos(u), su = Math.sin(u);
    for (let j = 0; j <= tubeSides; j++) {
      const v = (j / tubeSides) * PI * 2;
      const cv = Math.cos(v), sv = Math.sin(v);
      const r = radius + tube * cv;
      buf.positions.push(r * cu, tube * sv, r * su);
      buf.normals.push(cu * cv, sv, su * cv);
      buf.uvs.push(i / sides * 4.0, j / tubeSides);
    }
  }
  const stride = tubeSides + 1;
  for (let i = 0; i < sides; i++) {
    for (let j = 0; j < tubeSides; j++) {
      const a = start + i * stride + j;
      const b = a + stride;
      buf.indices.push(a, a + 1, b + 1, a, b + 1, b);
    }
  }
}

export function buildAstralSea(scene, necroMats, sharedTex = null) {
  registerAstralShaders();
  const rng = createRng(9041);
  const { CENTER_X: CX, CENTER_Z: CZ, SEA_Y, ISLANDS: ISL, BRIDGES, RETURN_PORTAL: RP } = ASTRAL;
  const meshes = [];
  const animated = [];

  // Load compact bespoke textures (512x512, ~84 KB each)
  const basaltTex = new Texture('./textures/astral_basalt.avif', scene, false, true, Texture.TRILINEAR_SAMPLINGMODE);
  basaltTex.wrapU = basaltTex.wrapV = Texture.WRAP_ADDRESSMODE;
  const barkTex = new Texture('./textures/astral_bark.avif', scene, false, true, Texture.TRILINEAR_SAMPLINGMODE);
  barkTex.wrapU = barkTex.wrapV = Texture.WRAP_ADDRESSMODE;

  const skyMat = new ShaderMaterial('mat_astralSky', scene, { vertex: 'astralSky', fragment: 'astralSky' }, {
    attributes: ['position'],
    uniforms: ['world', 'viewProjection', 'uTime'],
  });
  skyMat.backFaceCulling = false;

  const seaMat = new ShaderMaterial('mat_astralSea', scene, { vertex: 'astralSea', fragment: 'astralSea' }, {
    attributes: ['position'],
    uniforms: ['world', 'viewProjection', 'uTime', 'uCameraPos'],
  });
  seaMat.backFaceCulling = false;

  const basaltMat = new ShaderMaterial('mat_astralBasalt', scene, { vertex: 'astralSolid', fragment: 'astralSolid' }, {
    attributes: ['position', 'normal', 'uv'],
    uniforms: ['world', 'viewProjection', 'uTint', 'uGlowTint', 'uGlowAmt', 'uTime', 'uCameraPos'],
    samplers: ['uTex'],
  });
  basaltMat.setTexture('uTex', basaltTex);
  basaltMat.setColor3('uTint', Color3.FromHexString('#c6d8e4'));
  basaltMat.setColor3('uGlowTint', Color3.FromHexString('#4ee2e8'));
  basaltMat.setFloat('uGlowAmt', 0.92);
  basaltMat.backFaceCulling = false;

  const barkMat = new ShaderMaterial('mat_astralBark', scene, { vertex: 'astralSolid', fragment: 'astralSolid' }, {
    attributes: ['position', 'normal', 'uv'],
    uniforms: ['world', 'viewProjection', 'uTint', 'uGlowTint', 'uGlowAmt', 'uTime', 'uCameraPos'],
    samplers: ['uTex'],
  });
  barkMat.setTexture('uTex', barkTex);
  barkMat.setColor3('uTint', Color3.FromHexString('#d6e8ec'));
  barkMat.setColor3('uGlowTint', Color3.FromHexString('#6ee8df'));
  barkMat.setFloat('uGlowAmt', 0.45);

  const crystalMat = new ShaderMaterial('mat_astralCrystal', scene, { vertex: 'astralCrystal', fragment: 'astralCrystal' }, {
    attributes: ['position', 'normal'],
    uniforms: ['world', 'viewProjection', 'uBaseColor', 'uRimColor', 'uTime', 'uPulse', 'uCameraPos'],
  });
  crystalMat.setColor3('uBaseColor', Color3.FromHexString('#124f6e'));
  crystalMat.setColor3('uRimColor', Color3.FromHexString('#9ef8ff'));
  crystalMat.setFloat('uPulse', 0.14);

  const mossMat = new ShaderMaterial('mat_astralMoss', scene, { vertex: 'astralCrystal', fragment: 'astralCrystal' }, {
    attributes: ['position', 'normal'],
    uniforms: ['world', 'viewProjection', 'uBaseColor', 'uRimColor', 'uTime', 'uPulse', 'uCameraPos'],
  });
  mossMat.setColor3('uBaseColor', Color3.FromHexString('#3d8f96'));
  mossMat.setColor3('uRimColor', Color3.FromHexString('#b8fff4'));
  mossMat.setFloat('uPulse', 0.22);
  mossMat.backFaceCulling = false;

  const goldMat = new ShaderMaterial('mat_astralGold', scene, { vertex: 'astralCrystal', fragment: 'astralCrystal' }, {
    attributes: ['position', 'normal'],
    uniforms: ['world', 'viewProjection', 'uBaseColor', 'uRimColor', 'uTime', 'uPulse', 'uCameraPos'],
  });
  goldMat.setColor3('uBaseColor', Color3.FromHexString('#8f6f42'));
  goldMat.setColor3('uRimColor', Color3.FromHexString('#ffe7b0'));
  goldMat.setFloat('uPulse', 0.08);
  goldMat.backFaceCulling = false;

  const moteMat = new ShaderMaterial('mat_astralMotes', scene, { vertex: 'astralMote', fragment: 'astralMote' }, {
    attributes: ['position', 'normal', 'uv', 'color'],
    uniforms: ['viewProjection', 'uCameraPos', 'uTime'],
    needAlphaBlending: true,
  });
  moteMat.backFaceCulling = false;
  moteMat.disableDepthWrite = true;
  moteMat.alphaMode = Constants.ALPHA_ADD;

  // 1. Sky dome (full sphere so reflections & downward cliff views stay endless)
  const skyDome = new Mesh('astral_skyDome', scene);
  {
    const vd = new VertexData();
    const pos = [], idx = [];
    const lat = 20, lon = 36, rad = 320;
    for (let i = 0; i <= lat; i++) {
      const th = (i / lat) * PI;
      const st = Math.sin(th), ct = Math.cos(th);
      for (let j = 0; j <= lon; j++) {
        const ph = (j / lon) * PI * 2;
        pos.push(Math.cos(ph) * st * rad, ct * rad, Math.sin(ph) * st * rad);
      }
    }
    const stride = lon + 1;
    for (let i = 0; i < lat; i++) {
      for (let j = 0; j < lon; j++) {
        const a = i * stride + j, b = a + stride;
        idx.push(a, a + 1, b + 1, a, b + 1, b);
      }
    }
    vd.positions = pos; vd.indices = idx;
    vd.applyToMesh(skyDome);
    skyDome.position.set(CX, 0, CZ);
    skyDome.material = skyMat;
    skyDome.isPickable = false;
    skyDome.freezeWorldMatrix();
    meshes.push(skyDome);
  }

  // 2. Endless obsidian mirror sea stretching 580x580 m to the glowing horizon
  const seaMesh = new Mesh('astral_mirrorSea', scene);
  {
    const vd = new VertexData();
    const h = 290;
    vd.positions = [CX - h, SEA_Y, CZ - h, CX + h, SEA_Y, CZ - h, CX + h, SEA_Y, CZ + h, CX - h, SEA_Y, CZ + h];
    vd.indices = [0, 2, 1, 0, 3, 2];
    vd.applyToMesh(seaMesh);
    seaMesh.material = seaMat;
    seaMesh.isPickable = false;
    seaMesh.freezeWorldMatrix();
    meshes.push(seaMesh);
  }

  // 3. Static world GeoBuilders (islands, bridges, coral trees, crystals, giant distant rings)
  const stoneBuf = new GeoBuilder('astral_stone', null);
  const barkBuf = new GeoBuilder('astral_bark', null);
  const mossBuf = new GeoBuilder('astral_moss', null);
  const crystalBuf = new GeoBuilder('astral_crystals', null);
  const goldBuf = new GeoBuilder('astral_gold', null);

  addFloatingIsland(stoneBuf, crystalBuf, ISL.entry.x, ISL.entry.y, ISL.entry.z, ISL.entry.r, rng, 12, 4.2);
  addFloatingIsland(stoneBuf, crystalBuf, ISL.center.x, ISL.center.y, ISL.center.z, ISL.center.r, rng, 14, 5.4);
  addFloatingIsland(stoneBuf, crystalBuf, ISL.west.x, ISL.west.y, ISL.west.z, ISL.west.r, rng, 10, 4.1);
  addFloatingIsland(stoneBuf, crystalBuf, ISL.east.x, ISL.east.y, ISL.east.z, ISL.east.r, rng, 10, 4.2);

  for (const br of BRIDGES) addBridgeSteppingStones(stoneBuf, crystalBuf, br, rng);

  // 4. Exact twin of the Lower Necropolis Star Portal (same carved frame, glyphs, wrought iron,
  // bronze keystone & dais — open back so the endless horizon & sea show right behind it!).
  const makeTwinMat = (name, url, repeat, tintHex, glowHex, glowAmt, texKey) => {
    const t = sharedTex?.[texKey] ?? (() => {
      const nt = new Texture(url, scene, false, true, Texture.TRILINEAR_SAMPLINGMODE);
      nt.wrapU = nt.wrapV = repeat ? Texture.WRAP_ADDRESSMODE : Texture.CLAMP_ADDRESSMODE;
      return nt;
    })();
    const m = new ShaderMaterial(name, scene, { vertex: 'astralSolid', fragment: 'astralSolid' }, {
      attributes: ['position', 'normal', 'uv'],
      uniforms: ['world', 'viewProjection', 'uTint', 'uGlowTint', 'uGlowAmt', 'uTime', 'uCameraPos'],
      samplers: ['uTex'],
    });
    m.setTexture('uTex', t);
    m.setColor3('uTint', Color3.FromHexString(tintHex));
    m.setColor3('uGlowTint', Color3.FromHexString(glowHex));
    m.setFloat('uGlowAmt', glowAmt);
    m.backFaceCulling = false;
    return m;
  };
  const twinMats = {
    necroPortalFrame: makeTwinMat('mat_astralTwinFrame', './textures/necro_portal_frame.avif', true, '#c2cdd8', '#42b8cc', 0.25, 'necroPortalFrame'),
    necroPortalGlyphs: makeTwinMat('mat_astralTwinGlyphs', './textures/necro_portal_glyphs.avif', false, '#cbd6e2', '#52d6e4', 0.35, 'necroPortalGlyphs'),
    necroWroughtIron: makeTwinMat('mat_astralTwinIron', './textures/necro_wrought_iron.avif', true, '#8c96a4', '#4690a8', 0.14, 'necroWroughtIron'),
    necroBell: makeTwinMat('mat_astralTwinBronze', './textures/necropolis_bell.avif', true, '#e8c48c', '#c89a56', 0.18, 'necroBell'),
    necroSlate: makeTwinMat('mat_astralTwinSlate', './textures/necropolis_paving.avif', true, '#aeb8c6', '#3ca0b8', 0.18, 'necroSlate'),
  };
  const returnVeilMat = new ShaderMaterial('mat_astralReturnVeil', scene, 'necroWater', {
    attributes: ['position', 'uv'],
    uniforms: ['world', 'viewProjection', 'uTime', 'uCameraPos', 'uStarVisibility', 'uPortalLive', 'uTintA', 'uTintB'],
    samplers: ['uPortalTex'],
  });
  returnVeilMat.backFaceCulling = false;
  returnVeilMat.setFloat('uStarVisibility', 1);
  returnVeilMat.setFloat('uPortalLive', 0);
  returnVeilMat.setColor3('uTintA', Color3.FromHexString('#1c3c86'));
  returnVeilMat.setColor3('uTintB', Color3.FromHexString('#589cf0'));
  returnVeilMat.setTexture('uPortalTex', basaltTex);

  const pBufs = {
    necroPortalFrame: new GeoBuilder('astral_twinFrame', null),
    necroPortalGlyphs: new GeoBuilder('astral_twinGlyphs', null),
    necroWroughtIron: new GeoBuilder('astral_twinIron', null),
    necroBell: new GeoBuilder('astral_twinBronze', null),
    necroSlate: new GeoBuilder('astral_twinSlate', null),
    necroWater: new GeoBuilder('astral_returnVeil', null),
  };
  emitStarPortalArch(pBufs, RP.x, RP.y, RP.z, -1, { backStele: false, withWater: true });
  for (const k of ['necroPortalFrame', 'necroPortalGlyphs', 'necroWroughtIron', 'necroBell', 'necroSlate']) {
    const pm = pBufs[k].toMesh(scene, twinMats[k], { freezeWorldMatrix: true });
    if (pm) { pm.isPickable = false; meshes.push(pm); }
  }
  // Identical cold crystal votive orbs seated inside the twin pedestal bowls (matches Necropolis!)
  for (const s of [-1, 1]) {
    crystalBuf.addLathe(RP.x + s * 1.96, RP.y + 0.96, RP.z - 0.64, [
      [0.02, 0], [0.088, 0.08], [0.095, 0.15], [0.01, 0.30],
    ], 8, { capBottom: true, capTop: true });
  }
  const returnVeilMesh = pBufs.necroWater.toMesh(scene, returnVeilMat, { freezeWorldMatrix: true });
  if (returnVeilMesh) {
    returnVeilMesh.isPickable = false;
    meshes.push(returnVeilMesh);
  }

  // 5. Center Sanctuary: dark altar basin + 3 giant rotating celestial rings + floating inverted octahedron!
  {
    const cy = ISL.center.y;
    stoneBuf.addLathe(CX, cy, CZ, [[2.15, 0], [2.25, 0.18], [1.95, 0.34], [1.65, 0.20], [1.55, 0.02]], 12);
    crystalBuf.addLathe(CX, cy + 0.12, CZ, [[1.62, 0], [1.62, 0.03]], 12, { capBottom: false, capTop: true });
    // 4 pale otherworldly coral trees ringing the Sanctuary island
    for (let i = 0; i < 4; i++) {
      const a = (i * PI) / 2 + 0.65;
      addCoralTree(barkBuf, mossBuf, crystalBuf, CX + Math.cos(a) * 5.05, cy, CZ + Math.sin(a) * 5.05, 0.92 + rng() * 0.28, rng, a + PI);
    }
    // Floating inverted crystal monolith hovering & breathing above the altar
    const coreNode = new TransformNode('astral_core', scene);
    coreNode.position.set(CX, cy + 3.25, CZ);
    const coreBuf = new GeoBuilder('astral_core_geo', null);
    coreBuf.addLathe(0, -1.65, 0, [[0.02, 0], [0.92, 1.85], [0.72, 2.35], [0.02, 3.30]], 6, { capBottom: true, capTop: true });
    const coreMesh = coreBuf.toMesh(scene, crystalMat);
    coreMesh.parent = coreNode;
    coreMesh.isPickable = false;
    meshes.push(coreMesh);
    animated.push((t) => {
      coreNode.position.y = cy + 3.25 + Math.sin(t * 0.85) * 0.24;
      coreNode.rotation.y = t * 0.26;
    });

    // 3 concentric rotating celestial rings enveloping the inverted crystal
    const ringDefs = [
      { r: 2.65, tube: 0.085, mat: goldMat, sx: 0.22, sy: 0.34, sz: 0.12, tilt: 0.42 },
      { r: 3.45, tube: 0.115, mat: basaltMat, sx: -0.14, sy: -0.22, sz: 0.08, tilt: -0.58 },
      { r: 4.30, tube: 0.075, mat: crystalMat, sx: 0.09, sy: 0.17, sz: -0.19, tilt: 0.95 },
    ];
    ringDefs.forEach((rd, idx) => {
      const rNode = new TransformNode(`astral_ring_${idx}`, scene);
      rNode.position.set(CX, cy + 3.35, CZ);
      const rBuf = new GeoBuilder(`astral_ring_geo_${idx}`, null);
      addTorusRing(rBuf, rd.r, rd.tube, 44, 8);
      const rMesh = rBuf.toMesh(scene, rd.mat);
      rMesh.parent = rNode;
      rMesh.isPickable = false;
      meshes.push(rMesh);
      animated.push((t) => {
        rNode.rotation.x = rd.tilt + Math.sin(t * rd.sx + idx) * 0.26;
        rNode.rotation.y = t * rd.sy + idx * 1.1;
        rNode.rotation.z = t * rd.sz;
      });
    });
  }

  // 6. West Island: Garden of Singing Obelisks (3 towering tilted crystals piercing sea & island!)
  {
    const wx = ISL.west.x, wy = ISL.west.y, wz = ISL.west.z;
    const obelisks = [
      { dx: -1.5, dz: -2.3, h: 11.4, r: 0.68, tilt: [0.22, 0.4, -0.14] },
      { dx: 1.8, dz: -1.9, h: 8.6, r: 0.56, tilt: [-0.18, -0.6, 0.20] },
      { dx: -2.6, dz: 0.9, h: 7.2, r: 0.48, tilt: [0.14, 1.1, 0.24] },
    ];
    obelisks.forEach((ob, i) => {
      const node = new TransformNode(`astral_ob_${i}`, scene);
      node.position.set(wx + ob.dx, wy - 2.2, wz + ob.dz);
      node.rotation.set(...ob.tilt);
      const b = new GeoBuilder(`astral_ob_geo_${i}`, null);
      b.addLathe(0, 0, 0, [[ob.r * 0.65, 0], [ob.r, 2.2], [ob.r * 0.72, ob.h * 0.78], [0.04, ob.h]], 6, { capBottom: true, capTop: true });
      const m = b.toMesh(scene, crystalMat, { freezeWorldMatrix: true });
      m.parent = node;
      m.isPickable = false;
      meshes.push(m);
    });
    // Low stone meditation circle & pale coral sapling
    addCoralTree(barkBuf, mossBuf, crystalBuf, wx + 2.5, wy, wz + 1.4, 0.72, rng, 2.1);
  }

  // 7. East Island: Pier of Silence & Sunken Half-Broken Celestial Arch + Bench over the Abyss!
  {
    const ex = ISL.east.x, ey = ISL.east.y, ez = ISL.east.z;
    // Cyclopean broken archway rising straight from the mirror sea beyond the cliff edge
    const archNode = new TransformNode('astral_brokenArch', scene);
    archNode.position.set(ex + 5.8, SEA_Y + 0.8, ez - 2.4);
    archNode.rotation.set(0.18, -0.55, 0.34);
    const aBuf = new GeoBuilder('astral_brokenArch_geo', null);
    for (let i = 0; i < 20; i++) {
      const a0 = -0.35 + (i / 20) * 3.1;
      const a1 = -0.35 + ((i + 0.92) / 20) * 3.1;
      const r = 6.2;
      aBuf.addStrut(
        [Math.cos(a0) * r, Math.sin(a0) * r, 0],
        [Math.cos(a1) * r, Math.sin(a1) * r, 0],
        0.48, 0.44, 6,
      );
    }
    const aMesh = aBuf.toMesh(scene, basaltMat, { freezeWorldMatrix: true });
    aMesh.parent = archNode;
    aMesh.isPickable = false;
    meshes.push(aMesh);
    // Low basalt bench looking straight out across the endless black sea toward the broken arch
    stoneBuf.addBox(ex + 2.0, ey + 0.24, ez + 0.6, 0.56, 0.48, 1.95, -0.25, 1.4, 0.0);
    goldBuf.addBox(ex + 2.0, ey + 0.50, ez + 0.6, 0.62, 0.06, 2.02, -0.25, 1.4, 0.0);
    addCoralTree(barkBuf, mossBuf, crystalBuf, ex - 0.6, ey, ez - 3.1, 0.85, rng, 0.9);
  }

  // 8. Cyclopean distant silhouettes (half-submerged tilted rings & floating inverted rock shards!)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2 + 0.25;
    const dist = 58 + rng() * 68;
    const rx = CX + Math.cos(a) * dist;
    const rz = CZ + Math.sin(a) * dist;
    const rad = 11 + rng() * 14;
    const node = new TransformNode(`astral_farRing_${i}`, scene);
    node.position.set(rx, SEA_Y + rad * (0.28 + rng() * 0.25), rz);
    node.rotation.set(0.3 + rng() * 0.8, a + PI * 0.5, (rng() - 0.5) * 0.7);
    const rb = new GeoBuilder(`astral_farRing_geo_${i}`, null);
    addTorusRing(rb, rad, 0.55 + rng() * 0.45, 32, 6);
    const rm = rb.toMesh(scene, i % 2 === 0 ? basaltMat : goldMat, { freezeWorldMatrix: true });
    rm.parent = node;
    rm.isPickable = false;
    meshes.push(rm);
  }
  // 14 slender drifting basalt spires & floating cliff islets orbiting the archipelago
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * PI * 2;
    const rad = 13 + (i % 3) * 9.0 + rng() * 6.5;
    const sx = CX + Math.cos(a) * rad;
    const sz = CZ + Math.sin(a) * rad;
    const sy = 1.8 + rng() * 7.8;
    const sc = 0.50 + rng() * 1.15;
    const isCrystal = i % 4 === 0;
    const sNode = new TransformNode(`astral_shard_${i}`, scene);
    sNode.position.set(sx, sy, sz);
    const sb = new GeoBuilder(`astral_shard_geo_${i}`, null);
    if (isCrystal) {
      sb.addLathe(0, 0, 0, [
        [0.03 * sc, -1.9 * sc], [0.42 * sc, -0.35 * sc], [0.34 * sc, 0.45 * sc], [0.02 * sc, 1.45 * sc],
      ], 6, { capBottom: true, capTop: true });
    } else {
      sb.addLathe(0, 0, 0, [
        [0.04 * sc, -2.2 * sc], [0.68 * sc, -0.15 * sc], [0.56 * sc, 0.36 * sc], [0.06 * sc, 0.62 * sc],
      ], 5, { capBottom: true, capTop: true });
    }
    const sm = sb.toMesh(scene, isCrystal ? crystalMat : basaltMat);
    sm.parent = sNode;
    sm.isPickable = false;
    meshes.push(sm);
    const phase = rng() * PI * 2;
    const bob = 0.25 + rng() * 0.45;
    const spd = 0.35 + rng() * 0.45;
    animated.push((t) => {
      sNode.position.y = sy + Math.sin(t * spd + phase) * bob;
      sNode.rotation.y = phase + t * 0.14 * (i % 2 === 0 ? 1 : -1);
      sNode.rotation.z = Math.sin(t * 0.22 + phase) * 0.12;
    });
  }

  // Compile static builders once
  for (const [buf, mat] of [
    [stoneBuf, basaltMat],
    [barkBuf, barkMat],
    [mossBuf, mossMat],
    [crystalBuf, crystalMat],
    [goldBuf, goldMat],
  ]) {
    const m = buf.toMesh(scene, mat, { freezeWorldMatrix: true });
    if (m) {
      m.isPickable = false;
      meshes.push(m);
    }
  }

  // 9. Reverse-gravity GPU motes rising endlessly from the black mirror sea toward the fractured moon!
  const moteBuf = new GeoBuilder('astral_motes', null);
  for (let i = 0; i < 320; i++) {
    const a = rng() * PI * 2;
    const r = Math.sqrt(rng()) * 36.0;
    const mx = CX + Math.cos(a) * r;
    const mz = CZ + Math.sin(a) * r;
    const my = SEA_Y + 0.15 + rng() * 2.0;
    const size = 0.065 + rng() * 0.105;
    const speed = 0.028 + rng() * 0.045;
    const phase = rng();
    const hSpan = 9.0 + rng() * 14.0;
    const tint = i % 5 === 0 ? [0.98, 0.88, 0.64] : (i % 2 === 0 ? [0.42, 0.94, 0.98] : [0.74, 0.86, 1.0]);
    const base = moteBuf.positions.length / 3;
    for (let k = 0; k < 4; k++) {
      moteBuf.positions.push(mx, my, mz);
      moteBuf.normals.push(size, speed, phase);
      moteBuf.colors.push(tint[0], tint[1], tint[2], hSpan);
    }
    moteBuf.uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
    moteBuf.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const moteMesh = moteBuf.toMesh(scene, moteMat, { freezeWorldMatrix: true });
  if (moteMesh) {
    moteMesh.alphaIndex = 8;
    moteMesh.isPickable = false;
    moteMesh.alwaysSelectAsActiveMesh = true;
    meshes.push(moteMesh);
  }

  return {
    meshes,
    returnVeilMesh,
    returnVeilMat,
    update(time, cameraPos) {
      skyMat.setFloat('uTime', time);
      seaMat.setFloat('uTime', time);
      seaMat.setVector3('uCameraPos', cameraPos);
      basaltMat.setFloat('uTime', time);
      basaltMat.setVector3('uCameraPos', cameraPos);
      barkMat.setFloat('uTime', time);
      barkMat.setVector3('uCameraPos', cameraPos);
      crystalMat.setFloat('uTime', time);
      crystalMat.setVector3('uCameraPos', cameraPos);
      mossMat.setFloat('uTime', time);
      mossMat.setVector3('uCameraPos', cameraPos);
      goldMat.setFloat('uTime', time);
      goldMat.setVector3('uCameraPos', cameraPos);
      moteMat.setFloat('uTime', time);
      moteMat.setVector3('uCameraPos', cameraPos);
      returnVeilMat.setFloat('uTime', time);
      returnVeilMat.setVector3('uCameraPos', cameraPos);
      for (const tm of Object.values(twinMats)) {
        tm.setFloat('uTime', time);
        tm.setVector3('uCameraPos', cameraPos);
      }
      for (const fn of animated) fn(time);
    },
  };
}

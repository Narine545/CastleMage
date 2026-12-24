// GLSL for «Алый Предел». One rule holds the whole place together: everything the low sun reaches
// is ember red, everything it does not is violet and teal. A static sun shadow map, an analytic haze
// that thickens into a sea of cloud below the brink, baked ember light in vertex data, and one
// travelling wind that combs grass, ivy, hair and cloth alike.
import { Effect } from '@babylonjs/core/Materials/effect.js';
import { LINEAR_DEPTH, TORCH, shadowFetch } from '../forest/forestShaders.js';
import { DUSK_MOON, DUSK_SUN } from '../duskState.js';

const f3 = (v) => `vec3(${v.map((c) => c.toFixed(5)).join(',')})`;
/** Static sun shadow map: long and narrow, like the place itself. */
export const SUN_MAP = Object.freeze({ w: 4096, h: 2048 });
/** Figure that casts a moving shadow. */
export const FIGURE_MAP = 512;

export const COMMON = `
    precision highp float;
    uniform vec3 uCam;
    uniform float uTime;
    const vec3 SUN = ${f3(DUSK_SUN)};
    const vec3 MOON = ${f3(DUSK_MOON)};
    const vec2 SUN2 = vec2(${(DUSK_SUN[0] / Math.hypot(DUSK_SUN[0], DUSK_SUN[2])).toFixed(5)}, ${(DUSK_SUN[2] / Math.hypot(DUSK_SUN[0], DUSK_SUN[2])).toFixed(5)});
    const float CLOUDS_Y = -31.0;
  `;
/** Elevations covered by the cloud panorama of duskClouds.js, radians. */
export const CLOUD_BAND = Object.freeze([-0.02, 0.86]);
/** Colours a panorama texel for the hour. \`near\` is 1 low over the horizon where the haze is deepest. */
export const CLOUD_LOOK = `
    vec3 cloudColour(vec4 k, float a, float el, float moon, vec3 low) {
      vec3 sun = mix(vec3(.66, .29, .27), vec3(1.50, .62, .22), pow(a, 2.4)), dark = mix(vec3(.052, .050, .150), vec3(.170, .058, .120), smoothstep(.15, .95, a)), air = mix(vec3(.150, .150, .360), vec3(.330, .140, .240), smoothstep(.10, .95, a));
      vec3 c = dark + air * k.g * .85 + vec3(.05, .15, .15) * moon * k.g; c = mix(c, mix(sun * vec3(.52, .34, .62), sun, smoothstep(.22, .86, k.r)), smoothstep(.03, .62, k.r) * .94); c += vec3(1.9, .62, .20) * k.b * pow(a, 4.0) * .9;
      return mix(c, low, .80 * exp(-max(el, 0.0) * 13.0));
    }
  `;
export const AIR = `
    /** Colour of the haze along a ray: embers towards the sun, violet and indigo away from it. */
    vec3 duskAir(vec3 rd) {
      float a = .5 + .5 * dot(rd.xz / max(length(rd.xz), .001), SUN2);
      vec3 c = mix(vec3(.064, .048, .152), vec3(.200, .064, .140), smoothstep(.10, .78, a));
      c = mix(c, vec3(.66, .185, .072), pow(a, 8.0) * smoothstep(-.35, .02, rd.y));
      c = mix(c, vec3(.050, .040, .118), smoothstep(-.05, -.75, rd.y));
      return c;
    }
    float duskAmount(float d, float rdy) {
      const float K = .115;
      float hc = exp(-K * (uCam.y + 23.0)), t = K * rdy * d;
      float integ = abs(t) > .002 ? (1.0 - exp(-t)) / t : 1.0;
      return 1.0 - exp(-d * (.0026 + .085 * hc * integ));
    }
  `;
export const LIGHT = `
    uniform float uFlick; uniform float uGlow;
    const vec3 SUN_COL = vec3(1.95, .50, .135);
    const vec3 EMBER = vec3(2.90, 1.02, .30);
    const vec3 AQUA = vec3(.10, 1.05, 1.02);
    vec3 duskAmbient(vec3 n) {
      vec3 c = mix(vec3(.092, .032, .056), vec3(.102, .092, .250), n.y * .5 + .5);
      float g = .5 + .5 * dot(n, SUN);
      c += vec3(.180, .044, .036) * g * g;                                 // the burning half of the sky
      return c + vec3(.045, .140, .180) * max(dot(n, MOON), 0.0);          // and the cold one behind the castle
    }
    float gustAt(vec2 p, sampler2D noise) {
      vec2 q = p - vec2(.86, .50) * uTime * 2.6;
      return texture2D(noise, q * .0105).r * .62 + texture2D(noise, vec2(q.y, -q.x) * .029).g * .38;
    }
  `;
export const CANDLE = `
    uniform vec4 uCandle;
    vec3 candleLight(vec3 wp, vec3 n, float wrap) {
      if (uCandle.w < .001) return vec3(0.0);
      vec3 l = uCandle.xyz - wp; float d2 = dot(l, l), a = clamp(1.0 - d2 / 62.0, 0.0, 1.0);
      a = a * a / (.55 + d2 * .42);
      return vec3(1.0, .47, .17) * uCandle.w * a * (wrap + (1.0 - wrap) * max(dot(n, l) / sqrt(d2 + .0001), 0.0));
    }
  `;
/** Shadow of the walking figure: an orthographic print along the sun ray, valid all the way down it. */
export const FIGURE_SHADOW = `
    uniform sampler2D uFig; uniform mat4 uFigVP;
    float figDepth(vec2 uv) { return dot(texture2D(uFig, uv), vec4(1.0, 1.0/255.0, 1.0/65025.0, 0.0)); }
    float figureShadow(vec3 wp) {
      vec3 s = (uFigVP * vec4(wp, 1.0)).xyz;
      if (s.x < .01 || s.y < .01 || s.x > .99 || s.y > .99 || s.z > 1.0) return 1.0;
      vec2 t = s.xy * ${FIGURE_MAP}.0 - .5, b = floor(t), f = t - b; float k = 0.0;
      for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) {
        float wx = i == 0 ? 1.0 - f.x : i == 3 ? f.x : 1.0, wy = j == 0 ? 1.0 - f.y : j == 3 ? f.y : 1.0;
        k += wx * wy * step(s.z - .004, figDepth((b + vec2(float(i), float(j)) - .5) / ${FIGURE_MAP}.0));
      }
      return k / 9.0;
    }
  `;
export const SHADOW = shadowFetch(SUN_MAP.w, SUN_MAP.h);

/** Evening haze: beams through the arcade, mist in the hollows, ember light around the fires. */
export const duskMarchShader = () => `${COMMON}
    varying vec2 vUV;
    uniform vec3 uFwd; uniform vec3 uRight; uniform vec3 uUp; uniform mat4 uLightVP;
    uniform sampler2D uNoise; uniform sampler2D uAirMap; uniform vec4 uRect; uniform vec2 uGround; uniform float uFlick; uniform float uHush;
    ${LINEAR_DEPTH} ${AIR} ${SHADOW} ${TORCH}
    float bayer2(vec2 p) { p = mod(p, 2.0); return 2.0 * p.x + 3.0 * p.y - 4.0 * p.x * p.y; }
    void main() {
      vec2 q = vUV * 2.0 - 1.0;
      vec3 ray = uFwd + uRight * q.x + uUp * q.y; float rl = length(ray); vec3 rd = ray / rl;
      float tEnd = min(linearDepth(vUV) * rl, 58.0);
      vec2 px = floor(gl_FragCoord.xy);
      float j = (4.0 * bayer2(px) + bayer2(floor(px * .5)) + .5) / 16.0;
      float m = max(dot(rd, SUN), 0.0);
      float phase = .16 + .42 * m * m + 1.15 * pow(m, 9.0);
      vec3 S = vec3(0.0); float T = 1.0, turn = 6.2832 * fract(j * 6.854);
      vec3 fog = duskAir(vec3(rd.x, clamp(rd.y, -.03, .05), rd.z)) * .80;
      for (int i = 0; i < 18; i++) {
        float a = (float(i) + j) / 18.0, t = tEnd * a * sqrt(a), dt = tEnd * 1.5 * sqrt(a) / 18.0;
        vec3 p = uCam + rd * t;
        vec4 g = texture2D(uAirMap, (p.xz - uRect.xy) * uRect.zw);
        float h = p.y - (g.r * uGround.y + uGround.x);
        float n = texture2D(uNoise, p.xz * .021 + vec2(uTime * .0060, uTime * .0033) + p.y * .019).r * .62
                + texture2D(uNoise, p.xz * .060 - vec2(uTime * .0080, -uTime * .0050) - p.y * .05).g * .38;
        float mist = g.a * smoothstep(.28, .78, n) * exp(-max(h, 0.0) * .95) * smoothstep(.5, 7.0, t);
        vec3 sp = (uLightVP * vec4(p, 1.0)).xyz;
        float w = turn + float(i) * 2.4;
        float lit = shadowTap(vec3(sp.xy, sp.z - .0012), vec2(cos(w), sin(w) * 2.0) * .0030 * sqrt(j));
        float dust = smoothstep(17.0, 4.0, h) * smoothstep(-6.0, 0.0, h) * (.35 + .95 * n) * smoothstep(.4, 4.0, t);
        float od = mist * .062;
        vec3 c = fog * .72 + vec3(.95, .36, .16) * lit * (.05 + .30 * m * m) + vec3(2.9, 1.02, .30) * g.g * uFlick * .17 + vec3(.10, 1.05, 1.02) * g.b * (.10 + .20 * uHush);
        c += torchLight(p, vec3(0.0, 1.0, 0.0), 1.0) * .10;
        float seg = 1.0 - exp(-od * dt);
        S += T * (seg * c + vec3(1.85, .52, .155) * lit * dust * phase * .0078 * dt);
        S += T * vec3(2.9, 1.02, .30) * g.g * uFlick * exp(-max(h - 1.2, 0.0) * .8) * .0046 * dt;
        S += T * vec3(.10, 1.05, 1.02) * g.b * exp(-max(h - .1, 0.0) * 1.5) * (.0030 + .0075 * uHush) * dt;
        T *= 1.0 - seg;
      }
      gl_FragColor = vec4(S, T);
    }
  `;

export function registerDuskShaders() {
  const S = Effect.ShadersStore;
  if (S.dkSolidVertexShader) return;

  S.dkSolidVertexShader = `${COMMON}
    attribute vec3 position; attribute vec3 normal; attribute vec2 uv; attribute vec4 color; attribute vec4 aux;
    uniform mat4 viewProjection; uniform mat4 uLightVP; uniform sampler2D uNoise;
    varying vec3 vP; varying vec3 vN; varying vec2 vUV; varying vec4 vC; varying vec4 vA; varying vec3 vS;
    ${LIGHT}
    void main() {
      vec3 p = position; vN = normal;
      if (aux.y > .003) {
        float g = gustAt(p.xz, uNoise), ph = p.x * 2.1 + p.z * 1.7;
        float s = sin(uTime * 1.15 + ph) * .30 + g * 1.15 - .45, q = sin(uTime * 3.7 + ph * 2.7 + position.y * 5.0) * (.05 + .14 * g);
        p += vec3(.80 * s + q, .10 * q - .16 * s * s, .52 * s - q * .7) * aux.y * .42;
      }
      vP = p; vUV = uv; vC = color; vA = aux;
      vS = (uLightVP * vec4(p + vN * .06, 1.0)).xyz;
      gl_Position = viewProjection * vec4(p, 1.0);
    }
  `;
  // She stands between her own candles and the floor: a soft upright shadow turning with every step.
  const BODY = `
    uniform vec4 uFeet;
    float bodyShade(vec3 wp) {
      vec2 l = uCandle.xz - wp.xz, c = uFeet.xz - wp.xz; float ll = max(dot(l, l), .0001), t = clamp(dot(c, l) / ll, 0.0, 1.0);
      float up = wp.y + (uCandle.y - wp.y) * t - uFeet.y;                  // how high the ray passes her
      return 1.0 - .92 * smoothstep(.36, .12, length(c - l * t)) * smoothstep(1.0, .92, t) * smoothstep(1.95, 1.4, up);
    }
    float contact(vec3 wp) { vec3 q = wp - uFeet.xyz; return 1.0 - .72 * exp(-dot(q, q) * 7.0) * uFeet.w; }
  `;
  S.dkSolidFragmentShader = `${COMMON}
    varying vec3 vP; varying vec3 vN; varying vec2 vUV; varying vec4 vC; varying vec4 vA; varying vec3 vS;
    uniform sampler2D uMap; uniform sampler2D uMoss;
    uniform vec4 uSurf;      // uv scale, gain, relief, gloss
    ${AIR} ${SHADOW} ${TORCH} ${LIGHT} ${CANDLE} ${FIGURE_SHADOW} ${BODY}
    void main() {
      vec3 rd = vP - uCam; float d = length(rd); rd /= d;
      vec3 n = normalize(vN);
      vec2 uv = vUV * uSurf.x;
      vec3 t = texture2D(uMap, uv).rgb;
      const vec3 K = vec3(.35, .4, .25);
      float h = dot(t, K);
      vec3 alb = t * vC.rgb * uSurf.y;
      vec3 px = dFdx(vP), py = dFdy(vP);
      float moss = clamp(vC.a * 1.9 - .55 + n.y * .60 + (h - .4) * -1.1, 0.0, 1.0) * step(.004, vC.a);
      if (moss > .01) {
        vec3 mo = mix(texture2D(uMoss, vec2(vP.x + vP.z, vP.y) * .40).rgb, texture2D(uMoss, vP.xz * .43).rgb, smoothstep(.45, .80, abs(n.y)));
        alb = mix(alb, mo * vec3(1.30, 1.35, .72), moss);                // dry lichen and withered moss
      }
      vec2 ux = dFdx(uv), uy = dFdy(uv);
      float bump = uSurf.z * clamp(1.5 - d * .045, 0.0, 1.0) * (1.0 - .7 * moss), det = ux.x * uy.y - ux.y * uy.x;
      if (bump > .001 && abs(det) > 1e-14) {
        vec2 hs = vec2(dot(texture2D(uMap, uv + vec2(.0036, 0.0)).rgb, K), dot(texture2D(uMap, uv + vec2(0.0, .0036)).rgb, K));
        vec3 Tu = (px * uy.y - py * ux.y) / det, Tv = (py * ux.x - px * uy.x) / det;
        vec2 dh = (hs - h) / .0036;
        n = normalize(n - (Tu * dh.x / max(dot(Tu, Tu), 1e-6) + Tv * dh.y / max(dot(Tv, Tv), 1e-6)) * bump);
      }
      float ndl = dot(n, SUN), sh = 0.0;
      if (ndl > 0.0) sh = shadowSoft(vec3(vS.xy, vS.z - .0010)) * figureShadow(vP + SUN * .02);
      float ndv = max(-dot(n, rd), 0.0);
      vec3 L = duskAmbient(n) * vA.x * contact(vP) + SUN_COL * max(ndl, 0.0) * sh;
      L += EMBER * vA.w * uFlick + AQUA * vA.z * (.50 + 1.10 * uGlow);
      float seen = .45 + .55 * vA.x;
      L += torchLight(vP, n, .12) * seen + candleLight(vP, n, .10) * seen * bodyShade(vP);
      vec3 c = alb * L;
      // Fire along the outline when the sun stands behind a shape.
      float rim = pow(1.0 - ndv, 4.0) * (.10 + .90 * sh) * smoothstep(-.35, .35, ndl) * pow(max(dot(rd, SUN) * .5 + .5, 0.0), 3.0);
      c += vec3(1.55, .56, .22) * rim * .22 * vA.x;
      vec3 hv = normalize(SUN - rd);
      float gl = uSurf.w * (1.0 - moss);
      c += SUN_COL * gl * pow(max(dot(n, hv), 0.0), 30.0) * sh * h * 1.6;
      c = mix(c, duskAir(rd), duskAmount(d, rd.y));
      gl_FragColor = vec4(c, 1.0);
    }
  `;

  // ---------------------------------------------------------------- meadow and island soil
  S.dkGroundVertexShader = `${COMMON}
    attribute vec3 position; attribute vec3 normal;
    uniform mat4 viewProjection; uniform mat4 uLightVP;
    varying vec3 vP; varying vec3 vN; varying vec3 vS;
    void main() {
      vP = position; vN = normal; vS = (uLightVP * vec4(position + normal * .05, 1.0)).xyz;
      gl_Position = viewProjection * vec4(position, 1.0);
    }
  `;
  S.dkGroundFragmentShader = `${COMMON}
    varying vec3 vP; varying vec3 vN; varying vec3 vS;
    uniform sampler2D uGrass; uniform sampler2D uTrail; uniform sampler2D uRock; uniform sampler2D uCtl; uniform sampler2D uNoise; uniform vec4 uRect;
    ${AIR} ${SHADOW} ${TORCH} ${LIGHT} ${CANDLE} ${FIGURE_SHADOW}
    void main() {
      vec3 rd = vP - uCam; float d = length(rd); rd /= d;
      vec2 p = vP.xz; vec3 n = normalize(vN);
      vec4 k = texture2D(uCtl, (p - uRect.xy) * uRect.zw);      // trodden, rock, ao, ember
      mat2 R = mat2(.819, .574, -.574, .819);
      vec3 g1 = texture2D(uGrass, p * .29).rgb, g2 = texture2D(uGrass, R * p * .083 + .3).rgb;
      vec3 tr = texture2D(uTrail, p * .31).rgb, ro = texture2D(uRock, R * p * .22).rgb;
      float gust = gustAt(p, uNoise);
      // From afar a meadow is the tips of its blades, combed by the wind, up close it is the dark between them.
      float far = smoothstep(16.0, 46.0, d);
      vec3 grass = mix(g1 * vec3(.42, .24, .32), mix(g1, g2, .5) * vec3(.66, .30, .42), far);
      grass *= mix(1.0, .62 + .85 * smoothstep(.34, .68, gust), .35 + .65 * far);
      float hG = dot(g1, vec3(.4)), hT = dot(tr, vec3(.4)), hR = dot(ro, vec3(.4));
      float kT = smoothstep(.34, .66, k.r + (hT - hG) * .8), kR = smoothstep(.36, .64, k.g + (hR - .45) * .7);
      vec3 alb = mix(grass, tr * vec3(1.02, .72, .74), kT); alb = mix(alb, ro * .92, kR);
      float bump = clamp(1.2 - d * .07, 0.0, 1.0);
      if (bump > .01) {
        const float E = .010; vec3 q = vec3(.4);
        float sc = kR > .5 ? .22 : .31, h0, hx, hz;
        if (kR > .5) { h0 = hR; hx = dot(texture2D(uRock, R * (p + vec2(E, 0.0)) * .22).rgb, q); hz = dot(texture2D(uRock, R * (p + vec2(0.0, E)) * .22).rgb, q); }
        else { h0 = hT; hx = dot(texture2D(uTrail, (p + vec2(E, 0.0)) * .31).rgb, q); hz = dot(texture2D(uTrail, (p + vec2(0.0, E)) * .31).rgb, q); }
        n = normalize(n - vec3(hx - h0, 0.0, hz - h0) / E * .045 * bump * max(kT, kR));
      }
      float sh = shadowSoft(vec3(vS.xy, vS.z - .0007)) * figureShadow(vP);
      float ndl = max(dot(n, SUN), 0.0);
      // Standing blades catch a low sun far better than the flat ground beneath them.
      float grassy = (1.0 - kT) * (1.0 - kR), back = pow(max(dot(rd, SUN), 0.0), 3.0);
      vec3 L = SUN_COL * sh * mix(ndl, .30 + .55 * ndl + .75 * back, grassy) + duskAmbient(n) * k.b;
      L += EMBER * k.a * uFlick + torchLight(vP, n, .20) + candleLight(vP, n, .18);
      vec3 c = alb * L;
      c = mix(c, duskAir(rd), duskAmount(d, rd.y));
      gl_FragColor = vec4(c, 1.0);
    }
  `;

  // ---------------------------------------------------------------- the crimson grass
  S.dkGrassVertexShader = `${COMMON}
    attribute vec3 position;     // blade root x, z in its cell, height along the blade in y
    attribute vec4 color;        // side, height, phase, rank
    attribute vec4 world0; attribute vec4 world1; attribute vec4 world2; attribute vec4 world3;
    uniform mat4 viewProjection; uniform mat4 uLightVP; uniform sampler2D uNoise; uniform sampler2D uField; uniform vec4 uRect; uniform vec4 uReach; uniform float uPixel;
    varying vec4 vL;
    ${AIR} ${SHADOW} ${TORCH} ${LIGHT} ${CANDLE} ${FIGURE_SHADOW}
    void main() {
      vec2 root = world0.xz * position.x + world2.xz * position.z + world3.xz;
      vec2 suv = (root - uRect.xy) * uRect.zw;
      vec4 f = texture2D(uField, suv);                              // ground, density, ember
      vec3 base = vec3(root.x, f.r, root.y);
      vec3 to = base - uCam; float d = length(to); to /= d;
      float t = position.y, rank = color.w, ph = color.z * 6.2832;
      // uReach: near ring that also shows the dense set (from, to), then the last blades (from, to).
      float dense = 1.0 - smoothstep(uReach.x, uReach.y, d + (color.z - .5) * 3.0);
      float keep = rank < .5 ? dense : 1.0;
      float late = smoothstep(uReach.z, uReach.w, d + (color.z - .5) * 8.0);
      keep *= 1.0 - late;
      float grown = smoothstep(color.y * .55, color.y * .55 + .30, f.g);
      float hgt = (.36 + .48 * color.y) * (.55 + .45 * f.g) * keep * grown;
      if (hgt < .03 || dot(to, vec3(viewProjection[0][3], viewProjection[1][3], viewProjection[2][3])) * d < -1.6) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vL = vec4(0.0); return; }
      float gust = gustAt(root, uNoise);
      vec2 dir = vec2(cos(ph), sin(ph));
      vec2 lean = dir * (.16 + .20 * color.y) + vec2(.86, .50) * (.10 + 1.05 * smoothstep(.30, .72, gust) + .07 * sin(uTime * 2.6 + ph * 3.0 + root.x));
      // Whoever wades through the meadow parts it.
      vec2 off = root - uCam.xz; float near = length(off);
      lean += off / max(near, .05) * 1.25 * smoothstep(.95, .15, near);
      float bend = min(length(lean), 1.35); lean = lean / max(length(lean), .001) * bend;
      float c1 = cos(bend * t * .9), s1 = sin(bend * t * .9);
      vec3 p = base + vec3(lean.x / max(bend, .001) * s1 * t, c1 * t, lean.y / max(bend, .001) * s1 * t) * hgt;
      // Never thinner than a pixel, or a field of hairs turns into sparks.
      vec3 side = normalize(vec3(-to.z, 0.0, to.x)) * .8 + vec3(dir.y, 0.0, -dir.x) * .35;
      float w = max((.0085 + .0060 * color.z) * (rank < .5 ? 1.0 : 1.35), d * uPixel * 1.15) * (1.0 - t * .86);
      p += side * color.x * w;
      vec4 s = uLightVP * vec4(base + vec3(0.0, .22 + .25 * t, 0.0), 1.0); s.z -= .0016;
      float sh = 0.0;
      for (int i = 0; i < 5; i++) { float a = float(i) * 2.4, r = sqrt((float(i) + .5) / 5.0) * .0011; sh += shadowTap(s.xyz, vec2(cos(a), sin(a) * 2.0) * r); }
      sh = sh * .2 * figureShadow(base + vec3(0.0, .15, 0.0));
      float back = max(dot(to, SUN), 0.0); back *= back;
      vec3 col = mix(vec3(.050, .008, .018), vec3(.36, .030, .034), smoothstep(0.0, .62, t));
      col = mix(col, vec3(.74, .125, .070), smoothstep(.50, 1.0, t) * (.25 + .75 * color.z * color.z));
      col *= .80 + .40 * fract(color.z * 7.3) + .55 * smoothstep(.36, .74, gust) * t;
      float ao = mix(.12, 1.0, t);
      vec3 L = SUN_COL * sh * (.40 + 1.05 * back) * ao + duskAmbient(vec3(0.0, .82, 0.0) + .4 * vec3(lean.x, 0.0, lean.y)) * ao * 1.05;
      L += EMBER * f.b * uFlick * ao + (torchLight(p, vec3(0.0, 1.0, 0.0), .75) + candleLight(p, vec3(0.0, 1.0, 0.0), .7)) * ao;
      vec3 rd = p - uCam; float dd = length(rd); rd /= dd;
      vL = vec4(mix(col * L, duskAir(rd), duskAmount(dd, rd.y)), 1.0);
      gl_Position = viewProjection * vec4(p, 1.0);
    }
  `;
  S.dkGrassFragmentShader = `
    precision highp float; varying vec4 vL;
    void main() { gl_FragColor = vec4(vL.rgb, 1.0); }
  `;

  // ---------------------------------------------------------------- ivy, flowers, dead twigs, rags
  S.dkLeafVertexShader = `${COMMON}
    attribute vec3 position; attribute vec3 normal; attribute vec2 uv; attribute vec4 color; attribute vec4 aux;
    uniform mat4 viewProjection; uniform mat4 uLightVP; uniform vec4 uLeaf; uniform sampler2D uNoise;
    varying vec2 vUV; varying vec3 vL; varying vec4 vF; varying float vFade;
    ${AIR} ${SHADOW} ${TORCH} ${LIGHT} ${CANDLE}
    void main() {
      float g = gustAt(position.xz, uNoise), ph = position.x * 1.3 + position.z * 1.1;
      float s0 = sin(uTime * 1.2 + ph) * .25 + g - .35;
      vec3 p = position + vec3(.8 * s0, -.1 * s0 * s0, .5 * s0) * aux.y;
      vec3 rd = p - uCam; float d = length(rd); rd /= d;
      vec3 n = normal;
      vec4 s = uLightVP * vec4(position, 1.0); s.z -= .0016; float sh = 0.0;
      for (int i = 0; i < 7; i++) { float a = float(i) * 2.4, r = sqrt((float(i) + .5) / 7.0) * .0013; sh += shadowTap(s.xyz, vec2(cos(a), sin(a) * 2.0) * r); }
      sh /= 7.0;
      float back = max(dot(rd, SUN), 0.0); back *= back;
      vec3 L = SUN_COL * sh * (max(dot(n, SUN), 0.0) * .62 + .18 + uLeaf.x * back) + duskAmbient(n) * aux.x;
      L += EMBER * aux.w * uFlick + AQUA * aux.z * (.5 + 1.1 * uGlow) + torchLight(p, n, .55) + candleLight(p, n, .5);
      vL = color.rgb * L * uLeaf.y;
      vF = vec4(duskAir(rd), duskAmount(d, rd.y)); vUV = uv;
      vFade = uLeaf.z > 0.0 ? clamp((d - uLeaf.z) / uLeaf.w, 0.0, 1.0) : 0.0;
      gl_Position = vFade >= 1.0 ? vec4(2.0, 2.0, 2.0, 1.0) : viewProjection * vec4(p, 1.0);
    }
  `;
  S.dkLeafFragmentShader = `
    precision highp float;
    varying vec2 vUV; varying vec3 vL; varying vec4 vF; varying float vFade;
    uniform sampler2D uMap; uniform vec2 uTexSize; uniform float uCut;
    void main() {
      vec4 t = texture2D(uMap, vUV);
      vec2 dx = dFdx(vUV * uTexSize), dy = dFdy(vUV * uTexSize);
      float lod = max(0.0, .5 * log2(max(dot(dx, dx), dot(dy, dy))));
      if (t.a * (1.0 + lod * .27) < uCut + vFade) discard;
      vec3 c = mix(t.rgb, texture2D(uMap, vUV, 1.5).rgb, .6) * vL;
      gl_FragColor = vec4(mix(c, vF.rgb, vF.a), 1.0);
    }
  `;

  // ---------------------------------------------------------------- sky, the sea of cloud and the ranges on its shore
  S.dkSkyVertexShader = `${COMMON}
    attribute vec3 position; uniform mat4 viewProjection; varying vec3 vD;
    void main() { vD = position; vec4 c = viewProjection * vec4(position * 300.0 + uCam, 1.0); gl_Position = c.xyww * vec4(1.0, 1.0, .99995, 1.0); }
  `;
  S.dkSkyFragmentShader = `${COMMON}
    varying vec3 vD; uniform sampler2D uNoise; uniform sampler2D uCloudA; uniform sampler2D uCloudB; uniform vec3 uCloudAt;
    ${AIR}
    float h21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
    ${CLOUD_LOOK}
    void main() {
      vec3 rd = normalize(vD);
      vec2 az = rd.xz / max(length(rd.xz), .0001);
      float toSun = dot(az, SUN2), a = .5 + .5 * toSun, side = az.x * SUN2.y - az.y * SUN2.x;
      float el = asin(clamp(rd.y, -1.0, 1.0)), up = max(rd.y, 0.0);
      vec3 low = mix(vec3(.086, .054, .170), vec3(.250, .070, .140), smoothstep(.10, .78, a));
      low = mix(low, vec3(.82, .240, .080), pow(a, 9.0));
      vec3 mid = mix(vec3(.034, .035, .142), vec3(.128, .050, .150), smoothstep(.30, 1.0, a));
      vec3 c = mix(low, mid, smoothstep(.02, .30, up));
      c = mix(c, vec3(.009, .010, .052), smoothstep(.16, .80, up));
      // A breath of teal high over the castle, where the sun never reaches.
      c += vec3(.000, .046, .058) * smoothstep(.20, .85, dot(az, normalize(MOON.xz))) * smoothstep(.08, .35, up) * smoothstep(1.0, .45, up);

      // One full turn, 0..1. Where it closes the other reading of the angle is used, or textures would smear there.
      float ang = atan(rd.x, rd.z) / 6.2831853, ang2 = fract(ang); if (fwidth(ang) > fwidth(ang2) + .0001) ang = ang2;
      vec2 su = vec2(ang * 327.0, el * 58.0), id = floor(su), f = fract(su) - .5; id.x = mod(id.x, 327.0);
      float hs = h21(id); vec2 so = (vec2(h21(id + 3.1), h21(id + 7.7)) - .5) * .6;
      float st = step(.70, hs) * smoothstep(.12, .0, length(f - so)) * (.30 + .70 * h21(id + 1.3)) * (.72 + .28 * sin(uTime * (1.1 + hs * 2.2) + hs * 40.0));
      c += vec3(.66, .80, 1.0) * st * smoothstep(.16, .52, rd.y) * (1.0 - .85 * pow(a, 3.0));

      vec3 ms = normalize(cross(MOON, vec3(0.0, 1.0, 0.0))), mv = cross(ms, MOON);
      vec2 mp = vec2(dot(rd, ms), dot(rd, mv)) / .112; float mr = length(mp), veil = 0.0;
      if (dot(rd, MOON) > 0.0) {
        float limb = sqrt(max(0.0, 1.0 - mr * mr)); vec2 ball = mp / (1.0 + .55 * limb) * 1.55;   // the map wraps round a globe
        vec2 q = ball * .115 + .41; float seas = texture2D(uNoise, q).r * .74 + texture2D(uNoise, q * 2.7 + .3).g * .26, dust = texture2D(uNoise, ball * .52 + .1).b;
        float sea2 = smoothstep(.44, .56, seas); vec2 dent = vec2(0.0); float ray = 0.0;
        if (mr < 1.02) for (int i = 0; i < 3; i++) {                // three sizes of craters, one to a cell
          float s = 2.6 * pow(2.1, float(i)); vec2 g = ball * s + float(i) * 17.3, id = floor(g), f = fract(g) - .5; float rim = .5 - max(abs(f.x), abs(f.y)), r = h21(id + 2.0), o = h21(id + 9.0); f -= (vec2(o, h21(id + 5.0)) - .5) * .45;
          float R = .07 + .20 * r * r * r, d = length(f) / R, on = step(.45, o) * (1.0 - .55 * (1.0 - sea2));
          dent += f / (R * max(d, .05)) * on * (smoothstep(1.35, 1.0, d) * smoothstep(.72, 1.0, d) * 1.0 - smoothstep(1.0, .75, d) * smoothstep(.35, .75, d)) * (.50 - .12 * float(i)) * smoothstep(0.0, .06, rim); ray += on * step(.86, r) * exp(-d * .9) * .16 * smoothstep(0.0, .24, rim);   // both die out before the cell ends
        }
        float relief = dot(dent, normalize(vec2(dot(SUN, ms), dot(SUN, mv) + .2)));
        vec3 mc = mix(vec3(.33, .305, .270), vec3(.80, .73, .58), sea2 * .85 + .15 * seas) * (.86 + .28 * dust) * (1.0 + relief * .34) + ray; mc *= .50 + .52 * limb;
        float disc = smoothstep(1.0, .985, mr); veil = disc;
        c = mix(c, mc * .86, disc);
        c += (vec3(.30, .34, .26) * .40 * exp(-max(mr - 1.0, 0.0) * 2.6) + vec3(.03, .17, .19) * .75 * exp(-max(mr - 1.0, 0.0) * .55)) * (1.0 - disc);
      }
      // The sun has almost set behind the heaps.
      float md = dot(rd, SUN);
      c += vec3(1.00, .250, .060) * .58 * exp(-(1.0 - md) * 40.0) + vec3(2.3, .86, .24) * smoothstep(.99885, .99930, md);

      // High torn streaks, burning from beneath.
      vec2 cu = rd.xz / (max(rd.y, 0.0) + .16);
      float hi = texture2D(uNoise, cu * vec2(.030, .052) + uTime * .0010).r * .60 + texture2D(uNoise, cu * vec2(.085, .160) - uTime * .0014).g * .40;
      hi = smoothstep(.52, .80, hi) * smoothstep(.10, .34, rd.y) * (1.0 - .72 * veil);
      vec3 hc = mix(vec3(.075, .085, .190), vec3(.86, .285, .175), smoothstep(.30, .98, a) * smoothstep(.85, .20, up));
      hc += vec3(.10, .24, .23) * exp(-mr * .55);
      c = mix(c, hc, hi * .62);

      // Heaps of cumulus out of duskClouds.js: two panoramas dissolving into each other.
      vec2 cp = vec2(ang + .5, (el - (${CLOUD_BAND[0].toFixed(4)})) / ${(CLOUD_BAND[1] - CLOUD_BAND[0]).toFixed(4)});
      if (cp.y > 0.0 && cp.y < 1.0) {
        vec4 k = mix(texture2D(uCloudA, vec2(cp.x + uCloudAt.x, cp.y)), texture2D(uCloudB, vec2(cp.x + uCloudAt.y, cp.y)), smoothstep(0.0, 1.0, uCloudAt.z));
        k.rgb /= max(k.a, .004); c = mix(c, cloudColour(k, a, el, exp(-mr * .35), low), k.a);
      }

      // Two ranges of mountains drowned in the haze.
      for (int i = 0; i < 2; i++) {
        float k = float(i), r = texture2D(uNoise, vec2(ang * (4.0 + 3.0 * k), .21 + .37 * k)).r;
        r = abs(r - .5) * 1.3 + .5 * texture2D(uNoise, vec2(ang * (15.0 + 8.0 * k), .63)).g + .11 * texture2D(uNoise, vec2(ang * 57.0, .3 + k * .3)).b;
        float top = (.155 - .075 * k) * r + .006 - .012 * k;
        float m = smoothstep(top + .0022, top - .0022, el);
        vec3 far = mix(low, vec3(.080, .062, .190) - k * vec3(.030, .024, .055), .62 + .16 * k);
        c = mix(c, mix(low, far, smoothstep(-.03, top + .02, el) * .75 + .25), m);
      }
      // Under the horizon there is no ground, only the tops of the clouds.
      float sea = smoothstep(.004, -.012, rd.y);
      if (sea > 0.0) {
        float t = (uCam.y - CLOUDS_Y) / max(-rd.y, .012); vec2 p = uCam.xz + rd.xz * t;
        vec2 w1 = p * .0046 + uTime * vec2(.0011, .0006), w2 = p * .0170 - uTime * vec2(.0016, -.0010), w3 = p * .062 + uTime * .002;
        float fine = exp(-t * .006);
        float n0 = texture2D(uNoise, w1).r * .55 + texture2D(uNoise, w2).g * .32 + texture2D(uNoise, w3).b * .13 * fine;
        vec2 e = SUN2 * .012;
        float n1 = texture2D(uNoise, w1 + e).r * .55 + texture2D(uNoise, w2 + e * 1.8).g * .32 + texture2D(uNoise, w3 + e * 2.5).b * .13 * fine;
        float litc = clamp(.42 + (n0 - n1) * 4.2, 0.0, 1.0), puff = smoothstep(.30, .72, n0);
        vec3 deep = vec3(.040, .036, .115), crest = mix(vec3(.170, .125, .290), vec3(.74, .27, .17), litc * (.40 + .60 * a));
        vec3 sc = mix(deep, crest, puff * (.35 + .65 * litc));
        sc = mix(sc, low * vec3(.92, .88, 1.0), 1.0 - exp(-t * .0033));
        c = mix(c, sc, sea);
      }
      vec3 hz = duskAir(rd);
      c = mix(c, mix(hz, low, .5), exp(-abs(rd.y + .004) * 26.0) * .62);
      gl_FragColor = vec4(c, 1.0);
    }
  `;

  // ---------------------------------------------------------------- the castle nobody reaches
  S.dkCastleVertexShader = `${COMMON}
    attribute vec3 position; attribute vec3 normal; attribute vec2 uv; attribute vec4 color; attribute vec4 aux; uniform mat4 viewProjection;
    varying vec3 vP; varying vec3 vD; varying vec3 vN; varying vec2 vUV; varying vec4 vA; varying float vWin;
    void main() {
      // It keeps half a step ahead of whoever walks towards it.
      vec3 p = position + vec3(uCam.x, 0.0, uCam.z) * .5; vP = position; vUV = uv; vN = normal; vA = aux; vWin = color.a; vD = p - uCam; gl_Position = viewProjection * vec4(p, 1.0);
    }
  `;
  S.dkCastleFragmentShader = `${COMMON}
    varying vec3 vP; varying vec3 vD; varying vec3 vN; varying vec2 vUV; varying vec4 vA; varying float vWin; uniform sampler2D uNoise; uniform vec2 uSpan; uniform float uPlinth; ${AIR} ${LIGHT}
    float h21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
    /** Pointed light, w wide and h tall, standing on the line y = 0. */
    float lancet(vec2 q, float w, float h, float e) { float k = q.y - (h - w * 1.7); vec2 a = vec2(abs(q.x) + w * .9, max(k, 0.0)); return smoothstep(e, -e, length(a) - w * 1.9) * smoothstep(-e, e, q.y); }
    void main() {
      vec3 rd = normalize(vD), n = normalize(vN); float ndv = max(-dot(n, rd), 0.0), roof = smoothstep(.2, .4, vA.z) * smoothstep(.8, .6, vA.z), rock = smoothstep(.75, .9, vA.z), px = length(vD) * .0011;
      vec3 nz = texture2D(uNoise, vec2(vP.x + vP.z * .7, vP.y) * .021).rgb; float fine = texture2D(uNoise, vec2(vP.x - vP.z, vP.y * .55) * .11).g;
      // Courses of stone, slates and the bedding of the rock, each only as strong as distance allows.
      vec2 br = vec2(vUV.x * 3.0 + step(.5, fract(vUV.y * 3.0)) * .5, vUV.y * 6.0); float block = h21(floor(br) + 3.0);
      vec3 stone = vec3(.300, .262, .300) * (.62 + .50 * nz.r + .22 * block + .24 * fine); stone *= 1.0 - .25 * smoothstep(.35, .75, nz.g);
      vec3 slate = vec3(.070, .082, .150) * (.70 + .7 * fine + .25 * sin(vP.y * 9.0) * smoothstep(.45, .2, px));
      if (rock > .5) {                                             // cracks and ledges bend the light, not only the colour
        vec3 w = abs(n); w = w * w; float e = .35, wx = w.x / (w.x + w.z + .001); vec3 q = vP; q.y += 2.2 * (nz.b - .5) * 4.0;
        #define CRAG(P) mix(texture2D(uNoise, (P).xy * vec2(.030, .013)).r * .62 + texture2D(uNoise, (P).xy * vec2(.083, .041) + .37).g * .38, texture2D(uNoise, (P).zy * vec2(.030, .013) + .5).r * .62 + texture2D(uNoise, (P).zy * vec2(.083, .041) + .11).g * .38, wx)
        float r0 = abs(CRAG(q) - .5), ry = abs(CRAG(q + vec3(0.0, e, 0.0)) - .5) - r0, rs = abs(CRAG(q + vec3(n.z, 0.0, -n.x) * e) - .5) - r0;
        n = normalize(n - vec3(n.z, 0.0, -n.x) * rs * 9.0 - vec3(0.0, 1.0, 0.0) * ry * 9.0);
        stone = vec3(.128, .104, .138) * (.30 + 1.2 * smoothstep(.0, .11, r0)) * (.72 + .56 * fine) * (.45 + .75 * vA.x);
        stone = mix(stone, vec3(.200, .040, .036), .70 * smoothstep(.45, .85, n.y) * smoothstep(.40, .62, nz.g + .12 * smoothstep(-22.0, 0.0, vP.y - uPlinth)));
      }
      vec3 alb = mix(stone, slate, roof);
      float ndl = max(dot(n, SUN), 0.0);
      vec3 c = alb * (duskAmbient(n) * vA.x * 1.5 + SUN_COL * ndl * vA.y * 1.25);
      float breath = .84 + .16 * sin(uTime * 1.7 + vP.x * .35) * sin(uTime * 1.1 + vP.z * .5 + vP.y * .2);
      c += alb * EMBER * vA.w * 2.4 * breath;
      // Moonlight comes round every edge from behind.
      c += vec3(.070, .190, .250) * pow(1.0 - ndv, 3.0) * max(dot(n, MOON) + .25, 0.0) * vA.x * mix(1.3, .30, rock);
      if (vWin > .02 && rock < .5) {
        vec2 id = floor(vUV), f = fract(vUV) - vec2(.5, .26); f *= vec2(1.9, 3.3); float q = h21(id + 17.0), e = clamp(px * 1.4, .02, .4);
        float on = step(1.0 - vWin * .62, q), w = lancet(f, .30, 1.42, e), frame = lancet(f + vec2(0.0, .16), .50, 1.80, e);
        c *= 1.0 - .45 * frame * (1.0 - w) * on;
        float live = step(.30, h21(id + 51.0)), fl = .80 + .20 * sin(uTime * (1.4 + q * 3.0) + q * 60.0);
        c = mix(c, live > .5 ? vec3(2.70, 1.02, .30) * fl * (.55 + .6 * h21(id + 5.0)) : vec3(.030, .040, .090), w * on);
      }
      if (vWin < .02 && roof < .5 && rock < .5 && n.z > .8 && abs(vP.x - uSpan.x) < 3.4 && vP.z > uSpan.y + 9.0 && vP.z < uSpan.y + 10.5) {
        // The great window over the gate: five lights under one arch.
        vec2 g = vec2(vP.x - uSpan.x, vP.y - uPlinth - 8.5); float e = clamp(px, .02, .3), arch = lancet(g, 2.5, 10.5, e), bars = smoothstep(.06, .06 + e, abs(fract(g.x + .5) - .5)) * smoothstep(.07, .07 + e, abs(mod(g.y, 2.6) - 1.3) - .02);
        c = mix(c, vec3(2.4, .80, .22) * (.55 + .45 * smoothstep(10.0, 0.0, g.y)) * breath * mix(.18, 1.0, bars), arch);
      }
      if (vWin < .02 && rock < .5 && n.z > .8 && abs(vP.x - uSpan.x + .25) < 1.95 && vP.z > uSpan.y + 16.4 && vP.z < uSpan.y + 16.8) {
        // The gate stands open, and what burns inside is seen through the raised grating.
        vec2 g = vec2(vP.x - uSpan.x + .25, vP.y - uPlinth + .6); float e = clamp(px, .02, .3), arch = lancet(g, 1.35, 5.6, e), bars = 1.0 - (1.0 - smoothstep(.07, .07 + e, abs(fract(g.x * 1.6) - .5) / 1.6) * smoothstep(.07, .07 + e, abs(fract(g.y * 1.4) - .5) / 1.4)) * smoothstep(3.0, 3.1, g.y);
        c = mix(c, vec3(2.6, .92, .26) * breath * smoothstep(6.5, -1.0, g.y) * mix(.12, 1.0, bars), arch);
      }
      vec3 air = duskAir(rd); float h = (vP.y - uPlinth + 60.0) / 127.0;
      float mist = texture2D(uNoise, vec2((vP.x + vP.z * .4) * .0050 + uTime * .0035, h * .30 - uTime * .0009)).r, drown = smoothstep(.46, .10, h + (mist - .5) * .42);
      c = mix(c, air * vec3(1.05, 1.02, 1.08) + vec3(.010, .015, .022), .20 + .66 * drown);
      gl_FragColor = vec4(c, smoothstep(.10, .38, h + (mist - .5) * .26));
    }
  `;

  // ---------------------------------------------------------------- the turquoise bowl
  S.dkWaterVertexShader = `${COMMON}
    attribute vec3 position; attribute vec2 uv; attribute vec4 color; uniform mat4 viewProjection; uniform mat4 uLightVP;
    varying vec3 vP; varying vec4 vC; varying vec3 vS;
    void main() { vP = position; vC = color; vS = (uLightVP * vec4(position, 1.0)).xyz; gl_Position = viewProjection * vec4(position, 1.0); }
  `;
  S.dkWaterFragmentShader = `${COMMON}
    varying vec3 vP; varying vec4 vC; varying vec3 vS;
    uniform samplerCube uCube; uniform sampler2D uNoise; uniform vec3 uCubePos; uniform vec3 uFall; uniform vec4 uWade;
    ${AIR} ${SHADOW} ${TORCH} ${LIGHT} ${CANDLE} ${FIGURE_SHADOW}
    float rings(vec2 q, float speed, float tight) { float r = length(q); return sin(r * tight - uTime * speed) / (1.0 + r * r * .30); }
    void main() {
      vec3 rd = vP - uCam; float d = length(rd); rd /= d;
      float calm = clamp(1.25 - d * .035, .25, 1.0);
      vec2 w = texture2D(uNoise, vP.xz * .17 + uTime * vec2(.010, .007)).rg + texture2D(uNoise, vP.xz * .41 - uTime * vec2(.013, -.009)).ba - 1.0;
      vec2 q = vP.xz - uFall.xz; float r = length(q), e = .05;
      float r0 = rings(q, 5.2, 9.5); vec2 dr = vec2(rings(q + vec2(e, 0.0), 5.2, 9.5) - r0, rings(q + vec2(0.0, e), 5.2, 9.5) - r0) / e;
      vec2 v = vP.xz - uWade.xz; float s0 = rings(v, 7.0, 8.0) * uWade.w;
      dr += vec2(rings(v + vec2(e, 0.0), 7.0, 8.0) * uWade.w - s0, rings(v + vec2(0.0, e), 7.0, 8.0) * uWade.w - s0) / e * 1.5;
      vec3 n = normalize(vec3(w.x * .055 - dr.x * .0135, 1.0, w.y * .055 - dr.y * .0135) * vec3(calm, 1.0, calm));
      vec3 rf = reflect(rd, n); rf.y = abs(rf.y) + .02;
      vec3 rel = vP - uCubePos; float bq = dot(rel, rf), tHit = -bq + sqrt(max(bq * bq - dot(rel, rel) + 230.0, 0.0));
      vec3 env = textureCube(uCube, rel + rf * tHit).rgb;
      float fr = .035 + .85 * pow(1.0 - max(dot(-rd, n), 0.0), 4.2);
      float depth = vC.g;
      float sh = shadowSoft(vec3(vS.xy + w * vec2(.0008, .0014), vS.z - .0014)) * figureShadow(vP);
      // Light of its own: it wells up where the water falls and dies towards the rim.
      float well = exp(-r * r * .050), breath = .90 + .10 * sin(uTime * .7 + r * .5);
      float lace = texture2D(uNoise, vP.xz * .32 + w * .16 + uTime * .012).b; lace = pow(1.0 - min(abs(lace - .5) * 5.0, 1.0), 2.2) * .85 + .25 * smoothstep(.40, .80, lace);
      vec3 body = mix(vec3(.006, .058, .066), vec3(.012, .285, .300), depth * (.35 + .65 * well));
      body += vec3(.024, .42, .50) * well * depth * breath * (.40 + .42 * lace) * (.75 + 1.00 * uGlow);
      body += vec3(.05, .34, .30) * lace * depth * (.10 + .32 * sh);
      body += vec3(.16, .055, .022) * sh * (1.0 - depth);
      vec3 c = mix(body, env * 1.05, clamp(fr * 1.15, 0.0, 1.0));
      vec3 hv = normalize(SUN - rd);
      c += SUN_COL * sh * pow(max(dot(normalize(n + vec3(w.x, 0.0, w.y) * .10), hv), 0.0), 260.0) * 1.3;
      c += vec3(.35, .85, .90) * smoothstep(.55, 1.0, r0 * exp(-r * .42)) * .30 * calm;
      c += candleLight(vP, n, .3) * vec3(.10, .12, .10) + torchLight(vP, n, .2) * .10;
      vec3 cv = normalize(uCandle.xyz - vP);
      c += vec3(1.0, .50, .18) * uCandle.w * .5 * pow(max(dot(n, normalize(cv - rd)), 0.0), 240.0);
      c = mix(c, duskAir(rd), duskAmount(d, rd.y));
      gl_FragColor = vec4(c, smoothstep(0.0, .20, depth) * mix(.90, 1.0, fr));
    }
  `;

  // ---------------------------------------------------------------- what runs from the stone hands
  S.dkStreamVertexShader = `${COMMON}
    attribute vec3 position; attribute vec3 normal; attribute vec2 uv; uniform mat4 viewProjection; varying vec3 vP; varying vec3 vN; varying vec2 vUV;
    void main() { vP = position; vN = normal; vUV = uv; gl_Position = viewProjection * vec4(position, 1.0); }
  `;
  S.dkStreamFragmentShader = `${COMMON}
    varying vec3 vP; varying vec3 vN; varying vec2 vUV; uniform sampler2D uNoise; ${AIR} ${LIGHT}
    void main() {
      vec3 rd = normalize(vP - uCam), n = normalize(vN); float flat_ = smoothstep(.75, .95, abs(n.y));
      vec2 q = vP.xz * .9 + uTime * vec2(.05, -.09);
      vec2 w = texture2D(uNoise, q).rg - .5;
      float run = texture2D(uNoise, vec2((vP.x + vP.z * .3) * 2.6, vP.y * .55 + uTime * .85)).r * .6 + texture2D(uNoise, vec2(vP.x * 7.0, vP.y * 1.1 + uTime * 1.5)).g * .4;
      float foam = smoothstep(.50, .78, run);
      vec3 fall = mix(vec3(.010, .150, .170), vec3(.30, .86, .88), foam);
      vec3 m = normalize(vec3(w.x * .5, 1.0, w.y * .5)), r = reflect(rd, m);
      vec3 still = vec3(.006, .150, .165) + duskAir(vec3(r.x, abs(r.y), r.z)) * (.10 + .8 * pow(1.0 - max(dot(-rd, m), 0.0), 4.0));
      vec3 c = mix(fall, still, flat_) * (.62 + .75 * uGlow);
      gl_FragColor = vec4(c, mix(.40 + .55 * foam, .96, flat_));
    }
  `;

  // ---------------------------------------------------------------- shadow casters
  const cast = `
    precision highp float;
    attribute vec3 position; attribute vec2 uv; 
    uniform mat4 uLightClip; varying vec2 vUV; varying float vZ;
    void main() {
      vUV = uv; vec3 p = position; 
      gl_Position = uLightClip * vec4(p, 1.0); vZ = gl_Position.z * .5 + .5;
    }
  `;
  S.dkCastVertexShader = cast;
  S.dkCastFragmentShader = `
    precision highp float;
    varying vec2 vUV; varying float vZ; uniform sampler2D uMap; uniform float uCut;
    void main() {
      if (uCut > 0.0 && texture2D(uMap, vUV).a < uCut) discard;
      vec3 e = fract(clamp(vZ, 0.0, .9999) * vec3(1.0, 255.0, 65025.0));
      e -= e.yzz * vec3(1.0/255.0, 1.0/255.0, 0.0);
      gl_FragColor = vec4(e, 1.0);
    }
  `;

  // ---------------------------------------------------------------- flames, halos, drifting ash, falling water, and birds
  S.dkGlowVertexShader = `${COMMON}
    attribute vec3 position; attribute vec3 normal; attribute vec2 uv; attribute vec4 color;
    uniform mat4 viewProjection; uniform mat4 view; uniform mat4 uLightVP; uniform mat4 uHand; uniform float uCandles; uniform float uGlow; uniform vec4 uPalm;
    varying vec2 vUV; varying vec4 vC; varying float vKind; varying float vPh;
    ${SHADOW}
    void main() {
      float size = normal.x, kind = normal.y, ph = normal.z, k = 1.0; vec3 p = position; vec2 q = uv * 2.0 - 1.0, asp = vec2(1.0);
      vec3 right = vec3(view[0][0], view[1][0], view[2][0]), up = vec3(view[0][1], view[1][1], view[2][1]);
      if (kind > 19.5) { p = uPalm.xyz + position; k = uPalm.w; size *= .35 + .65 * k; kind -= 20.0; }          // the fire the knight holds out
      else if (kind > 9.5) {                                       // flames carried on the candelabrum, color.a is the candle's number
        p = (uHand * vec4(p, 1.0)).xyz; k = smoothstep(color.a, color.a + 1.0, uCandles); kind -= 10.0;
      }
      if (kind < .5) { up = vec3(0.0, 1.0, 0.0); asp = vec2(.60, 1.15); p.xz += vec2(sin(uTime * 7.1 + ph * 40.0), cos(uTime * 5.7 + ph * 31.0)) * size * .08 * uv.y; k *= .92 + .08 * sin(uTime * 13.0 + ph * 60.0); }
      else if (kind < 1.5) k *= .90 + .07 * sin(uTime * 8.3 + ph * 50.0) + .05 * sin(uTime * 3.1 + ph * 17.0);
      else if (kind < 2.5) {                                  // ash and seeds riding the sunbeams
        vec3 box = vec3(24.0, 10.0, 24.0), b = uCam - box * .5;
        vec3 drift = vec3(uTime * .62 + sin(uTime * .6 + ph * 30.0) * .4, uTime * (.05 + ph * .13) + sin(uTime * .9 + ph * 70.0) * .2, uTime * .36 + cos(uTime * .5 + ph * 50.0) * .4);
        p = b + mod(position + drift - b, box);
        vec3 s = (uLightVP * vec4(p, 1.0)).xyz; float dc = length(p - uCam);
        k = (.05 + .95 * shadowTap(vec3(s.xy, s.z - .001), vec2(0.0))) * smoothstep(.5, 1.6, dc) * smoothstep(12.0, 7.0, dc) * (.55 + .45 * sin(uTime * 2.2 + ph * 80.0));
      } else if (kind < 3.5) {                                // sparks over the braziers
        float t = fract(uTime * (.22 + ph * .16) + ph * 7.0); p += vec3(sin(t * 9.0 + ph * 40.0) * .22, t * 2.3, cos(t * 7.0 + ph * 30.0) * .22) * (.4 + t); k = (1.0 - t) * smoothstep(0.0, .08, t);
      } else if (kind < 4.5) {                                // moon-water wisps, awake once the bowl has been fed
        float t = uTime * .33 + ph * 40.0; p += vec3(sin(t) * .8, .35 * sin(t * 1.3) + .8 * uGlow, cos(t * .9) * .8); k = uGlow * (.75 + .25 * sin(uTime * 1.7 + ph * 30.0));
      }
      vec3 rd = p - uCam; float d = length(rd); k *= exp(-d * .010);
      vUV = q; vC = vec4(color.rgb, k); vKind = kind; vPh = ph;
      p += (right * q.x * asp.x + up * q.y * asp.y) * size;
      gl_Position = k < .003 ? vec4(2.0, 2.0, 2.0, 1.0) : viewProjection * vec4(p, 1.0);
    }
  `;
  S.dkGlowFragmentShader = `
    precision highp float;
    varying vec2 vUV; varying vec4 vC; varying float vKind; varying float vPh; uniform float uTime;
    void main() {
      float r = length(vUV); vec3 c;
      if (vKind < .5) {
        float y = vUV.y * .5 + .5, wob = sin(uTime * 9.0 + y * 6.0 + vPh * 50.0) * .10 * y;
        float w = .58 * pow(max(1.0 - y, 0.0), .62) * smoothstep(0.0, .16, y) + .001, b = smoothstep(1.0, .15, abs(vUV.x + wob) / w);
        c = mix(vec3(1.0, .36, .08), vec3(1.35, 1.02, .58), b * smoothstep(1.0, .15, y)) * b * 1.6;
      } else {
        float g = max(0.0, 1.0 - r); g *= g;
        c = vC.rgb * (g * (vKind > 1.5 ? 1.4 : .62) + (vKind > 2.5 ? smoothstep(.24, .05, r) * 1.2 : 0.0));
      }
      gl_FragColor = vec4(c * vC.a, 1.0);
    }
  `;
  S.dkBirdVertexShader = `${COMMON}
    attribute vec3 position; attribute vec3 normal; attribute vec4 color; uniform mat4 viewProjection; varying vec4 vF; ${AIR}
    void main() {
      // position: wing point, normal: middle of the circle, color: phase, radius, height, speed
      float a = color.x * 6.2832 + uTime * (.10 + .09 * color.w), R = 9.0 + color.y * 26.0, beat = uTime * (5.0 + 3.0 * color.w) + color.x * 40.0;
      float glide = smoothstep(-.2, .5, sin(uTime * .55 + color.x * 30.0)), flap = sin(beat) * glide * .75 + .16;
      vec3 c = normal + vec3(cos(a) * R, color.z * 9.0 + sin(uTime * .4 + color.x * 20.0) * 1.2, sin(a) * R * .8);
      vec3 f = vec3(-sin(a), 0.0, cos(a) * .8), r = normalize(vec3(cos(a), .35, sin(a)));
      vec3 p = c + f * position.z + (r * abs(cos(flap)) + vec3(0.0, sin(flap), 0.0)) * position.x * vec3(1.0) ;
      if (position.x < 0.0) p = c + f * position.z + (-r * abs(cos(flap)) + vec3(0.0, sin(flap), 0.0)) * -position.x;
      vec3 rd = p - uCam; float d = length(rd); vF = vec4(duskAir(rd / d), duskAmount(d, rd.y / d)); gl_Position = viewProjection * vec4(p, 1.0);
    }
  `;
  S.dkBirdFragmentShader = `
    precision highp float; varying vec4 vF;
    void main() { gl_FragColor = vec4(mix(vec3(.018, .014, .030), vF.rgb, vF.a), 1.0); }
  `;
}

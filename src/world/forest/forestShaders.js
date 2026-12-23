// GLSL for «Шепчущий Бор». Everything shares one atmosphere: a static moon shadow map,
// analytic height fog that glows towards the moon, baked lantern light in vertex data,
// and one travelling gust that moves boughs, ferns, ribbons and mist together.
import { Effect } from '@babylonjs/core/Materials/effect.js';

const f3 = (v) => `vec3(${v.map((c) => c.toFixed(5)).join(',')})`;

export function registerForestShaders(moon) {
  if (Effect.ShadersStore.wbSolidVertexShader) return;
  const S = Effect.ShadersStore;

  const COMMON = `
    precision highp float;
    uniform vec3 uCam;
    uniform float uTime;
    const vec3 MOON = ${f3(moon)};
  `;
  const FOG = `
    vec3 mistColor(vec3 rd) {
      float m = max(dot(rd, MOON), 0.0);
      vec3 c = mix(vec3(.013,.040,.050), vec3(.026,.076,.094), smoothstep(-.25, .45, rd.y));
      float m2 = m * m, m4 = m2 * m2;
      c += vec3(.060,.128,.142) * m2 * m;
      c += vec3(.170,.265,.270) * m4 * m4 * m2;
      return c;
    }
    float mistAmount(vec3 wp, float d, float rdy) {
      const float K = .30;
      float hc = exp(-K * (uCam.y + 1.3));
      float t = K * rdy * d;
      float integ = abs(t) > .002 ? (1.0 - exp(-t)) / t : 1.0;
      float patchy = 1.0 + .34 * sin(wp.x * .071 + uTime * .05) * sin(wp.z * .063 - uTime * .037);
      float od = d * (.0088 + .036 * hc * integ * patchy);
      return 1.0 - exp(-od);
    }
  `;
  const WIND = `
    float gustAt(vec2 p) {
      float g = .5 + .5 * sin(dot(p, vec2(.068, .047)) - uTime * .62 + 1.6 * sin(p.y * .031 + uTime * .11));
      return g * g;
    }
    vec3 windOffset(vec3 p, float sway) {
      float g = gustAt(p.xz);
      float ph = p.x * .73 + p.z * .57;
      float slow = sin(uTime * 1.05 + ph) * .26 + g * .85;
      float quick = sin(uTime * 3.3 + ph * 3.1 + p.y * 1.9) * (.05 + .13 * g);
      return vec3(slow * .78 + quick, -(slow * slow) * .22 + quick * .5, slow * .5 - quick * .7) * sway;
    }
  `;
  const SHADOW_FETCH = `
    uniform sampler2D uShadow;
    float shadowDepth(vec2 uv) { return dot(texture2D(uShadow, uv), vec4(1.0, 1.0/255.0, 1.0/65025.0, 0.0)); }
    float shadowTap(vec3 sp, vec2 o) { return step(sp.z, shadowDepth(sp.xy + o)); }
  `;
  const TORCH = `
    uniform vec4 uTorch;
    vec3 torchLight(vec3 wp, vec3 n, float wrap) {
      if (uTorch.w < .001) return vec3(0.0);
      vec3 l = uTorch.xyz - wp;
      float d2 = dot(l, l);
      float a = clamp(1.0 - d2 / 74.0, 0.0, 1.0);
      a = a * a / (2.1 + d2 * .135);
      return vec3(1.0, .60, .29) * uTorch.w * a * (wrap + (1.0 - wrap) * max(dot(n, l) / sqrt(d2 + .0001), 0.0));
    }
  `;
  const LIGHT_CONST = `
    const vec3 MOON_COL = vec3(.88, 1.27, 1.55);
    const vec3 WARM_COL = vec3(2.70, 1.26, .43);
    const vec3 FOX_COL = vec3(.18, 1.18, .92);
    vec3 skyAmbient(float ny) { return mix(vec3(.068,.097,.097), vec3(.225,.350,.385), ny * .5 + .5); }
  `;

  // ---------------------------------------------------------------- solids
  S.wbSolidVertexShader = `${COMMON}
    attribute vec3 position; attribute vec3 normal; attribute vec2 uv; attribute vec4 color; attribute vec4 aux;
    uniform mat4 viewProjection; uniform mat4 uLightVP;
    varying vec3 vP; varying vec3 vN; varying vec2 vUV; varying vec4 vC; varying vec4 vA; varying vec3 vS;
    ${WIND}
    void main() {
      vec3 p = position;
      if (aux.y > .003) p += windOffset(p, aux.y);
      vP = p; vN = normal; vUV = uv; vC = color; vA = aux;
      vec4 s = uLightVP * vec4(p + normal * .07, 1.0);
      vS = s.xyz;
      gl_Position = viewProjection * vec4(p, 1.0);
    }
  `;
  S.wbSolidFragmentShader = `${COMMON}
    varying vec3 vP; varying vec3 vN; varying vec2 vUV; varying vec4 vC; varying vec4 vA; varying vec3 vS;
    uniform sampler2D uMap; uniform sampler2D uMoss;
    uniform vec4 uSurf;      // uv scale, gain, bump, gloss
    uniform float uFlick; uniform float uHush;
    ${FOG} ${SHADOW_FETCH} ${TORCH} ${LIGHT_CONST}
    float moonShadow(vec3 sp) {
      if (sp.x < 0.0 || sp.y < 0.0 || sp.x > 1.0 || sp.y > 1.0) return .35;
      float a = 6.2831 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
      vec2 r = vec2(cos(a), sin(a)) * .00062, q = vec2(-r.y, r.x);
      sp.z -= .0012;
      return .25 * (shadowTap(sp, r) + shadowTap(sp, -r) + shadowTap(sp, q * .55) + shadowTap(sp, -q * .55));
    }
    void main() {
      vec3 rd = vP - uCam; float d = length(rd); rd /= d;
      vec3 n = normalize(vN);
      vec3 t = texture2D(uMap, vUV * uSurf.x).rgb;
      float mossMask = clamp(vC.a * 1.9 - .55 + n.y * .72 + (dot(t, vec3(.33)) - .3) * -.9, 0.0, 1.0) * step(.004, vC.a);
      float h = dot(t, vec3(.35, .4, .25));
      vec3 alb = t * vC.rgb * uSurf.y;
      if (mossMask > .01) {
        vec3 side = texture2D(uMoss, vec2(vN.x * vN.z > 0.0 ? vP.x - vP.z : vP.x + vP.z, vP.y * 1.25) * .36).rgb;
        vec3 mo = mix(side, texture2D(uMoss, vP.xz * .43).rgb, smoothstep(.45, .80, abs(vN.y)));
        alb = mix(alb, mo * vec3(1.75, 2.45, 1.45), mossMask);
        h = mix(h, dot(mo, vec3(.6)), mossMask);
      }
      // Height-from-albedo relief; fades before it can shimmer.
      float bump = uSurf.z * clamp(1.4 - d * .055, 0.0, 1.0);
      if (bump > .001) {
        vec3 dx = dFdx(vP), dy = dFdy(vP);
        vec3 r1 = cross(dy, n), r2 = cross(n, dx);
        float det = dot(dx, r1);
        vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
        n = normalize(abs(det) * n - g * bump);
      }
      float ndl = dot(n, MOON);
      float sh = ndl > -.15 ? moonShadow(vS) : 0.0;
      float ndv = max(-dot(n, rd), 0.0);
      vec3 L = MOON_COL * max(ndl, 0.0) * sh;
      L += skyAmbient(n.y) * vA.x;
      // Silver edge where the moonlit mist wraps a silhouette.
      float rim = pow(1.0 - ndv, 3.0) * max(dot(rd, MOON), 0.0);
      L += vec3(.26, .43, .48) * rim * (.25 + .75 * sh) * vA.x;
      L += WARM_COL * vA.w * uFlick;
      L += FOX_COL * vA.z * (.55 + .9 * uHush);
      L += torchLight(vP, n, .12) * (.5 + .5 * vA.x);
      vec3 c = alb * L;
      vec3 hv = normalize(MOON - rd);
      c += vec3(.72, .92, 1.0) * uSurf.w * pow(max(dot(n, hv), 0.0), 42.0) * sh * (1.0 - mossMask);
      c = mix(c, mistColor(rd), mistAmount(vP, d, rd.y));
      gl_FragColor = vec4(c, 1.0);
    }
  `;

  // ---------------------------------------------------------------- forest floor
  S.wbGroundVertexShader = `${COMMON}
    attribute vec3 position; attribute vec3 normal;
    uniform mat4 viewProjection; uniform mat4 uLightVP;
    varying vec3 vP; varying vec3 vN; varying vec3 vS;
    void main() {
      vP = position; vN = normal;
      vS = (uLightVP * vec4(position + normal * .05, 1.0)).xyz;
      gl_Position = viewProjection * vec4(position, 1.0);
    }
  `;
  S.wbGroundFragmentShader = `${COMMON}
    varying vec3 vP; varying vec3 vN; varying vec3 vS;
    uniform sampler2D uLitter; uniform sampler2D uTrail; uniform sampler2D uMoss; uniform sampler2D uSplat; uniform sampler2D uFox;
    uniform vec4 uSplatRect; uniform float uFlick; uniform float uHush;
    ${FOG} ${SHADOW_FETCH} ${TORCH} ${LIGHT_CONST}
    float moonShadow(vec3 sp) {
      if (sp.x < 0.0 || sp.y < 0.0 || sp.x > 1.0 || sp.y > 1.0) return .35;
      float a = 6.2831 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
      vec2 r = vec2(cos(a), sin(a)) * .00080, q = vec2(-r.y, r.x);
      sp.z -= .0009;
      return .2 * (shadowTap(sp, r) + shadowTap(sp, -r) + shadowTap(sp, q) + shadowTap(sp, -q) + shadowTap(sp, vec2(0.0)));
    }
    void main() {
      vec3 rd = vP - uCam; float d = length(rd); rd /= d;
      vec3 n = normalize(vN);
      vec2 p = vP.xz;
      vec4 sp = texture2D(uSplat, (p - uSplatRect.xy) * uSplatRect.zw);   // trail, moss, ao, lantern light
      vec4 fx = texture2D(uFox, (p - uSplatRect.xy) * uSplatRect.zw);     // foxfire, wet, variation
      mat2 R = mat2(.819, .574, -.574, .819);
      // Fine litter turns into salt-and-pepper under a hard moon: soften it with distance.
      float soft = clamp(d * .16 - .35, 0.0, 2.2);
      vec3 l1 = texture2D(uLitter, p * .335, soft).rgb;
      vec3 l2 = texture2D(uLitter, R * p * .147 + .37, soft * .5).rgb;
      vec3 lit = mix(l1, l2, smoothstep(.35, .65, fx.b)) * mix(vec3(1.0), vec3(.70, .82, .86), fx.b);
      vec3 tr = texture2D(uTrail, p * .285, soft * .35).rgb;
      vec3 mo = texture2D(uMoss, R * p * .39, soft * .5).rgb * vec3(1.65, 2.35, 1.40);
      lit = mix(vec3(dot(lit, vec3(.333))) * vec3(1.10, .98, .82), lit, .85); lit = mix(vec3(.17, .150, .125), lit, .80);
      float hL = dot(lit, vec3(.4)), hT = dot(tr, vec3(.4)), hM = dot(mo, vec3(.42));
      float kM = smoothstep(.42, .60, sp.g + (hM - hL) * .75);
      float kT = smoothstep(.36, .62, sp.r + (hT - hL) * 1.1);
      vec3 alb = mix(lit * 1.18, mo, kM);
      float h = mix(hL, hM, kM);
      alb = mix(alb, tr * 1.32, kT); h = mix(h, hT * 1.25, kT);
      float wet = fx.g;
      alb *= 1.0 - .48 * wet;
      float slope = 1.0 - n.y;
      alb = mix(alb, alb * vec3(.80, .74, .72), smoothstep(.12, .4, slope));

      float bump = .050 * clamp(1.2 - d * .075, 0.0, 1.0);
      if (bump > .001) {
        vec3 dx = dFdx(vP), dy = dFdy(vP);
        vec3 r1 = cross(dy, n), r2 = cross(n, dx);
        float det = dot(dx, r1);
        vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
        n = normalize(abs(det) * n - g * bump);
      }
      float sh = moonShadow(vS);
      vec3 L = MOON_COL * max(dot(n, MOON), 0.0) * 1.30 * sh;
      L += skyAmbient(n.y) * sp.b;
      L += WARM_COL * sp.a * 1.25 * uFlick;
      L += FOX_COL * fx.r * (.55 + .9 * uHush);
      L += torchLight(vP, n, .18) * (.4 + .6 * sp.b);
      vec3 c = alb * L;
      vec3 hv = normalize(MOON - rd);
      // Wet sheen follows the terrain, not the per-texel relief, or it breaks into glitter.
      float spec = pow(max(dot(normalize(mix(normalize(vN), n, .22)), hv), 0.0), 26.0);
      c += vec3(.55, .74, .82) * spec * sh * wet * (.10 + .55 * h);
      c = mix(c, mistColor(rd), mistAmount(vP, d, rd.y));
      gl_FragColor = vec4(c, 1.0);
    }
  `;

  // ---------------------------------------------------------------- foliage, ferns, lichen, cloth, glass
  S.wbLeafVertexShader = `${COMMON}
    attribute vec3 position; attribute vec3 normal; attribute vec2 uv; attribute vec4 color; attribute vec4 aux;
    uniform mat4 viewProjection; uniform mat4 uLightVP;
    uniform vec4 uLeaf;     // translucency, gain, fade start, fade range
    uniform float uFlick; uniform float uHush;
    varying vec2 vUV; varying vec3 vL; varying vec4 vF; varying float vFade;
    ${WIND} ${FOG} ${SHADOW_FETCH} ${TORCH} ${LIGHT_CONST}
    void main() {
      vec3 p = position + windOffset(position, aux.y);
      vec3 rd = p - uCam; float d = length(rd); rd /= d;
      vec3 n = normal;
      vec4 s = uLightVP * vec4(p, 1.0);
      s.z -= .0022;
      float sh = s.x < 0.0 || s.y < 0.0 || s.x > 1.0 || s.y > 1.0 ? .4
        : .25 * (shadowTap(s.xyz, vec2(.0012, .0004)) + shadowTap(s.xyz, vec2(-.0004, .0012)) + shadowTap(s.xyz, vec2(-.0012, -.0004)) + shadowTap(s.xyz, vec2(.0004, -.0012)));
      float ndl = dot(n, MOON);
      float back = max(dot(rd, MOON), 0.0); back *= back; back *= back;
      vec3 L = MOON_COL * (max(ndl, 0.0) * .72 + .15) * sh;
      L += MOON_COL * vec3(.66, 1.02, .74) * uLeaf.x * back * (.18 + .82 * sh) * mix(.35, 1.0, aux.x);
      L += skyAmbient(n.y) * aux.x;
      L += WARM_COL * aux.w * uFlick;
      L += FOX_COL * aux.z * (.55 + .9 * uHush);
      L += torchLight(p, n, .55) * mix(.55, 1.0, aux.x);
      vL = color.rgb * L * uLeaf.y;
      vF = vec4(mistColor(rd), mistAmount(p, d, rd.y));
      vUV = uv;
      vFade = uLeaf.z > 0.0 ? clamp((d - uLeaf.z) / uLeaf.w, 0.0, 1.0) : 0.0;
      gl_Position = viewProjection * vec4(p, 1.0);
      if (vFade >= 1.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    }
  `;
  S.wbLeafFragmentShader = `
    precision highp float;
    varying vec2 vUV; varying vec3 vL; varying vec4 vF; varying float vFade;
    uniform sampler2D uMap; uniform float uTexSize; uniform float uCut;
    void main() {
      vec4 t = texture2D(uMap, vUV);
      // Keep alpha coverage as mips shrink: distant needles stay a crown, not a wire.
      vec2 dx = dFdx(vUV * uTexSize), dy = dFdy(vUV * uTexSize);
      float lod = max(0.0, .5 * log2(max(dot(dx, dx), dot(dy, dy))));
      float a = t.a * (1.0 + lod * .27);
      if (a < uCut + vFade) discard;
      gl_FragColor = vec4(mix(t.rgb * vL, vF.rgb, vF.a), 1.0);
    }
  `;

  // ---------------------------------------------------------------- shadow casters
  S.wbCastVertexShader = `
    precision highp float;
    attribute vec3 position; attribute vec2 uv; uniform mat4 uLightClip; varying vec2 vUV; varying float vZ;
    void main() { vUV = uv; gl_Position = uLightClip * vec4(position, 1.0); vZ = gl_Position.z * .5 + .5; }
  `;
  S.wbCastFragmentShader = `
    precision highp float;
    varying vec2 vUV; varying float vZ; uniform sampler2D uMap; uniform float uCut;
    void main() {
      if (uCut > 0.0 && texture2D(uMap, vUV).a < uCut) discard;
      vec3 e = fract(clamp(vZ, 0.0, .9999) * vec3(1.0, 255.0, 65025.0));
      e -= e.yzz * vec3(1.0/255.0, 1.0/255.0, 0.0);
      gl_FragColor = vec4(e, 1.0);
    }
  `;

  // ---------------------------------------------------------------- sky
  S.wbSkyVertexShader = `${COMMON}
    attribute vec3 position; uniform mat4 viewProjection; varying vec3 vD;
    void main() {
      vD = position;
      vec4 c = viewProjection * vec4(position * 300.0 + uCam, 1.0);
      gl_Position = c.xyww * vec4(1.0, 1.0, .99995, 1.0);
    }
  `;
  S.wbSkyFragmentShader = `${COMMON}
    varying vec3 vD; uniform sampler2D uNoise;
    ${FOG}
    float h21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
    void main() {
      vec3 rd = normalize(vD);
      float up = max(rd.y, 0.0);
      vec3 zenith = vec3(.012, .030, .066), mid = vec3(.030, .092, .118);
      vec3 c = mix(mid, zenith, pow(up, .48));
      float md = dot(rd, MOON);
      vec3 side = normalize(cross(MOON, vec3(0.0, 1.0, 0.0))), vert = cross(side, MOON);
      vec2 mp = vec2(dot(rd, side), dot(rd, vert)) / .066;
      float mr = length(mp);
      // Stars, thinned out around the moon.
      vec2 su = vec2(atan(rd.x, rd.z) * 46.0, rd.y * 74.0);
      vec2 id = floor(su); vec2 f = fract(su) - .5;
      float hs = h21(id);
      vec2 so = (vec2(h21(id + 3.1), h21(id + 7.7)) - .5) * .6;
      float st = step(.80, hs) * smoothstep(.13, .0, length(f - so)) * (.35 + .65 * h21(id + 1.3));
      st *= .72 + .28 * sin(uTime * (1.2 + hs * 2.4) + hs * 40.0);
      c += vec3(.72, .88, 1.0) * st * smoothstep(.04, .30, rd.y) * smoothstep(1.4, 4.6, mr);
      // Moon: cratered silver disc, limb falloff, tight corona and wide teal halo.
      if (md > 0.0) {
        float disc = smoothstep(1.0, .965, mr);
        vec2 q = mp * .23 + .41;
        float maria = texture2D(uNoise, q).r * .6 + texture2D(uNoise, q * 2.7 + .3).g * .4;
        float limb = sqrt(max(0.0, 1.0 - mr * mr));
        vec3 mc = mix(vec3(.60, .72, .78), vec3(.94, 1.06, 1.08), smoothstep(.30, .72, maria)) * (.62 + .38 * limb);
        c = mix(c, mc * .92, disc);
        c += vec3(.44, .66, .70) * .42 * exp(-max(mr - 1.0, 0.0) * 1.35) * (1.0 - disc);
        c += vec3(.10, .30, .31) * .62 * exp(-max(mr - 1.0, 0.0) * .34) * (1.0 - disc);
      }
      // Slow torn clouds, edge-lit by the moon.
      vec2 cu = rd.xz / (rd.y + .22);
      float cl = texture2D(uNoise, cu * .058 + uTime * .0011).r * .62 + texture2D(uNoise, cu * .15 - uTime * .0017).g * .38;
      cl = smoothstep(.50, .78, cl) * smoothstep(.02, .24, rd.y);
      vec3 cc = vec3(.018, .040, .052) + vec3(.30, .44, .47) * pow(max(md, 0.0), 9.0);
      c = mix(c, cc, cl * .74 * (1.0 - .45 * smoothstep(1.2, .5, mr)));
      // Horizon dissolves into exactly the same mist as the trees.
      vec3 hz = mistColor(rd);
      c = mix(c, hz, exp(-max(rd.y + .015, 0.0) * 6.5));
      gl_FragColor = vec4(c, 1.0);
    }
  `;

  // ---------------------------------------------------------------- water
  S.wbWaterVertexShader = `${COMMON}
    attribute vec3 position; attribute vec2 uv; attribute vec4 color; uniform mat4 viewProjection; uniform mat4 uLightVP;
    varying vec3 vP; varying vec2 vUV; varying vec4 vC; varying vec3 vS;
    void main() { vP = position; vUV = uv; vC = color; vS = (uLightVP * vec4(position, 1.0)).xyz; gl_Position = viewProjection * vec4(position, 1.0); }
  `;
  S.wbWaterFragmentShader = `${COMMON}
    varying vec3 vP; varying vec2 vUV; varying vec4 vC; varying vec3 vS;
    uniform samplerCube uCube; uniform sampler2D uNoise; uniform vec3 uCubePos; uniform float uFlick; uniform float uHush;
    ${FOG} ${SHADOW_FETCH} ${TORCH} ${LIGHT_CONST}
    void main() {
      vec3 rd = vP - uCam; float d = length(rd); rd /= d;
      float flow = vC.r;                       // 0 still pool .. 1 brook
      vec2 a = vUV * mix(.55, .9, flow) + vec2(uTime * .012, -uTime * mix(.008, .42, flow));
      vec2 b = vUV * mix(1.25, 2.1, flow) - vec2(uTime * .016, uTime * mix(-.010, .55, flow));
      vec2 w = (texture2D(uNoise, a).rg + texture2D(uNoise, b).ba - 1.0);
      // One slow drop falls into the spring and sends a ring outwards.
      vec2 q = vP.xz - uCubePos.xz - vec2(.9, .5);
      float rr = length(q), tt = mod(uTime, 6.5);
      float ring = sin((rr - tt * .85) * 13.0) * exp(-abs(rr - tt * .85) * 3.4) * exp(-tt * .55) * (1.0 - flow);
      vec3 n = normalize(vec3(w.x * mix(.085, .34, flow), 1.0, w.y * mix(.085, .34, flow)) + vec3(q.x, 0.0, q.y) / (rr + .05) * ring * .16);
      vec3 r = reflect(rd, n); r.y = abs(r.y) + .02;
      vec3 rel = vP - uCubePos; float bq = dot(rel, r);
      float tHit = -bq + sqrt(max(bq * bq - dot(rel, rel) + 210.0, 0.0));
      vec3 env = textureCube(uCube, rel + r * tHit).rgb;
      env += mistColor(r) * vec3(1.1, 1.0, .95) * flow * 1.5;      // the brook lies in shade: it lives off the sky
      float fr = mix(.05, .16, flow) + mix(.95, .84, flow) * pow(1.0 - max(dot(-rd, n), 0.0), mix(4.2, 2.8, flow));
      float depth = vC.g;
      vec3 body = mix(vec3(.012, .030, .030), vec3(.004, .022, .028), depth);
      float sh = shadowTap(vec3(vS.xy, vS.z - .002), vec2(0.0));
      body += vec3(.020, .070, .072) * depth * (.35 + .65 * sh);
      body += FOX_COL * .035 * depth * (.4 + uHush) * (.6 + .4 * sin(uTime * .7));
      vec3 c = mix(body, env * 1.08, clamp(fr * 1.25, 0.0, 1.0));
      vec3 hv = normalize(MOON - rd);
      c += vec3(.86, .98, 1.0) * pow(max(dot(n, hv), 0.0), mix(420.0, 120.0, flow)) * sh * 1.5;
      c += WARM_COL * vC.b * uFlick * (.05 + .30 * fr);
      c += torchLight(vP, n, .2) * .10;
      float foam = flow * smoothstep(.60, .86, texture2D(uNoise, a * vec2(3.4, 1.1)).b) * smoothstep(.02, .30, depth);
      c += vec3(.20, .29, .32) * foam * (.12 + .60 * sh);
      c = mix(c, mistColor(rd), mistAmount(vP, d, rd.y));
      float edge = smoothstep(0.0, .22, depth);
      gl_FragColor = vec4(c, edge * mix(mix(.80, .90, flow), 1.0, fr));
    }
  `;

  // ---------------------------------------------------------------- moon shafts: every streak is a real gap in the canopy
  S.wbShaftVertexShader = `${COMMON}
    attribute vec3 position; attribute vec3 normal; attribute vec2 uv; uniform mat4 viewProjection; uniform mat4 uLightVP;
    varying vec2 vUV; varying vec3 vS; varying float vK; varying vec3 vP;
    void main() {
      float len = normal.y;
      vec3 base = position + MOON * (uv.y * len - 1.2);
      vec3 toC = normalize(uCam - (position + MOON * len * .4));
      vec3 side = cross(MOON, toC); float sl = length(side); side /= max(sl, .001);
      vec3 p = base + side * (uv.x - .5) * normal.x;
      vec3 rd = p - uCam; float d = length(rd);
      float look = max(dot(rd / d, MOON), 0.0);
      vK = (.16 + .84 * look * look) * smoothstep(1.2, 6.5, d) * exp(-d * .021) * smoothstep(.08, .45, sl);
      vK *= .72 + .28 * sin(uTime * .23 + normal.z * 6.28);
      vUV = uv; vP = p; vS = (uLightVP * vec4(p, 1.0)).xyz;
      gl_Position = viewProjection * vec4(p, 1.0);
    }
  `;
  S.wbShaftFragmentShader = `${COMMON}
    varying vec2 vUV; varying vec3 vS; varying float vK; varying vec3 vP; uniform sampler2D uNoise;
    ${SHADOW_FETCH}
    void main() {
      float e = vUV.x * (1.0 - vUV.x) * 4.0; e *= e;
      float v = smoothstep(0.0, .16, vUV.y) * smoothstep(1.0, .35, vUV.y);
      vec3 s = vec3(vS.xy, vS.z - .0015);
      float lit = .25 * (shadowTap(s, vec2(.0026, .0007)) + shadowTap(s, vec2(-.0026, -.0007)) + shadowTap(s, vec2(-.0009, .0024)) + shadowTap(s, vec2(.0009, -.0024)));
      float dust = texture2D(uNoise, vP.xy * .06 + vec2(uTime * .009, -uTime * .006)).r;
      float k = e * v * lit * vK * (.35 + 1.1 * dust);
      gl_FragColor = vec4(vec3(.30, .47, .50) * k * .62, 1.0);
    }
  `;

  // ---------------------------------------------------------------- ground mist: pools exactly where the terrain is low
  S.wbMistVertexShader = `${COMMON}
    attribute vec3 position; attribute vec4 color; uniform mat4 viewProjection; varying vec3 vP; varying float vA;
    void main() { vP = position; vP.y += .10 * sin(uTime * .21 + position.x * .17 + position.z * .13); vA = color.a; gl_Position = viewProjection * vec4(vP, 1.0); }
  `;
  S.wbMistFragmentShader = `${COMMON}
    varying vec3 vP; varying float vA; uniform sampler2D uNoise;
    ${FOG} ${TORCH}
    void main() {
      vec3 rd = vP - uCam; float d = length(rd); rd /= d;
      vec2 p = vP.xz;
      float n = texture2D(uNoise, p * .021 + vec2(uTime * .0052, uTime * .0031) + vP.y * .13).r * .65
              + texture2D(uNoise, p * .063 - vec2(uTime * .0074, -uTime * .0048)).g * .35;
      float a = vA * smoothstep(.36, .74, n) * smoothstep(.6, 5.0, d);
      a *= mix(1.0, .42, smoothstep(.10, .55, abs(rd.y)));
      vec3 c = mistColor(vec3(rd.x, .05, rd.z)) * 1.28 + vec3(.010, .022, .025);
      c += torchLight(vP, vec3(0.0, 1.0, 0.0), 1.0) * .10;
      gl_FragColor = vec4(c, a * .62 * (1.0 - mistAmount(vP, d, rd.y) * .6));
    }
  `;

  // ---------------------------------------------------------------- flames, fireflies, wisps, foxfire halos, eyes, drifting needles
  S.wbGlowVertexShader = `${COMMON}
    attribute vec3 position; attribute vec3 normal; attribute vec2 uv; attribute vec4 color;
    uniform mat4 viewProjection; uniform mat4 view; uniform mat4 uLightVP; uniform float uHush; uniform float uLampOn;
    varying vec2 vUV; varying vec4 vC; varying float vKind; varying float vPh;
    ${WIND} ${SHADOW_FETCH}
    void main() {
      float size = normal.x, kind = normal.y, ph = normal.z;
      vec3 p = position; float k = 1.0; vec2 q = uv * 2.0 - 1.0; vec2 asp = vec2(1.0);
      vec3 right = vec3(view[0][0], view[1][0], view[2][0]), up = vec3(view[0][1], view[1][1], view[2][1]);
      if (kind < .5) {                                    // flame tongue
        up = vec3(0.0, 1.0, 0.0); asp = vec2(.62, 1.15);
        p.xz += vec2(sin(uTime * 7.1 + ph * 40.0), cos(uTime * 5.7 + ph * 31.0)) * size * .05 * (uv.y);
        k = .92 + .08 * sin(uTime * 13.0 + ph * 60.0);
      } else if (kind < 1.5) {                            // soft halo
        k = .90 + .07 * sin(uTime * 8.3 + ph * 50.0) + .05 * sin(uTime * 3.1 + ph * 17.0);
      } else if (kind < 2.5) {                            // firefly
        float t = uTime * (.24 + ph * .22) + ph * 60.0;
        p += vec3(sin(t) + .5 * sin(t * 2.3 + 1.7), .45 * sin(t * 1.7 + ph * 9.0), cos(t * .83) + .5 * sin(t * 1.9)) * color.a * 1.3;
        float bl = sin(uTime * (.9 + ph * .8) + ph * 90.0);
        k = smoothstep(.05, .85, bl) * (.55 + .75 * uHush);
      } else if (kind < 3.5) {                            // will-o'-wisp: wakes only when the torch is out
        float t = uTime * .38 + ph * 40.0;
        p += vec3(sin(t) * .55 + sin(t * 2.1) * .2, .22 * sin(t * 1.4), cos(t * .9) * .55);
        float dc = length(p.xz - uCam.xz);
        k = smoothstep(.15, 1.0, uHush) * smoothstep(2.2, 5.5, dc) * (.8 + .2 * sin(uTime * 2.0 + ph * 30.0));
      } else if (kind < 4.5) {                            // foxfire breath
        k = (.42 + 1.0 * uHush) * (.80 + .20 * sin(uTime * .8 + ph * 20.0));
      } else if (kind < 5.5) {                            // watching eyes
        float dc = length(p - uCam);
        float blink = step(.045, fract(uTime * (.13 + ph * .07) + ph));
        float here = step(.42, fract(ph * 7.0 + floor(uTime * .055 + ph) * .381));
        k = smoothstep(7.5, 11.0, dc) * smoothstep(46.0, 30.0, dc) * blink * here * (1.0 - .55 * uLampOn * smoothstep(18.0, 9.0, dc));
        asp = vec2(1.0, .5);
      } else {                                            // needles & dust, sparkling only inside real moonlight
        vec3 box = vec3(22.0, 9.0, 22.0);
        vec3 drift = vec3(uTime * .28 + sin(uTime * .5 + ph * 30.0) * .3, -uTime * (.10 + ph * .22), uTime * .17 + cos(uTime * .4 + ph * 50.0) * .3);
        vec3 b = uCam - box * .5; p = b + mod(position + drift - b, box);
        vec3 s = (uLightVP * vec4(p, 1.0)).xyz;
        float lit = shadowTap(vec3(s.xy, s.z - .002), vec2(0.0));
        float dc = length(p - uCam);
        k = (.10 + .90 * lit) * smoothstep(.5, 1.6, dc) * smoothstep(11.0, 7.0, dc) * (.55 + .45 * sin(uTime * 2.2 + ph * 80.0));
      }
      vec3 rd = p - uCam; float d = length(rd);
      k *= kind > .5 && kind < 1.5 ? exp(-d * .012) : exp(-d * .020);
      vUV = q; vC = vec4(color.rgb, k); vKind = kind; vPh = ph;
      p += (right * q.x * asp.x + up * q.y * asp.y) * size;
      gl_Position = k < .003 ? vec4(2.0, 2.0, 2.0, 1.0) : viewProjection * vec4(p, 1.0);
    }
  `;
  S.wbGlowFragmentShader = `
    precision highp float;
    varying vec2 vUV; varying vec4 vC; varying float vKind; varying float vPh; uniform float uTime;
    void main() {
      float r = length(vUV); vec3 c;
      if (vKind < .5) {
        float y = vUV.y * .5 + .5;
        float wob = sin(uTime * 9.0 + y * 6.0 + vPh * 50.0) * .10 * y;
        float w = .58 * pow(max(1.0 - y, 0.0), .62) * smoothstep(0.0, .16, y) + .001;
        float b = smoothstep(1.0, .15, abs(vUV.x + wob) / w);
        c = mix(vec3(1.0, .42, .10), vec3(1.25, 1.02, .62), b * smoothstep(1.0, .15, y)) * b * 1.5;
      } else if (vKind > 4.5 && vKind < 5.5) {
        vec2 q = vec2(abs(vUV.x) - .52, vUV.y * .55);
        float e = smoothstep(.20, .10, length(q * vec2(1.0, 1.25)));
        float pupil = smoothstep(.035, .075, abs(q.x));
        c = vC.rgb * (e * (.35 + .65 * pupil) + .10 * smoothstep(.45, .0, length(q)));
      } else {
        float g = max(0.0, 1.0 - r); g *= g;
        float core = vKind > 1.5 && vKind < 3.5 ? smoothstep(.22, .05, r) * 1.3 : 0.0;
        c = vC.rgb * (g * (vKind > 5.5 ? 1.4 : .62) + core) + vec3(core * .35);
      }
      gl_FragColor = vec4(c * vC.a, 1.0);
    }
  `;
}

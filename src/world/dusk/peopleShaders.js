// GLSL for the people of «Алый Предел»: skinned plate, cloth, hair, skin, eyes and the halo of red stars.
// Everything on a figure is worked out from the mesh: distance to the edge of a plate, metres along a cloth,
// growth direction of a lock. No tiling pictures except the painted face.
import { Effect } from '@babylonjs/core/Materials/effect.js';
import { TORCH } from '../forest/forestShaders.js';
import { AIR, CANDLE, COMMON, FIGURE_SHADOW, LIGHT, SHADOW } from './duskShaders.js';

export const BONES = 58;
const SKIN = `
    attribute vec4 joints; attribute vec4 weights; uniform vec4 uPal[${BONES * 3}];
    void addBone(float j, float w, vec4 p, vec3 n, vec3 t, inout vec3 op, inout vec3 on, inout vec3 ot) {
      if (w <= 0.0) return; int k = int(j + .5) * 3; vec4 a = uPal[k], b = uPal[k + 1], c = uPal[k + 2];
      op += w * vec3(dot(a, p), dot(b, p), dot(c, p)); on += w * vec3(dot(a.xyz, n), dot(b.xyz, n), dot(c.xyz, n)); ot += w * vec3(dot(a.xyz, t), dot(b.xyz, t), dot(c.xyz, t));
    }
    void skin(vec3 position, vec3 normal, vec3 flow, out vec3 p, out vec3 n, out vec3 t) {
      p = vec3(0.0); n = vec3(0.0); t = vec3(0.0); vec4 q = vec4(position, 1.0);
      addBone(joints.x, weights.x, q, normal, flow, p, n, t); addBone(joints.y, weights.y, q, normal, flow, p, n, t); addBone(joints.z, weights.z, q, normal, flow, p, n, t); addBone(joints.w, weights.w, q, normal, flow, p, n, t);
    }
  `;
/** What polished things see: burning horizon, violet zenith, crimson grass, the sun and the cold moon. */
const ENV = `
    vec3 duskEnv(vec3 r, float soft, float sh) {
      float a = .5 + .5 * dot(r.xz / max(length(r.xz), .001), SUN2);
      vec3 hor = mix(vec3(.30, .27, .48), vec3(.72, .40, .38), smoothstep(.08, .80, a)); hor = mix(hor, vec3(2.3, 1.00, .42), pow(a, 9.0));
      vec3 zen = mix(vec3(.15, .20, .39), vec3(.27, .22, .38), a), gnd = mix(vec3(.175, .070, .095), vec3(.330, .090, .080), a);
      vec3 c = mix(gnd, mix(hor, zen, smoothstep(.02, .62 + soft, r.y)), smoothstep(-.10 - soft * .75, .08 + soft * .75, r.y));
      c += vec3(.62, .92, 1.10) * pow(max(dot(r, MOON), 0.0), mix(60.0, 5.0, soft)) * mix(1.1, .22, soft);
      return c + SUN_COL * pow(max(dot(r, SUN), 0.0), mix(160.0, 9.0, soft)) * mix(4.0, .8, soft) * (.08 + .92 * sh);
    }
  `;
const NOISE_KIT = `
    uniform sampler2D uNoise;
    vec3 bumped(vec3 n, float h) {
      vec3 px = dFdx(vQ), py = dFdy(vQ), a = cross(py, n), b = cross(n, px); float det = dot(px, a);
      return normalize(abs(det) * n - sign(det) * (dFdx(h) * a + dFdy(h) * b));
    }
    vec3 facing(vec3 n, vec3 rd) { vec3 g = cross(dFdx(vQ), dFdy(vQ)); g *= dot(g, rd) > 0.0 ? -1.0 : 1.0; return dot(n, g) < 0.0 ? -n : n; }
    float line(float x, float at, float w, float fw) { return 1.0 - smoothstep(w, w + fw * 1.2, abs(x - at)); }
  `;

const vertex = (kind) => `${COMMON}
    attribute vec3 position; attribute vec3 normal; attribute vec2 uv; attribute vec4 aux; ${kind === 'hair' ? 'attribute vec4 flow;' : ''}
    ${SKIN}
    uniform mat4 viewProjection; uniform mat4 uLightVP; uniform sampler2D uNoise; uniform vec3 uDrag;
    varying vec3 vQ; varying vec3 vN; varying vec2 vUV; varying vec4 vA; varying vec3 vS; ${kind === 'hair' ? 'varying vec4 vT;' : ''}
    ${LIGHT}
    void main() {
      vec3 p, n, t; skin(position, normal, ${kind === 'hair' ? 'flow.xyz' : 'vec3(0.0)'}, p, n, t); vUV = uv; vA = aux; ${kind === 'hair' ? 'vT = vec4(t, flow.w);' : ''}
      ${kind === 'gear' ? `if (aux.w > .004) {
        // Cloth: the whole sheet leans with the gust, and ripples run down it from the collar.
        float g = gustAt(p.xz, uNoise), f = aux.w, a = uv.x * 7.5 + uv.y * 3.6 - uTime * 2.3, b = uv.x * 15.0 - uv.y * 6.0 + uTime * 3.4;
        float s = .20 * sin(uTime * .9 + uv.y * 2.2) + g * 1.25 - .42, w = (.034 * sin(a) + .013 * sin(b)) * (.35 + 1.1 * g);
        vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), n) + vec3(.0001));
        p += (vec3(.82, .06, .52) * s * .16 + n * w) * f + uDrag * f; n = normalize(n - side * (.255 * cos(a) + .195 * cos(b)) * (.35 + 1.1 * g) * f);
      }` : kind === 'hair' ? `{ float g = gustAt(p.xz, uNoise), f = aux.w * aux.w; p += (vec3(.80, .10, .50) * (g * 1.1 - .40 + .12 * sin(uTime * 1.7 + uv.x * 9.0)) * .040 + uDrag * .3) * f; }` : ''}
      vQ = p - uCam; vN = n; vS = (uLightVP * vec4(p + n * .05, 1.0)).xyz; gl_Position = viewProjection * vec4(p, 1.0);
    }
  `;

const fragment = (kind) => `${COMMON}
    varying vec3 vQ; varying vec3 vN; varying vec2 vUV; varying vec4 vA; varying vec3 vS; ${kind === 'hair' ? 'varying vec4 vT;' : ''}
    uniform float uStar; uniform float uRune; ${kind === 'skin' ? 'uniform sampler2D uFace;' : ''}
    ${AIR} ${SHADOW} ${TORCH} ${LIGHT} ${CANDLE} ${FIGURE_SHADOW} ${ENV} ${NOISE_KIT}
    // Light a person needs to be read at dusk: sky from both halves, and a breath of it from where you stand.
    vec3 people(vec3 n, vec3 rd, float ao) { return (duskAmbient(n) * 2.3 + vec3(.155, .125, .150) * (.35 + .65 * max(-dot(n, rd), 0.0))) * ao; }
    void main() {
      float d = length(vQ); vec3 rd = vQ / d, wp = vQ + uCam, n = normalize(vN), c; float near = smoothstep(7.0, 1.6, d);
      ${kind === 'gear' ? `
      n = facing(n, rd); float kind = floor(vA.z * 255.0 / 16.0 + .5), e = vA.x * .030, ao = vA.y, fe = fwidth(e); vec2 m = vUV;
      vec4 nz = texture2D(uNoise, m * 1.7 + kind * .13), nf = texture2D(uNoise, m * vec2(9.0, 7.0));
      float sh = 0.0, ndl0 = dot(n, SUN); if (ndl0 > -.4) sh = shadowSoft(vec3(vS.xy, vS.z - .0010)) * figureShadow(wp + SUN * .045 + n * .012);
      bool steel = kind < .5 || kind > 5.5 && kind < 6.5, cloth = kind > .5 && kind < 2.5;
      if (cloth) {
        bool red = kind > 1.5; float weave = near * smoothstep(3.0, .9, d) * (sin(m.x * 2600.0) * sin(m.y * 2600.0)) * .5;
        vec3 alb = red ? mix(vec3(.33, .008, .014), vec3(.56, .030, .028), nz.r) : vec3(.034, .032, .046) * (.75 + .5 * nz.r);
        if (!red) { vec2 q = vec2(m.x + m.y, m.x - m.y) * 26.0; vec2 k = abs(fract(q) - .5) * 2.0; float quilt = pow(max(k.x, k.y), 7.0); n = bumped(n, -quilt * .0022 * near); alb *= 1.0 - .45 * quilt; }
        else if (vA.w > .0005) { float trim = line(e, .0150, .0022, fe) + .6 * line(e, .0205, .0007, fe); alb = mix(alb, vec3(.62, .36, .15), clamp(trim, 0.0, 1.0) * smoothstep(.02, .10, vA.w)); }
        alb *= 1.0 + weave * .22; float ndl = dot(n, SUN), wrap = clamp((ndl + .25) / 1.25, 0.0, 1.0), ndv = max(-dot(n, rd), 0.0); ao *= .35 + .65 * ao;
        c = alb * (people(n, rd, ao) + SUN_COL * wrap * sh + torchLight(wp, n, .22) * (.4 + .6 * ao) + candleLight(wp, n, .22));
        // A thin red cloth with the sun behind it burns like a lamp.
        float thru = clamp(-ndl, 0.0, 1.0) * (red ? 1.0 : 0.0); c += alb * vec3(1.9, .42, .16) * thru * (.10 + .55 * sh) * step(.02, vA.w);
        c += (red ? vec3(.30, .035, .030) : vec3(.030, .030, .050)) * pow(1.0 - ndv, 3.0) * ao;
      } else if (kind > 2.5 && kind < 3.5) {
        float grain = nf.r * .6 + nz.g * .4, stitch = line(e, .0032, .0006, fe) * step(.45, fract(dot(m, vec2(1.0)) * 130.0)); n = bumped(n, (grain * .0011 - stitch * .0005) * near);
        vec3 alb = mix(vec3(.115, .048, .024), vec3(.27, .125, .058), grain) * (.70 + .30 * smoothstep(0.0, .004, e)); alb = mix(alb, vec3(.42, .30, .18), stitch * near * .7);
        c = alb * (people(n, rd, ao) + SUN_COL * max(dot(n, SUN), 0.0) * sh + torchLight(wp, n, .12) + candleLight(wp, n, .12)); c += duskEnv(reflect(rd, n), .8, sh) * .045 * ao * (.4 + grain);
      } else {
        vec3 f0 = vec3(.58, .60, .65); float rough = .20 + .20 * nz.r, dark = 1.0, cut = 0.0;
        if (kind > 3.5 && kind < 4.5) {
          // Riveted mail: rows of rings, every other row leaning the other way. Far off only its grain is left.
          vec2 q = m / .0092; float row = floor(q.y), lean = mod(row, 2.0) * 2.0 - 1.0; q.x += mod(row, 2.0) * .5; vec2 k = fract(q) - .5; k.x += lean * k.y * .35; float r = length(k * vec2(1.0, .86)), ring = smoothstep(.17, .05, abs(r - .37)), lod = smoothstep(.55, .16, fwidth(q.x) + fwidth(q.y));
          n = bumped(n, ring * .0016 * lod); dark = mix(.46, mix(.05, 1.0, ring), lod); rough = .34; f0 = vec3(.46, .48, .53);
          n = normalize(n + (nf.rgb - .5) * .30 * (1.0 - lod));
        } else if (steel) {
          // Hammered and polished by hand: slow dents, hair scratches, an engraved border, a bright worn edge.
          n = normalize(n + (texture2D(uNoise, m * 2.6 + .4).rgb - .5) * .085 + (nf.rgb - .5) * .022 * near);
          float scr = texture2D(uNoise, vec2(m.x * 1.3 + m.y * 6.0, m.y * 1.1 - m.x * 21.0)).g; rough += .16 * smoothstep(.55, .80, scr);
          if (kind < .5) { float fine = smoothstep(.0011, .0004, fe); cut = max(line(e, .0080, .00055, fe), line(e, .0150, .0004, fe) * .7) * fine; float bead = smoothstep(.2, .9, sin(m.x * 560.0) * sin(m.y * 560.0)) * smoothstep(.0085, .0095, e) * smoothstep(.0146, .0136, e) * fine; cut = max(cut, bead * .55); n = bumped(n, -cut * .0007); }
          else { f0 = vec3(.60, .62, .68); rough = .10 + .12 * nz.r; }
          float worn = smoothstep(.0030, .0, e); f0 *= 1.0 + .30 * worn; rough = mix(rough, .22, worn);
          f0 *= mix(vec3(1.0), vec3(.70, .62, .58), smoothstep(.52, .80, nz.b) * .5);
        } else if (kind < 5.5) { f0 = vec3(.90, .58, .26); rough = .26; } else if (kind > 7.5 && kind < 8.5) { f0 = vec3(.115, .115, .150); rough = .42; n = bumped(n, nf.r * .0012 * near); }
        float ndv = max(-dot(n, rd), .02), fr = pow(1.0 - ndv, 5.0); vec3 F = f0 + (1.0 - f0) * fr, r = reflect(rd, n);
        // Crevices see less sky, and what they see is the plate next to them.
        float spec = clamp(pow(ndv + ao, 1.4) - 1.0 + ao, 0.0, 1.0); vec3 sky = mix(duskEnv(r, rough, sh), duskEnv(r, 1.0, sh), .35);
        c = F * (sky * mix(.08, .62, spec) + people(n, rd, ao) * .23) * dark * (1.0 - .72 * cut);
        float ndl = max(dot(n, SUN), 0.0); vec3 hv = normalize(SUN - rd); float gp = mix(420.0, 18.0, rough);
        c += SUN_COL * F * dark * sh * (ndl * .35 + pow(max(dot(n, hv), 0.0), gp) * mix(5.0, .8, rough) * step(.001, ndl));
        vec3 tl = uTorch.xyz - wp, th = normalize(normalize(tl) - rd); float gl = pow(max(dot(n, th), 0.0), gp * .35);
        c += (torchLight(wp, n, .10) * (.55 + gl * 5.0) + candleLight(wp, n, .10) * .7) * F * dark * (.3 + .7 * ao);
        if (kind > 5.5 && kind < 6.5) {
          // Letters along the fuller wake while the sword moves by itself.
          float y = m.y * 34.0, id = floor(y), k = fract(sin(id * 12.99) * 43758.5); vec2 q = vec2(m.x * 160.0, (fract(y) - .5) * 2.2); float g = min(abs(q.x + (k - .5) * q.y * 1.6), abs(abs(q.y) - .35 - .3 * k) + smoothstep(.5, .7, abs(q.x))); 
          float mark = smoothstep(.34, .10, g) * step(abs(q.y), .95) * step(m.y, .62) * step(.08, m.y); c = mix(c, c * .35, mark * .55 * near); c += vec3(2.6, .13, .07) * mark * uRune + vec3(1.2, .05, .03) * uRune * smoothstep(1.4, 0.0, abs(q.x)) * .22;
        }
        if (kind > 8.5) c = vec3(.50, .010, .016) * (people(n, rd, ao) + SUN_COL * ndl * sh + torchLight(wp, n, .15)) + duskEnv(r, .12, sh) * (.05 + .6 * fr) + vec3(.75, .020, .018) * uStar * (.75 + .25 * sin(uTime * 1.7));
      }` : kind === 'hair' ? `
      vec3 t = normalize(vT.xyz); float ao = vA.y, sh = shadowSoft(vec3(vS.xy, vS.z - .0010)) * figureShadow(wp + SUN * .06);
      // Each lock is a bundle: fine strands across it shift the highlight and part the tips.
      float s1 = texture2D(uNoise, vec2(vUV.x * 1.9, vUV.y * .55)).r, s2 = texture2D(uNoise, vec2(vUV.x * 5.3 + .3, vUV.y * .9)).g, st = (s1 - .5) + (s2 - .5) * .8;
      if (dot(n, rd) > .25) n = -n;
      vec3 t1 = normalize(t + n * (st * .75 - .10)), t2 = normalize(t + n * (st * .95 + .16)); float tone = .55 + .9 * clamp(.5 + st, 0.0, 1.0); vec3 alb = vec3(.020, .019, .026) * tone;
      float occ = ao * mix(.35, 1.0, clamp(vT.w * 1.3 + .25, 0.0, 1.0));
      c = alb * (people(n, rd, occ) * 1.3 + SUN_COL * sh * (.35 + .65 * sqrt(max(0.0, 1.0 - pow(dot(t, SUN), 2.0)))));
      #define LOBE(T, L, P) pow(max(0.0, sin(acos(clamp(dot(T, normalize((L) - rd)), -1.0, 1.0)))), P) * smoothstep(-.15, .35, dot(n, L))
      c += SUN_COL * sh * (LOBE(t1, SUN, 140.0) * .12 + LOBE(t2, SUN, 30.0) * vec3(.018, .020, .030)) * occ * tone;
      c += vec3(.30, .52, .66) * (LOBE(t1, MOON, 60.0) * .20 + LOBE(t2, MOON, 14.0) * .045) * occ * tone;
      vec3 over = normalize(vec3(.15, 1.0, .1) - rd * .6); c += vec3(.36, .34, .50) * LOBE(t1, over, 70.0) * .16 * occ * tone;
      vec3 tl = normalize(uTorch.xyz - wp); c += torchLight(wp, n, .3) * (alb + (LOBE(t1, tl, 70.0) * .16 + LOBE(t2, tl, 16.0) * .05) * occ * tone); c += candleLight(wp, n, .3) * (alb + LOBE(t1, normalize(uCandle.xyz - wp), 50.0) * .08 * occ);
      float back = pow(max(dot(rd, SUN), 0.0), 5.0); c += vec3(.95, .30, .10) * back * pow(1.0 - abs(dot(n, rd)), 3.0) * (.08 + .40 * sh);
      c += vec3(.55, .015, .012) * uStar * smoothstep(.35, 1.0, n.y) * .07 * tone * occ;` : kind === 'skin' ? `
      n = facing(n, rd); float ao = vA.y, sh = shadowSoft(vec3(vS.xy, vS.z - .0010)) * figureShadow(wp + SUN * .05 + n * .015);
      vec3 paint = texture2D(uFace, vUV).rgb, base = vec3(.905, .845, .765); vec3 alb = mix(base, paint, smoothstep(.0, .9, vA.x)); alb = alb * alb * (1.35 - .35 * alb);
      if (vA.z > .5) alb = vec3(.006, .005, .008);
      float lips = smoothstep(.10, .34, paint.r - max(paint.g, paint.b) * 1.25) * vA.x;
      // Light sinks in and comes out warmer: each colour wraps round the cheek by its own amount.
      float ndl = dot(n, SUN), ndv = max(-dot(n, rd), 0.0); vec3 w = vec3(.42, .22, .14), sun = clamp((ndl + w) / (1.0 + w), 0.0, 1.0); sun *= mix(vec3(1.0, .45, .30), vec3(1.0), smoothstep(-.1, .5, ndl));
      vec3 L = people(n, rd, 1.0) * mix(vec3(.62, .40, .36), vec3(1.0), ao) * mix(.45, 1.0, ao) * 1.12;
      L += SUN_COL * vec3(.62, .82, 1.10) * sun * sh + torchLight(wp, n, .30) * mix(.35, 1.0, ao) + candleLight(wp, n, .35) * mix(.35, 1.0, ao);
      c = alb * L; vec3 r = reflect(rd, n); float fr = pow(1.0 - ndv, 4.0);
      c += duskEnv(r, .75, sh) * (.018 + .10 * fr + .035 * lips) * ao; c += duskEnv(r, .25, sh) * lips * .06 * ao;
      c += (SUN_COL * sh * pow(max(dot(n, normalize(SUN - rd)), 0.0), 26.0) * .10 + torchLight(wp, n, .0) * pow(max(dot(n, normalize(normalize(uTorch.xyz - wp) - rd)), 0.0), 24.0) * .35) * ao * (1.0 - step(.5, vA.z));
      c += vec3(.60, .020, .016) * uStar * smoothstep(.25, 1.0, n.y) * .22 * ao;` : `
      n = facing(n, rd); vec2 q = (vUV - .5) * 4.0; float r = length(q), fw = fwidth(r) + .001, ang = atan(q.y, q.x);
      // Rings within rings round a small pupil, as she was drawn.
      float ring = .5 + .5 * sin(r * 26.0), iris = 1.0 - smoothstep(1.0, 1.0 + fw * 1.5 + .05, r); vec3 grey = mix(vec3(.16, .23, .34), vec3(.62, .78, .95), ring * .55 + .45 * smoothstep(1.0, .3, r)) * (.86 + .14 * sin(ang * 34.0 + r * 9.0));
      grey *= 1.0 - .80 * smoothstep(.74, 1.0, r); grey = mix(grey, vec3(.004), 1.0 - smoothstep(.27, .27 + fw * 1.5, r)); vec3 alb = mix(vec3(.62, .57, .56), grey, iris);
      float lid = mix(1.0, .42, smoothstep(.35, 1.15, q.y)) * smoothstep(3.1, 1.5, abs(q.x)); float sh = shadowSoft(vec3(vS.xy, vS.z - .0010)) * figureShadow(wp + SUN * .05);
      c = alb * (people(n, rd, 1.0) * 1.25 + SUN_COL * vec3(.6, .8, 1.0) * max(dot(n, SUN), 0.0) * sh + torchLight(wp, n, .25) + candleLight(wp, n, .25)) * lid;
      vec3 rf = reflect(rd, n); c += duskEnv(rf, .05, sh) * (.035 + .5 * pow(1.0 - max(-dot(n, rd), 0.0), 5.0)) * lid;
      vec3 up = normalize(cross(cross(rd, vec3(0.0, 1.0, 0.0)), rd)), rt = normalize(cross(rd, up)); vec3 key = normalize(-rd + up * .62 - rt * .42); c += vec3(1.25, 1.15, 1.10) * smoothstep(.985, .992, dot(rf, key)) * .85;
      c += vec3(1.0, .03, .02) * uStar * iris * smoothstep(.30, .42, r) * smoothstep(.62, .42, r) * .10;`}
      c = mix(c, duskAir(rd), duskAmount(d, rd.y)); gl_FragColor = vec4(c, 1.0);
    }
  `;

export function registerPeopleShaders() {
  const S = Effect.ShadersStore; if (S.dkGearVertexShader) return;
  for (const [name, kind] of [['Gear', 'gear'], ['Hair', 'hair'], ['Skin', 'skin'], ['Eye', 'eye']]) { S[`dk${name}VertexShader`] = vertex(kind); S[`dk${name}FragmentShader`] = fragment(kind); }

  S.dkHaloVertexShader = `${COMMON}
    attribute vec3 position; attribute vec3 normal; attribute vec2 uv; attribute vec4 aux; ${SKIN} uniform mat4 viewProjection; varying vec3 vQ; varying vec2 vUV; varying vec4 vA; varying float vBack;
    void main() { vec3 p, n, t; skin(position, normal, vec3(0.0), p, n, t); vUV = uv; vA = aux; vQ = p - uCam; vBack = dot(normalize(n), normalize(vQ)); gl_Position = viewProjection * vec4(p, 1.0); }
  `;
  // A star of ink: concave sides, needle points, an edge that never quite holds still.
  S.dkHaloFragmentShader = `${COMMON}
    varying vec3 vQ; varying vec2 vUV; varying vec4 vA; varying float vBack; uniform sampler2D uNoise; uniform float uStar; ${AIR}
    void main() {
      float k = smoothstep(vA.w * .62, vA.w * .62 + .38, uStar); if (k < .004) discard;
      vec2 q = vUV; if (q.y < 0.0) q.y /= .58; float seed = vA.x * 17.0;
      float ink = texture2D(uNoise, vec2(q.x * .11 + seed, q.y * .20 - uTime * .035)).r - .5, fine = texture2D(uNoise, vec2(q.x * .5 + seed, q.y * .9 - uTime * .09)).g - .5;
      vec2 a = abs(q) / vec2(.96 * k, k * (.95 + .05 * sin(uTime * 1.3 + seed))); float f = pow(a.x, .53) + pow(a.y, .50) + ink * .16 * (1.0 - a.x) + fine * .07, fw = fwidth(f);
      float body = 1.0 - smoothstep(1.0 - fw, 1.0 + fw, f), halo = smoothstep(1.55, .85, f) * .20, back = smoothstep(-.05, .55, vBack);
      vec3 c = mix(vec3(1.70, .030, .022), vec3(2.6, .42, .20), smoothstep(.62, .18, f)); c = mix(c, vec3(1.30, .30, .27), back * .7);
      float over = smoothstep(.45, .92, -vBack), alpha = max(body * mix(.96, .55, back), halo * k) * (1.0 - .72 * over) * smoothstep(0.0, .25, k), d = length(vQ); if (alpha < .004) discard;
      c = mix(c, duskAir(vQ / d), duskAmount(d, vQ.y / d) * .7); gl_FragColor = vec4(c, alpha);
    }
  `;
  S.dkCastSkinFragmentShader = S.dkCastFragmentShader;
  S.dkCastSkinVertexShader = `precision highp float;
    attribute vec3 position; attribute vec3 normal; ${SKIN} uniform mat4 uLightClip; varying vec2 vUV; varying float vZ;
    void main() { vec3 p, n, t; skin(position, normal, vec3(0.0), p, n, t); vec4 c = uLightClip * vec4(p, 1.0); vUV = vec2(0.0); vZ = c.z * .5 + .5; gl_Position = c; }
  `;
}

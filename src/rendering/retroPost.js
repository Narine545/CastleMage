import { WORLD_AO_GLSL } from './worldAO.js';
import { Effect } from '@babylonjs/core/Materials/effect.js';
import { PostProcess } from '@babylonjs/core/PostProcesses/postProcess.js';
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js';
import { Vector2 } from '@babylonjs/core/Maths/math.vector.js';

let registered = false;

function registerPostShader() {
  if (registered) return;
  registered = true;
  Effect.ShadersStore.psxFinalFragmentShader = `
    precision highp float;
    varying vec2 vUV;
    uniform sampler2D textureSampler;
    uniform vec2 uVirtualRes;
    uniform float uColorSteps;
    uniform float uDither;
    uniform float uScanlines;
    uniform float uBloom;
    uniform float uFxaa;
    uniform float uTime;

    ${WORLD_AO_GLSL}

    // Classic 4x4 Sony/Bayer ordered dither matrix (0..15)
    float bayer2(vec2 p) {
      p = mod(p, 2.0);
      return 2.0 * p.x + 3.0 * p.y - 4.0 * p.x * p.y;
    }
    float bayer4(vec2 p) {
      return (4.0 * bayer2(p) + bayer2(floor(p * 0.5)) + 0.5) / 16.0 - 0.5;
    }

    vec3 acesFilm(vec3 x) {
      const float a = 2.51;
      const float b = 0.03;
      const float c = 2.43;
      const float d = 0.59;
      const float e = 0.14;
      return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
    }

    vec3 brightPass(vec3 c) {
      float l = max(c.r, max(c.g, c.b));
      return c * smoothstep(0.50, 0.98, l);
    }

    float rgbLuma(vec3 c) {
      return dot(c, vec3(0.299, 0.587, 0.114));
    }

    // Lightweight fast approximate anti-aliasing (FXAA-lite) for crisp smooth HD edges
    vec3 sampleFxaa(vec2 uv, vec2 texel) {
      vec3 rgbM  = texture2D(textureSampler, uv).rgb;
      vec3 rgbNW = texture2D(textureSampler, uv + vec2(-1.0, -1.0) * texel).rgb;
      vec3 rgbNE = texture2D(textureSampler, uv + vec2( 1.0, -1.0) * texel).rgb;
      vec3 rgbSW = texture2D(textureSampler, uv + vec2(-1.0,  1.0) * texel).rgb;
      vec3 rgbSE = texture2D(textureSampler, uv + vec2( 1.0,  1.0) * texel).rgb;
      float lM = rgbLuma(rgbM), lNW = rgbLuma(rgbNW), lNE = rgbLuma(rgbNE), lSW = rgbLuma(rgbSW), lSE = rgbLuma(rgbSE);
      float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
      float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
      float range = lMax - lMin;
      if (range < max(0.0312, lMax * 0.10)) return rgbM;
      vec2 dir = vec2(
        -((lNW + lNE) - (lSW + lSE)),
         ((lNW + lSW) - (lNE + lSE))
      );
      float dirReduce = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125);
      float rcpDirMin = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirReduce);
      dir = clamp(dir * rcpDirMin, vec2(-4.0), vec2(4.0)) * texel;
      vec3 rgbA = 0.5 * (
        texture2D(textureSampler, uv + dir * (1.0 / 3.0 - 0.5)).rgb +
        texture2D(textureSampler, uv + dir * (2.0 / 3.0 - 0.5)).rgb
      );
      vec3 rgbB = rgbA * 0.5 + 0.25 * (
        texture2D(textureSampler, uv + dir * -0.5).rgb +
        texture2D(textureSampler, uv + dir *  0.5).rgb
      );
      float lB = rgbLuma(rgbB);
      return (lB < lMin || lB > lMax) ? rgbA : rgbB;
    }

    void main() {
      vec2 texel = 1.0 / max(uVirtualRes, vec2(1.0));
      // In PSX modes snap sample coordinate to virtual pixel center; in HD run FXAA for silky edges
      vec2 suv = uFxaa > 0.5 ? vUV : (floor(vUV * uVirtualRes) + 0.5) * texel;
      vec3 hdr = uFxaa > 0.5 ? sampleFxaa(suv, texel) : texture2D(textureSampler, suv).rgb;

      // Lightweight dreamy 5-tap halation bloom around bright stained glass, moon & flames
      if (uBloom > 0.005) {
        vec2 o1 = texel * 2.2;
        vec2 o2 = texel * 4.5;
        vec3 b = brightPass(hdr) * 0.28;
        b += brightPass(texture2D(textureSampler, suv + vec2(o1.x, o1.y)).rgb) * 0.11;
        b += brightPass(texture2D(textureSampler, suv + vec2(-o1.x, o1.y)).rgb) * 0.11;
        b += brightPass(texture2D(textureSampler, suv + vec2(o1.x, -o1.y)).rgb) * 0.11;
        b += brightPass(texture2D(textureSampler, suv + vec2(-o1.x, -o1.y)).rgb) * 0.11;
        b += brightPass(texture2D(textureSampler, suv + vec2(o2.x, 0.0)).rgb) * 0.07;
        b += brightPass(texture2D(textureSampler, suv + vec2(-o2.x, 0.0)).rgb) * 0.07;
        b += brightPass(texture2D(textureSampler, suv + vec2(0.0, o2.y)).rgb) * 0.07;
        b += brightPass(texture2D(textureSampler, suv + vec2(0.0, -o2.y)).rgb) * 0.07;
        hdr += b * uBloom;
      }

      // Preserve bright emissive cores and bloom; apply contact to shaded surfaces.
      float contact = worldAO(suv);
      hdr *= mix(contact, 1., smoothstep(.68, 1.65, max(max(hdr.r,hdr.g),hdr.b)));

      // Gentle exposure & ACES filmic tone map
      vec3 col = acesFilm(hdr * 1.18);

      // Subtle Dungeon Synth split-toning: cool midnight indigo shadows, warm antique-gold highs
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 shadowTint = vec3(0.92, 0.96, 1.09);
      vec3 highTint = vec3(1.06, 1.01, 0.93);
      col *= mix(shadowTint, highTint, smoothstep(0.10, 0.72, luma));

      // Gentle dark-room gamma lift so Gothic stonework reads richly on all displays
      col = pow(clamp(col, 0.0, 1.0), vec3(0.92));

      // Cinematic vignette
      vec2 vc = vUV * 2.0 - 1.0;
      float vig = 1.0 - dot(vc * vec2(0.72, 0.85), vc * vec2(0.72, 0.85)) * 0.36;
      col *= clamp(vig, 0.42, 1.0);

      // Delicate CRT scanline darkening on alternate virtual pixel rows
      if (uScanlines > 0.001) {
        float row = mod(floor(vUV.y * uVirtualRes.y), 2.0);
        col *= 1.0 - row * uScanlines;
      }

      // PS1 4x4 ordered Bayer dithering & RGB quantization
      vec2 pix = floor(vUV * uVirtualRes);
      float d = bayer4(pix) * uDither;
      col = floor(clamp(col, 0.0, 1.0) * uColorSteps + 0.5 + d) / uColorSteps;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `;
}

export class RetroPipeline {
  constructor(camera, engine, matLib, worldAO) {
    registerPostShader();
    this.camera = camera;
    this.worldAO = worldAO;
    this.engine = engine;
    this.matLib = matLib;
    this.post = null;
    this.preset = null;
    this.virtualRes = new Vector2(640, 360);
    this.time = 0;
  }

  applyPreset(preset) {
    this.preset = preset;
    this._rebuild();
  }

  onResize() {
    if (this.preset) this._rebuild();
  }

  _rebuild() {
    if (this.post) {
      this.post.dispose(this.camera);
      this.post = null;
    }
    const cw = Math.max(1, this.engine.getRenderWidth());
    const ch = Math.max(1, this.engine.getRenderHeight());
    const p = this.preset;

    const targetH = p.height > 0 ? Math.min(p.height, ch) : Math.min(ch, 1080);
    const ratio = Math.min(1.0, Math.max(0.18, targetH / ch));
    const vw = Math.max(160, Math.round(cw * ratio));
    const vh = Math.max(120, Math.round(ch * ratio));
    this.virtualRes.set(vw, vh);

    // Babylon PostProcess with scalar ratio keeps exact viewport aspect ratio!
    const useFxaa = (p.fxaa || 0) > 0.5;
    const pp = new PostProcess(
      'psxFinal',
      'psxFinal',
      ['uVirtualRes', 'uColorSteps', 'uDither', 'uScanlines', 'uBloom', 'uFxaa', 'uTime', 'uDepthTexel', 'uAOProjectionScale', 'uPackedDepth', 'uDepthRange', 'uAOEnabled'],
      ['uSceneDepth'],
      ratio,
      this.camera,
      useFxaa ? Texture.BILINEAR_SAMPLINGMODE : Texture.NEAREST_SAMPLINGMODE,
      this.engine,
      false
    );
    pp.onApply = (effect) => {
      effect.setVector2('uVirtualRes', this.virtualRes);
      effect.setFloat('uColorSteps', p.colorSteps);
      effect.setFloat('uDither', p.ditherStrength);
      effect.setFloat('uScanlines', p.scanlines);
      effect.setFloat('uBloom', p.bloom);
      effect.setFloat('uFxaa', p.fxaa || 0.0);
      effect.setFloat('uTime', this.time);
      this.worldAO?.bind(effect);
    };
    this.post = pp;

    this.matLib.applyRetroParams(vw, vh, p.snapStrength, p.affine, p.mirrorNearest, useFxaa);
  }

  update(time) {
    this.time = time;
  }
}

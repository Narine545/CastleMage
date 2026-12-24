// Volumetric air of the Бор: one half-resolution march through the moonlit fog.
//
// The old mist was a stack of horizontal planes and the shafts were billboards, so both
// drew a hard line wherever they met a trunk. Here the ray simply ends at the depth of
// whatever is behind it: ground mist follows the relief, moonbeams are the real gaps of
// the static shadow map, and lanterns and foxfire tint the fog around them.
import { EffectRenderer, EffectWrapper } from '@babylonjs/core/Materials/effectRenderer.js';
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture.js';
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js';
import { Constants } from '@babylonjs/core/Engines/constants.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { airMarchShader, airBlurShader } from './forestShaders.js';

/** Height range packed into the 8-bit red channel of the air map. */
export const AIR_HEIGHT = Object.freeze({ min: -4, span: 14 });
const FULL_RES_BELOW = 400;

export class ForestAir {
  constructor(scene, { shadow, noise, map, rect, lightVP, moon, name = 'forest', shader = airMarchShader(moon) }) {
    const engine = scene.getEngine();
    this.scene = scene; this.engine = engine; this.name = name;
    this.supported = engine.webGLVersion > 1 && !!engine.getCaps().depthTextureExtension;
    this.enabled = true;          // player preference
    this.live = false;            // set by the forest each frame it is on screen
    this.strength = 0;            // eases in after the crossing
    this.torch = null; this.time = 0; this.flick = 1; this.hush = 0;
    this.near = 0.12; this.far = 520;
    this.width = 0; this.height = 0;
    this.targets = [];
    if (!this.supported) return;
    const caps = engine.getCaps();
    this.type = caps.textureHalfFloatRender ? Constants.TEXTURETYPE_HALF_FLOAT : Constants.TEXTURETYPE_UNSIGNED_BYTE;
    this.renderer = new EffectRenderer(engine);
    this.march = new EffectWrapper({
      engine, name: `${name}AirMarch`, fragmentShader: shader,
      uniformNames: ['uCam', 'uFwd', 'uRight', 'uUp', 'uClip', 'uLightVP', 'uTime', 'uTorch', 'uFlick', 'uHush', 'uRect', 'uGround'],
      samplerNames: ['uDepth', 'uShadow', 'uNoise', 'uAirMap'],
    });
    this.blur = new EffectWrapper({
      engine, name: `${name}AirBlur`, fragmentShader: airBlurShader(),
      uniformNames: ['uStep', 'uClip'], samplerNames: ['uSource', 'uDepth'],
    });
    const right = new Vector3(), up = new Vector3(), fwd = new Vector3();
    this.march.onApplyObservable.add(() => {
      const e = this.march.effect, cam = this.camera, w = cam.getWorldMatrix(), t = Math.tan(cam.fov * 0.5), aspect = engine.getAspectRatio(cam);
      Vector3.TransformNormalToRef(Vector3.RightReadOnly, w, right); right.scaleInPlace(t * aspect);
      Vector3.TransformNormalToRef(Vector3.UpReadOnly, w, up); up.scaleInPlace(t);
      Vector3.TransformNormalToRef(Vector3.LeftHandedForwardReadOnly, w, fwd);
      e._bindTexture('uDepth', this.depth);
      e.setTexture('uShadow', shadow);
      // The castle marches the static masonry depth alone; the outdoor realms
      // also carry a weather map, terrain rectangle and a light-space matrix.
      if(noise)e.setTexture('uNoise',noise);
      if(map){e.setTexture('uAirMap',map);e.setVector4('uRect',rect);e.setFloat2('uGround',AIR_HEIGHT.min,AIR_HEIGHT.span);}
      if(lightVP)e.setMatrix('uLightVP',lightVP);
      e.setVector3('uCam', cam.globalPosition); e.setVector3('uFwd', fwd); e.setVector3('uRight', right); e.setVector3('uUp', up);
      e.setFloat2('uClip', this.near, this.far);
      e.setFloat('uTime', this.time); if(this.torch)e.setVector4('uTorch', this.torch); e.setFloat('uFlick', this.flick); e.setFloat('uHush', this.hush);
    });
    this.blur.onApplyObservable.add(() => {
      const e = this.blur.effect;
      e._bindTexture('uDepth', this.depth); e.setTexture('uSource', this.targets[this.pass]);
      e.setFloat2('uStep', this.pass ? 0 : 1 / this.width, this.pass ? 1 / this.height : 0); e.setFloat2('uClip', this.near, this.far);
    });
  }

  get ready() { return this.supported && this.march.effect.isReady() && this.blur.effect.isReady(); }
  /** Filtered (scatter, transmittance) of the current frame. */
  get texture() { return this.targets[0]; }

  /** Called by the active realm while the camera is in its atmospheric volume. */
  sync(time, dt, torch, flick, hush) {
    this.live = true; this.time = time; this.torch = torch; this.flick = flick; this.hush = hush;
    this.strength = Math.min(1, this.strength + dt * 0.9);
  }

  resize(w, h) {
    const full = h <= FULL_RES_BELOW, W = full ? w : Math.ceil(w / 2), H = full ? h : Math.ceil(h / 2);
    if (W === this.width && H === this.height && this.targets.length) return;
    for (const t of this.targets) t.dispose();
    this.width = W; this.height = H;
    this.targets = [0, 1].map((i) => {
      const t = new RenderTargetTexture(`${this.name}_air_${i}`, { width: W, height: H }, this.scene, {
        generateMipMaps: false, type: this.type, samplingMode: Texture.NEAREST_SAMPLINGMODE, generateDepthBuffer: false,
      });
      t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE;
      return t;
    });
  }

  /** March and filter using the scene's own depth buffer. Returns false when there is nothing to add. */
  render(camera, depth, w, h) {
    const on = this.live && this.enabled && !!depth && this.ready;
    if (!this.live) this.strength = 0;
    this.live = false;
    if (!on) return false;
    this.camera = camera; this.depth = depth; this.near = camera.minZ; this.far = camera.maxZ;
    this.resize(w, h);
    this.renderer.render(this.march, this.targets[0]);
    this.pass = 0; this.renderer.render(this.blur, this.targets[1]);
    this.pass = 1; this.renderer.render(this.blur, this.targets[0]);
    return true;
  }
}

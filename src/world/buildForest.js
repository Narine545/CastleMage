import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { Constants } from '@babylonjs/core/Engines/constants.js';
import { Effect } from '@babylonjs/core/Materials/effect.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { GeoBuilder } from '../utils/geoBuilder.js';
import { createRng } from '../utils/rng.js';
import { FOREST, getForestFloorHeight } from './forestState.js';
import { emitStarPortalArch } from './buildNecropolis.js';

const PI = Math.PI;

function registerForestShaders() {
  if (Effect.ShadersStore.forestSkyVertexShader) return;

  // Seamless 360° velvet moonlit pine-forest night sky with a full silver moon & misty horizon mountains
  Effect.ShadersStore.forestSkyVertexShader = `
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
  Effect.ShadersStore.forestSkyFragmentShader = `
    precision highp float;
    uniform float uTime;
    varying vec3 vDir;

    float fHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float fNoise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(fHash(i), fHash(i + vec2(1, 0)), f.x), mix(fHash(i + vec2(0, 1)), fHash(i + vec2(1, 1)), f.x), f.y);
    }
    float fFbm(vec2 p) {
      float v = 0.0, a = 0.5;
      for (int i = 0; i < 4; i++) { v += a * fNoise(p); p *= 2.05; a *= 0.5; }
      return v;
    }
    float fStars(vec2 p, float thr) {
      vec2 c = floor(p);
      float h = fHash(c);
      vec2 o = vec2(fHash(c + 5.1), fHash(c - 9.3)) * 0.6 + 0.2;
      float d = length(fract(p) - o);
      float tw = 0.72 + 0.28 * sin(uTime * 1.1 + h * 54.0);
      return (1.0 - smoothstep(0.02, 0.14, d)) * step(thr, h) * tw;
    }
    void main() {
      vec3 d = normalize(vDir);
      float up = clamp(d.y, -1.0, 1.0);
      vec3 horiz = vec3(0.068, 0.138, 0.132);
      vec3 mid = vec3(0.024, 0.058, 0.088);
      vec3 zen = vec3(0.008, 0.020, 0.040);
      vec3 col = mix(horiz, mid, smoothstep(0.0, 0.28, max(up, 0.0)));
      col = mix(col, zen, smoothstep(0.24, 0.85, max(up, 0.0)));

      // Soft nocturnal clouds drifting silently across the moonlight
      vec2 cUv = d.xz / max(0.24 + abs(up), 0.26);
      float cl = fFbm(cUv * 1.4 + vec2(uTime * 0.008, -uTime * 0.004));
      col += vec3(0.045, 0.095, 0.105) * smoothstep(0.45, 0.82, cl) * smoothstep(0.02, 0.32, up) * 0.65;

      // Crisp starfield
      float hMask = smoothstep(0.03, 0.24, up);
      float s1 = fStars(cUv * 26.0 + 3.7, 0.885);
      float s2 = fStars(cUv * 13.0 - 11.2, 0.925);
      col += (vec3(0.76, 0.96, 0.92) * s1 * 0.85 + vec3(1.0, 0.96, 0.86) * s2 * 1.2) * hMask;

      // Full serene silver-opal moon hanging straight north behind the Elder Pine & Spring
      vec3 mDir = normalize(vec3(-0.08, 0.38, -0.92));
      float md = length(d - mDir);
      float disc = 1.0 - smoothstep(0.095, 0.100, md);
      float halo = exp(-md * md * 28.0);
      float crater = fFbm((d - mDir).xy * 24.0 + 3.2);
      vec3 mFace = mix(vec3(0.68, 0.78, 0.82), vec3(0.95, 0.98, 0.96), smoothstep(0.32, 0.76, crater));
      col += vec3(0.18, 0.36, 0.34) * halo * 0.72;
      col += mFace * disc * 0.96;

      // Distant pine-ridge horizon silhouette wrapping seamlessly 360°
      float ridgeH = 0.045 + 0.065 * fFbm(d.xz * 3.8 + vec2(1.9, -4.2))
                   + 0.022 * abs(sin(d.x * 19.0 + d.z * 14.0));
      float mtn = 1.0 - smoothstep(ridgeH - 0.008, ridgeH + 0.006, up);
      col = mix(col, vec3(0.018, 0.038, 0.044), mtn * smoothstep(-0.22, 0.02, up));

      // Ground mist band softening mountain base
      float fog = exp(-pow(up / 0.095, 2.0));
      col = mix(col, vec3(0.058, 0.122, 0.118), fog * 0.58);
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  // Textured nocturnal forest ground & pine bark with moonlit canopy dappling + warm lantern glow!
  Effect.ShadersStore.forestSolidVertexShader = `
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
  Effect.ShadersStore.forestSolidFragmentShader = `
    precision highp float;
    uniform sampler2D uTex;
    uniform vec3 uTint;
    uniform vec3 uEmissive;
    uniform float uTile;
    uniform vec3 uCameraPos;
    varying vec3 vWorldPos;
    varying vec3 vNormal;
    varying vec2 vUV;
    void main() {
      vec3 tex = texture2D(uTex, vUV * uTile).rgb;
      vec3 N = normalize(vNormal);
      vec3 V = normalize(uCameraPos - vWorldPos);
      vec3 moonL = normalize(vec3(-0.08, 0.55, -0.82));
      float ndl = max(dot(N, moonL), 0.0);
      float skyUp = 0.5 + 0.5 * N.y;

      // Soft warm amber lanterns stationed around the gate clearing, spring & elder pine
      float wGlow = 0.0;
      vec3 d1 = vec3(-260.0, 2.0, -246.5) - vWorldPos; wGlow += 1.0 / (1.0 + dot(d1, d1) * 0.032);
      vec3 d2 = vec3(-260.0, 2.2, -264.5) - vWorldPos; wGlow += 1.0 / (1.0 + dot(d2, d2) * 0.025);
      vec3 d3 = vec3(-243.0, 2.4, -269.5) - vWorldPos; wGlow += 1.0 / (1.0 + dot(d3, d3) * 0.030);

      vec3 light = mix(vec3(0.08, 0.14, 0.15), vec3(0.24, 0.36, 0.42), skyUp)
                 + vec3(0.58, 0.78, 0.80) * ndl * 0.62
                 + vec3(0.86, 0.58, 0.28) * wGlow * 0.52;
      float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.14;
      vec3 col = tex * uTint * light + uEmissive + vec3(0.32, 0.64, 0.60) * rim;

      float dist = length(uCameraPos - vWorldPos);
      float fog = 1.0 - exp(-pow(dist * 0.015, 2.0));
      col = mix(col, vec3(0.058, 0.122, 0.118), clamp(fog, 0.0, 1.0));
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  // Reflective moonlit forest spring pool
  Effect.ShadersStore.forestWaterVertexShader = `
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
  Effect.ShadersStore.forestWaterFragmentShader = `
    precision highp float;
    uniform float uTime;
    uniform vec3 uCameraPos;
    varying vec3 vWorldPos;
    void main() {
      vec2 rel = vWorldPos.xz - vec2(-260.0, -265.2);
      float r = length(rel);
      vec2 rip = normalize(rel + vec2(0.001)) * sin(r * 5.2 - uTime * 1.4) * 0.03;
      vec3 N = normalize(vec3(rip.x, 1.0, rip.y));
      vec3 V = normalize(uCameraPos - vWorldPos);
      vec3 R = reflect(-V, N);
      vec3 mDir = normalize(vec3(-0.08, 0.38, -0.92));
      float gl = pow(max(dot(R, mDir), 0.0), 64.0) * 1.4 + pow(max(dot(R, mDir), 0.0), 12.0) * 0.25;
      float fres = 0.12 + 0.88 * pow(1.0 - max(dot(N, V), 0.0), 3.0);
      vec3 base = vec3(0.012, 0.042, 0.048);
      vec3 sky = vec3(0.08, 0.20, 0.22) + vec3(0.76, 0.94, 0.90) * gl;
      vec3 col = mix(base, sky, fres * 0.85);
      // Soft glowing teal edge moss reflection hugging spring bank
      float edge = smoothstep(2.1, 3.0, r);
      col += vec3(0.16, 0.48, 0.38) * edge * 0.30;
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  // Warm emerald-amber wandering fireflies drifting gently between the pines
  Effect.ShadersStore.forestFireflyVertexShader = `
    precision highp float;
    attribute vec3 position;
    attribute vec3 normal; // (size, speed, phase)
    attribute vec2 uv;
    attribute vec4 color;  // (r, g, b, wanderR)
    uniform mat4 viewProjection;
    uniform vec3 uCameraPos;
    uniform float uTime;
    varying vec2 vUV;
    varying vec3 vCol;
    varying float vAlpha;
    void main() {
      float size = normal.x;
      float spd = normal.y;
      float ph = normal.z;
      float wr = color.a;
      vec3 base = position;
      base.x += sin(uTime * spd + ph * 17.0) * wr;
      base.z += cos(uTime * spd * 0.82 + ph * 23.0) * wr;
      base.y += sin(uTime * spd * 1.35 + ph * 11.0) * 0.55;

      vec3 fwd = normalize(uCameraPos - base);
      vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), fwd));
      vec3 up = cross(fwd, right);
      vec2 c = uv - 0.5;
      vec3 wp = base + right * (c.x * size) + up * (c.y * size);

      vUV = uv;
      vCol = color.rgb;
      vAlpha = 0.25 + 0.75 * pow(0.5 + 0.5 * sin(uTime * (2.0 + spd * 3.0) + ph * 43.0), 2.5);
      gl_Position = viewProjection * vec4(wp, 1.0);
    }
  `;
  Effect.ShadersStore.forestFireflyFragmentShader = `
    precision highp float;
    varying vec2 vUV;
    varying vec3 vCol;
    varying float vAlpha;
    void main() {
      float d = length(vUV - 0.5) * 2.0;
      float core = exp(-d * d * 6.0);
      gl_FragColor = vec4(vCol * core * vAlpha, core * vAlpha);
    }
  `;
}

function addPineTree(barkBuf, needleBuf, x, z, h, r, rng, layers = 6) {
  const y = getForestFloorHeight(x, z) - 0.14;
  // Slightly curved tapered trunk rooted solidly into moss
  barkBuf.addLathe(x, y, z, [[r * 0.21, 0], [r * 0.13, h * 0.25], [r * 0.08, h * 0.65], [0.025, h * 0.96]], 6);
  // Multi-tiered overlapping sweeping spruce bough skirts tapering organically to spire tip
  for (let i = 0; i < layers; i++) {
    const t = i / (layers - 1);
    const ly = y + h * (0.14 + t * 0.72);
    const lr = r * (1.28 - t * 0.80) * (0.90 + rng() * 0.22);
    const lh = (h / layers) * 2.05;
    const ox = (rng() - 0.5) * 0.16;
    const oz = (rng() - 0.5) * 0.16;
    needleBuf.addLathe(x + ox, ly, z + oz, [
      [lr * 0.72, -0.18], [lr, 0.08], [lr * 0.64, lh * 0.42], [lr * 0.28, lh * 0.78], [0.03, lh],
    ], 7, { capBottom: true, capTop: true });
  }
}

function addLanternPost(ironBuf, glowBuf, x, z) {
  const y = getForestFloorHeight(x, z);
  ironBuf.addLathe(x, y, z, [[0.14, 0], [0.08, 0.18], [0.055, 2.35], [0.09, 2.48]], 6);
  ironBuf.addStrut([x, y + 2.32, z], [x + 0.36, y + 2.32, z], 0.035, 0.030, 5);
  ironBuf.addBox(x + 0.36, y + 2.08, z, 0.18, 0.04, 0.18, 0, 1.0, 0.0);
  glowBuf.addBox(x + 0.36, y + 1.94, z, 0.13, 0.24, 0.13, 0, 1.0, 0.0);
  ironBuf.addBox(x + 0.36, y + 1.80, z, 0.16, 0.035, 0.16, 0, 1.0, 0.0);
}

export function buildForest(scene, sharedTex = null) {
  registerForestShaders();
  const rng = createRng(7331);
  const { CENTER_X: CX, CENTER_Z: CZ, CLEARINGS: CL, PATHS, SPRING_POOL: SP, RETURN_PORTAL: RP } = FOREST;
  const meshes = [];

  const groundTex = new Texture('./textures/forest_ground.jpg', scene, false, true, Texture.TRILINEAR_SAMPLINGMODE);
  groundTex.wrapU = groundTex.wrapV = Texture.WRAP_ADDRESSMODE;
  const barkTex = new Texture('./textures/forest_bark.jpg', scene, false, true, Texture.TRILINEAR_SAMPLINGMODE);
  barkTex.wrapU = barkTex.wrapV = Texture.WRAP_ADDRESSMODE;
  const mossTex = sharedTex?.necroGraveMoss ?? (() => {
    const t = new Texture('./textures/necro_grave_moss.jpg', scene, false, true, Texture.TRILINEAR_SAMPLINGMODE);
    t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE;
    return t;
  })();
  const stoneTex = sharedTex?.necroSlate ?? (() => {
    const t = new Texture('./textures/necropolis_paving.jpg', scene, false, true, Texture.TRILINEAR_SAMPLINGMODE);
    t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE;
    return t;
  })();

  const makeSolid = (name, tex, tint, tile = 1.0, emissive = '#000000') => {
    const m = new ShaderMaterial(name, scene, { vertex: 'forestSolid', fragment: 'forestSolid' }, {
      attributes: ['position', 'normal', 'uv'],
      uniforms: ['world', 'viewProjection', 'uTint', 'uEmissive', 'uTile', 'uCameraPos'],
      samplers: ['uTex'],
    });
    m.setTexture('uTex', tex);
    m.setColor3('uTint', Color3.FromHexString(tint));
    m.setColor3('uEmissive', Color3.FromHexString(emissive));
    m.setFloat('uTile', tile);
    m.backFaceCulling = false;
    return m;
  };

  const skyMat = new ShaderMaterial('mat_forestSky', scene, { vertex: 'forestSky', fragment: 'forestSky' }, {
    attributes: ['position'],
    uniforms: ['world', 'viewProjection', 'uTime'],
  });
  skyMat.backFaceCulling = false;

  const groundMat = makeSolid('mat_forestGround', groundTex, '#b8ccc2', 42.0);
  const barkMat = makeSolid('mat_forestBark', barkTex, '#c8b4a4', 2.0);
  const needleMat = makeSolid('mat_forestNeedles', groundTex, '#357458', 2.4);
  const stoneMat = makeSolid('mat_forestStone', mossTex, '#6f827c', 1.8);
  const ironMat = makeSolid('mat_forestIron', stoneTex, '#32383e', 1.2);
  const amberMat = makeSolid('mat_forestAmber', stoneTex, '#ffd48a', 1.0, '#ffae4c');

  const poolMat = new ShaderMaterial('mat_forestPool', scene, { vertex: 'forestWater', fragment: 'forestWater' }, {
    attributes: ['position'],
    uniforms: ['world', 'viewProjection', 'uTime', 'uCameraPos'],
  });
  poolMat.backFaceCulling = false;

  const fireflyMat = new ShaderMaterial('mat_forestFireflies', scene, { vertex: 'forestFirefly', fragment: 'forestFirefly' }, {
    attributes: ['position', 'normal', 'uv', 'color'],
    uniforms: ['viewProjection', 'uCameraPos', 'uTime'],
    needAlphaBlending: true,
  });
  fireflyMat.backFaceCulling = false;
  fireflyMat.disableDepthWrite = true;
  fireflyMat.alphaMode = Constants.ALPHA_ADD;

  // 1. Seamless 360° moonlit forest night sky dome
  const skyDome = new Mesh('forest_skyDome', scene);
  {
    const vd = new VertexData();
    const pos = [], idx = [];
    const lat = 18, lon = 32, rad = 280;
    for (let i = 0; i <= lat; i++) {
      const th = (i / lat) * PI, st = Math.sin(th), ct = Math.cos(th);
      for (let j = 0; j <= lon; j++) {
        const ph = (j / lon) * PI * 2;
        pos.push(Math.cos(ph) * st * rad, ct * rad, Math.sin(ph) * st * rad);
      }
    }
    const stride = lon + 1;
    for (let i = 0; i < lat; i++) for (let j = 0; j < lon; j++) {
      const a = i * stride + j, b = a + stride;
      idx.push(a, a + 1, b + 1, a, b + 1, b);
    }
    vd.positions = pos; vd.indices = idx;
    vd.applyToMesh(skyDome);
    skyDome.position.set(CX, 0, CZ);
    skyDome.material = skyMat;
    skyDome.isPickable = false;
    skyDome.freezeWorldMatrix();
    meshes.push(skyDome);
  }

  // 2. Gently undulating mossy forest floor (subdivided grid matching getForestFloorHeight!)
  const groundMesh = new Mesh('forest_ground', scene);
  {
    const N = 40, span = 220, half = span * 0.5;
    const pos = [], norm = [], uvs = [], idx = [];
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const x = CX - half + (i / N) * span;
      const z = CZ - half + (j / N) * span;
      const y = getForestFloorHeight(x, z);
      const eps = 0.6;
      const gx = getForestFloorHeight(x + eps, z) - getForestFloorHeight(x - eps, z);
      const gz = getForestFloorHeight(x, z + eps) - getForestFloorHeight(x, z - eps);
      const l = Math.hypot(-gx, eps * 2, -gz) || 1;
      pos.push(x, y, z);
      norm.push(-gx / l, (eps * 2) / l, -gz / l);
      uvs.push(i / N, j / N);
    }
    const s = N + 1;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const a = j * s + i, b = a + s;
      idx.push(a, b + 1, a + 1, a, b, b + 1);
    }
    const vd = new VertexData();
    vd.positions = pos; vd.normals = norm; vd.uvs = uvs; vd.indices = idx;
    vd.applyToMesh(groundMesh);
    groundMesh.material = groundMat;
    groundMesh.isPickable = false;
    groundMesh.freezeWorldMatrix();
    meshes.push(groundMesh);
  }

  // 3. Mirror moonlit spring oval pond
  const poolMesh = new Mesh('forest_springPool', scene);
  {
    const segs = 28;
    const pos = [SP.x, 0.03, SP.z];
    const idx = [];
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * PI * 2;
      pos.push(SP.x + Math.cos(a) * SP.rx, 0.03, SP.z + Math.sin(a) * SP.rz);
    }
    for (let i = 1; i <= segs; i++) idx.push(0, i + 1, i);
    const vd = new VertexData();
    vd.positions = pos; vd.indices = idx;
    vd.applyToMesh(poolMesh);
    poolMesh.material = poolMat;
    poolMesh.isPickable = false;
    poolMesh.freezeWorldMatrix();
    meshes.push(poolMesh);
  }

  // 4. Static props GeoBuilders
  const barkBuf = new GeoBuilder('forest_bark', null);
  const needleBuf = new GeoBuilder('forest_needles', null);
  const stoneBuf = new GeoBuilder('forest_stone', null);
  const ironBuf = new GeoBuilder('forest_iron', null);
  const glowBuf = new GeoBuilder('forest_glow', null);

  // Winding flat mossy stone path from Gate Clearing -> Moonlit Spring -> Elder Pine
  for (const p of PATHS) {
    const steps = 6;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const sx = p.x0 + (p.x1 - p.x0) * t + Math.sin(t * PI) * 0.45;
      const sz = p.z0 + (p.z1 - p.z0) * t;
      const sy = getForestFloorHeight(sx, sz);
      stoneBuf.addBox(sx, sy + 0.02, sz, 1.45 + rng() * 0.5, 0.09, 1.05 + rng() * 0.35, rng() * 0.4 - 0.2, 1.5, 0.0);
    }
  }
  // Stepping ring around the Moonlit Spring + mossy wooden footbridge log + Owl Shrine stele
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * PI * 2;
    const rx = SP.x + Math.cos(a) * (SP.rx + 0.35);
    const rz = SP.z + Math.sin(a) * (SP.rz + 0.35);
    stoneBuf.addLathe(rx, getForestFloorHeight(rx, rz) - 0.08, rz, [[0.55, 0], [0.48, 0.24], [0.18, 0.34]], 5);
  }
  // Carved forest shrine stele facing south over the spring pool
  stoneBuf.addBox(-260.0, 1.05, -270.4, 1.35, 2.25, 0.56, 0, 1.5, 0.0);
  stoneBuf.addBox(-260.0, 2.25, -270.4, 1.55, 0.22, 0.68, 0, 1.5, 0.0);
  glowBuf.addLathe(-260.0, 1.15, -270.06, [[0.01, 0], [0.18, 0.16], [0.01, 0.36]], 6, { capBottom: true, capTop: true });
  // Ancient mossy log bridge resting softly at the north-east bank
  barkBuf.addSweptTube([[-263.4, 0.16, -264.6], [-261.2, 0.28, -264.1], [-259.2, 0.18, -263.6]], 0.24, { sides: 7, capEnd: true });

  // Standing ring of 6 mossy rune menhirs guarding the Gate Clearing (leaving north path to spring wide open!)
  for (const ang of [0.35, 1.05, 2.09, 2.79, 3.85, 5.58]) {
    const mx = CL.gate.x + Math.cos(ang) * 7.2;
    const mz = CL.gate.z + Math.sin(ang) * 7.2;
    // Never obstruct the northern stone path or southern portal threshold!
    if (Math.abs(mx - RP.x) < 3.4) continue;
    const my = getForestFloorHeight(mx, mz) - 0.14;
    const mh = 2.0 + rng() * 1.3;
    stoneBuf.addLathe(mx, my, mz, [[0.50, 0], [0.56, mh * 0.38], [0.36, mh * 0.82], [0.09, mh]], 6);
  }

  // Warm iron lanterns guiding the player along the moonlit clearings
  addLanternPost(ironBuf, glowBuf, -262.6, -249.4);
  addLanternPost(ironBuf, glowBuf, -257.4, -249.4);
  addLanternPost(ironBuf, glowBuf, -262.8, -261.2);
  addLanternPost(ironBuf, glowBuf, -257.2, -261.2);
  addLanternPost(ironBuf, glowBuf, -247.0, -268.0);
  addLanternPost(ironBuf, glowBuf, -240.0, -266.2);

  // Colossal Elder Pine crowning the east clearing (gnarled roots + sweeping forked boughs + organic bough canopy!)
  {
    const ex = CL.elder.x, ez = CL.elder.z;
    const ey = getForestFloorHeight(ex, ez) - 0.2;
    barkBuf.addLathe(ex, ey, ez, [[1.35, 0], [0.92, 1.8], [0.70, 5.2], [0.52, 9.6], [0.24, 14.5], [0.08, 17.5]], 9);
    for (let r = 0; r < 6; r++) {
      const ra = (r * PI * 2) / 6;
      barkBuf.addSweptTube([
        [ex + Math.cos(ra) * 0.55, ey + 1.3, ez + Math.sin(ra) * 0.55],
        [ex + Math.cos(ra) * 1.85, ey + 0.45, ez + Math.sin(ra) * 1.85],
        [ex + Math.cos(ra) * 2.9, ey - 0.05, ez + Math.sin(ra) * 2.9],
      ], 0.26, { sides: 6, smooth: true, capEnd: true });
      // Heavy gnarled main boughs reaching out from the upper trunk into lush drooping needle clusters
      const ba = ra + 0.3;
      const bTipX = ex + Math.cos(ba) * 3.85;
      const bTipZ = ez + Math.sin(ba) * 3.85;
      barkBuf.addSweptTube([
        [ex + Math.cos(ba) * 0.35, ey + 4.5 + (r % 2) * 0.85, ez + Math.sin(ba) * 0.35],
        [ex + Math.cos(ba) * 2.15, ey + 5.6 + (r % 2) * 0.65, ez + Math.sin(ba) * 2.15],
        [bTipX, ey + 5.2 + (r % 2) * 0.9, bTipZ],
      ], 0.21, { sides: 6, smooth: true, capEnd: true });
      needleBuf.addLathe(bTipX, ey + 4.9 + (r % 2) * 0.9, bTipZ, [
        [1.9, -0.15], [2.45, 0.32], [1.65, 1.05], [0.55, 1.75], [0.06, 2.1],
      ], 7, { capBottom: true, capTop: true });
    }
    for (let l = 0; l < 5; l++) {
      const ly = ey + 7.2 + l * 2.05;
      const lr = 5.4 - l * 0.88;
      needleBuf.addLathe(ex, ly, ez, [[lr * 0.78, -0.25], [lr, 0.22], [lr * 0.68, 1.25], [lr * 0.30, 2.3], [0.08, 2.95]], 9, { capBottom: true, capTop: true });
    }
    // Small glowing rune offerings resting between the elder pine roots
    for (let r = 0; r < 3; r++) {
      const ra = r * 2.1 + 0.4;
      glowBuf.addLathe(ex + Math.cos(ra) * 2.2, ey + 0.22, ez + Math.sin(ra) * 2.2, [[0.01, 0], [0.10, 0.08], [0.01, 0.20]], 6, { capBottom: true, capTop: true });
    }
  }

  // 116 layered nocturnal pines & spruces forming a rich deep forest wall around all clearings!
  const placed = [];
  for (let i = 0; i < 360 && placed.length < 116; i++) {
    const a = rng() * PI * 2;
    const dist = 9.5 + rng() * 44.0;
    const tx = CX + Math.cos(a) * dist;
    const tz = CZ + Math.sin(a) * dist;
    // Keep clearings, paths & narrow north moonlit vista clear!
    let clear = true;
    for (const cl of Object.values(CL)) {
      if (Math.hypot(tx - cl.x, tz - cl.z) < cl.r + 1.2) { clear = false; break; }
    }
    if (clear && Math.abs(tx - CX) < 4.6 && tz < -241 && tz > -280) clear = false;
    if (clear && Math.abs(tz - (-267)) < 3.6 && tx > -262 && tx < -242) clear = false;
    if (!clear) continue;
    if (placed.some(([px, pz]) => Math.hypot(tx - px, tz - pz) < 2.8)) continue;
    placed.push([tx, tz]);
    const th = 7.2 + rng() * 10.5;
    const tr = 1.65 + rng() * 1.35;
    addPineTree(barkBuf, needleBuf, tx, tz, th, tr, rng, 6 + (i % 2));
  }

  for (const [buf, mat] of [
    [barkBuf, barkMat], [needleBuf, needleMat], [stoneBuf, stoneMat], [ironBuf, ironMat], [glowBuf, amberMat],
  ]) {
    const m = buf.toMesh(scene, mat, { freezeWorldMatrix: true });
    if (m) { m.isPickable = false; meshes.push(m); }
  }

  // 5. Exact twin Star Portal in the Gate Clearing (emerald-moonlit starry veil, NO rear stele!)
  const makeTwinMat = (name, url, repeat, tintHex, texKey) => {
    const t = sharedTex?.[texKey] ?? (() => {
      const nt = new Texture(url, scene, false, true, Texture.TRILINEAR_SAMPLINGMODE);
      nt.wrapU = nt.wrapV = repeat ? Texture.WRAP_ADDRESSMODE : Texture.CLAMP_ADDRESSMODE;
      return nt;
    })();
    return makeSolid(name, t, tintHex, 1.0);
  };
  const twinMats = {
    necroPortalFrame: makeTwinMat('mat_forestTwinFrame', './textures/necro_portal_frame.jpg', true, '#b6c6c4', 'necroPortalFrame'),
    necroPortalGlyphs: makeTwinMat('mat_forestTwinGlyphs', './textures/necro_portal_glyphs.jpg', false, '#bed0cb', 'necroPortalGlyphs'),
    necroWroughtIron: makeTwinMat('mat_forestTwinIron', './textures/necro_wrought_iron.jpg', true, '#848e8e', 'necroWroughtIron'),
    necroBell: makeTwinMat('mat_forestTwinBronze', './textures/necropolis_bell.jpg', true, '#e0ba82', 'necroBell'),
    necroSlate: makeTwinMat('mat_forestTwinSlate', './textures/necropolis_paving.jpg', true, '#a4b2b0', 'necroSlate'),
  };
  const forestVeilMat = new ShaderMaterial('mat_forestReturnVeil', scene, 'necroWater', {
    attributes: ['position', 'uv'],
    uniforms: ['world', 'viewProjection', 'uTime', 'uCameraPos', 'uStarVisibility', 'uPortalLive', 'uTintA', 'uTintB'],
    samplers: ['uPortalTex'],
  });
  forestVeilMat.backFaceCulling = false;
  forestVeilMat.setFloat('uStarVisibility', 1);
  forestVeilMat.setFloat('uPortalLive', 0);
  forestVeilMat.setColor3('uTintA', Color3.FromHexString('#124e8a'));
  forestVeilMat.setColor3('uTintB', Color3.FromHexString('#38b8e0'));
  forestVeilMat.setTexture('uPortalTex', groundTex);

  const pBufs = {
    necroPortalFrame: new GeoBuilder('forest_twinFrame', null),
    necroPortalGlyphs: new GeoBuilder('forest_twinGlyphs', null),
    necroWroughtIron: new GeoBuilder('forest_twinIron', null),
    necroBell: new GeoBuilder('forest_twinBronze', null),
    necroSlate: new GeoBuilder('forest_twinSlate', null),
    necroWater: new GeoBuilder('forest_returnVeil', null),
  };
  emitStarPortalArch(pBufs, RP.x, RP.y, RP.z, -1, { backStele: false, withWater: true });
  for (const k of ['necroPortalFrame', 'necroPortalGlyphs', 'necroWroughtIron', 'necroBell', 'necroSlate']) {
    const pm = pBufs[k].toMesh(scene, twinMats[k], { freezeWorldMatrix: true });
    if (pm) { pm.isPickable = false; meshes.push(pm); }
  }
  const fVeilMesh = pBufs.necroWater.toMesh(scene, forestVeilMat, { freezeWorldMatrix: true });
  if (fVeilMesh) { fVeilMesh.isPickable = false; meshes.push(fVeilMesh); }
  // Twin amber votive flames in the pedestal bowls framing the mossy forest return gate
  const fOrbBuf = new GeoBuilder('forest_portalOrbs', null);
  for (const s of [-1, 1]) {
    fOrbBuf.addLathe(RP.x + s * 1.96, RP.y + 0.96, RP.z - 0.64, [[0.02, 0], [0.088, 0.08], [0.095, 0.15], [0.01, 0.30]], 8, { capBottom: true, capTop: true });
  }
  const fOrbMesh = fOrbBuf.toMesh(scene, amberMat, { freezeWorldMatrix: true });
  if (fOrbMesh) { fOrbMesh.isPickable = false; meshes.push(fOrbMesh); }

  // 6. 280 wandering golden-emerald forest fireflies drifting softly beneath the pines
  const ffBuf = new GeoBuilder('forest_fireflies', null);
  for (let i = 0; i < 280; i++) {
    const a = rng() * PI * 2;
    const r = Math.sqrt(rng()) * 28.0;
    const fx = CX + Math.cos(a) * r;
    const fz = CZ - 2.0 + Math.sin(a) * r;
    const fy = getForestFloorHeight(fx, fz) + 0.45 + rng() * 3.8;
    const size = 0.09 + rng() * 0.12;
    const spd = 0.45 + rng() * 0.65;
    const ph = rng();
    const wr = 0.45 + rng() * 0.95;
    const col = i % 3 === 0 ? [0.64, 1.0, 0.72] : [1.0, 0.92, 0.48];
    const base = ffBuf.positions.length / 3;
    for (let k = 0; k < 4; k++) {
      ffBuf.positions.push(fx, fy, fz);
      ffBuf.normals.push(size, spd, ph);
      ffBuf.colors.push(col[0], col[1], col[2], wr);
    }
    ffBuf.uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
    ffBuf.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const ffMesh = ffBuf.toMesh(scene, fireflyMat, { freezeWorldMatrix: true });
  if (ffMesh) {
    ffMesh.alphaIndex = 8;
    ffMesh.isPickable = false;
    ffMesh.alwaysSelectAsActiveMesh = true;
    meshes.push(ffMesh);
  }

  return {
    meshes,
    returnVeilMat: forestVeilMat,
    update(time, cameraPos) {
      skyMat.setFloat('uTime', time);
      groundMat.setVector3('uCameraPos', cameraPos);
      barkMat.setVector3('uCameraPos', cameraPos);
      needleMat.setVector3('uCameraPos', cameraPos);
      stoneMat.setVector3('uCameraPos', cameraPos);
      ironMat.setVector3('uCameraPos', cameraPos);
      amberMat.setVector3('uCameraPos', cameraPos);
      poolMat.setFloat('uTime', time);
      poolMat.setVector3('uCameraPos', cameraPos);
      fireflyMat.setFloat('uTime', time);
      fireflyMat.setVector3('uCameraPos', cameraPos);
      forestVeilMat.setFloat('uTime', time);
      forestVeilMat.setVector3('uCameraPos', cameraPos);
      for (const tm of Object.values(twinMats)) tm.setVector3('uCameraPos', cameraPos);
    },
  };
}

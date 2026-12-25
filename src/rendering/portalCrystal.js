import { Effect } from '@babylonjs/core/Materials/effect.js';
// The selector belongs to the crypt, not to whichever realm is selected.
export function registerPortalCrystal(){
  if(Effect.ShadersStore.portalCrystalVertexShader)return;
  Effect.ShadersStore.portalCrystalVertexShader = `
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
  Effect.ShadersStore.portalCrystalFragmentShader = `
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
}

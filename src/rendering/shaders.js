import { JOINT_GLSL } from '../world/castle/lampMotion.js';
import { LIGHT_ROOMS_GLSL } from './lightRooms.js';
import { CASTLE_MOON_GLSL } from './castleMoon.js';
import { SKY_CLOUD_GLSL, NIGHT_AIR } from './nightSky.js';
import { GROTTO as G } from '../world/grottoState.js';
import { PLANTER_BEDS as PB, CONS_FOUNTAIN as CF, CONS_TREE_BED as CT, CONS_BENCH as CB, CONS_FLOOR_POTS as CP, CONS_POT_FOOT_RATIO as PR, CONS_LANTERN_POSTS as LP } from '../world/conservatoryPlanters.js';
import { CLOISTER as C } from '../world/cloisterState.js';
import { NECROPOLIS as NEC, NECROPOLIS_RECTS as NR, NECROPOLIS_CRYPT_BAYS } from '../world/necropolisState.js';
import { WARD_VERTEX, wardFragment } from './wardShaders.js';
import { Effect } from '@babylonjs/core/Materials/effect.js';

import { LIGHT_CELL, LIGHT_SLOTS } from './lightGrid.js';

// The sky and masonry sample the same drifting banks along the view ray.
// Below the last bank, opacity reaches one: pier ends cannot silhouette
// against the lower hemisphere. The top is below all walkable floors here.
const ABYSS_GLSL = `
float bankHash(vec2 v){vec3 q=fract(vec3(v.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float bankNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(bankHash(i),bankHash(i+vec2(1.,0.)),f.x),mix(bankHash(i+vec2(0.,1.)),bankHash(i+1.),f.x),f.y);}
vec4 abyssMist(vec3 eye, vec3 ray, float depth, float time) {
  float down=max(-ray.y,.0001);
  float hit=clamp((eye.y+12.0)/down,0.0,depth);
  vec2 p=(eye+ray*hit).xz,wind=vec2(.044,-.012)*time;
  float a=bankNoise(p*.044+wind),b=bankNoise(p*.113+vec2(5.8,-4.1)+a*2.3-wind*.71);
  float drift=a*1.33+b*.67-1.;
  float below=-(eye.y+ray.y*depth);
  // Hide the foot of each escarpment before the end of its geometry.
  float layer=smoothstep(7.8,17.0,below+drift*.6);
  float deep=smoothstep(13.0,20.0,below);
  float opaque=1.0-(1.0-layer*.96)*(1.0-deep);
  float rind=bankNoise(p*.26+vec2(a,b)*2.+wind*.32);
  float fold=smoothstep(.08,.81,a*.59+b*.33+rind*.08);
  vec3 ink=mix(vec3(.036,.045,.072),vec3(.105,.129,.177),fold);
  return vec4(ink,opaque);
}
`;

// Shared lighting & atmosphere block (GLSL ES 1.00 compatible)
const WORLD_LIGHTING_GLSL = `
uniform vec3 uCameraPos;
uniform float uTime;
uniform float uContactAO;
uniform float uCloudShadows;
uniform float uBumpStrength;
uniform float uSpecStrength;
uniform float uSpecPower;
uniform float uRoughMix;
uniform float uEmissiveGain;
uniform float uCrystalGloss;
uniform vec3 uEmissiveTint;
uniform float uClipY;
uniform float uReceiveCookie;
uniform vec3 uFogColor;
uniform vec3 uMistColor;
uniform float uFogDensity;
uniform vec3 uAmbientSky;
uniform vec3 uAmbientGround;
uniform vec3 uMoonDir;
uniform vec3 uMoonColor;
uniform vec3 uLightGridMin;
uniform vec3 uLightGridDims;
uniform vec2 uLightGridTexSize;
uniform float uLightGridStride;
uniform float uLightAtlasWidth;
uniform sampler2D uMasonryDepth;
${CASTLE_MOON_GLSL}
uniform sampler2D uLightGrid;
uniform sampler2D uLightAtlas;
uniform vec4 uTorchPosRange;
uniform vec4 uTorchColorInt;
uniform sampler2D uCookieTex;

vec3 computeBumpNormal(vec3 baseN, vec3 worldPos, vec2 uv, sampler2D tex, float strength) {
  if (strength <= 0.001) return normalize(baseN);
  #if defined(GL_OES_standard_derivatives) || (__VERSION__ >= 300)
    float h = dot(texture2D(tex, uv).rgb, vec3(0.299, 0.587, 0.114));
    vec3 dpdx = dFdx(worldPos);
    vec3 dpdy = dFdy(worldPos);
    float dhdx = dFdx(h);
    float dhdy = dFdy(h);
    vec3 r1 = cross(dpdy, baseN);
    vec3 r2 = cross(baseN, dpdx);
    float det = dot(dpdx, r1);
    if (abs(det) < 1e-6) return normalize(baseN);
    vec3 surfGrad = sign(det) * (dhdx * r1 + dhdy * r2);
    return normalize(abs(det) * baseN - strength * surfGrad);
  #else
    return normalize(baseN);
  #endif
}

// Analytic projected stained-glass moonlight from East & North apse windows
vec3 sampleMoonCookie(vec3 wp, vec3 N) {
  vec3 total = vec3(0.0);
  if (uReceiveCookie < 0.5 || wp.z < -8.05) return total;

  // 1) East windows (x = 5.0, z centers -5.4, 0.0, 5.4) projecting inward-down-west
  vec3 rayE = normalize(vec3(0.66, 0.62, 0.24));
  float ndlE = max(dot(N, rayE), 0.0);
  if (ndlE > 0.02 && wp.x < 5.05 && wp.x > -4.2) {
    float t = (5.0 - wp.x) / rayE.x;
    if (t > 0.0 && t < 15.0) {
      vec3 hit = wp + rayE * t;
      if (hit.y > 1.38 && hit.y < 8.15) {
        // Check nearest of 3 east bays (-5.4, 0.0, 5.4)
        float cz = clamp(floor((hit.z + 2.7) / 5.4) * 5.4, -5.4, 5.4);
        float u = (hit.z - cz) / 3.1 + 0.5;
        float v = (hit.y - 1.35) / 6.75;
        if (u > 0.02 && u < 0.98 && v > 0.01 && v < 0.98) {
          vec4 ck = texture2D(uCookieTex, vec2(u, v));
          float fade = smoothstep(14.0, 1.5, t) * smoothstep(-3.8, 0.5, wp.x);
          total += ck.rgb * ck.a * ndlE * fade * 1.15;
        }
      }
    }
  }

  // 2) North apse central window (z = 11.7, x in -1.45..1.45) projecting onto dais & aisle
  vec3 rayN = normalize(vec3(0.06, 0.56, 0.82));
  float ndlN = max(dot(N, rayN), 0.0);
  if (ndlN > 0.02 && wp.z < 11.65 && wp.z > -3.0) {
    float t = (11.7 - wp.z) / rayN.z;
    if (t > 0.0 && t < 16.0) {
      vec3 hit = wp + rayN * t;
      float u = hit.x / 2.95 + 0.5;
      float v = (hit.y - 1.55) / 6.8;
      if (u > 0.02 && u < 0.98 && v > 0.01 && v < 0.98) {
        vec4 ck = texture2D(uCookieTex, vec2(u, v));
        float fade = smoothstep(15.5, 2.0, t);
        total += ck.rgb * ck.a * ndlN * fade * 1.35;
      }
    }
  }

  // 3) Apse flanking windows (canted ±38 deg) subtle jewel pool on dais
  vec3 rayNE = normalize(vec3(0.55, 0.56, 0.62));
  float ndlNE = max(dot(N, rayNE), 0.0);
  if (ndlNE > 0.02 && wp.z > 4.0 && wp.z < 11.6) {
    float dist = dot(vec2(3.6 - wp.x, 9.9 - wp.z), normalize(vec2(3.6, 2.8)));
    if (dist > 0.0 && dist < 9.0) {
      float t = dist / max(0.15, dot(rayNE.xz, normalize(vec2(3.6, 2.8))));
      vec3 hit = wp + rayNE * t;
      float along = dot(vec2(hit.x - 3.6, hit.z - 9.9), normalize(vec2(2.8, -3.6)));
      float u = along / 2.46 + 0.5;
      float v = (hit.y - 1.55) / 6.5;
      if (u > 0.02 && u < 0.98 && v > 0.01 && v < 0.98) {
        vec4 ck = texture2D(uCookieTex, vec2(u, v));
        total += ck.rgb * ck.a * ndlNE * smoothstep(10.0, 1.0, t) * 0.85;
      }
    }
  }
  return total;
}

// Cover the entire lower court and outer masonry shell, not just the central
// aisle. Keep neighboring Conservatory/Observatory palettes out of the arcades.
float necropolisMask(vec3 p) {
  return smoothstep(6.2,7.45,p.x)*(1.0-smoothstep(40.6,42.2,p.x))
    *smoothstep(-59.5,-57.5,p.z)*(1.0-smoothstep(-30.0,-21.8,p.z));
}

// These bounds follow the solid masonry rather than surface height at the
// spring line. The crypt crown is still indoors, as are its rear wall peaks.
float necropolisShelter(vec3 p) {
  float galleryX=max(1.-smoothstep(13.38,14.03,p.x),smoothstep(33.97,34.62,p.x));
  float galleryZ=smoothstep(-46.36,-46.17,p.z)*(1.-smoothstep(-31.65,-31.21,p.z));
  float gallery=(1.-smoothstep(-2.46,-2.27,p.y))*galleryX*galleryZ;
  float vault=(1.-smoothstep(-1.78,-1.29,p.y))*(1.-smoothstep(-47.38,-46.40,p.z));
  return max(gallery,vault);
}

// Upward shimmering sapphire-cyan water caustics projected from the Star Basin
// onto the central Crypt vault, piers, rear relief tablet, and wet stone curb.
vec3 necroBasinCaustics(vec3 wp, vec3 N, float time) {
  if (wp.z > -46.1 || wp.z < -57.3 || wp.x < 20.1 || wp.x > 27.9 || wp.y > -0.6 || wp.y < -7.35) return vec3(0.0);
  vec2 c = wp.xz - vec2(24.0, -51.6);
  float horiz = 1.0 - smoothstep(1.35, 4.1, length(c));
  float vert = 1.0 - smoothstep(0.4, 5.9, wp.y + 6.9);
  float edgeZ = smoothstep(-46.1, -47.2, wp.z);
  float face = clamp(-N.y * 0.85 + abs(N.z) * 0.55 + abs(N.x) * 0.42 + 0.16, 0.0, 1.0);
  vec2 p = wp.xz * 0.92 + wp.y * vec2(0.37, -0.31);
  vec2 a = p * 2.75 + vec2(time * 0.48, -time * 0.34);
  vec2 b = p * 3.65 + vec2(-time * 0.41, time * 0.52);
  float w1 = sin(a.x + sin(a.y * 1.4 + time * 0.72));
  float w2 = sin(b.y + cos(b.x * 1.25 - time * 0.86));
  float net = pow(clamp(1.0 - abs(w1 + w2) * 0.5, 0.0, 1.0), 4.2);
  float shimmer = 0.78 + 0.22 * sin(time * 1.9 + wp.x * 1.4 - wp.z * 1.1);
  return vec3(0.24, 0.56, 1.0) * net * horiz * vert * edgeZ * face * shimmer * 0.92;
}

// The nearest planter footprint, not a projected circular stain. Using the
// actual plinth dimensions keeps the falloff on the paving and low stonework.
float conservatoryContact(vec3 p) {
  float dz=min(abs(p.z-(${PB.zNorth.toFixed(2)})),abs(p.z-(${PB.zSouth.toFixed(2)})));
  vec2 edge=vec2(abs(abs(p.x)-${PB.x.toFixed(2)}),dz)-vec2(${(PB.w*.5+PB.plinthOverhang-.009).toFixed(3)},${(PB.d*.5+PB.plinthOverhang-.009).toFixed(3)});
  float gap=length(max(edge,vec2(0.)));
  float beds=(1.-smoothstep(.012,.33,gap))*(1.-smoothstep(.024,.25,p.y));
  vec2 q=p.xz;
  float basin=1.-smoothstep(.02,.37,length(q-vec2(${CF.x.toFixed(2)},${CF.z.toFixed(2)}))-${CF.radius.toFixed(2)});
  float tree=1.-smoothstep(.02,.32,length(q-vec2(${CT.x.toFixed(2)},${CT.z.toFixed(2)}))-${(CT.radius+.08).toFixed(2)});
  vec2 feet=abs(q-vec2(${CB.x.toFixed(2)},${CB.z.toFixed(2)}))-vec2(${CB.legX.toFixed(2)},${CB.legZ.toFixed(2)});
  float bench=1.-smoothstep(.0,.16,length(feet)-${CB.legRadius.toFixed(3)});
  float pots=length(vec2(abs(p.x)-${LP.x.toFixed(2)},p.z-(${LP.z.toFixed(2)})))-${LP.radius.toFixed(2)};
  ${CP.map(([x,z,r])=>`pots=min(pots,length(q-vec2(${x.toFixed(2)},${z.toFixed(2)}))-${(r*PR).toFixed(3)});`).join('\n  ')}
  pots=1.-smoothstep(.012,.22,pots);
  // Skip the passage openings so no shadow runs across either threshold.
  float side=1.-smoothstep(.012,.28,7.28-abs(p.x));
  if(p.x<0.) side*=smoothstep(1.38,1.56,abs(p.z+22.20));
  float north=(1.-smoothstep(.02,.26,-15.4-p.z))*smoothstep(1.52,1.70,abs(p.x));
  float south=1.-smoothstep(.015,.27,p.z+28.88);
  float wall=max(side,max(north,south));
  float floorJoin=max(max(basin,tree),max(pots,max(bench,wall))) * (1.-smoothstep(.018,.23,p.y));
  return max(beds,floorJoin);
}

float boxGap2D(vec2 q, vec2 c, vec2 h) {
  vec2 d = abs(q - c) - h;
  return length(max(d, vec2(0.0)));
}

// Analytic contact AO in the burial bays, courtyard props, grave beds & gallery walls.
// Supplements baked vertex AO with zero extra render passes or depth halos.
float burialContact(vec3 p, vec3 n) {
  float hFloor = p.y + 7.20;
  float floorJoin = (1. - smoothstep(.02, .62, hFloor)) * (1. - smoothstep(.28, .84, n.y));
  vec2 q = p.xz;
  float wall = 1.;
  if (p.z < -46.24) {
    float gap = 8.;
    ${NECROPOLIS_CRYPT_BAYS.map(([x, r]) => `gap=min(gap,abs(abs(p.x-${x.toFixed(2)})-${r.toFixed(2)}));`).join('\n    ')}
    wall = min(gap, abs(p.z + 57.));
  } else {
    wall = min(abs(p.x - 8.), abs(p.x - 40.));
  }
  float floorEdge = (1. - smoothstep(.04, .78, wall)) * smoothstep(.55, .90, n.y);
  float rearJoint = (1. - smoothstep(.03, .45, abs(p.z + 57.))) * (1. - smoothstep(.04, .86, n.z));

  // Footprint contact shadows on courtyard & crypt paving (y ≈ -7.20)
  float floorMask = (1. - smoothstep(.02, .26, hFloor)) * smoothstep(.55, .90, n.y);
  float propGap = 99.;
  // 4 memorial grave-bed kerbs
  propGap = min(propGap, boxGap2D(q, vec2(16.90, -31.95), vec2(2.75, 1.10)));
  propGap = min(propGap, boxGap2D(q, vec2(32.075, -31.95), vec2(1.825, 1.10)));
  propGap = min(propGap, boxGap2D(q, vec2(15.15, -44.55), vec2(1.10, 1.20)));
  propGap = min(propGap, boxGap2D(q, vec2(32.825, -44.725), vec2(1.125, 1.025)));
  // Keeper tomb, bell shrine, star basin, bay 2/4 sarcophagi, ossuary shelves, benches & votive shelves
  propGap = min(propGap, boxGap2D(q, vec2(9.175, -40.20), vec2(1.175, 1.54)));
  propGap = min(propGap, boxGap2D(q, vec2(30.80, -37.80), vec2(1.52, 0.82)));
  propGap = min(propGap, boxGap2D(q, vec2(24.00, -52.78), vec2(2.10, 0.78)));
  propGap = min(propGap, boxGap2D(q, vec2(17.10, -56.05), vec2(1.12, 0.53)));
  propGap = min(propGap, boxGap2D(q, vec2(30.90, -56.05), vec2(1.12, 0.53)));
  propGap = min(propGap, boxGap2D(q, vec2(10.85, -56.45), vec2(1.60, 0.34)));
  propGap = min(propGap, boxGap2D(q, vec2(9.20, -54.85), vec2(0.47, 0.31)));
  propGap = min(propGap, boxGap2D(q, vec2(37.10, -56.71), vec2(1.85, 0.29)));
  propGap = min(propGap, boxGap2D(q, vec2(9.25, -35.75), vec2(0.42, 0.62)));
  propGap = min(propGap, boxGap2D(q, vec2(38.72, -41.90), vec2(0.42, 0.77)));
  propGap = min(propGap, boxGap2D(q, vec2(8.75, -32.45), vec2(0.28, 0.66)));
  propGap = min(propGap, boxGap2D(q, vec2(39.15, -32.65), vec2(0.28, 0.66)));
  propGap = min(propGap, boxGap2D(q, vec2(39.20, -45.10), vec2(0.44, 0.48)));
  // Braziers, stone corner lanterns, ossuary urn plinths & gallery corner urns
  propGap = min(propGap, length(q - vec2(20.05, -44.45)) - 0.46);
  propGap = min(propGap, length(q - vec2(27.95, -44.45)) - 0.46);
  propGap = min(propGap, length(q - vec2(20.15, -32.70)) - 0.33);
  propGap = min(propGap, length(q - vec2(16.75, -43.20)) - 0.33);
  propGap = min(propGap, length(q - vec2(35.45, -52.95)) - 0.24);
  propGap = min(propGap, length(q - vec2(38.75, -52.95)) - 0.24);
  propGap = min(propGap, length(q - vec2(8.65, -45.05)) - 0.14);
  // Subtle tight foot shadow under all 7 wrought-iron candelabras
  float candGap = 99.;
  candGap = min(candGap, length(q - vec2(12.15, -55.10)) - 0.19);
  candGap = min(candGap, length(q - vec2(15.55, -54.85)) - 0.19);
  candGap = min(candGap, length(q - vec2(21.75, -55.95)) - 0.19);
  candGap = min(candGap, length(q - vec2(26.25, -55.95)) - 0.19);
  candGap = min(candGap, length(q - vec2(32.45, -54.85)) - 0.19);
  candGap = min(candGap, length(q - vec2(35.66, -54.78)) - 0.19);
  candGap = min(candGap, length(q - vec2(38.54, -54.78)) - 0.19);
  float propAO = max(1. - smoothstep(.0, .42, propGap), (1. - smoothstep(.0, .24, candGap)) * 0.72) * floorMask;

  // Raised mossy grave-bed interiors (nwY≈-6.88, ne/sw/seY≈-6.90): ground monuments on the turf!
  float bedMask = smoothstep(.24, .30, hFloor) * (1. - smoothstep(.35, .48, hFloor)) * smoothstep(.55, .90, n.y);
  float bedGap = 99.;
  bedGap = min(bedGap, boxGap2D(q, vec2(18.90, -31.75), vec2(0.35, 0.30))); // NW cross
  bedGap = min(bedGap, boxGap2D(q, vec2(17.55, -31.95), vec2(0.43, 0.72))); // NW ledger slab
  bedGap = min(bedGap, boxGap2D(q, vec2(14.70, -32.25), vec2(0.37, 0.15))); // NW headstone
  bedGap = min(bedGap, length(q - vec2(15.65, -31.85)) - 0.30);             // NW yew trunk
  bedGap = min(bedGap, length(q - vec2(30.85, -31.80)) - 0.34);             // NE obelisk
  bedGap = min(bedGap, length(q - vec2(32.55, -31.85)) - 0.27);             // NE yew trunk
  bedGap = min(bedGap, boxGap2D(q, vec2(33.40, -32.45), vec2(0.35, 0.14))); // NE headstone
  bedGap = min(bedGap, length(q - vec2(14.80, -45.05)) - 0.24);             // SW yew trunk
  bedGap = min(bedGap, boxGap2D(q, vec2(15.45, -43.90), vec2(0.34, 0.14))); // SW headstone
  bedGap = min(bedGap, boxGap2D(q, vec2(32.36, -44.82), vec2(0.29, 0.25))); // SE cross
  bedGap = min(bedGap, length(q - vec2(33.30, -44.85)) - 0.29);             // SE urn plinth
  float bedAO = (1. - smoothstep(.0, .28, bedGap)) * bedMask;

  return max(max(floorJoin, max(floorEdge, rearJoint)), max(propAO, bedAO));
}

${SKY_CLOUD_GLSL}
float cloisterSkyMask(vec3 wp) {
  return smoothstep(${(C.X_W-.5).toFixed(2)}, ${C.X_W.toFixed(2)}, wp.x)
    * (1.0-smoothstep(${C.X_E.toFixed(2)}, ${(C.THROAT_X1-.32).toFixed(2)},wp.x))
    * smoothstep(${(C.Z_S-.42).toFixed(2)}, ${C.Z_S.toFixed(2)}, wp.z)
    * (1.0-smoothstep(${C.Z_N.toFixed(2)}, ${(C.Z_N+.38).toFixed(2)},wp.z))
    * smoothstep(-.86,-.08,wp.y);
}

// Side-wall contact follows the continuous stair envelope, not each tread
// edge. Do not shade geometry far below either flight (abyss-facing supports).
float stairSideContact(vec3 wp, vec3 N, vec4 box, float topY) {
  float dz=box.w-wp.z;
  if(wp.x<box.x || wp.x>box.y || wp.z<box.z || dz<0.) return 0.;
  float h=wp.y-(topY-dz*${(NEC.STAIR_RISE/NEC.STAIR_RUN).toFixed(4)});
  float side=min(wp.x-box.x,box.y-wp.x);
  return (1.-smoothstep(.04,.44,side))*(1.-smoothstep(.06,.38,abs(h)))
    *smoothstep(0.,.45,min(dz,wp.z-box.z))*smoothstep(.25,.8,N.y);
}

// Local to the walkable upper tunnel; never project contact down the lift shaft.
float grottoTunnelContact(vec3 wp, vec3 N) {
  float x=wp.x-(${G.originX.toFixed(3)});
  if(x<0.0 || x>${G.landing.toFixed(2)}) return 0.0;
  float risers=x<${G.rampStart.toFixed(2)}?0.:min(${G.stairCount.toFixed(1)},1.+floor((x-${G.rampStart.toFixed(2)})*${(G.stairCount/(G.rampEnd-G.rampStart)).toFixed(7)}));
  float floorY=${G.entryY.toFixed(3)}-${(G.rampDrop/G.stairCount).toFixed(7)}*risers;
  float h=wp.y-floorY;
  float halfWidth=x<${G.rampEnd.toFixed(2)}?${G.half.toFixed(2)}:${G.landingHalf.toFixed(2)};
  float edge=halfWidth-abs(wp.z-(${G.originZ.toFixed(3)}));
  if(h<-.025 || h>.85 || edge<-.04) return 0.0;
  float floorProximity=1.-smoothstep(0.,.85,h);
  float wallProximity=1.-smoothstep(0.,.62,edge);
  float wallFacing=1.-smoothstep(.25,.85,N.y);
  return floorProximity*mix(wallProximity,1.,wallFacing)
    *smoothstep(0.,.22,x)*(1.-smoothstep(${(G.landing-.38).toFixed(2)},${G.landing.toFixed(2)},x));
}

float grottoMask(vec3 wp) {
  float annex=smoothstep(-23.12,-22.88,wp.x)*step(-75.,wp.z)*step(wp.z,-45.)*(1.-smoothstep(-7.0,-5.5,wp.y));
  // The eroded perimeter can extend beyond the original oval by metres.
  float deepBasin=step(.92,wp.x)*step(wp.x,43.)*step(-79.,wp.z)*step(wp.z,-41.)*step(wp.y,-12.1);
  return max(annex,deepBasin);
}

void worldPointLight(vec4 pr, vec4 ci, vec3 wp, vec3 N, vec3 V, vec3 ao, inout vec3 diffuse, inout vec3 spec) {
    if (ci.w <= 0.001) return;
    vec3 toL = pr.xyz - wp;
    float d2 = dot(toL, toL);
    float r = pr.w;
    if (d2 >= r * r) return;
    float d = sqrt(d2) + 1e-4;
    vec3 L = toL / d;
    float win = clamp(1.0 - d / r, 0.0, 1.0);
    float att = (win * win) / (1.0 + 0.22 * d2);
    float ndl = dot(N, L);
    float diff = max(ndl, 0.0) * 0.80 + max(ndl * 0.5 + 0.5, 0.0) * 0.20;
    // Slight AO protection so crevices keep crisp contrast even next to candles
    vec3 lc = ci.rgb * (ci.w * att);
    diffuse += lc * diff * mix(vec3(0.55), vec3(1.0), ao);
    vec3 H = normalize(L + V);
    float sp = pow(max(dot(N, H), 0.0), uSpecPower);
    spec += lc * sp * 0.72 * max(ndl, 0.0);
    if(uCrystalGloss>.5) {
      float h=max(dot(N,H),0.);
      float fresnel=.10+.90*pow(1.-clamp(dot(N,V),0.,1.),4.);
      spec+=lc*(pow(h,155.)*.9+pow(h,24.)*.15)*fresnel*max(ndl,0.);
    }
}

${LIGHT_ROOMS_GLSL}
void indexedWorldLight(float id,vec4 rooms,vec3 wp,vec3 N,vec3 V,vec3 ao,inout vec3 diffuse,inout vec3 spec) {
  float u=(id+.5)/uLightAtlasWidth;
  vec4 extra=texture2D(uLightAtlas,vec2(u,.875));
  float room=floor(extra.y*255.+.5);
  if(room>.5 && (room<1.5?rooms.x:room<2.5?rooms.y:room<3.5?rooms.z:rooms.w)<.5)return;
  vec4 hi=texture2D(uLightAtlas,vec2(u,.125));
  vec4 lo=texture2D(uLightAtlas,vec2(u,.375));
  vec4 p=(hi*256.+lo)/257.;
  vec4 c=texture2D(uLightAtlas,vec2(u,.625));
  float intensity=(c.w*256.+extra.x)*(128./257.);
  vec4 pr=vec4(uLightGridMin+p.xyz*uLightGridDims*${LIGHT_CELL.toFixed(1)},p.w*64.);
  worldPointLight(pr,vec4(c.xyz*2.,intensity),wp,N,V,ao,diffuse,spec);
}

vec3 shadeWorld(vec3 albedo, vec3 ao, vec3 wp, vec3 N, vec3 V, float specMask, float rimStrength, float contactReceiver) {
  #ifdef BURIED_SHELL
    // The rock backing is outside. No room lamps, caustics or interior
    // ambient reach through it. A carried torch outside may still light it.
    vec3 fill=vec3(0.),shine=vec3(0.);
    worldPointLight(uTorchPosRange,uTorchColorInt,wp,N,V,ao,fill,shine);
    return albedo*(mix(vec3(.063,.068,.086),vec3(.185,.218,.263),N.y*.5+.5)+uMoonColor*.54*max(dot(N,-uMoonDir),0.)+fill)+shine*specMask*uSpecStrength;
  #endif
  // Hemisphere ambient with baked vertex AO
  float cloisterSky=cloisterSkyMask(wp);
  float hemi = N.y * 0.5 + 0.5;
  vec3 ambient = mix(uAmbientGround, uAmbientSky, hemi) * ao;

  // Soft directional moonlight & wing-specific ambient palettes:
  // Hall 1 (cool silver-indigo), Corridor (dim smoky bronze), Conservatory (emerald-teal),
  // Viaduct (crisp open-sky silver), Observatory (midnight-violet), Great Hall (warm smoky amber-umber),
  // and Sunken Crypt stairwell (cold damp slate-olive)!
  float westT = 1.0 - smoothstep(-24.2, -15.6, wp.x);
  float cryptT = westT * smoothstep(-3.8, 0.4, wp.z) * smoothstep(-57.0, -53.2, wp.x) * (1.0 - smoothstep(-39.0, -36.0, wp.x));
  float greatT = westT * (1.0 - cryptT);
  float necroT = necropolisMask(wp);
  float consT = smoothstep(-13.8, -15.8, wp.z) * (1.0 - smoothstep(8.0, 12.0, wp.x)) * (1.0 - westT) * (1.0 - necroT);
  float viaT = smoothstep(14.8, 17.5, wp.x) * (1.0 - smoothstep(32.0, 34.5, wp.x)) * (1.0 - necroT);
  float obsT = smoothstep(32.0, 34.8, wp.x) * (1.0-necroT);
  float corrT = (1.0 - consT) * (1.0 - viaT) * (1.0 - obsT) * (1.0 - westT) * (1.0 - necroT) * smoothstep(-8.8, -10.6, wp.z);
  ambient = mix(ambient, ambient * vec3(1.02, 0.96, 0.90), corrT * 0.45);
  ambient = mix(ambient, ambient * vec3(0.76, 1.24, 1.12), consT);
  ambient = mix(ambient, ambient * vec3(0.86, 0.96, 1.24), viaT * 0.85);
  ambient = mix(ambient, ambient * vec3(0.92, 0.82, 1.22), obsT * 0.78);
  ambient = mix(ambient, ambient * vec3(1.24, 0.98, 0.76), greatT * 0.78);
  ambient = mix(ambient, ambient * vec3(0.68, 0.80, 0.74), cryptT * 0.88);
  ambient = mix(ambient, ambient * vec3(0.76, 0.82, 0.96), necroT * 0.88);
  ambient=mix(ambient,mix(vec3(.113,.111,.103),vec3(.204,.216,.240),hemi)*ao,cloisterSky*.88);
  float eastAir=smoothstep(8.,15.,wp.x)*smoothstep(-58.,-55.,wp.z);
  float naveAir=(1.-smoothstep(5.,7.,abs(wp.x)))*smoothstep(-9.,-7.5,wp.z);
  float surveyed=max(naveAir,eastAir)*smoothstep(-12.,-8.,wp.y);
  float lunar=1.;
  if(surveyed>.001)lunar=moonClear(uMasonryDepth,wp+N*.095+(-uMoonDir)*.04);
  vec3 Lmoon = normalize(mix(-uMoonDir, vec3(0.08, 0.92, -0.38), clamp(consT * 0.65 + viaT * 0.45 + obsT * 0.35 + necroT * 0.25, 0.0, 0.8)));
  Lmoon=normalize(mix(Lmoon,-uMoonDir,surveyed));
  float ndlM = dot(N, Lmoon);
  float wrapM = clamp(ndlM * 0.65 + 0.35, 0.0, 1.0);
  wrapM=mix(wrapM,max(ndlM,0.),necroT*.58);
  wrapM=mix(wrapM,max(ndlM,0.),surveyed*.88);
  // Attenuate moonlight slightly in deep West shadows & under gallery (Hall 1 only)
  float hallMoonVis = smoothstep(-5.8, 3.8, wp.x) * 0.55 + 0.45;
  if (wp.z > -8.15 && wp.x < -3.35 && wp.y < 4.35) hallMoonVis *= 0.42;
  // Soft cool moonlit window pools inside outer corridor wings (|x| > 6.4)
  float corrMoonVis = mix(0.46, 0.78, smoothstep(5.5, 9.5, abs(wp.x)));
  float moonVis = mix(mix(hallMoonVis, corrMoonVis, corrT), 0.88 + 0.16 * clamp(wp.y / 6.0, 0.0, 1.0), consT);
  moonVis = mix(moonVis, 1.08 + 0.14 * clamp(wp.y / 5.0, 0.0, 1.0), viaT);
  float shelter=necropolisShelter(wp)*necroT;
  moonVis=mix(moonVis,.92,necroT);
  moonVis=mix(moonVis,.095,shelter);
  ambient=mix(ambient,vec3(.132,.156,.214)*ao,shelter);
  if(uContactAO>.5 && contactReceiver>.5 && necroT>.01 && wp.y < -2.45) {
    float nContact = burialContact(wp, N);
    ambient *= 1. - .52 * necroT * nContact;
    moonVis *= 1. - .24 * necroT * nContact;
  }
  if(uContactAO>.5 && contactReceiver>.5 && abs(wp.x)<=7.40 && wp.z<=-15.40 && wp.z>=-29.0 && wp.y>=0.0 && wp.y<.25) {
    float contact=conservatoryContact(wp);
    ambient*=1.-.57*contact;
    // The stylized moon term includes broad wrapped fill; leave direct lamps alone.
    moonVis*=1.-.29*contact;
  }
  moonVis = mix(moonVis, 0.58 + 0.42 * smoothstep(3.0, 10.5, wp.y), obsT);
  moonVis = mix(moonVis, 0.52 + 0.32 * smoothstep(2.0, 11.0, wp.y), greatT);
  moonVis = mix(moonVis, 0.18, cryptT);
  // The utility loop is fully roofed. The global wrapped moon term and
  // its grazing rim otherwise light even unlit paving through the rock.
  float utilityShelter = step(-47.63,wp.x)*step(wp.x,-22.95)
    *step(-73.21,wp.z)*(1.0-smoothstep(-57.16,-56.55,wp.z))
    *(1.0-smoothstep(-7.94,-7.85,wp.y));
  moonVis*=mix(1.0,.035,utilityShelter);
  ambient=mix(ambient,vec3(.114,.102,.088)*ao,utilityShelter*.86);
  float grotto=grottoMask(wp);
  moonVis*=mix(1.,.10,grotto);
  ambient=mix(ambient,vec3(.165,.166,.226)*ao,grotto);
  if(uContactAO>.5 && contactReceiver>.5) {
    float steps=stairSideContact(wp,N,vec4(${[NR.upper.x0,NR.upper.x1,NR.upper.z0,NR.upper.z1].map(v=>v.toFixed(2)).join(',')}),0.);
    steps+=stairSideContact(wp,N,vec4(${[NR.lower.x0,NR.lower.x1,NR.lower.z0,NR.lower.z1].map(v=>v.toFixed(2)).join(',')}),${NEC.STAIR_LANDING_Y.toFixed(2)});
    ambient*=1.-.27*steps;
  }
  if(uContactAO>.5 && contactReceiver>.5 && rimStrength>.01) ambient*=1.-.34*grottoTunnelContact(wp,N);
  // Project the moving cloud field in world space along the moon direction.
  // Modulate only direct moonlight; candles, stained glass and ambient stay put.
  float bridge=viaT*smoothstep(-14.9,-13.8,wp.z)*(1.-smoothstep(-10.4,-9.5,wp.z));
  float cloudExposure=max(necroT*(1.-shelter),bridge);
  if(uCloudShadows>.5 && cloudExposure>.015) {
    vec3 moonRay=normalize(-uMoonDir);
    vec2 cloudUV=(wp.xz+moonRay.xz*(19.-wp.y)/moonRay.y)/40.;
    moonVis*=1.-cloudExposure*.34*cloudField(cloudUV,uTime);
  }
  // A little cool bounce survives in shade; candles and glass do not depend on this visibility.
  moonVis*=mix(1.,.16+.84*lunar,surveyed);
  vec3 moonTint = mix(uMoonColor, vec3(0.54, 0.86, 0.82), consT * 0.62);
  moonTint = mix(moonTint, vec3(0.66, 0.78, 1.0), viaT * 0.58);
  moonTint = mix(moonTint, vec3(0.70, 0.78, 0.98), necroT * 0.68);
  moonTint = mix(moonTint, vec3(0.72, 0.66, 0.98), obsT * 0.62);
  moonTint = mix(moonTint, vec3(0.96, 0.72, 0.48), greatT * 0.55);
  moonTint = mix(moonTint, vec3(0.52, 0.66, 0.58), cryptT * 0.72);
  moonTint=mix(moonTint,vec3(.68,.71,.77),cloisterSky*.91);
  vec3 diffuse = moonTint * wrapM * moonVis * (0.48 + 0.52 * ao);

  // Subtle projected stained-glass moonlight caustics/patterns
  vec3 cookie = sampleMoonCookie(wp, N)*(1.0-shelter)*(1.0-utilityShelter)*(1.-grotto);
  diffuse += cookie * (0.55 + 0.45 * ao.b);

  // Specular accumulator
  vec3 spec = vec3(0.0);
  vec3 Hmoon = normalize(Lmoon + V);
  float spM = pow(max(dot(N, Hmoon), 0.0), uSpecPower);
  spec += (moonTint * 0.65 + cookie * 0.85) * spM * moonVis * 0.55;

  // Select lights at the shaded surface, so the same wall is lit whether
  // it is beside the player, across the lake, or seen in a mirror.
  worldPointLight(uTorchPosRange,uTorchColorInt,wp,N,V,ao,diffuse,spec);
  vec3 cell=floor((wp-uLightGridMin)/${LIGHT_CELL.toFixed(1)});
  if(all(greaterThanEqual(cell,vec3(0.)))&&all(lessThan(cell,uLightGridDims))) {
    vec4 rooms=interiorReceivers(wp);
    float start=(cell.x+uLightGridDims.x*(cell.z+uLightGridDims.z*cell.y))*uLightGridStride;
    for(int j=0;j<${LIGHT_SLOTS/4};j++) {
      if(float(j)>=uLightGridStride) break;
      float offset=start+float(j);
      vec2 uv=(vec2(mod(offset,uLightGridTexSize.x),floor(offset/uLightGridTexSize.x))+.5)/uLightGridTexSize;
      vec4 ids=floor(texture2D(uLightGrid,uv)*255.+.5);
      if(ids.x<.5)break;
      indexedWorldLight(ids.x,rooms,wp,N,V,ao,diffuse,spec);
      if(ids.y<.5)break;
      indexedWorldLight(ids.y,rooms,wp,N,V,ao,diffuse,spec);
      if(ids.z<.5)break;
      indexedWorldLight(ids.z,rooms,wp,N,V,ao,diffuse,spec);
      if(ids.w<.5)break;
      indexedWorldLight(ids.w,rooms,wp,N,V,ao,diffuse,spec);
    }
  }

  // Subtle Fresnel rim from cold moonlight so carved silhouettes pop cleanly
  float fres = pow(1.0 - max(dot(N, V), 0.0), 3.4);
  vec3 rim = mix(vec3(0.11,0.17,0.28),vec3(.126,.148,.181),cloisterSky) * fres * (0.25 + 0.75 * moonVis) * ao * (1.0-.82*shelter)*(1.0-.91*utilityShelter);

  rim*=mix(vec3(1.),(.12+.88*lunar)*(.13+.70*albedo),surveyed);
  vec3 col = albedo * (ambient + diffuse) + spec * uSpecStrength * specMask + rim * rimStrength * (0.4 + 0.6 * specMask);
  if (necroT > 0.05) {
    col += albedo * necroBasinCaustics(wp, N, uTime) * ao;
  }
  col += albedo * uEmissiveTint * uEmissiveGain;
  return col;
}

${ABYSS_GLSL}
vec3 applyAtmosphere(vec3 col, vec3 wp, vec3 camPos) {
  float dist = length(wp - camPos);
  // Exponential distance fog
  float fogF = 1.0 - exp(-pow(dist * uFogDensity, 1.65));
  fogF = clamp(fogF, 0.0, 0.88);
  // Low-lying creeping nocturnal floor mist (lifts gently near the warm fireplace at (-4.8, 0.8, 0))
  float hearthDist = length(wp - vec3(-4.5, 0.8, 0.0));
  float hearthClear = smoothstep(1.2, 4.8, hearthDist);
  float mistBaseY = mix(0.15, -7.05, smoothstep(-3.8, 0.4, wp.z) * (1.0 - smoothstep(-24.2, -15.6, wp.x)) * smoothstep(-57.0, -53.2, wp.x) * (1.0 - smoothstep(-39.0, -36.0, wp.x)) * smoothstep(14.0, 20.0, wp.z));
  float mistH = exp(-max(wp.y - mistBaseY, 0.0) * 0.72);
  float mistDist = smoothstep(2.2, 16.0, dist);
  float mistF = clamp(mistH * mistDist * 0.34 * hearthClear, 0.0, 0.36);

  // Wing-specific volumetric haze & floor mist
  float westT = 1.0 - smoothstep(-24.2, -15.6, wp.x);
  float cryptT = westT * smoothstep(-3.8, 0.4, wp.z) * smoothstep(-57.0, -53.2, wp.x) * (1.0 - smoothstep(-39.0, -36.0, wp.x));
  float greatT = westT * (1.0 - cryptT);
  float consT = smoothstep(-13.8, -15.8, wp.z) * (1.0 - smoothstep(8.0, 12.0, wp.x)) * (1.0 - westT);
  float necroT = necropolisMask(wp);
  float viaT = smoothstep(14.8, 17.5, wp.x) * (1.0 - smoothstep(32.0, 34.5, wp.x)) * (1.0 - necroT);
  float obsT = smoothstep(32.0, 34.8, wp.x) * (1.0-necroT);
  float corrT = (1.0 - consT) * (1.0 - viaT) * (1.0 - obsT) * (1.0 - westT) * smoothstep(-8.8, -10.6, wp.z);
  float chanDist = length(wp - vec3(0.0, 5.5, 0.0));
  vec3 fogTint = mix(uFogColor, vec3(0.12, 0.10, 0.13), smoothstep(10.0, 2.0, chanDist) * 0.28);
  fogTint = mix(fogTint, vec3(0.075, 0.082, 0.115), corrT * 0.65);
  fogTint = mix(fogTint, vec3(0.05, 0.12, 0.14), consT * 0.72);
  fogTint = mix(fogTint, vec3(0.055, 0.08, 0.16), viaT * 0.78);
  fogTint = mix(fogTint, vec3(0.075, 0.055, 0.145), obsT * 0.80);
  fogTint = mix(fogTint, vec3(0.13, 0.088, 0.068), greatT * 0.78);
  fogTint = mix(fogTint, vec3(0.045, 0.068, 0.058), cryptT * 0.88);
  fogTint = mix(fogTint, vec3(.037,.053,.088), necroT);
  // Ease fog slightly inside the 31m-long Great Hall so the distant High Throne reads dramatically!
  fogF *= mix(1.0, 0.74, greatT)*mix(1.0,.54,necroT);
  vec3 mistTint = mix(uMistColor, vec3(0.11, 0.13, 0.18), corrT * 0.55);
  mistTint = mix(mistTint, vec3(0.09, 0.23, 0.22), consT * 0.78);
  mistTint = mix(mistTint, vec3(0.12, 0.17, 0.30), viaT * 0.85);
  mistTint = mix(mistTint, vec3(0.14, 0.10, 0.26), obsT * 0.72);
  mistTint = mix(mistTint, vec3(0.18, 0.12, 0.085), greatT * 0.74);
  mistTint = mix(mistTint, vec3(0.07, 0.11, 0.09), cryptT * 0.86);
  mistTint = mix(mistTint, vec3(.050,.070,.107), necroT);
  float gr=grottoMask(wp);
  float basin=gr*(1.-smoothstep(-21.,-18.,wp.y))*smoothstep(-1.,3.,wp.x);
  float cloud=.63+.37*sin(.42*wp.x+.22*wp.z+uTime*.19)*sin(.51*wp.z-.14*wp.x-uTime*.16);
  fogTint=mix(fogTint,vec3(.078,.082,.130),gr);
  mistTint=mix(mistTint,vec3(.138,.158,.265),gr);
  fogF=mix(fogF,min(.61,dist*.014),gr);
  mistF=mix(mistF,basin*exp(-max(wp.y+26.65,0.)*.68)*smoothstep(4.,29.,dist)*cloud*.29,gr);
  // Replace the global ground layer here. It otherwise treats the whole
  // sunken court as beneath the mist plane, including walls and roofs.
  float groundBand=necroT*smoothstep(-8.0,-7.2,wp.y)*exp(-max(wp.y+7.2,0.)*2.7);
  float drift=.070+.028*sin(wp.x*.63+wp.z*.35+uTime*.34);
  mistF=mix(mistF,0.,necroT)+groundBand*drift*mistDist;

  // Interior of the west machine bastion is a closed shaft, not the abyss.
  float machine=(1.-smoothstep(6.9,8.1,abs(wp.x+46.16)))
               *(1.-smoothstep(-33.5,-32.7,wp.z))*smoothstep(-57.4,-56.2,wp.z);
  float serviceAir=smoothstep(-48.2,-47.6,wp.x)*(1.-smoothstep(-22.8,-22.5,wp.x))
    *smoothstep(-73.65,-73.18,wp.z)*(1.-smoothstep(-57.2,-56.53,wp.z))
    *(1.-smoothstep(-7.82,-7.18,wp.y));
  float bottomMist=.064*exp(-max(wp.y+15.66,0.)*.84)*mistDist;
  mistF=mix(mistF,bottomMist,machine);
  mistTint=mix(mistTint,vec3(.12,.108,.097),machine);
  fogF*=1.-.45*serviceAir;
  mistF=mix(mistF,.034*mistDist,serviceAir);
  float cloisterAir=cloisterSkyMask(wp);
  fogTint=mix(fogTint,vec3(.092,.108,.127),cloisterAir*.62);
  mistF*=1.-cloisterAir*.52;
  // Wing-coloured floor incense belongs inside rooms, not on the outside of
  // every tower at that X coordinate. Open air has one long extinction path.
  float openAir=max(smoothstep(7.,15.,wp.x)*smoothstep(-35.,-29.,wp.z),necroT*(1.-necropolisShelter(wp)));
  // Long views over several roofs are not a single 40 m long incense-filled room.
  openAir=max(openAir,smoothstep(15.,34.,dist)*smoothstep(8.,15.,camPos.y));
  openAir*=1.-max(gr,serviceAir);
  float bankMask=1.-max(gr,max(machine,serviceAir));
  #ifdef BURIED_SHELL
    openAir=1.;bankMask=1.;
  #endif
  vec3 clearAir=mix(col,vec3(.034,.046,.077),1.-exp(-.0038*max(dist-3.,0.)));
  col=mix(mix(mix(col,fogTint,fogF),mistTint,mistF),clearAir,openAir);
  if(wp.y < -7.35 && bankMask>.001) {
    vec4 abyss=abyssMist(camPos,(wp-camPos)/max(dist,.001),dist,uTime);
    col=mix(col,abyss.rgb,abyss.a*bankMask);
  }
  return col;
}
`;

export function registerShaders() {
  // ---------------------------------------------------------------------------
  // 1. PSX WORLD (opaque / alpha-cutout architecture, props, cloth banners)
  // ---------------------------------------------------------------------------
  Effect.ShadersStore.psxWorldVertexShader = `
    precision highp float;
    attribute vec3 position;
    attribute vec3 normal;
    attribute vec2 uv;
    attribute vec4 color;

    uniform mat4 world;
    uniform mat4 viewProjection;
    uniform float uTime;
    uniform float uSway;

    varying vec3 vWorldPos;
    varying vec3 vNormal;
    varying vec2 vUV;
    varying vec3 vColor;

    ${JOINT_GLSL}
    void main() {
      vec3 pos = position;
      if (abs(uSway) > 0.001) {
        // uSway > 0: hanging banners / cascading ivy anchored at top (uv.y = 1), bottom sways (uv.y = 0)
        // uSway < 0: rooted upright foliage anchored at soil (uv.y = 0), upper tips sway (uv.y = 1)
        float weight = (uSway > 0.0) ? clamp(1.0 - uv.y, 0.0, 1.0) : clamp(uv.y, 0.0, 1.0);
        weight = weight * weight;
        float wave = sin(uTime * 1.25 + pos.x * 0.8 + pos.z * 0.65 + pos.y * 1.65) * 0.028
                   + sin(uTime * 2.15 + pos.y * 2.8) * 0.010;
        // Hanging banners & ivy curtains (uSway > 0) sway strictly outward from stone so foliage never clips into arches!
        if (uSway > 0.0) wave = 0.018 + wave * 0.52;
        pos += normal * wave * weight * abs(uSway);
      }
      #ifdef LAMP_JOINT
        pos=swing(pos);
      #endif
      vec4 wp = world * vec4(pos, 1.0);
      vWorldPos = wp.xyz;
      vec3 n=normal;
      #ifdef LAMP_JOINT
        n=turnOnPin(n);
      #endif
      vNormal=normalize(mat3(world)*n);
      vUV = uv;
      vColor = color.rgb;
      gl_Position = viewProjection * wp;
    }
  `;

  Effect.ShadersStore.psxWorldFragmentShader = `
    #ifdef GL_OES_standard_derivatives
    #extension GL_OES_standard_derivatives : enable
    #endif
    precision highp float;

    uniform sampler2D uDiffuseTex;
    uniform vec3 uTint;
    uniform float uAlphaCutoff;
    uniform float uThinFoliage;
    uniform float uUtilityWater;
    uniform float uUtilityFlow;
    uniform float uNecroWet;
    uniform vec2 uUvScale;

    varying vec3 vWorldPos;
    varying vec3 vNormal;
    varying vec2 vUV;
    varying vec3 vColor;

    ${WORLD_LIGHTING_GLSL}

    void main() {
      if (uClipY > 0.5 && vWorldPos.y < -0.02) discard;
      vec2 baseUV = vUV;
      vec2 uv = baseUV * uUvScale;
      vec4 tex = texture2D(uDiffuseTex, uv);
      if (uAlphaCutoff > 0.01 && tex.a < uAlphaCutoff) discard;

      vec3 N = normalize(vNormal);
      bool front = (uClipY > 0.5) ? !gl_FrontFacing : gl_FrontFacing;
      // Thin needle cards use the authored canopy-facing normal on both sides.
      // Ordinary double-sided surfaces still flip their normal on the back.
      N = normalize(mix(front ? N : -N, N, uThinFoliage));
      N = computeBumpNormal(N, vWorldPos, uv, uDiffuseTex, uBumpStrength);
      vec3 V = normalize(uCameraPos - vWorldPos);

      float luma = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
      float specMask = mix(1.0, smoothstep(0.18, 0.68, luma), uRoughMix);
      vec3 albedo = tex.rgb * uTint;
      float necroPuddle = 0.0;
      if (uNecroWet > 0.5 && vNormal.y > 0.85 && vWorldPos.y < -3.0 && necropolisMask(vWorldPos) > 0.35) {
        float shelterHere = necropolisShelter(vWorldPos);
        // Sparse rainwater puddles pooling strictly in low slab depressions (majority of stone stays dry & matte)
        float n1 = skyFbm(vWorldPos.xz * 0.32 + vec2(3.7, -8.1));
        float n2 = skyFbm(vWorldPos.xz * 0.72 + vec2(-11.3, 4.9));
        float basinDamp = (1.0 - smoothstep(1.35, 2.75, length(vWorldPos.xz - vec2(24.0, -52.0)))) * 0.38;
        float openCourt = 1.0 - shelterHere * 0.78;
        float puddleRaw = smoothstep(0.63, 0.72, n1 * 0.70 + n2 * 0.30);
        necroPuddle = clamp(puddleRaw * openCourt + basinDamp, 0.0, 0.82);
        // Restrained wind ripple only inside true standing rainwater pockets
        vec2 rip = vec2(
          sin(vWorldPos.x * 7.8 + vWorldPos.z * 3.1 + uTime * 2.1),
          cos(vWorldPos.z * 6.9 - vWorldPos.x * 2.4 - uTime * 1.7)
        ) * 0.010 * necroPuddle * (1.0 - shelterHere * 0.7);
        N = normalize(mix(N, normalize(vec3(rip.x, 1.0, rip.y)), necroPuddle * 0.58));
        albedo *= mix(1.0, 0.74, necroPuddle);
        specMask = mix(specMask, 0.52, necroPuddle * 0.62);
      }
      if(uUtilityWater>.5) {
        if(uUtilityWater<1.5) {
          vec2 q=vWorldPos.xz;
          vec2 d=q-vec2(-33.93,-64.47);
          float r=max(length(d),.02);
          vec2 a=vec2(.82,.57), b=vec2(-.43,.90);
          vec2 g=.032*a*cos(dot(q,a)*11.9-uTime*1.7)+.023*b*cos(dot(q,b)*18.7+uTime*2.1);
          g+=uUtilityFlow*.12*(d/r)*cos(r*29.-uTime*7.2)*exp(-2.35*r);
          N=normalize(vec3(-g.x,1.,-g.y));
          float fres=pow(1.-max(dot(N,V),0.),4.);
          albedo=mix(vec3(.062,.103,.095),vec3(.15,.21,.22),fres);
        } else if(uUtilityWater>2.5) {
          vec2 q=vWorldPos.xz;
          vec2 p=vec2(.89,.45),k=vec2(-.49,.87);
          float bend=1.7*sin(dot(q,vec2(.35,.81))*1.42+uTime*.29);
          vec2 g=.023*p*cos(dot(q,p)*8.6-uTime*1.08+bend)+.028*k*cos(dot(q,k)*12.7+uTime*1.66-bend*.61);
          g+=.027*vec2(.61,-.79)*cos(dot(q,vec2(.61,-.79))*4.35+uTime*.61);
          N=normalize(vec3(-g.x,1.,-g.y));
          float f=pow(1.-max(dot(N,V),0.),3.7);
          albedo=mix(vec3(.045,.069,.124),vec3(.13,.165,.267),f);
        } else {
          float band=.5+.5*sin(baseUV.y*61.-uTime*12.+sin(baseUV.x*18.8)*1.9);
          albedo=mix(vec3(.095,.155,.151),vec3(.17,.24,.23),band);
        }
      }
      // The stone-style additive moon rim bleaches an entire needle card at
      // grazing angles (or from below), even with specular disabled.
      vec3 col = shadeWorld(albedo, vColor, vWorldPos, N, V, specMask, (1.0 - uThinFoliage)*(1.-step(.5,uUtilityWater)),
        (1.-step(.01,uAlphaCutoff))*(1.-step(.5,uUtilityWater))*(1.-uThinFoliage)*(1.-step(.5,uCrystalGloss)));
      if(uCrystalGloss>.5) {
        // A narrow angle-dependent flash along clear cleavage bands, over
        // the separately illuminated facets and the mineral's soft glow.
        float edge=pow(1.-clamp(dot(N,V),0.,1.),4.);
        float grain=smoothstep(.25,.72,luma);
        vec3 ray=reflect(-V,N);
        float sheen=pow(max(dot(ray,normalize(vec3(-.38,.84,.39))),0.),105.);
        sheen+=.36*pow(max(dot(ray,normalize(vec3(.69,.32,-.64))),0.),76.);
        col+=mix(vec3(.25,.36,.51),vec3(.72,.83,1.),grain)*(edge*.11+sheen*.65)*(.48+.52*grain);
      }
      if(uUtilityWater>.5 && uUtilityWater<1.5) {
        // Low reflected ceiling/lantern sheen, modulated by the moving normal.
        float glancing=pow(clamp(1.-dot(N,V),0.,1.),3.);
        col+=vec3(.018,.029,.028)+vec3(.078,.099,.107)*glancing;
      }
      if(uUtilityWater>2.5) {
        float f=pow(1.-clamp(dot(N,V),0.,1.),2.65);
        col+=mix(vec3(.019,.036,.068),vec3(.091,.122,.233),f);
        vec2 q=vWorldPos.xz;
        vec3 ray=reflect(-V,N);
        for(int i=0;i<6;i++) {
          vec3 lum=vec3(16.04,-23.9,-52.57); vec3 tone=vec3(.15,.60,1.0);
          if(i==1||i==3||i==5) tone=vec3(.61,.29,1.0);
          if(i==1) lum=vec3(23.04,-23.35,-67.47);
          if(i==2) lum=vec3(31.04,-22.1,-54.22);
          if(i==3) lum=vec3(33.04,-23.,-64.32);
          if(i==4) lum=vec3(35.34,-22.0,-59.77);
          if(i==5) lum=vec3(10.04,-24.3,-68.22);
          vec3 dir=normalize(lum-vWorldPos);
          float fan=pow(max(dot(ray,dir),0.),43.0);
          float breakup=.80+.20*sin(q.x*12.3+q.y*17.5+uTime*2.4+1.5*sin(q.x*1.8-q.y*2.4));
          col+=tone*fan*breakup*(.12+.17*f);
        }
      }
      if(necroPuddle > 0.01) {
        // Zero-extra-pass analytic puddle reflections: moonlit cloud sky + twin amber braziers + sapphire crypt glow
        vec3 ray = reflect(-V, N);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float fWet = 0.06 + 0.94 * pow(1.0 - ndv, 3.6);
        vec2 skyUv = ray.xz / max(0.28 + max(ray.y, 0.0), 0.25);
        float cl = skyFbm(skyUv * 0.85 + vec2(uTime * 0.012, -uTime * 0.008));
        vec3 skyRefl = mix(vec3(0.024, 0.038, 0.080), vec3(0.11, 0.16, 0.27), smoothstep(0.35, 0.80, cl));
        vec3 fireRefl = vec3(0.0);
        float flicker = 0.88 + 0.12 * sin(uTime * 6.4 + sin(uTime * 11.7) * 0.8);
        vec3 bL = normalize(vec3(20.05, -5.65, -44.45) - vWorldPos);
        vec3 bR = normalize(vec3(27.95, -5.65, -44.45) - vWorldPos);
        vec3 cArc = normalize(vec3(24.0, -5.2, -52.4) - vWorldPos);
        float dBL = 1.0 - smoothstep(2.0, 14.5, length(vWorldPos.xz - vec2(20.05, -44.45)));
        float dBR = 1.0 - smoothstep(2.0, 14.5, length(vWorldPos.xz - vec2(27.95, -44.45)));
        float dArc = 1.0 - smoothstep(1.8, 12.0, length(vWorldPos.xz - vec2(24.0, -49.5)));
        fireRefl += vec3(1.0, 0.56, 0.20) * (pow(max(dot(ray, bL), 0.0), 38.0) * dBL + pow(max(dot(ray, bR), 0.0), 38.0) * dBR) * flicker * 0.42;
        fireRefl += vec3(0.28, 0.56, 1.0) * pow(max(dot(ray, cArc), 0.0), 26.0) * dArc * 0.36;
        col += (skyRefl * fWet * 0.20 + fireRefl * (0.28 + 0.72 * fWet)) * necroPuddle * vColor;
      }
      col = applyAtmosphere(col, vWorldPos, uCameraPos);
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  // ---------------------------------------------------------------------------
  // 2. PSX FLOOR (extends world shading with real-time planar MirrorTexture!)
  // ---------------------------------------------------------------------------
  Effect.ShadersStore.psxFloorVertexShader = `
    precision highp float;
    attribute vec3 position;
    attribute vec3 normal;
    attribute vec2 uv;
    attribute vec4 color;

    uniform mat4 world;
    uniform mat4 viewProjection;

    varying vec3 vWorldPos;
    varying vec3 vNormal;
    varying vec2 vUV;
    varying vec4 vScreenClip;
    varying vec3 vColor;

    void main() {
      vec4 wp = world * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      vNormal = normalize(mat3(world) * normal);
      vUV = uv;
      vColor = color.rgb;
      vec4 rawClip = viewProjection * wp;
      vScreenClip = rawClip;
      gl_Position = rawClip;
    }
  `;

  Effect.ShadersStore.psxFloorFragmentShader = `
    #ifdef GL_OES_standard_derivatives
    #extension GL_OES_standard_derivatives : enable
    #endif
    precision highp float;

    uniform sampler2D uDiffuseTex;
    uniform sampler2D uPolishTex;
    uniform sampler2D uMirrorTex;
    uniform vec3 uTint;
    uniform float uReflectStrength;

    varying vec3 vWorldPos;
    varying vec3 vNormal;
    varying vec2 vUV;
    varying vec4 vScreenClip;
    varying vec3 vColor;

    ${WORLD_LIGHTING_GLSL}

    void main() {
      vec4 tex = texture2D(uDiffuseTex, vUV);
      float polish = texture2D(uPolishTex, vUV).r;
      vec3 N = computeBumpNormal(normalize(vNormal), vWorldPos, vUV, uDiffuseTex, uBumpStrength);
      vec3 V = normalize(uCameraPos - vWorldPos);

      vec3 albedo = tex.rgb * uTint;
      vec3 col = shadeWorld(albedo, vColor, vWorldPos, N, V, 0.25 + 0.75 * polish, 1.0, 1.0);

      // Subtle Lunacid/Cainhurst planar reflection on worn smooth slate centers
      if (uReflectStrength > 0.005) {
        vec2 ruv = (vScreenClip.xy / max(vScreenClip.w, 0.05)) * 0.5 + 0.5;
        // Slight organic flagstone unevenness ripple
        vec2 jitter = (N.xz) * 0.018;
        ruv = clamp(ruv + jitter, vec2(0.004), vec2(0.996));
        vec3 refl = texture2D(uMirrorTex, ruv).rgb;
        // Soften & keep highlights (stained glass, moon, chandelier, hearth) gleaming!
        float fres = 0.22 + 0.78 * pow(1.0 - max(dot(vec3(0.0, 1.0, 0.0), V), 0.0), 2.8);
        // Stronger worn sheen along central aisle where scholars walked for centuries
        float aisleWear = 0.65 + 0.35 * smoothstep(4.6, 0.4, abs(vWorldPos.x));
        float reflAmt = uReflectStrength * polish * fres * aisleWear * (0.45 + 0.55 * vColor.b);
        col = mix(col, refl * vec3(0.88, 0.92, 1.02) + col * 0.25, clamp(reflAmt, 0.0, 0.58));
      }

      col = applyAtmosphere(col, vWorldPos, uCameraPos);
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  // ---------------------------------------------------------------------------
  // 3. CELESTIAL NIGHT SKY DOME (twinkling stars, Milky Way, haloed moon, clouds)
  // ---------------------------------------------------------------------------
  Effect.ShadersStore.skyDomeVertexShader = `
    precision highp float;
    attribute vec3 position;
    uniform mat4 world;
    uniform mat4 viewProjection;
    varying vec3 vDir;
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = world * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      vDir = normalize(position);
      gl_Position = viewProjection * wp;
      gl_Position.z = gl_Position.w; // sky is behind every ridge, even in the free camera
    }
  `;

  Effect.ShadersStore.skyDomeFragmentShader = `
    #ifdef GL_OES_standard_derivatives
    #extension GL_OES_standard_derivatives : enable
    #endif
    precision highp float;
    uniform float uTime;
    uniform vec3 uCameraPos;
    uniform vec3 uMoonSkyDir;
    uniform float uClipY;
    varying vec3 vDir;
    ${SKY_CLOUD_GLSL}
    ${NIGHT_AIR}
    ${ABYSS_GLSL}
    void main() {
      vec3 d=normalize(vDir);
      if(uClipY>.5 && d.y<-.02) discard;
      float height=max(d.y,0.);
      vec3 moon=normalize(uMoonSkyDir);
      vec3 col=nightAir(d,moon);
      // A great-circle dust band: stationary relative to the moon and sky,
      // with no azimuth wrap and no pole compression.
      vec3 axis=normalize(vec3(.29,.65,-.70));
      float plane=dot(d,axis);
      vec2 g=vec2(dot(d,vec3(.89,.12,.47)),dot(d,vec3(.35,-.75,-.55)));
      float dust=skyFbm(g*8.7+vec2(17.,-19.));
      float band=(plane+(dust-.5)*.085)*6.6,rift=(plane+(dust-.4)*.12)*22.;
      col+=vec3(.032,.044,.078)*exp(-band*band)*(1.-.53*exp(-rift*rift))*(.37+.76*dust)*smoothstep(.04,.36,height);
      vec3 beacon=normalize(vec3(.47,.392,.81));
      float starDist=length(d-beacon);
      col+=vec3(.53,.57,.68)*exp(-starDist*360.);
      float dist=length(d-moon);
      float radius=.054;
      float edge=.0009;
      #if defined(GL_OES_standard_derivatives) || (__VERSION__ >= 300)
        edge=max(fwidth(dist)*.67,.00055);
      #endif
      float disc=1.-smoothstep(radius-edge,radius+edge,dist);
      if(disc>.001) {
        vec3 right=normalize(cross(vec3(0.,1.,0.),moon));
        vec3 up=cross(moon,right);
        vec2 p=vec2(dot(d,right),dot(d,up))/radius;
        float mare=skyFbm(p*2.25+vec2(2.7,-4.6));
        float micro=skyNoise(p*16.+2.1);
        vec3 rock=mix(vec3(.53,.61,.74),vec3(.99,.96,.87),smoothstep(.23,.70,mare));
        col=mix(col,rock*(.92+.26*micro)*(1.06-.19*dot(p,p)),disc);
      }
      // A small banded planet, modelled on the ray rather than painted into a
      // cloud texture. Curvature bends the ruby bands towards the terminator.
      vec3 planet=normalize(vec3(.274,.525,.804));float pr=.019,pd=length(d-planet);
      if(pd<pr+edge){
        vec3 ex=normalize(cross(vec3(0.,1.,0.),planet)),ey=cross(planet,ex);
        vec2 p=vec2(dot(d,ex),dot(d,ey))/pr;
        vec3 normal=vec3(p,sqrt(max(0.,1.-dot(p,p))));
        float sun=max(0.,dot(normal,normalize(vec3(.74,.46,.29))));
        float lat=dot(normal,normalize(vec3(-.44,.88,.17))),bands=sin(lat*9.+skyFbm(p*2.7)*2.1)+.32*sin(lat*22.+skyNoise(p*5.)*.94);
        vec3 surface=mix(vec3(.60,.32,.39),vec3(.82,.53,.43),smoothstep(-.93,.98,bands));
        vec3 body=mix(surface*.21+vec3(.055,.066,.115),surface,sun);
        col=mix(col,body,1.-smoothstep(pr-edge,pr+edge,pd));
      }
      // Rare meteors on a tangent plane, independent of longitude seams.
      float event=floor((uTime+6.)/19.);
      float age=mod(uTime+6.,19.);
      if(age<.92) {
        float angle=event*2.399963+.72;
        vec3 origin=normalize(vec3(cos(angle),.74,sin(angle)));
        vec3 east=normalize(cross(vec3(0.,1.,0.),origin));
        vec3 up=cross(origin,east);
        vec2 local=vec2(dot(d,east),dot(d,up));
        vec2 path=normalize(vec2(1.,-.58));
        vec2 fromHead=local-path*(age*.31-.14);
        float tail=dot(fromHead,-path);
        float off=length(fromHead+path*clamp(tail,0.,.067));
        float streak=exp(-off*off/.000007)*(1.-smoothstep(0.,.067,tail));
        col+=vec3(.69,.82,1.)*streak*sin(age/.92*3.14159)*smoothstep(.84,.99,dot(d,origin));
      }
      float vapor=nightCloud(d,uCameraPos,uTime);
      // A veil absorbs stars. The only silver in it is scattered moonlight.
      col=cloudVeil(col,vapor,dist);
      if(d.y<-.025) {
        vec4 abyss=abyssMist(uCameraPos,d,210.,uTime);
        col=mix(col,abyss.rgb,abyss.a);
      }
      gl_FragColor=vec4(col,1.);
    }
  `;
  Effect.ShadersStore.skyStarsVertexShader = `
    precision highp float;
    attribute vec3 position;
    attribute vec2 uv;
    attribute vec4 color;
    uniform mat4 world;
    uniform mat4 viewProjection;
    varying vec2 vUV;
    varying vec3 vDir;
    varying vec3 vColor;
    void main(){
      vUV=uv;vDir=position;vColor=color.rgb;
      gl_Position=viewProjection*world*vec4(position,1.);
      gl_Position.z=gl_Position.w;
    }
  `;
  Effect.ShadersStore.skyStarsFragmentShader = `
    precision highp float;
    uniform float uTime;
    uniform vec3 uMoonSkyDir,uCameraPos;
    uniform float uClipY;
    varying vec2 vUV;
    varying vec3 vDir;
    varying vec3 vColor;
    ${SKY_CLOUD_GLSL}
    void main(){
      vec3 d=normalize(vDir);
      if(uClipY>.5&&d.y<-.02)discard;
      float rr=length(vUV*2.-1.);
      if(rr>=1.)discard;
      float m=length(d-normalize(uMoonSkyDir));
      float absorb=(1.-nightCloud(d,uCameraPos,uTime))*smoothstep(.054,.24,m)*smoothstep(.015,.18,d.y);
      absorb*=smoothstep(.019,.023,length(d-normalize(vec3(.274,.525,.804))));
      float phase=dot(floor(d*400.+.5),vec3(.96,1.55,2.23));
      float twinkle=.78+.22*sin(phase+uTime*(1.1+.95*fract(phase*.71)));
      float core=exp(-rr*rr*4.4)*(1.-smoothstep(.65,1.,rr));
      gl_FragColor=vec4(vColor,core*twinkle*absorb*1.13);
    }
  `;

  // ---------------------------------------------------------------------------
  // 4. STAINED GLASS (translucent jewel glass with crisp opaque leadwork!)
  //    Lets real twinkling stars, moon, clouds & castle spires shine right through!
  // ---------------------------------------------------------------------------
  Effect.ShadersStore.stainedGlassVertexShader = `
    precision highp float;
    attribute vec3 position;
    attribute vec3 normal;
    attribute vec2 uv;
    uniform mat4 world;
    uniform mat4 viewProjection;
    #ifdef LAMP_JOINT
    uniform float uTime;
    #endif
    varying vec3 vWorldPos;
    varying vec2 vUV;
    varying vec3 vNormal;
    ${JOINT_GLSL}
    void main() {
      vec3 p=position;
      #ifdef LAMP_JOINT
        p=swing(p);
      #endif
      vec4 wp = world * vec4(p, 1.0);
      vWorldPos = wp.xyz;
      vUV = uv;
      vec3 n=normal;
      #ifdef LAMP_JOINT
        n=turnOnPin(n);
      #endif
      vNormal=normalize(mat3(world)*n);
      gl_Position = viewProjection * wp;
    }
  `;

  // Warm blown glass of the four outdoor wind lanterns. Only the near panes
  // blend over the flame. Dark soot at the cap, clear glass around the wick,
  // a cool glancing reflection rather than a uniformly emissive yellow cube.
  Effect.ShadersStore.windGlassFragmentShader = `
    precision highp float;
    uniform sampler2D uPane;
    uniform vec3 uCameraPos,uMoonSkyDir;
    uniform float uTime;
    varying vec3 vWorldPos,vNormal;
    varying vec2 vUV;
    void main(){
      vec3 grain=texture2D(uPane,vUV).rgb;
      float lum=dot(grain,vec3(.40,.45,.15));
      float soot=(1.-smoothstep(.07,.55,lum))*(.44+.56*vUV.y);
      vec3 V=normalize(uCameraPos-vWorldPos),N=normalize(vNormal+vec3(.075,0.,-.054)*(lum-.45));
      float fres=pow(1.-max(0.,dot(V,N)),3.);
      float glint=pow(max(dot(reflect(-V,N),uMoonSkyDir),0.),44.);
      vec2 q=(vUV-vec2(.50,.63))*vec2(1.1,2.0);
      float glow=exp(-2.8*dot(q,q))*(.95+.05*sin(7.*uTime+vWorldPos.x));
      vec3 ember=grain*grain*(.27+2.25*glow)*vec3(1.48,1.26,1.12);
      vec3 colour=mix(ember,vec3(.105,.143,.192)+.48*glint,fres*.61);
      gl_FragColor=vec4(colour,clamp(.27+.47*soot+.20*fres,.20,.85));
    }
  `;

  Effect.ShadersStore.stainedGlassFragmentShader = `
    precision highp float;
    uniform sampler2D uDiffuseTex;
    uniform vec3 uCameraPos;
    uniform vec3 uMoonSkyDir;
    uniform float uTime;
    uniform float uIsRose,uChancel;
    ${SKY_CLOUD_GLSL}
    uniform float uClipY;
    varying vec3 vWorldPos;
    varying vec2 vUV;
    varying vec3 vNormal;

    float sgHash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    void main() {
      if (uClipY > 0.5 && vWorldPos.y < -0.02) discard;
      vec2 uv = vUV;
      if (uIsRose > 0.5 && uIsRose < 1.5) {
        if (length(uv - 0.5) > 0.475) discard;
      }
      vec3 tex = texture2D(uDiffuseTex, uv).rgb;
      float luma = dot(tex, vec3(0.299, 0.587, 0.114));
      float sat = max(tex.r, max(tex.g, tex.b)) - min(tex.r, min(tex.g, tex.b));

      // Detect black leadwork cames -> opaque dark iron silhouette!
      float lead = 1.0 - smoothstep(0.06, 0.17, luma);

      // View-dependent moon backlight surge (so panes near moon glow radiantly!)
      vec3 viewDir = normalize(vWorldPos - uCameraPos);
      float moonAlign = pow(max(dot(viewDir, normalize(uMoonSkyDir)), 0.0), 4.0);
      float shimmer = 0.94 + 0.06 * sin(uTime * 0.9 + vWorldPos.y * 1.3 + vWorldPos.x * 0.7);
      float fres = pow(1.0 - abs(dot(normalize(vNormal), -viewDir)), 2.5);

      if (uIsRose > 3.5) {
        // Curved hand-blown crystal glass (Wardian botanical cloche bell-jar): crisp Fresnel & tight pinpoint glints
        vec3 V = normalize(uCameraPos - vWorldPos);
        vec3 N = normalize(vNormal);
        if (dot(N, V) < 0.0) N = -N;
        float ndv = max(dot(N, V), 0.0);
        float fres = 0.04 + 0.96 * pow(1.0 - ndv, 3.0);
        float wave = sin(vWorldPos.y * 42.0 + vUV.x * 12.566) * 0.015;
        vec3 Nw = normalize(N + vec3(wave, 0.0, -wave));
        vec3 Lcool = normalize(vec3(-0.35, 0.85, -0.40));
        vec3 Lwarm = normalize(vec3(-0.65, 0.45, 0.60));
        float spC = pow(max(dot(Nw, normalize(Lcool + V)), 0.0), 140.0);
        float spW = pow(max(dot(Nw, normalize(Lwarm + V)), 0.0), 96.0);
        vec3 col = mix(vec3(0.28, 0.56, 0.62), vec3(0.68, 0.92, 0.96), fres) * (0.28 + 0.92 * fres);
        col += vec3(0.85, 0.98, 1.0) * spC * 1.15 + vec3(1.0, 0.84, 0.58) * spW * 0.72;
        float a = clamp(0.05 + fres * 0.34 + spC * 0.45 + spW * 0.25, 0.05, 0.58);
        gl_FragColor = vec4(col, a);
        return;
      }

      if (uIsRose > 2.5) {
        // Advanced dual-sided antique medieval crown glass (interior Corridor <-> Conservatory viewing windows)
        // Subtle wavy hand-blown normal, pane-edge dew/dust bevel matching exact mullions, parallax reflection bands
        vec3 V = normalize(uCameraPos - vWorldPos);
        vec3 N = normalize(vNormal);
        if (dot(N, V) < 0.0) N = -N;

        // Per-pane edge coordinates aligning with the 3 vertical lancets (u=0,1/3,2/3,1) & horizontal transoms (y=1.46, 2.505, 3.55)
        float pu = fract(vUV.x * 3.0);
        float edgeU = min(pu, 1.0 - pu);
        float py = vWorldPos.y;
        float pv = (py < 2.505) ? ((py - 1.46) / 1.045) : ((py < 3.55) ? ((py - 2.505) / 1.045) : ((py - 3.55) / 1.12));
        pv = clamp(pv, 0.0, 1.0);
        float edgeV = min(pv, 1.0 - pv);
        float edgeDist = min(edgeU, edgeV);

        // Soft organic hand-blown crown-glass waviness & fine corner condensation mottling
        float mottle = 0.5 + 0.5 * sin(vWorldPos.x * 11.3 + sin(vWorldPos.y * 8.7) * 1.4)
                           * cos(vWorldPos.y * 13.1 - sin(vWorldPos.x * 7.2) * 1.2);
        float frostEdge = (1.0 - smoothstep(0.0, 0.14, edgeDist)) * (0.55 + 0.45 * mottle);
        float crispBevel = 1.0 - smoothstep(0.0, 0.022, edgeDist);
        // Subtle per-pane glass tint variance (authentic uneven antique crown panes)
        float paneId = floor(vUV.x * 3.0) * 5.0 + floor(clamp(py - 1.46, 0.0, 3.2));
        float paneVar = 0.88 + 0.24 * fract(sin(paneId * 78.233) * 43758.5453);

        // Gently perturbed wavy glass normal (subtle refraction ripple feel, zero blinding flat glare!)
        vec2 wc = vec2(pu - 0.5, pv - 0.5);
        float ripple = sin(length(wc) * 24.0 + paneId * 2.1 + vWorldPos.y * 3.5) * 0.028;
        vec3 Nw = normalize(N + vec3(wc.x * ripple * 2.2, wc.y * ripple * 2.2, 0.0));
        float ndv = max(dot(Nw, V), 0.0);
        float fres = 0.06 + 0.94 * pow(1.0 - ndv, 2.8);

        // Two crisp parallax-shifting diagonal reflection sheen bands (makes glass unmistakably legible head-on!)
        float parX = (uCameraPos.x - vWorldPos.x) * 0.065;
        float parY = (uCameraPos.y - vWorldPos.y) * 0.055;
        float diag = vWorldPos.x * 0.72 + vWorldPos.y * 0.58 + parX - parY + ripple * 2.8;
        float streak1 = pow(max(0.0, 1.0 - abs(fract(diag * 0.42 + 0.18) - 0.5) * 7.5), 2.4) * 0.48;
        float streak2 = pow(max(0.0, 1.0 - abs(fract(diag * 0.42 + 0.49) - 0.5) * 14.0), 2.2) * 0.34;
        float sheen = (streak1 + streak2) * (0.45 + 0.55 * (1.0 - mottle * 0.35));

        // Dual-sided interior reflection mood:
        // fromCorr = 1 (Corridor looking South into Conservatory -> subtle warm amber sheen, crystal-clear dark glass!)
        // fromCorr = 0 (Conservatory looking North into Corridor -> cool moonlit cyan-teal glasshouse sheen!)
        float fromCorr = smoothstep(-0.08, 0.08, uCameraPos.z - vWorldPos.z);
        vec3 baseTint = mix(vec3(0.24, 0.52, 0.58), vec3(0.54, 0.46, 0.36), fromCorr) * paneVar;
        vec3 sheenTint = mix(vec3(0.58, 0.88, 0.94), vec3(0.96, 0.80, 0.56), fromCorr);
        vec3 frostTint = mix(vec3(0.38, 0.64, 0.68), vec3(0.62, 0.58, 0.52), fromCorr);

        // Delicate tight vertical/oblique specular pin-glint from opposite room lanterns (never wide white fog!)
        vec3 Lref = normalize(mix(vec3(0.18, 0.72, -0.66), vec3(-0.15, 0.68, 0.72), fromCorr));
        float sp = pow(max(dot(Nw, normalize(Lref + V)), 0.0), 160.0) * 0.42;

        vec3 glassCol = baseTint * (0.28 + 0.85 * fres)
                      + sheenTint * (sheen * 0.78 + sp)
                      + frostTint * (frostEdge * 0.55 + crispBevel * 0.65);
        float baseA = mix(0.085, 0.055, fromCorr);
        float glassA = clamp(baseA + fres * 0.24 + sheen * 0.14 + frostEdge * 0.16 + crispBevel * 0.16 + sp * 0.18, 0.06, 0.40);
        gl_FragColor = vec4(glassCol, glassA);
        return;
      }

      if (uIsRose > 1.5) {
        // Victorian-Gothic dew-frosted conservatory glass: airy & transparent so stars shine clearly!
        vec3 pane = vec3(0.22, 0.42, 0.48) * (0.55 + 0.75 * moonAlign) * shimmer + vec3(0.18, 0.36, 0.38) * fres;
        pane += tex * 0.28;
        vec3 colC = mix(pane, vec3(0.04, 0.075, 0.07), lead);
        float alphaC = mix(clamp(0.14 + 0.22 * fres, 0.12, 0.40), 0.90, lead);
        gl_FragColor = vec4(colC, alphaC);
        return;
      }

      // The apse and nave keep the painted highlights of the old grisaille,
      // but the surrounding cuts are ruby, lapis and honey rather than white.
      // Lead does not transmit the sky; nearby wings still cannot bleed through.
      float vapor=nightCloud(viewDir,uCameraPos,uTime);
      if(uChancel>.5){
        vec2 panel=(uv-vec2(.5,.51))*vec2(1.,1.47);
        float r=length(panel),facet=floor((atan(panel.y,panel.x)+3.142)*1.91);
        float warm=.5+.5*cos(facet*1.73+floor(r*6.)*1.94);
        vec3 enamel=mix(vec3(.35,.51,.92),vec3(.91,.31,.35),smoothstep(.31,.80,warm));
        enamel=mix(enamel,vec3(1.,.65,.26),smoothstep(.73,.90,warm));
        float stain=.74*(1.-.46*smoothstep(.50,.83,luma));
        tex*=mix(vec3(1.),enamel,stain);
      }
      // Luminous stained-glass glow
      vec3 jewel = tex * (1.15 + 1.05 * moonAlign) * shimmer;
      // Add subtle cool nocturnal frost sheen along pane edges
      jewel += vec3(0.14, 0.22, 0.36) * fres * (1.0 - lead);

      // Composite stained glass over a self-contained nocturnal sky + moon glow + distant
      // twinkling stars and emit alpha = 1.0 (with depth write ON) so cathedral leaded glass
      // retains its starlit translucency while never letting distant wing windows or candle
      // flames from other parts of the castle bleed through!
      float skyH = clamp(viewDir.y * 0.85 + 0.18, 1e-4, 1.0);
      vec3 nightSky = mix(vec3(0.055, 0.095, 0.20), vec3(0.015, 0.025, 0.065), pow(skyH, 0.72));
      float moonGlow = pow(max(dot(viewDir, normalize(uMoonSkyDir)), 1e-4), 10.0);
      nightSky += vec3(.30,.36,.53)*moonGlow*.70;
      nightSky=mix(nightSky,mix(vec3(.032,.045,.080),vec3(.22,.27,.36),moonGlow),vapor*.83);
      // Crisp twinkling star specks viewed through pale diamond panes (horizon-faded)
      vec2 sUv = vec2(atan(viewDir.z, viewDir.x + 1e-5) * 0.6366, asin(clamp(viewDir.y, -1.0, 1.0)) * 0.6366) * 28.0;
      vec2 sId = floor(sUv);
      vec2 sGv = fract(sUv) - 0.5;
      float sh = sgHash(sId);
      if (sh > 0.965 && viewDir.y > -0.05) {
        vec2 sOff = vec2(sgHash(sId + 3.1), sgHash(sId + 7.9)) - 0.5;
        float sd = length(sGv - sOff * 0.55);
        float tw = 0.58 + 0.42 * sin(uTime * (1.5 + fract(sh * 53.0) * 2.5) + sh * 90.0);
        float st = (1.0 - smoothstep(0.02, 0.18, sd)) * tw * smoothstep(-0.05, 0.18, viewDir.y);
        nightSky += vec3(0.82, 0.88, 1.0) * st * (.95-.75*vapor);
      }

      // Pale clear panes show more starlit indigo sky; saturated jewel panes stay richly tinted.
      float clearPane = (1.0-smoothstep(0.04, 0.16, sat)) * smoothstep(0.22, 0.55, luma);
      float glassMix = mix(0.78, 0.42, clearPane);
      if (uIsRose > 0.5) glassMix = mix(0.84, 0.52, clearPane);
      vec3 paneCol = mix(nightSky, jewel, glassMix);
      // Leadwork stays deep charcoal-obsidian silhouette
      vec3 col = mix(paneCol, vec3(0.028, 0.030, 0.042), lead);

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  // ---------------------------------------------------------------------------
  // 5. VOLUMETRIC MOONLIGHT SHAFTS / GOD RAYS (Fresnel + soft scrolling mist)
  // ---------------------------------------------------------------------------
  Effect.ShadersStore.godRayVertexShader = `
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

  Effect.ShadersStore.godRayFragmentShader = `
    precision highp float;
    uniform vec3 uCameraPos;
    uniform float uTime;
    uniform vec3 uColor;
    uniform float uIntensity;
    varying vec3 vWorldPos;
    varying vec3 vNormal;
    varying vec2 vUV;

    void main() {
      vec3 V = normalize(uCameraPos - vWorldPos);
      // Softly vanish at grazing edges so polygon silhouettes NEVER show!
      float edge = pow(abs(dot(normalize(vNormal), V)), 1.75);
      // Fade cleanly near window origin (v=0) and along length toward floor (v=1)
      float along = smoothstep(0.0, 0.14, vUV.y) * pow(clamp(1.0 - vUV.y, 0.0, 1.0), 1.45);
      // Subtle vertical stained-glass streak bands + slow drifting incense haze
      float streaks = 0.65 + 0.35 * sin(vUV.x * 31.4159) * sin(vUV.x * 12.566 + 1.1);
      float drift = 0.80 + 0.20 * sin(vUV.y * 9.0 - uTime * 0.45 + vUV.x * 6.0);
      // Fade right at the camera so walking inside the beam is seamless
      float camFade = smoothstep(0.65, 2.8, length(vWorldPos - uCameraPos));

      // Subtle stained-glass tint modulation (sapphire -> pale violet -> silver-cyan)
      vec3 tint = uColor * mix(vec3(0.86, 0.94, 1.08), vec3(1.06, 0.90, 1.10), 0.5 + 0.5 * sin(vUV.x * 18.85));
      float alpha = clamp(edge * along * streaks * drift * camFade * uIntensity, 0.0, 0.42);
      gl_FragColor = vec4(tint, alpha);
    }
  `;

  // ---------------------------------------------------------------------------
  // 6. ANIMATED FLAME (candles & roaring gothic hearth tongues)
  // ---------------------------------------------------------------------------
  Effect.ShadersStore.flameVertexShader = `
    precision highp float;
    attribute vec3 position;
    attribute vec3 normal; // normal.y stores local flame height in meters
    attribute vec2 uv;
    attribute vec4 color;  // color.r = phase seed
    uniform mat4 world;
    uniform mat4 view;
    uniform mat4 viewProjection;
    uniform float uTime;
    uniform float uFlutter;
    varying vec2 vUV;
    varying float vPhase;
    #ifdef WICK_LAMP
      varying float vDraft;
    #endif
    ${JOINT_GLSL}
    void main() {
      vec3 p = position;
      float fh = max(normal.y, 0.06);
      float ph = color.r * 62.83;
      vPhase = ph;
      float h = clamp(uv.y, 0.0, 1.0);
      float flutter=uFlutter;
      #ifdef WICK_LAMP
        vDraft=color.g;flutter+=1.12*vDraft;
      #endif
      float swayScale = (fh / 0.22) * flutter;
      float swayX = (sin(uTime * 6.8 + ph) + 0.4 * sin(uTime * 13.1 + ph * 1.7)) * 0.020 * h * h * swayScale;
      float swayZ = (cos(uTime * 6.1 + ph * 1.3) + 0.35 * sin(uTime * 11.7 + ph)) * 0.017 * h * h * swayScale;
      float stretch = (sin(uTime * 9.5 + ph * 2.1) * 0.11 + sin(uTime * 18.0 + ph) * 0.05) * flutter;
      p.x += swayX;
      p.z += swayZ;
      p.y += h * fh * stretch;
      vUV = uv;
      #ifdef WICK_LAMP
        p.x-=(uv.x-.5)*normal.x;
        #ifdef LAMP_JOINT
          p=swing(p);
        #endif
        vec3 right=normalize(vec3(view[0][0],0.,view[2][0]));
        vec4 wp=world*vec4(p,1.);wp.xyz+=right*((uv.x-.5)*normal.x);
        gl_Position=viewProjection*wp;
      #else
        gl_Position=viewProjection*world*vec4(p,1.);
      #endif
    }
  `;

  Effect.ShadersStore.flameFragmentShader = `
    #ifdef GL_OES_standard_derivatives
    #extension GL_OES_standard_derivatives : enable
    #endif
    precision highp float;
    uniform float uTime;
    varying vec2 vUV;
    varying float vPhase;
    #ifdef WICK_LAMP
      varying float vDraft;
    #endif
    void main() {
      float h = clamp(vUV.y, 0.0, 1.0);
      #ifdef WICK_LAMP
        float bend=h*h*(.22*sin(uTime*5.3+vPhase)+.10*sin(uTime*9.2+vPhase*1.3));
        bend+=vDraft*.13*h*sin(uTime*7.9-5.*h+vPhase);
        float x=abs(vUV.x*2.-1.-bend);
        float width=.87*pow(max(0.,sin(3.14159*pow(h,.65))),.88);
        float aa=.045;
        #if defined(GL_OES_standard_derivatives) || (__VERSION__ >= 300)
          aa=clamp(fwidth(x-width),.025,.18);
        #endif
        float skin=1.-smoothstep(width-aa,width+aa,x);
        float core=(1.-smoothstep(.39,.81,h))*(1.-smoothstep(.20,.84,x/max(width,.001)));
        vec3 candle=mix(vec3(.97,.27,.035),vec3(1.64,1.25,.71),core);
        candle=mix(vec3(.18,.24,.52),candle,smoothstep(.015,.18,h));
        float body=1.-smoothstep(.22,1.,x/max(.01,width));
        skin*=mix(.48,.99,body)*(1.-smoothstep(.78,1.,h));
        gl_FragColor=vec4(candle*(.96+.04*sin(uTime*10.+vPhase)),skin);
      #else
      float r = abs(vUV.x - 0.5) * 2.0;
      float pulse = 0.92 + 0.08 * sin(uTime * 14.0 + vPhase);
      // Teardrop silhouette mask
      float width = sin(pow(h, 0.62) * 3.14159);
      float mask = smoothstep(width, width * 0.16, r);
      if (mask < 0.03) discard;
      vec3 core = vec3(1.0, 0.98, 0.88) * 1.95;
      vec3 mid = vec3(1.0, 0.64, 0.20) * 1.55;
      vec3 tip = vec3(0.88, 0.22, 0.05) * 1.1;
      vec3 baseBlue = vec3(0.32, 0.48, 0.95) * 0.9;
      vec3 col = mix(core, mid, smoothstep(0.18, 0.62, h + r * 0.35));
      col = mix(col, tip, smoothstep(0.58, 0.95, h));
      col = mix(baseBlue, col, smoothstep(0.0, 0.14, h));
      float alpha = mask * (1.0 - smoothstep(0.82, 1.0, h)) * 0.94;
      gl_FragColor = vec4(col * pulse, alpha);
      #endif
    }
  `;

  // ---------------------------------------------------------------------------
  // 7. PULSING HEARTH EMBERS (glowing charred oak logs & coal bed)
  // ---------------------------------------------------------------------------
  Effect.ShadersStore.emberVertexShader = `
    precision highp float;
    attribute vec3 position;
    attribute vec3 normal;
    attribute vec2 uv;
    uniform mat4 world;
    uniform mat4 viewProjection;
    varying vec2 vUV;
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = world * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      vUV = uv;
      gl_Position = viewProjection * wp;
    }
  `;

  Effect.ShadersStore.emberFragmentShader = `
    precision highp float;
    uniform float uTime;
    uniform sampler2D uDiffuseTex;
    varying vec2 vUV;
    varying vec3 vWorldPos;
    void main() {
      vec3 tex = texture2D(uDiffuseTex, vUV * 2.0).rgb;
      float crack = 1.0 - smoothstep(0.12, 0.36, dot(tex, vec3(0.333)));
      float breath = 0.65 + 0.35 * sin(uTime * 2.6 + vWorldPos.z * 5.0 + vWorldPos.y * 7.0)
                   + 0.18 * sin(uTime * 6.3 + vWorldPos.x * 9.0);
      float heat = clamp(crack * breath, 0.0, 1.0);
      vec3 charCol = vec3(0.05, 0.04, 0.045);
      vec3 emberRed = vec3(1.1, 0.18, 0.02);
      vec3 emberGold = vec3(1.8, 0.72, 0.14);
      vec3 col = mix(charCol, emberRed, smoothstep(0.18, 0.55, heat));
      col = mix(col, emberGold, smoothstep(0.55, 0.92, heat));
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  // ---------------------------------------------------------------------------
  // 8. ADDITIVE SOFT HALO CORONA SPRITES (billboarded in vertex shader!)
  // ---------------------------------------------------------------------------
  Effect.ShadersStore.haloVertexShader = `
    precision highp float;
    attribute vec3 position; // center of sprite
    attribute vec2 uv;       // [-1..1] quad offset packed in [0..1]
    attribute vec3 normal;   // (size, phase, flickerAmt)
    attribute vec4 color;    // tint rgb + alpha
    uniform mat4 world;
    uniform mat4 view;
    uniform mat4 projection;
    uniform float uTime;
    varying vec2 vUV;
    varying vec4 vColor;
    void main() {
      vec3 center = (world * vec4(position, 1.0)).xyz;
      float size = normal.x;
      float ph = normal.y;
      float fl = normal.z;
      float pulse = 1.0 + fl * (0.14 * sin(uTime * 8.4 + ph) + 0.08 * cos(uTime * 17.2 + ph * 1.9));
      vec2 off = (uv - 0.5) * 2.0 * size * pulse;
      vec3 camRight = vec3(view[0][0], view[1][0], view[2][0]);
      vec3 camUp = vec3(view[0][1], view[1][1], view[2][1]);
      vec3 wp = center + camRight * off.x + camUp * off.y;
      vUV = uv;
      vColor = vec4(color.rgb * (0.88 + 0.12 * pulse), color.a);
      gl_Position = projection * view * vec4(wp, 1.0);
    }
  `;

  Effect.ShadersStore.haloFragmentShader = `
    precision highp float;
    varying vec2 vUV;
    varying vec4 vColor;
    void main() {
      // Pure analytic radial falloff — zero hard disc rim, zero texture stair-stepping, zero quad border!
      vec2 p = vUV * 2.0 - 1.0;
      float d2 = dot(p, p);
      if (d2 >= 1.0) discard;
      float d = sqrt(d2);
      float env = 1.0 - d;
      float outer = env * env * env * env; // C3-smooth drop to exact 0.0 at rim
      float core = exp(-d2 * 26.0) * env;  // tight warm bloom immediately around the wick
      float g = core * 0.68 + outer * 0.30;
      float a = clamp(g * vColor.a, 0.0, 0.78);
      if (a < 0.002) discard;
      vec3 col = mix(vColor.rgb, vec3(1.0, 0.96, 0.86), core * 0.55);
      gl_FragColor = vec4(col, a);
    }
  `;

  // ---------------------------------------------------------------------------
  // 9. ARCANE STAR / RUNE RING / SCRYING WATER
  // ---------------------------------------------------------------------------
  Effect.ShadersStore.arcaneVertexShader = `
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

  Effect.ShadersStore.arcaneFragmentShader = `
    precision highp float;
    uniform float uTime;
    uniform float uMode; // 0 = sealed star core, 1 = scrying starry water, 2 = rune ring
    uniform vec3 uCameraPos;
    uniform float uPulseBoost;
    uniform sampler2D uDiffuseTex;
    varying vec3 vWorldPos;
    varying vec3 vNormal;
    varying vec2 vUV;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }

    void main() {
      vec3 V = normalize(uCameraPos - vWorldPos);
      if (uMode < 0.5) {
        // Radiant sealed star heart
        float fres = pow(1.0 - max(dot(normalize(vNormal), V), 0.0), 1.8);
        float pulse = 1.0 + 0.16 * sin(uTime * 2.4) + uPulseBoost * 0.9;
        vec3 inner = vec3(1.0, 0.95, 0.76) * 1.9;
        vec3 outer = vec3(0.45, 0.78, 1.0) * 1.5;
        vec3 col = mix(inner, outer, fres) * pulse;
        gl_FragColor = vec4(col, 1.0);
      } else if (uMode < 1.5) {
        // Mystical scrying basin starry water
        vec2 p = vUV - 0.5;
        float r = length(p);
        if (r > 0.5) discard;
        float ripple = sin(r * 38.0 - uTime * 2.2) * 0.012;
        vec2 swirl = vec2(
          p.x * cos(uTime * 0.12) - p.y * sin(uTime * 0.12),
          p.x * sin(uTime * 0.12) + p.y * cos(uTime * 0.12)
        ) + ripple;
        vec3 water = mix(vec3(0.03, 0.07, 0.18), vec3(0.11, 0.24, 0.44), 0.5 + 0.5 * sin(swirl.x * 16.0 + swirl.y * 12.0));
        // Tiny suspended drifting stars inside the dark water
        vec2 sid = floor((swirl + 0.5) * 28.0);
        vec2 sgv = fract((swirl + 0.5) * 28.0) - 0.5;
        float h = hash(sid);
        float star = step(0.84, h) * smoothstep(0.24, 0.04, length(sgv)) * (0.6 + 0.4 * sin(uTime * 3.0 + h * 40.0));
        float ring = smoothstep(0.49, 0.43, r) * (0.6 + 0.4 * sin(r * 24.0 - uTime * 1.6));
        water += vec3(0.75, 0.92, 1.0) * star * 1.45;
        water += vec3(0.28, 0.56, 0.85) * (1.0 - ring) * 0.25;
        gl_FragColor = vec4(water * (0.9 + 0.6 * uPulseBoost), 0.95);
      } else if (uMode < 2.5) {
        // Rotating translucent golden zodiac rune halo ring
        vec4 tex = texture2D(uDiffuseTex, vUV);
        if (tex.a < 0.06) discard;
        float pulse = 0.55 + 0.25 * sin(uTime * 1.8) + uPulseBoost * 0.7;
        gl_FragColor = vec4(tex.rgb * pulse, tex.a * pulse * 0.72);
      } else {
        // Faceted luminous Moon-Droplet crystal (deep teal core refraction + crisp aqua-silver Fresnel rim)
        vec3 N = normalize(vNormal);
        float ndv = abs(dot(N, V));
        float fres = pow(1.0 - ndv, 2.2);
        float facet = 0.72 + 0.28 * max(N.y * 0.6 + N.x * 0.5 - N.z * 0.4, 0.0);
        float pulse = 0.92 + 0.14 * sin(uTime * 2.1 + vWorldPos.y * 6.0) + uPulseBoost * 0.65;
        vec3 deep = vec3(0.08, 0.42, 0.48) * facet;
        vec3 core = vec3(0.55, 0.96, 0.94) * pow(ndv, 1.6) * 0.95;
        vec3 rim = vec3(0.76, 1.0, 0.98) * fres * 1.45;
        gl_FragColor = vec4((deep + core + rim) * pulse, clamp(0.74 + 0.24 * fres, 0.72, 0.98));
      }
    }
  `;

  // ---------------------------------------------------------------------------
  // 10. GPU-ANIMATED DUST MOTES & RISING HEARTH SPARKS
  // ---------------------------------------------------------------------------
  Effect.ShadersStore.dustVertexShader = `
    precision highp float;
    attribute vec3 position; // base anchor
    attribute vec2 uv;       // quad corner
    attribute vec3 normal;   // (size, speed, isSpark)
    attribute vec4 color;    // rgb + phase in a
    uniform mat4 view;
    uniform mat4 projection;
    uniform float uTime;
    varying vec2 vUV;
    varying vec4 vColor;
    void main() {
      float size = normal.x;
      float speed = normal.y;
      float isSpark = normal.z;
      float ph = color.a * 62.83;
      vec3 p = position;
      float alpha = 1.0;
      if (isSpark > 0.5) {
        float life = fract(uTime * speed + color.a);
        p.y += life * 1.85;
        p.x += sin(uTime * 5.0 + ph + life * 6.0) * 0.14 * life + 0.12 * life;
        p.z += cos(uTime * 4.3 + ph + life * 5.0) * 0.22 * life;
        alpha = sin(life * 3.14159) * (1.0 - life * 0.4);
      } else {
        p.x += sin(uTime * speed * 0.7 + ph) * 0.42;
        p.y += sin(uTime * speed * 0.5 + ph * 1.3) * 0.34;
        p.z += cos(uTime * speed * 0.6 + ph * 0.8) * 0.42;
        alpha = 0.38 + 0.45 * (0.5 + 0.5 * sin(uTime * 1.4 + ph));
      }
      vec2 off = (uv - 0.5) * 2.0 * size;
      vec3 camRight = vec3(view[0][0], view[1][0], view[2][0]);
      vec3 camUp = vec3(view[0][1], view[1][1], view[2][1]);
      vec3 wp = p + camRight * off.x + camUp * off.y;
      vUV = uv;
      vColor = vec4(color.rgb, alpha);
      gl_Position = projection * view * vec4(wp, 1.0);
    }
  `;

  Effect.ShadersStore.dustFragmentShader = `
    precision highp float;
    varying vec2 vUV;
    varying vec4 vColor;
    void main() {
      float d = length(vUV - 0.5) * 2.0;
      float a = smoothstep(1.0, 0.15, d) * vColor.a;
      if (a < 0.02) discard;
      gl_FragColor = vec4(vColor.rgb * 0.85, a);
    }
  `;

  // ---------------------------------------------------------------------------
  // 11. DISTANT SILHOUETTE (exterior castle spires & mountain crags with fog haze)
  // ---------------------------------------------------------------------------
  Effect.ShadersStore.highWardVertexShader = WARD_VERTEX;
  Effect.ShadersStore.highWardFragmentShader = wardFragment(ABYSS_GLSL);
  // Ridges and ravens do not need the ward's three surface samplers or shadow bake.
  Effect.ShadersStore.silhouetteVertexShader = `
    precision highp float; attribute vec3 position,normal;attribute vec2 uv;attribute vec4 color;
    uniform mat4 world,viewProjection;uniform float uTextured,uTime; varying vec3 vP,vN,vTint;varying vec2 vUV;
    void main(){vec3 p=position;
      if(uTextured<.5){float w=smoothstep(.08,.78,abs(p.x)),t=uTime*4.8+world[3].x*.61; p.y+=w*.19*sin(t-w*1.14);}
      vec4 wp=world*vec4(p,1.);vP=wp.xyz;vN=mat3(world)*normal;vTint=color.rgb;vUV=uv;gl_Position=viewProjection*wp;}
  `;
  Effect.ShadersStore.silhouetteFragmentShader = `
    precision highp float;uniform vec3 uCameraPos,uKey;uniform sampler2D uSurface;uniform float uTextured,uClipY,uTime;
    varying vec3 vP,vN,vTint;varying vec2 vUV;
    ${NIGHT_AIR}
    ${SKY_CLOUD_GLSL}
    ${ABYSS_GLSL}
    void main(){
      if(uClipY>.5 && vP.y<-.02)discard;
      if(uTextured<.5){gl_FragColor=vec4(.024,.022,.041,1.);return;}
      vec3 ray=vP-uCameraPos, n=normalize(vN);
      float vein=texture2D(uSurface,vUV).g, moon=max(dot(n,uKey),0.);
      // At these distances the land is seen through air, not by its local colour.
      float visibility=.57*exp(-length(ray)*.0085);
      vec3 rock=vec3(.023,.030,.050)+vec3(.018,.025,.039)*moon*(.65+vein);
      vec3 d=normalize(ray);
      vec3 haze=cloudVeil(nightAir(d,uKey),nightCloud(d,uCameraPos,uTime)*.85,length(d-uKey));
      vec3 col=mix(haze,rock,visibility);
      if(vP.y< -7.35){vec3 ray=vP-uCameraPos;vec4 m=abyssMist(uCameraPos,normalize(ray),length(ray),uTime);col=mix(col,m.rgb,m.a);}
      gl_FragColor=vec4(col,1.);
    }
  `;
  // ---------------------------------------------------------------------------
  // 12. ANIMATED FOUNTAIN WATER (concentric jet ripples, caustics, Fresnel & foam)
  // ---------------------------------------------------------------------------
  Effect.ShadersStore.fountainWaterVertexShader = `
    precision highp float;
    attribute vec3 position;
    attribute vec2 uv;
    uniform mat4 world;
    uniform mat4 viewProjection;
    varying vec3 vWorldPos;
    varying vec2 vUV;
    void main() {
      vec4 wp = world * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      vUV = uv;
      gl_Position = viewProjection * wp;
    }
  `;

  Effect.ShadersStore.fountainWaterFragmentShader = `
    precision highp float;
    uniform float uTime;
    uniform vec3 uCameraPos;
    uniform float uPulseBoost;
    uniform float uSplashRadius; // normalized UV radius (0..0.5) where pouring jets strike
    uniform float uSplashCount;
    uniform float uWellRippleAge;
    varying vec3 vWorldPos;
    varying vec2 vUV;

    float caustic(vec2 p, float t) {
      vec2 a = p * 4.8 + vec2(t * 0.55, -t * 0.42);
      vec2 b = p * 6.3 + vec2(-t * 0.48, t * 0.61);
      float w1 = sin(a.x + sin(a.y * 1.3 + t * 0.8));
      float w2 = sin(b.y + cos(b.x * 1.2 - t * 0.9));
      float v = 1.0 - abs(w1 + w2) * 0.5;
      return pow(clamp(v, 0.0, 1.0), 4.0);
    }

    void main() {
      vec2 p = vUV - 0.5;
      float r = length(p);
      if (r > 0.502) discard;

      // Calm dark rainwater well mode (uSplashCount < -0.5): ink-slate depth, rare slow droplet ripple, pale moon Fresnel
      if (uSplashCount < -0.5) {
        float dp = fract(uTime * 0.24);
        vec2 dropC = vec2(0.06, -0.05);
        float dr = length(p - dropC);
        float ring = (1.0 - smoothstep(0.004, 0.022, abs(dr - dp * 0.42))) * (1.0 - dp) * 0.35;
        float age=max(uWellRippleAge,0.);
        float waveD=length(p-vec2(.088,0.));
        float swell=(1.-smoothstep(.008,.038,abs(waveD-age*.41)))
                    *exp(-age*1.8)*step(0.,uWellRippleAge)*(1.-smoothstep(.64,1.08,age));
        ring+=swell*.82;
        float w = sin(r * 26.0 - uTime * 0.85) * 0.008 + ring * 0.03;
        vec2 g = normalize(p + vec2(1e-5)) * (cos(r * 26.0 - uTime * 0.85) * 0.05 + ring * 0.28);
        vec3 N = normalize(vec3(-g.x, 1.0, -g.y));
        vec3 V = normalize(uCameraPos - vWorldPos);
        float fres = pow(max(1.0 - max(dot(N, V), 0.0), 1e-4), 2.8);
        vec3 deep = vec3(0.014, 0.022, 0.034);
        vec3 refl = vec3(0.16, 0.23, 0.34);
        vec3 col = mix(deep, refl, clamp(fres * 0.82 + 0.05 + w, 0.0, 0.88));
        vec3 Lmoon = normalize(vec3(0.06, 0.94, 0.32));
        float spM = pow(max(dot(N, normalize(Lmoon + V)), 1e-4), 72.0);
        col += vec3(0.68, 0.78, 0.92) * (spM * 0.75 + ring * 0.14);
        col *= 1.0 - smoothstep(0.36, 0.50, r) * 0.55;
        gl_FragColor = vec4(col, 1.0);
        return;
      }

      // Subtle concentric basin wave + splash impact rings at exact jet landing points!
      float h = sin(r * 44.0 - uTime * 3.1) * 0.025 + cos(r * 22.0 + uTime * 1.7) * 0.014;
      vec2 grad = normalize(p + vec2(1e-5)) * cos(r * 44.0 - uTime * 3.1) * 0.14;
      float foam = 0.0;

      if (uSplashCount > 0.5) {
        for (int i = 0; i < 8; i++) {
          float fi = float(i);
          if (fi >= uSplashCount) break;
          float ang = (fi / uSplashCount) * 6.2831853 + (uSplashCount < 5.0 ? 0.785398 : 0.0);
          vec2 sp = vec2(cos(ang), sin(ang)) * uSplashRadius;
          vec2 dp = p - sp;
          float sd = length(dp);
          float env = exp(-sd * 14.0);
          float w = sin(sd * 96.0 - uTime * 7.4 + fi * 1.3) * env;
          h += w * 0.06;
          grad += (dp / (sd + 0.008)) * cos(sd * 96.0 - uTime * 7.4 + fi * 1.3) * env * 0.42;
          // Delicate lacy broken-up double splash ripples right where each water jet plunges (no flat solid discs!)
          float sa = atan(dp.y, dp.x);
          float lace = 0.55 + 0.45 * sin(sa * 7.0 + uTime * 5.2 + fi * 2.1) * cos(sa * 4.0 - uTime * 3.8);
          float phase1 = fract(uTime * 1.45 + fi * 0.27);
          float phase2 = fract(phase1 + 0.5);
          float r1 = smoothstep(0.008, 0.002, abs(sd - (0.010 + phase1 * 0.028))) * (1.0 - phase1) * lace;
          float r2 = smoothstep(0.008, 0.002, abs(sd - (0.010 + phase2 * 0.028))) * (1.0 - phase2) * lace;
          float core = smoothstep(0.014, 0.002, sd) * (0.65 + 0.35 * sin(uTime * 11.0 + sa * 5.0));
          foam += (r1 + r2) * 0.62 + core * 0.58;
        }
      }

      // Gentle foam meniscus hugging the outer stone basin rim & central pedestal
      foam += smoothstep(0.455, 0.498, r) * (0.28 + 0.12 * sin(atan(p.y, p.x) * 14.0 + uTime * 2.0));
      if (uSplashCount > 5.0) {
        foam += smoothstep(0.18, 0.12, r) * 0.25;
      }

      vec3 N = normalize(vec3(-grad.x, 1.0, -grad.y));
      vec3 V = normalize(uCameraPos - vWorldPos);
      float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);

      // Rich nocturnal emerald-indigo depth shading (darker abyssal center, mossy-teal shallows near rim)
      float edgeShallow = smoothstep(0.18, 0.48, r);
      vec3 deepCol = vec3(0.018, 0.075, 0.105);
      vec3 shallowCol = vec3(0.055, 0.195, 0.205);
      vec3 col = mix(deepCol, shallowCol, edgeShallow);

      // Dual-layer animated underwater caustics + subtle moonlit teal glow
      float ca = caustic(vWorldPos.xz * 0.85, uTime) * (0.55 + 0.45 * edgeShallow);
      col += vec3(0.16, 0.56, 0.54) * ca * (0.48 + 0.35 * uPulseBoost);

      // Physical Fresnel reflection of moonlit glasshouse dome & twinkling stars
      vec3 reflCol = vec3(0.18, 0.36, 0.48);
      col = mix(col, reflCol, clamp(fres * 0.78 + 0.08, 0.0, 0.85));

      // Crisp specular moon glint + warm golden specular reflection from hanging lanterns
      vec3 Lmoon = normalize(vec3(0.12, 0.92, -0.35));
      vec3 Lwarm = normalize(vec3(0.35, 0.72, 0.58));
      float spM = pow(max(dot(N, normalize(Lmoon + V)), 0.0), 64.0);
      float spW = pow(max(dot(N, normalize(Lwarm + V)), 0.0), 36.0);
      col += vec3(0.76, 0.96, 1.0) * spM * 0.95;
      col += vec3(1.0, 0.78, 0.46) * spW * 0.28;

      // Soft airy silver-aqua froth on splash rings
      col = mix(col, vec3(0.74, 0.95, 0.96), clamp(foam, 0.0, 0.78));

      float alpha = clamp(0.84 + fres * 0.12 + foam * 0.14, 0.80, 0.96);
      gl_FragColor = vec4(col, alpha);
    }
  `;

  // ---------------------------------------------------------------------------
  // 13. SCROLLING PARABOLIC FOUNTAIN WATER JETS (glistening translucent streams)
  // ---------------------------------------------------------------------------
  Effect.ShadersStore.waterJetVertexShader = `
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

  Effect.ShadersStore.waterJetFragmentShader = `
    precision highp float;
    uniform float uTime;
    uniform vec3 uCameraPos;
    varying vec3 vWorldPos;
    varying vec3 vNormal;
    varying vec2 vUV;
    void main() {
      vec3 N = normalize(vNormal);
      vec3 V = normalize(uCameraPos - vWorldPos);
      float fres = pow(1.0 - abs(dot(N, V)), 1.6);
      float s1 = 0.5 + 0.5 * sin(vUV.y * 28.0 - uTime * 11.5 + sin(vUV.x * 12.566));
      float s2 = 0.5 + 0.5 * sin(vUV.y * 46.0 - uTime * 16.0 - vUV.x * 18.85);
      float streak = smoothstep(0.25, 0.92, s1 * 0.65 + s2 * 0.35);
      vec3 base = mix(vec3(0.32, 0.72, 0.78), vec3(0.84, 0.98, 1.0), streak * 0.72 + fres * 0.45);
      float alpha = clamp(0.28 + streak * 0.38 + fres * 0.30, 0.22, 0.82);
      gl_FragColor = vec4(base, alpha);
    }
  `;

  // ---------------------------------------------------------------------------
  // Portal surface: renders a live RenderTargetTexture view of the destination realm with
  // real camera parallax & subtle aqueous rim ripple, falling back to deep astral stars.
  Effect.ShadersStore.necroWaterVertexShader = `
    precision highp float;
    attribute vec3 position;
    attribute vec2 uv;
    uniform mat4 world;
    uniform mat4 viewProjection;
    varying vec3 vWorld;
    varying vec2 vUV;
    varying vec4 vClipPos;
    void main() {
      vec4 wp = world * vec4(position, 1.0);
      vWorld = wp.xyz;
      vUV = uv;
      vClipPos = viewProjection * wp;
      gl_Position = vClipPos;
    }
  `;
  Effect.ShadersStore.necroWaterFragmentShader = `
    precision highp float;
    uniform vec3 uCameraPos;
    uniform float uTime;
    uniform float uStarVisibility;
    uniform float uPortalLive;
    uniform vec3 uTintA;
    uniform vec3 uTintB;
    uniform sampler2D uPortalTex;
    varying vec3 vWorld;
    varying vec2 vUV;
    varying vec4 vClipPos;
    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }
    float nwNoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
        f.y
      );
    }
    float nwFbm(vec2 p) {
      float v = 0.0, a = 0.5;
      mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
      for (int i = 0; i < 4; i++) {
        v += a * nwNoise(p);
        p = m * p * 2.04 + vec2(1.7, -2.3);
        a *= 0.5;
      }
      return v;
    }
    float starLayer(vec2 p, float thr, float tMul) {
      vec2 cell = floor(p);
      float h = hash(cell);
      vec2 offset = vec2(hash(cell + 3.1), hash(cell - 19.7)) * 0.6 + 0.2;
      float d = length(fract(p) - offset);
      float radius = mix(0.032, 0.115, h);
      float glow = exp(-d * d / max(radius * radius * 0.9, 0.0004));
      float core = 1.0 - smoothstep(radius * 0.25, radius * 0.72, d);
      float twinkle = mix(0.62, 1.0, 0.5 + 0.5 * sin(uTime * tMul + h * 73.0));
      return (core * 1.15 + glow * 0.55) * step(thr, h) * twinkle;
    }
    void main() {
      vec3 v = normalize(uCameraPos - vWorld);
      // Local portal UV coordinates (0..1) so Necropolis and Astral twin behave identically
      vec2 rel = (vUV - 0.5) * vec2(2.50, 2.60);
      float distC = length(rel);
      // Concentric slow astral ripples expanding softly across the vertical water veil
      float rip = sin(distC * 6.8 - uTime * 1.35) * exp(-distC * 0.45) * 0.022;
      vec2 wave = vec2(
        sin(vUV.y * 12.2 + uTime * 1.15) + sin(vUV.x * 22.8 - uTime * 1.65) * 0.32,
        cos(vUV.x * 11.4 - uTime * 1.05) + cos(vUV.y * 20.9 + uTime * 1.55) * 0.32
      ) * 0.015;
      vec2 dirC = rel / max(distC, 0.05);
      vec3 n = normalize(vec3(wave.x + dirC.x * rip, wave.y + dirC.y * rip, 1.0));
      // 3-depth parallax looking straight through the standing portal into an endless starry night
      vec2 viewShift = v.xy / max(abs(v.z), 0.35);
      vec2 p1 = rel * 1.05 - viewShift * 0.34 + wave * 1.8;
      vec2 p2 = rel * 1.25 - viewShift * 0.68 + wave * 1.1;
      vec2 p3 = rel * 1.45 - viewShift * 1.05;
      float rift = exp(-4.2 * abs(p3.x * 0.56 + p3.y * 0.52 + 0.08));
      float neb1 = nwFbm(p3 * 1.85 + vec2(uTime * 0.018, -uTime * 0.012));
      float neb2 = nwFbm(p3 * 3.4 + vec2(-uTime * 0.014, uTime * 0.020));
      vec3 abyss = uTintA * 0.08;
      vec3 nebula = mix(uTintA * 0.24, uTintA * 1.18, smoothstep(0.30, 0.82, neb1 * 0.62 + neb2 * 0.38));
      nebula += uTintB * rift * neb2 * 0.45;
      float coreVortex = exp(-distC * distC * 0.72);
      nebula += uTintB * coreVortex * (0.24 + 0.16 * sin(uTime * 1.1 - distC * 4.0));
      float sFar = starLayer(p3 * 11.5 + 11.3, 0.82, 0.75);
      float sMid = starLayer(p2 * 6.4 + 41.7, 0.80, 1.35);
      float sNear = starLayer(p1 * 3.9 - 17.2, 0.84, 2.05);
      vec3 starCol = mix(vec3(0.75, 0.90, 1.0), uTintB, 0.35) * sFar * 0.95
                   + vec3(0.84, 0.95, 1.0) * sMid * 1.12
                   + vec3(1.0, 0.92, 0.74) * sNear * 1.32;
      float f = pow(1.0 - abs(dot(n, v)), 2.6);
      float edgeX = min(vUV.x, 1.0 - vUV.x);
      float edgeY = min(vUV.y, 1.0 - vUV.y);
      float rimDist = max(min(edgeX, edgeY), 0.0);
      float meniscus = exp(-rimDist * 13.5);
      float causticRim = pow(max(0.0, sin(vUV.x * 16.0 + vUV.y * 14.0 + uTime * 1.8) * 0.5 + 0.5), 3.0);
      vec3 starPortal = mix(abyss, nebula, 0.74 * (0.45 + 0.55 * uStarVisibility));
      starPortal += starCol * uStarVisibility * (0.76 + 0.40 * f);

      vec3 col = starPortal;
      if (uPortalLive > 0.001) {
        vec2 sUv = clamp(vClipPos.xy / max(vClipPos.w, 0.001) * 0.5 + 0.5, 0.002, 0.998);
        vec2 warpUv = clamp(sUv + wave * 0.24 + dirC * rip * 0.14, 0.002, 0.998);
        vec3 liveView = texture2D(uPortalTex, warpUv).rgb;
        float liveMask = uPortalLive * smoothstep(0.0, 0.06, rimDist);
        col = mix(starPortal, liveView, liveMask);
      }
      col += uTintB * meniscus * (0.50 + 0.34 * causticRim);
      col += uTintA * 0.22 * f;
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  // ---------------------------------------------------------------------------
  // 14. NECROPOLIS CREEPING GROUND MIST (soft animated FBM drift sheet)
  // ---------------------------------------------------------------------------
  Effect.ShadersStore.necroMistVertexShader = `
    precision highp float;
    attribute vec3 position;
    attribute vec2 uv;
    uniform mat4 world;
    uniform mat4 viewProjection;
    varying vec3 vWorldPos;
    varying vec2 vUV;
    void main() {
      vec4 wp = world * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      vUV = uv;
      gl_Position = viewProjection * wp;
    }
  `;
  Effect.ShadersStore.necroMistFragmentShader = `
    precision highp float;
    uniform float uTime;
    uniform vec3 uCameraPos;
    uniform vec3 uColor;
    uniform float uOpacity;
    varying vec3 vWorldPos;
    varying vec2 vUV;
    float nmHash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }
    float nmNoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(nmHash(i), nmHash(i + vec2(1.0, 0.0)), f.x),
        mix(nmHash(i + vec2(0.0, 1.0)), nmHash(i + vec2(1.0, 1.0)), f.x),
        f.y
      );
    }
    float nmFbm(vec2 p) {
      float v = 0.0, a = 0.5;
      for (int i = 0; i < 4; i++) {
        v += a * nmNoise(p);
        p = p * 2.02 + vec2(3.1, -1.9);
        a *= 0.5;
      }
      return v;
    }
    void main() {
      vec2 e = vUV * 2.0 - 1.0;
      float edgeFade = smoothstep(1.0, 0.28, length(e));
      float rectFade = smoothstep(0.0, 0.20, vUV.x) * smoothstep(1.0, 0.80, vUV.x)
                     * smoothstep(0.0, 0.20, vUV.y) * smoothstep(1.0, 0.80, vUV.y);
      float n1 = nmFbm(vWorldPos.xz * 0.26 + vec2(uTime * 0.055, -uTime * 0.028));
      float n2 = nmFbm(vWorldPos.xz * 0.52 + vec2(-uTime * 0.042, uTime * 0.036));
      float wisp = smoothstep(0.30, 0.80, n1 * 0.62 + n2 * 0.38);
      float camDist = length(uCameraPos - vWorldPos);
      float camFade = smoothstep(0.8, 3.4, camDist);
      // Warm amber tint near the twin braziers & sapphire tint near the crypt arch
      float dBL = exp(-dot(vWorldPos.xz - vec2(20.05, -44.45), vWorldPos.xz - vec2(20.05, -44.45)) * 0.065);
      float dBR = exp(-dot(vWorldPos.xz - vec2(27.95, -44.45), vWorldPos.xz - vec2(27.95, -44.45)) * 0.065);
      float dCry = exp(-dot(vWorldPos.xz - vec2(24.0, -50.2), vWorldPos.xz - vec2(24.0, -50.2)) * 0.045);
      vec3 col = uColor + vec3(0.46, 0.24, 0.09) * (dBL + dBR) * 0.65 + vec3(0.10, 0.24, 0.52) * dCry * 0.85;
      float alpha = wisp * edgeFade * rectFade * camFade * uOpacity;
      if (alpha < 0.004) discard;
      gl_FragColor = vec4(col, alpha);
    }
  `;

  // ---------------------------------------------------------------------------
  // Rising curling wisps of incense smoke drifting from the crypt censers
  // ---------------------------------------------------------------------------
  Effect.ShadersStore.necroIncenseVertexShader = `
    precision highp float;
    attribute vec3 position;
    attribute vec2 uv;
    attribute vec4 color; // color.r = phase seed
    uniform mat4 world;
    uniform mat4 viewProjection;
    uniform float uTime;
    varying vec2 vUV;
    varying float vPhase;
    void main() {
      vec3 p = position;
      float h = clamp(uv.y, 0.0, 1.0);
      float ph = color.r * 6.28318;
      // Gentle curling drift widening upward as the warm plume cools in the crypt draft
      p.x += (sin(uTime * 1.15 + h * 4.2 + ph) * 0.045 + sin(uTime * 0.65 + ph) * 0.025) * h * h;
      p.z += (cos(uTime * 0.92 + h * 3.8 + ph * 1.3) * 0.036) * h * h;
      vUV = uv;
      vPhase = ph;
      gl_Position = viewProjection * world * vec4(p, 1.0);
    }
  `;
  Effect.ShadersStore.necroIncenseFragmentShader = `
    precision highp float;
    uniform float uTime;
    uniform vec3 uColor;
    varying vec2 vUV;
    varying float vPhase;
    float incHash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }
    float incNoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(incHash(i), incHash(i + vec2(1.0, 0.0)), f.x),
        mix(incHash(i + vec2(0.0, 1.0)), incHash(i + vec2(1.0, 1.0)), f.x),
        f.y
      );
    }
    float incFbm(vec2 p) {
      float v = 0.0, a = 0.5;
      for (int i = 0; i < 3; i++) {
        v += a * incNoise(p);
        p = p * 2.05 + vec2(2.3, -1.7);
        a *= 0.5;
      }
      return v;
    }
    void main() {
      float h = clamp(vUV.y, 0.0, 1.0);
      float x = vUV.x - 0.5;
      // Visible curling incense ribbon rising from the bronze lid and dissipating softly upward
      float halfW = mix(0.22, 0.50, pow(h, 0.55));
      float curl = sin(h * 5.6 - uTime * 1.45 + vPhase) * 0.085 * h;
      float radial = smoothstep(halfW, halfW * 0.12, abs(x - curl));
      float vFade = smoothstep(0.0, 0.08, h) * smoothstep(1.0, 0.14, h);
      float flow1 = incFbm(vec2(vUV.x * 3.2 + vPhase, h * 3.4 - uTime * 0.58));
      float flow2 = incFbm(vec2(vUV.x * 4.6 - vPhase * 0.5, h * 5.4 - uTime * 0.85));
      float wisp = smoothstep(0.14, 0.58, flow1 * 0.62 + flow2 * 0.38);
      float alpha = radial * vFade * (0.28 + 0.72 * wisp) * 0.72;
      if (alpha < 0.008) discard;
      // Warm ember-lit incense cream near the bronze lid cooling into misty moonlit silver aloft
      vec3 warmCol = vec3(0.92, 0.84, 0.72);
      vec3 col = mix(warmCol, uColor, smoothstep(0.0, 0.68, h));
      gl_FragColor = vec4(col, alpha);
    }
  `;
}

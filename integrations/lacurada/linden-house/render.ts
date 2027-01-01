import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Camera } from '@babylonjs/core/Cameras/camera';
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import type { Scene } from '@babylonjs/core/scene';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { candles, pendants, sconces } from './lighting';
import { C, S } from './plan';
const files: Record<string, string> = {
  moss: 'bank.avif',
  grit: 'path.avif',
  bark: 'bark.avif',
  relief: 'bark-relief.webp',
  stone: 'ashlar.avif',
  wood: 'oak.webp',
  plaster: 'limewash.webp',
  roof: 'fishscale.webp',
  pine: 'needles.webp',
  lime: 'lime.webp',
  fern: 'fern.webp',
  sedge: 'sedge.webp',
  herbs: 'herbarium.webp',
  ivy: 'creeper.webp',
  rock: 'schist.avif',
  folio: 'lime-proof.webp',
  inlay: 'marquetry.webp',
  proof: 'hare-print.webp',
  rug: 'weaving.webp',
  sign: 'sign.webp',
  directions: 'cellar-sign.webp',
};
const vertexSource = `precision highp float;
attribute vec3 position,normal; attribute vec2 uv; attribute vec4 color;
uniform mat4 world,worldViewProjection,lightVP,viewProjection;uniform float clock;
varying vec3 P,N,ink;varying vec2 V;varying vec4 lightPos;
void main(){vec4 p=world*vec4(position,1.);p.x+=color.a*.062*sin(clock*1.46+p.z*.92+p.y*.34);p.z+=color.a*.036*sin(clock*.83+p.x*.65);P=p.xyz;N=normalize(mat3(world)*normal);V=uv;ink=color.rgb;lightPos=lightVP*p;gl_Position=viewProjection*p;}`;
const base = `precision highp float;
varying vec3 P,N,ink;varying vec2 V;varying vec4 lightPos;uniform sampler2D tex,shadowTex,grit,relief;uniform vec3 eye;uniform float clock,levels,ajar;
const vec3 sun=normalize(vec3(-.40,1.,-.93));
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);}
float fnoise(vec2 p){return .52*noise(p)+.29*noise(p*2.04+7.1)+.14*noise(p*4.15+1.3)+.05*noise(p*8.93);}
vec3 horizon=vec3(.70,.74,.65);
vec3 finish(vec3 c){float b=mod(floor(gl_FragCoord.x),2.)+2.*mod(floor(gl_FragCoord.y),2.);float d=(mod(b*2.+floor(b/2.),4.)+.5)/4.;if(levels<100.){c=floor(clamp(c,0.,1.)*levels+d)/levels;c*=1.-mod(floor(gl_FragCoord.y),2.)*.018;}return clamp(c,0.,1.);}
float depthAt(vec2 uv){vec2 e=texture2D(shadowTex,uv).rg;return dot(e,vec2(1.,1./255.));}
float shadow(vec3 n){vec3 v=lightPos.xyz/lightPos.w*.5+.5;if(any(lessThan(v,vec3(.002)))||any(greaterThan(v,vec3(.998))))return 1.;float z=v.z-(.0007+.001*(1.-abs(dot(n,sun))));vec2 h=vec2(.00077,.00044);return .25*(step(z,depthAt(v.xy+h))+step(z,depthAt(v.xy-h))+step(z,depthAt(v.xy+vec2(h.y,-h.x)))+step(z,depthAt(v.xy+vec2(-h.y,h.x))));}
float lancet(vec2 uv,float r,float spring,float low){float cap=spring+sqrt(max(0.,r*r-uv.x*uv.x));return (1.-smoothstep(r-.018,r+.022,abs(uv.x)))*smoothstep(low-.04,low+.03,uv.y)*(1.-smoothstep(cap-.045,cap+.045,uv.y));}
vec3 lamp(vec3 p,vec3 q,vec3 n,float radius,float power){vec3 delta=q-p;float d=length(delta),fall=pow(max(0.,1.-d/radius),1.65);return vec3(1.,.665,.35)*power*fall*(.42+.58*max(0.,dot(n,delta/max(d,.01))));}
`;
function fragment(kind: string, texture: string) {
  if (kind === 'sky')
    return (
      base +
      `void main(){vec3 d=normalize(P-eye);float h=clamp(d.y,0.,1.);vec3 c=mix(horizon,vec3(.25,.47,.60),pow(h,.64));vec2 uv=d.xz/max(.06,d.y+.14)*1.7;float cloud=smoothstep(.46,.74,fnoise(uv+vec2(.7,.1*clock*.013)))*smoothstep(-.08,.18,d.y);c=mix(c,vec3(.90,.85,.69),cloud*.69);float ds=max(dot(d,sun),0.);c+=vec3(.32,.24,.12)*pow(ds,22.)+vec3(.76,.65,.35)*smoothstep(.9991,.9997,ds);gl_FragColor=vec4(finish(c),1.);}`
    );
  if (kind === 'leaf' || kind === 'herb')
    return (
      base +
      `varying vec3 leafTint;varying float leafMist;void main(){vec4 t=texture2D(tex,V);if(t.a<.40)discard;gl_FragColor=vec4(finish(mix(t.rgb*leafTint,horizon,leafMist)),1.);}`
    );
  const room = ['room', 'ember', 'pane'].includes(kind),
    cut = ['leaf', 'herb'].includes(kind) || texture === 'ivy',
    ground = kind === 'land';
  return (
    base +
    `void main(){vec4 t=texture2D(tex,V);${cut ? 'if(t.a<.37)discard;' : ''}
  vec3 hp=vec3(${C}*P.x - (${S})*P.z,P.y,${S}*P.x+${C}*P.z);vec3 n=normalize(N);vec3 hn=vec3(${C}*n.x - (${S})*n.z,n.y,${S}*n.x+${C}*n.z);
  ${ground ? `if(hp.x>-4.49&&hp.x<3.51&&hp.z>-.04&&hp.z<12.94)discard;float edge=abs(P.x)-1.65-.17*sin(P.z*.71)-.36*(noise(P.xz*1.7)-.5);float path=(1.-smoothstep(-.36,.39,edge))*(1.-smoothstep(-3.9,-1.25,P.z));t.rgb=mix(t.rgb*vec3(.95,1.08,.82),texture2D(grit,P.xz*.52).rgb*vec3(1.25,1.11,.91),path);` : ''}
  ${texture === 'bark' ? `vec3 bump=texture2D(relief,V).rgb*2.-1.;n=normalize(n+vec3(n.z*bump.x,bump.y,-n.x*bump.x)*.49);` : ''}
  vec3 c=t.rgb*ink;
  ${
    room
      ? `vec3 illum=vec3(.39,.365,.333)+.073*max(0.,hn.y);float cellar=smoothstep(7.,11.2,hp.z)*(1.-smoothstep(-.93,.83,hp.y));illum*=1.-.40*cellar;
    illum+=vec3(.46,.40,.27)*exp(-.18*distance(hp,vec3(.0,2.,.0)))+vec3(.24,.285,.24)*exp(-.44*distance(hp,vec3(-4.15,2.4,1.2)));
    ${[...pendants, ...sconces, ...candles].map(([x, y, z], i) => `illum+=lamp(hp,vec3(${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}),hn,${i < 2 ? '5.4' : i < 6 ? '3.3' : '2.3'},${i < 2 ? '1.10' : '.97'})*(.98+.018*sin(clock*2.14+${i}.));`).join('\n')}
    // Trace the sun back to actual openings, including the moving front leaf.
    // A closed door lights neither the rush mat nor the return wall behind it.
    vec3 ray=vec3(${C}*sun.x-(${S})*sun.z,sun.y,${S}*sun.x+${C}*sun.z);
    vec3 pj=hp+ray*(.21-hp.z)/ray.z;float entry=lancet(pj.xy,.94,3.07,.90)*smoothstep(-.91,1.22,pj.x+1.72*ajar)*ajar;
    float cas=lancet(pj.xy-vec2(-2.81,0),.42,2.48,1.62)*smoothstep(.018,.059,abs(pj.x+2.81));
    vec3 west=hp+ray*(-4.22-hp.x)/ray.x;float window=0.;
    ${[1.14, 7.07, 9.68].map((z) => `window+=lancet(vec2(west.z-${z},west.y),.40,${z === 7.07 ? '3.66' : '2.52'},${z === 7.07 ? '3.01' : '1.67'})*smoothstep(.018,.064,abs(west.z-${z}));`).join('')}
    illum+=vec3(.93,.79,.48)*max(0.,dot(hn,ray))*(entry+cas+window);
    c*=illum;${kind === 'ember' ? 'c=ink*(.84+.11*n.y+.19*pow(abs(dot(normalize(eye-P),n)),2.)+.018*sin(clock*3.+P.x*7.));' : kind === 'pane' ? 'c=mix(c,ink*.94,.69);' : ''}`
      : `float direct=max(0.,dot(n,sun)),s=shadow(n);float sky=.81+.17*n.y;
    ${cut ? `direct=.43+.48*abs(dot(n,sun));sky=.80+.10*n.y;s=.38+.62*s;` : ''}
    c*=vec3(.64,.69,.71)*sky+vec3(.99,.91,.70)*direct*(.18+.82*s)+vec3(.18,.125,.066)*max(0.,-n.y);
    ${kind === 'gate' ? `float arch=pow(max(0.,1.-length((V-.5)*vec2(1.75,1.43))),.65);float cloud=fnoise(V*vec2(7.,4.)+vec2(clock*.035,-clock*.03));c=mix(vec3(.10,.19,.19),vec3(.60,.78,.60),smoothstep(.23,.77,cloud)*(.28+.72*arch));c+=vec3(.30,.30,.13)*pow(max(0.,cos(21.*V.y+cloud*11.+clock*.4)),7.)*arch;` : kind === 'lit' ? 'c=mix(c,ink,.80);' : ''}
    float dist=length(P-eye),fog=(1.-exp(-pow(dist*.0152,1.5)))*(.62+.30*exp(-abs(P.y-3.5)*.16));c=mix(c,horizon,clamp(fog,0.,.90));`
  }
  gl_FragColor=vec4(finish(c),1.);}`
  );
}
// One shadow lookup per foliage vertex instead of four per overdrawn needle.
// Static terrain/building light retains per-fragment PCF. WebGL1 without vertex
// texture fetch falls back to sky and sun on the folded geometry.
function foliageVertex(shadows: boolean) {
  return vertexSource
    .replace(
      'void main(){',
      `varying vec3 leafTint;varying float leafMist;uniform vec3 eye;${shadows ? 'uniform sampler2D shadowTex;' : ''}void main(){`,
    )
    .replace(
      'gl_Position=viewProjection*p;',
      `
  vec3 v=lightPos.xyz/lightPos.w*.5+.5;float shade=1.;
  ${shadows ? 'if(all(greaterThan(v,vec3(.002)))&&all(lessThan(v,vec3(.998)))){vec2 e=texture2D(shadowTex,v.xy).rg;shade=.40+.60*step(v.z-.002,dot(e,vec2(1.,1./255.)));}' : ''}
  float direct=.40+.51*abs(dot(N,normalize(vec3(-.40,1.,-.93))));
  leafTint=ink*(vec3(.62,.69,.71)*(.80+.12*N.y)+vec3(1.02,.91,.66)*direct*(.13+.87*shade));
  leafMist=clamp((1.-exp(-pow(length(P-eye)*.0152,1.5)))*(.62+.30*exp(-abs(P.y-3.5)*.16)),0.,.90);gl_Position=viewProjection*p;`,
    );
}
const depthVertex = `precision highp float;attribute vec3 position;attribute vec2 uv;uniform mat4 worldViewProjection;varying vec2 V;varying float z;void main(){gl_Position=worldViewProjection*vec4(position,1.);V=uv;z=gl_Position.z/gl_Position.w*.5+.5;}`;
export class Plates {
  private mats = new Map<string, ShaderMaterial>();
  private depths = new Map<string, ShaderMaterial>();
  private textures = new Map<string, Texture>();
  private white: RawTexture;
  private rt: RenderTargetTexture;
  private lightVP: Matrix;
  casters: Mesh[] = [];
  constructor(private scene: Scene) {
    this.white = RawTexture.CreateRGBATexture(new Uint8Array([255, 255, 255, 255]), 1, 1, scene);
    const mid = new Vector3(-1, 2, -9),
      source = mid.add(new Vector3(-0.4, 1, -0.93).normalize().scale(70)),
      cam = new FreeCamera('linden/sun', source, scene);
    cam.setTarget(mid);
    cam.mode = Camera.ORTHOGRAPHIC_CAMERA;
    cam.orthoLeft = -34;
    cam.orthoRight = 34;
    cam.orthoBottom = -32;
    cam.orthoTop = 32;
    cam.minZ = 0.3;
    cam.maxZ = 145;
    this.lightVP = cam.getViewMatrix().multiply(cam.getProjectionMatrix(true));
    this.rt = new RenderTargetTexture('linden/afternoon-impression', 1024, scene, false, true);
    this.rt.activeCamera = cam;
    this.rt.clearColor = new Color4(1, 1, 1, 1);
    this.rt.refreshRate = 0;
    this.rt.renderList = this.casters;
    scene.customRenderTargets.push(this.rt);
  }
  private texture(key: string) {
    if (!files[key]) return this.white;
    let t = this.textures.get(key);
    if (!t) {
      t = new Texture(
        new URL(`./assets/${files[key]}`, import.meta.url).href,
        this.scene,
        false,
        true,
        Texture.TRILINEAR_SAMPLINGMODE,
      );
      t.anisotropicFilteringLevel = 4;
      this.textures.set(key, t);
    }
    return t;
  }
  get(key: string) {
    let mat = this.mats.get(key);
    if (mat) return mat;
    const [kind, tex] = key.split(':');
    mat = new ShaderMaterial(
      'linden/' + key,
      this.scene,
      {
        vertexSource:
          kind === 'leaf' || kind === 'herb'
            ? foliageVertex(this.scene.getEngine().getCaps().maxVertexTextureImageUnits > 0)
            : vertexSource,
        fragmentSource: fragment(kind, tex),
      },
      {
        attributes: ['position', 'normal', 'uv', 'color'],
        uniforms: [
          'world',
          'worldViewProjection',
          'viewProjection',
          'lightVP',
          'clock',
          'eye',
          'levels',
          'ajar',
        ],
        samplers: ['tex', 'shadowTex', 'relief', 'grit'],
      },
    );
    mat.backFaceCulling = false;
    mat.setTexture('tex', this.texture(tex));
    if (kind === 'land') mat.setTexture('grit', this.texture('grit'));
    if (tex === 'bark') mat.setTexture('relief', this.texture('relief'));
    mat.setTexture('shadowTex', this.rt);
    mat.setMatrix('lightVP', this.lightVP);
    mat.setFloat('levels', 255);
    mat.setFloat('clock', 0);
    this.mats.set(key, mat);
    return mat;
  }
  cast(mesh: Mesh, key: string) {
    const [kind, tex] = key.split(':');
    if (!['out', 'leaf'].includes(kind)) return;
    const cut = kind === 'leaf' || kind === 'herb' || tex === 'ivy',
      id = cut ? tex : 'opaque';
    let m = this.depths.get(id);
    if (!m) {
      m = new ShaderMaterial(
        'linden/sun-print/' + id,
        this.scene,
        {
          vertexSource: depthVertex,
          fragmentSource: `precision highp float;varying float z;varying vec2 V;uniform sampler2D tex;void main(){${cut ? 'if(texture2D(tex,V).a<.44)discard;' : ''}vec2 e=fract(z*vec2(1.,255.));e.x-=e.y/255.;gl_FragColor=vec4(e,0.,1.);}`,
        },
        { attributes: ['position', 'uv'], uniforms: ['worldViewProjection'], samplers: ['tex'] },
      );
      m.backFaceCulling = false;
      if (cut) m.setTexture('tex', this.texture(tex));
      this.depths.set(id, m);
    }
    this.casters.push(mesh);
    this.rt.setMaterialForRendering(mesh, m);
  }
  refreshShadow() {
    this.rt.resetRefreshCounter();
  }
  frame(t: number, eye: Vector3, angle: number) {
    for (const m of this.mats.values()) {
      m.setFloat('clock', t);
      m.setFloat('ajar', Math.sin(angle));
      m.setVector3('eye', eye);
    }
  }
  levels(n: number) {
    for (const m of this.mats.values()) m.setFloat('levels', n);
  }
}

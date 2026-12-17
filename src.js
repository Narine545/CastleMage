import {Color3,Color4,DirectionalLight,DynamicTexture,Engine,GlowLayer,HemisphericLight,Mesh,MeshBuilder,PointLight,Scene,StandardMaterial,Texture,UniversalCamera,Vector3,VertexData} from '@babylonjs/core';
import './style.css';
import {retroDisplay} from './retro.js';
const $=id=>document.getElementById(id), V=(x,y,z)=>new Vector3(x,y,z), C=h=>Color3.FromHexString(h);
const engine=new Engine($('view'),true);engine.setHardwareScalingLevel(Math.max(1,devicePixelRatio/1.2));
const s=new Scene(engine);s.clearColor=new Color4(.018,.023,.06,1);s.collisionsEnabled=true;s.gravity=V(0,-.18,0);
const camera=new UniversalCamera('visitor',V(-4.5,1.8,-13),s);camera.setTarget(V(.9,3.25,13));camera.fov=1.03;camera.minZ=.08;camera.speed=.49;camera.angularSensibility=2500;camera.inertia=.55;camera.ellipsoid=V(.42,.85,.42);camera.keysUp=[87,38,1062];camera.keysDown=[83,40,1067];camera.keysLeft=[65,37,1060];camera.keysRight=[68,39,1042];
let seed=347;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
function mat(name,hex,emit){const m=new StandardMaterial(name,s);m.diffuseColor=C(hex);m.specularColor=C('#151322');if(emit)m.emissiveColor=C(emit);return m}
function masonry(name,rows,cols,base){
 const t=new DynamicTexture(name,{width:128,height:128},s,false,Texture.NEAREST_SAMPLINGMODE),c=t.getContext(),w=128/cols,h=128/rows;
 t.wrapU=t.wrapV=Texture.WRAP_ADDRESSMODE;c.fillStyle='#24212b';c.fillRect(0,0,128,128);
 for(let j=0;j<rows;j++)for(let i=-1;i<cols;i++){
  const x=Math.floor(i*w+(j%2)*w/2)+1,y=j*h+1,k=base+Math.floor(rnd()*32);
  const poly=()=>{c.beginPath();c.moveTo(x+3,y);c.lineTo(x+w-5,y);c.lineTo(x+w-2,y+3);c.lineTo(x+w-3,y+h-4);c.lineTo(x+2,y+h-2);c.lineTo(x,y+h-6);c.lineTo(x,y+3);c.closePath()};
  c.save();poly();c.clip();c.fillStyle=`rgb(${k},${k-5},${k+3})`;c.fillRect(x,y,w,h);
  for(let n=0;n<60;n++){const xx=Math.floor(x+rnd()*w),yy=Math.floor(y+rnd()*h);c.fillStyle=['#26233322','#e0c8ae17','#88829331','#3a282831'][n%4];c.fillRect(xx,yy,2+Math.floor(rnd()*11),1+Math.floor(rnd()*4))}
  c.fillStyle='#e8d3ba44';c.fillRect(x,y,w,2);c.fillRect(x,y,2,h);c.fillStyle='#21172469';c.fillRect(x,y+h-4,w,4);c.fillRect(x+w-5,y,3,h);
  if(rnd()<.8){let xx=Math.floor(x+rnd()*w*.8);for(let yy=y;yy<y+h*.8;yy++){c.fillStyle='#2a23376e';c.fillRect(xx,yy,2,1);xx+=Math.floor(rnd()*3)-1}}
  c.restore();
 }t.update();return t;
}
const stone=mat('limestone','#c5b8be'),trim=mat('worn carved stone','#8d8190'),dark=mat('oxidised iron','#322a36'),floor=mat('slate','#beb3c2'),gold=mat('aged brass','#af8355','#332012'),wood=mat('black walnut','#4a2930'),wax=mat('beeswax','#d2b392','#493027');stone.diffuseTexture=masonry('ashlar',4,4,98);floor.diffuseTexture=masonry('flagstones',4,3,77);floor.diffuseTexture.uScale=7;floor.diffuseTexture.vScale=8;floor.ambientColor=C('#393245');s.ambientColor=C('#6e637d');
function box(n,x,y,z,w,h,d,m,solid=false){const o=MeshBuilder.CreateBox(n,{width:w,height:h,depth:d},s);o.position.set(x,y,z);o.material=m;o.checkCollisions=solid;return o}
const tube=(n,pts,r,m)=>{const o=MeshBuilder.CreateTube(n,{path:pts,radius:r,tessellation:7},s);o.material=m;return o};
function lathe(n,x,y,z,profile,m){const o=MeshBuilder.CreateLathe(n,{shape:profile.map(([r,h])=>V(r,h,0)),tessellation:12},s);o.position.set(x,y,z);o.material=m;return o}
const WALL_TOP=12.85, VAULT_SPRING=12.1;
const ground=MeshBuilder.CreateGround('slate pavement',{width:19,height:34,subdivisionsX:18,subdivisionsY:30},s);ground.material=floor;ground.checkCollisions=true;box('west wall',-9.6,WALL_TOP/2,0,1,WALL_TOP,34,stone,true);box('south wall',0,WALL_TOP/2,-16.8,19,WALL_TOP,1,stone,true);
function arch(w,h,steps=32){return Array.from({length:steps+1},(_,i)=>{const t=(i<=steps/2?i:steps-i)/(steps/2)*Math.PI/3;return [(i<=steps/2?-1:1)*(2*Math.cos(t)-1)*w,h+2*w*Math.sin(t)]})}
function panel(n,points,m,facing){const o=new Mesh(n,s),data=new VertexData();data.positions=points.flatMap(p=>[p.x,p.y,p.z]);data.indices=[0,1,2,0,2,3];data.normals=[];VertexData.ComputeNormals(data.positions,data.indices,data.normals);if(facing && Vector3.Dot(Vector3.FromArray(data.normals),facing)<0){data.indices=[0,2,1,0,3,2];VertexData.ComputeNormals(data.positions,data.indices,data.normals)}data.uvs=[0,0,1,0,1,1,0,1];data.applyToMesh(o);o.material=m;return o}stone.backFaceCulling=false;
function wallUV(o){const p=o.getVerticesData('position'),uv=[];for(let i=0;i<p.length;i+=3){const q=Vector3.TransformCoordinates(Vector3.FromArray(p,i),o.computeWorldMatrix(true));const n=o.getVerticesData('normal');const horizontal=Math.abs(n[i+1])>.65;const worldN=Vector3.TransformNormal(Vector3.FromArray(n,i),o.getWorldMatrix());uv.push((horizontal||Math.abs(worldN.z)>.65?q.x:q.z)/4,(horizontal?q.z:q.y)/2.45)}o.setVerticesData('uv',uv);return o}
const glass=['#37294d','#263955','#583048','#233d51','#68503e'].map((v,i)=>{const m=mat('glass '+i,v,v);m.alpha=.27;m.backFaceCulling=false;return m});
function windowBay(frame, center, span, w, spring, sill){const P=(u,y,d=0)=>frame(center+u,y,d); const curve=arch(w,spring),inward=frame===east?V(-1,0,0):V(0,0,-1);const b=(x,y,a,h)=>{const p=P(x,y);const o=box('window masonry',p.x,p.y,p.z,a,h,.72,stone,true);if(frame===east)o.rotation.y=Math.PI/2;wallUV(o)};const side=(span/2-w)/2;b(-w-side,WALL_TOP/2,side*2,WALL_TOP);b(w+side,WALL_TOP/2,side*2,WALL_TOP);b(0,sill/2,2*w,sill);for(let i=0;i<curve.length-1;i++){const [a,y]=curve[i],[b,z]=curve[i+1];wallUV(panel('arched spandrel',[P(a,y,-.36),P(b,z,-.36),P(b,WALL_TOP,-.36),P(a,WALL_TOP,-.36)],stone,inward));wallUV(panel('stone reveal',[P(b,z,-.36),P(a,y,-.36),P(a,y,.36),P(b,z,.36)],stone,V(0,-1,0)))}
for(const [r,d,m] of [[.19,-.43,trim],[.075,-.65,gold],[.055,-.72,trim]])tube('moulded archivolt',[P(-w,sill,d),...curve.map(([x,y])=>P(x,y,d)),P(w,sill,d)],r,m);
for(let k=0;k<8;k++){const a=(k/8*2-1)*w,b=((k+1)/8*2-1)*w;const top=x=>spring+Math.sqrt(4*w*w-(Math.abs(x)+w)**2);for(let j=0;j<10;j++){const lo=sill+j*(spring-sill)/9,hi=j===9?top(a):sill+(j+1)*(spring-sill)/9;panel('tinted pane',[P(a,lo,-.05),P(b,lo,-.05),P(b,j===9?top(b):hi,-.05),P(a,hi,-.05)],glass[Math.floor(rnd()*5)]);if(j<9)tube('lead seam',[P(a,lo,-.1),P(b,lo,-.1)],.029,dark)}tube('lead upright',[P(a,sill,-.11),P(a,top(a),-.11)],.035,dark)}
for(let k=-1;k<=1;k++){const x=k*w*.54;tube('lancet',[P(x-w*.25,sill,-.38),...arch(w*.25,spring-.6,14).map(([a,y])=>P(x+a,y,-.38)),P(x+w*.25,sill,-.38)],.067,trim)}for(let k=0;k<6;k++){const a=k*Math.PI/3;const pts=Array.from({length:25},(_,i)=>{const t=i/24*2*Math.PI;return P(Math.cos(a)*.38+Math.cos(t)*.36,spring+.85+Math.sin(a)*.38+Math.sin(t)*.36,-.37)});tube('rose tracery',pts,.052,gold)}
const p=P(0,3,-.13);const barrier=box('window collision',p.x,3,p.z,2*w,6,.15,dark,true);if(frame===east)barrier.rotation.y=Math.PI/2;barrier.isVisible=false;}
const north=(u,y,d)=>V(u,y,16.5+d),east=(u,y,d)=>V(9.35+d,y,u);for(const x of [-6,0,6])windowBay(north,x,6,2.13,7.05,1.8);for(const z of [-12,-4,4,12])windowBay(east,z,8,2.38,6.9,2.15);
// The transparent glass has no sky texture. Every window sees a portion of
// the same celestial dome; nearer ridges are fixed in world space and parallax.
const night=mat('celestial dome','#000000','#000000');night.disableLighting=true;night.fogEnabled=false;
const skyTexture=new DynamicTexture('full-sky panorama',{width:2048,height:1024},s,false,Texture.BILINEAR_SAMPLINGMODE);
const sc=skyTexture.getContext(),skyGradient=sc.createLinearGradient(0,0,0,1024);
skyGradient.addColorStop(0,'#060a19');skyGradient.addColorStop(.37,'#111a34');skyGradient.addColorStop(.53,'#344364');skyGradient.addColorStop(1,'#1a243b');sc.fillStyle=skyGradient;sc.fillRect(0,0,2048,1024);
for(let i=0;i<1020;i++){
 const x=rnd()*2048,y=105+rnd()*625,bright=i%23===0,r=bright?4.5:1.25+rnd()*1.05;
 const bloom=sc.createRadialGradient(x,y,0,x,y,r);
 bloom.addColorStop(0,bright?'#f5eddf':`rgba(208,222,250,${.39+rnd()*.48})`);
 bloom.addColorStop(.32,bright?'#a8bde4a0':'#9cacd85e');bloom.addColorStop(1,'#9cacd800');
 sc.fillStyle=bloom;sc.fillRect(x-r,y-r,r*2,r*2);
}
skyTexture.update();night.emissiveTexture=skyTexture;
const dome=MeshBuilder.CreateSphere('distant sky',{diameter:650,segments:32,sideOrientation:Mesh.BACKSIDE},s);dome.infiniteDistance=true;dome.material=night;dome.isPickable=false;
function ridge(name,radius,height,high){
 const material=mat(name,'#000000',high.toHexString());material.disableLighting=true;material.fogEnabled=false;material.backFaceCulling=false;
 const mesh=new Mesh(name,s),data=new VertexData();data.positions=[];data.indices=[];data.normals=[];
 for(let i=0;i<=96;i++){
  const angle=i/96*2*Math.PI, j=i%96;
  const h=height+2.4*Math.sin(j*.72)+1.4*Math.cos(j*1.61)+2.1*Math.sin(j*.195);
  for(const y of [-19,h])data.positions.push(Math.cos(angle)*radius,y,Math.sin(angle)*radius);
  if(i<96){const k=i*2;data.indices.push(k,k+1,k+3,k,k+3,k+2)}
 }VertexData.ComputeNormals(data.positions,data.indices,data.normals);data.applyToMesh(mesh);mesh.material=material;mesh.isPickable=false;
}
ridge('far mountain silhouette',96,8,C('#222e4a'));
ridge('near wooded ridge',43,1.9,C('#161f34'));
// Faceted stone web above the ribs, rather than a flat lid intersecting them.
const vaultCurve=arch(1,0,20);
for(let i=0;i<vaultCurve.length-1;i++){
 const [a,y]=vaultCurve[i],[b,z]=vaultCurve[i+1];
 for(let j=0;j<8;j++){
  const near=-17+j*4.25,far=near+4.25;
  const o=panel('vault web',[V(a*9.6,VAULT_SPRING+.26+y*2.5,near),V(b*9.6,VAULT_SPRING+.26+z*2.5,near),V(b*9.6,VAULT_SPRING+.26+z*2.5,far),V(a*9.6,VAULT_SPRING+.26+y*2.5,far)],stone,V(0,-1,0));
  o.setVerticesData('uv',[i/3,j,i/3+1/3,j,i/3+1/3,j+1,i/3,j+1]);
 }
}
for(const z of [-16.34,16.14])for(let i=0;i<vaultCurve.length-1;i++){
 const [a,y]=vaultCurve[i],[b,h]=vaultCurve[i+1];
 wallUV(panel('closed vault gable',[V(a*9.6,WALL_TOP-.06,z),V(b*9.6,WALL_TOP-.06,z),V(b*9.6,Math.max(WALL_TOP,VAULT_SPRING+.26+h*2.5),z),V(a*9.6,Math.max(WALL_TOP,VAULT_SPRING+.26+y*2.5),z)],stone,V(0,0,-Math.sign(z))));
}
for(const z of [-16,-8,0,8,16]){
 for(const x of [-8.85,8.85]){
  lathe('clustered pier',x,0,z,[[.64,0],[.64,.2],[.56,.28],[.53,.5],[.38,.57],[.36,VAULT_SPRING-.35],[.54,VAULT_SPRING-.18],[.55,VAULT_SPRING],[.39,VAULT_SPRING+.15]],trim);
  for(const dx of [-.28,.28])for(const dz of [-.28,.28])lathe('engaged shaft',x+dx,.55,z+dz,[[.13,0],[.16,.17],[.11,.25],[.11,VAULT_SPRING-.95],[.2,VAULT_SPRING-.71],[.19,VAULT_SPRING-.55]],trim);
 }
 const rib=arch(1,0,40).map(([x,y])=>V(x*8.9,VAULT_SPRING+y*2.5,z));
 tube('vault rib',rib,.19,trim);tube('rib fillet',rib.map(p=>p.add(V(0,-.17,0))),.055,gold);
 lathe('pendant boss',0,VAULT_SPRING+3.78,z,[[.05,0],[.25,.12],[.42,.34],[.29,.55],[.5,.63]],gold);
 if(z<16)for(const a of [-1,1])tube('diagonal vault rib',rib.map(p=>V(p.x,p.y,z+(1+a*p.x/8.9)*4)),.13,trim);
}
for(const x of [-9.02,9.02])for(const y of [.33,1.35,11.7])box('continuous stringcourse',x,y,0,.26,.15,33,trim);
const ambient=new HemisphericLight('moon bounce',V(-.2,1,.4),s);ambient.diffuse=C('#a8b4ef');ambient.groundColor=C('#51415d');ambient.intensity=.57;const moon=new DirectionalLight('blue moon',V(-.7,-.6,-.8),s);moon.diffuse=C('#8da7ff');moon.intensity=.50;const bounce=new DirectionalLight('reflected indigo',V(.63,-.5,.72),s);bounce.diffuse=C('#a1a4ca');bounce.intensity=.31;s.fogMode=Scene.FOGMODE_EXP2;s.fogColor=C('#222337');s.fogDensity=.012;for(const m of s.materials)if(m instanceof StandardMaterial)m.maxSimultaneousLights=10;
const flame=mat('flame','#ffc083','#ff9d42'),core=mat('flame heart','#fff0ba','#fff0ac');const glow=new GlowLayer('soft halation',s,{blurKernelSize:26});glow.intensity=.48;const flicker=[];
function candle(x,y,z,h){lathe('dripped candle',x,y,z,[[.074,0],[.079,h*.6],[.059,h],[.033,h*.94],[0,h*.94]],wax);const f=lathe('flame',x,y+h,z,[[.012,0],[.05,.081],[.028,.143],[0,.22]],flame);glow.addIncludedOnlyMesh(f);const q=lathe('wick glow',x,y+h,z,[[.013,0],[.025,.056],[0,.115]],core);glow.addIncludedOnlyMesh(q);flicker.push(f)}
function lamp(x,y,z,power){const light=new PointLight('amber candlelight',V(x,y,z),s);light.diffuse=C('#ffae68');light.intensity=power;light.range=9;return light}
const lamps=[];for(const z of [-10,0,10]){const x=-7.9;lathe('wrought iron stand',x,0,z,[[.51,0],[.42,.12],[.14,.22],[.075,2.4],[.22,2.52]],dark);for(let n=-2;n<=2;n++){const a=x+n*.29,y=2.5+Math.abs(n)*.13;tube('candelabrum arm',[V(x,2.1,z),V(a,2.26,z),V(a,y,z)],.042,gold);lathe('candle socket',a,y,z,[[.05,0],[.15,.075],[.14,.11]],gold);candle(a,y+.1,z,.22+rnd()*.32)}lamps.push(lamp(x,3.2,z,1.65))}
// Inlaid meridian and reading station.
for(const x of [-1.7,1.7])box('brass meridian',x,.004,3,.026,.012,25,gold);
for(const r of [1.5,2.15,2.24,3.05])tube('inlaid orbit',Array.from({length:97},(_,i)=>V(Math.cos(i*Math.PI/48)*r,.02,10+Math.sin(i*Math.PI/48)*r)),.022,gold);
for(let i=0;i<12;i++){const a=i*Math.PI/6;tube('inlaid ray',[V(Math.cos(a)*2.24,.023,10+Math.sin(a)*2.24),V(Math.cos(a+.13)*3.05,.023,10+Math.sin(a+.13)*3.05)],.027,gold)}
const desk=V(0,0,10);lathe('lectern foot',0,0,10,[[.7,0],[.64,.13],[.32,.24],[.16,.55],[.16,1.1],[.49,1.32]],wood);const board=box('sloped lectern',0,1.35,10,1.55,.16,.82,wood,true);board.rotation.x=-.24;const paper=mat('parchment','#e8cc9b','#3d2a1d');for(const x of [-.29,.29]){const p=box('open folio',x,1.47,9.99,.56,.047,.59,paper);p.rotation.x=-.24;for(let i=0;i<8;i++)box('ink',x,1.47+(i-3)*.014,9.75+i*.06,.25+rnd()*.17,.009,.011,dark)}for(const x of [-1.05,1.05]){lathe('votive pedestal',x,0,10.4,[[.32,0],[.23,.15],[.075,.23],[.06,1.3],[.22,1.38]],gold);candle(x,1.39,10.4,.34)}lamps.push(lamp(0,2.1,10.25,1.45));
// Armillary shrine and wall benches.
lathe('armillary pedestal',0,0,14.7,[[.85,0],[.82,.2],[.54,.29],[.42,.5],[.37,1.52],[.58,1.63],[.55,1.8]],trim);for(let i=0;i<4;i++){const o=MeshBuilder.CreateTorus('armillary ring',{diameter:2.2-i*.18,thickness:.045,tessellation:48},s);o.material=gold;o.position.set(0,2.9,14.7);o.rotation.set(Math.PI*i/4,.43*i,.65*i)}const orb=MeshBuilder.CreateIcoSphere('sealed star',{radius:.18,subdivisions:1},s);orb.position.set(0,2.9,14.7);orb.material=core;glow.addIncludedOnlyMesh(orb);for(const z of [-12,-5,3,11]){box('carved bench seat',-7.8,.48,z,.86,.16,2.5,wood,true);for(const d of [-.93,.93])box('carved bench foot',-7.8,.24,z+d,.62,.48,.18,trim)}
// A hand-painted light cookie, projected obliquely onto the flagstones.
const cookie=new DynamicTexture('leaded moonlight',{width:128,height:256},s,false,Texture.BILINEAR_SAMPLINGMODE),cc=cookie.getContext();cc.clearRect(0,0,128,256);
for(let col=0;col<6;col++)for(let row=0;row<9;row++){const x=9+col*18,y=17+row*24;if(row<3&&Math.abs(col-2.5)>row+.55)continue;cc.fillStyle=['#526399','#504766','#695571','#40577d'][(col+row*3)%4];cc.fillRect(x,y,15,21)}cc.globalCompositeOperation='destination-in';const falloff=cc.createRadialGradient(64,120,17,64,120,116);falloff.addColorStop(0,'#fff');falloff.addColorStop(1,'#fff0');cc.fillStyle=falloff;cc.fillRect(0,0,128,256);cookie.hasAlpha=true;cookie.update();
const spill=mat('coloured moonlight','#000000','#000000');spill.disableLighting=true;spill.emissiveTexture=cookie;spill.opacityTexture=cookie;spill.alpha=.44;spill.backFaceCulling=false;spill.transparencyMode=StandardMaterial.MATERIAL_ALPHABLEND;
for(const z of [-12,-4,4,12]){const p=panel('window light on slate',[V(2,.017,z-2.1),V(2,.017,z+1.4),V(8.8,.017,z+2.6),V(8.8,.017,z-.85)],spill);p.isPickable=false}
const dust=[];const dm=mat('dust','#b29c8b','#655a6c');const proto=MeshBuilder.CreateIcoSphere('mote',{radius:.014,subdivisions:1},s);proto.material=dm;proto.isVisible=false;for(let i=0;i<75;i++){const p=proto.createInstance('drifting dust');p.position.set(rnd()*17-8.5,rnd()*7+.3,rnd()*31-15);dust.push(p)}
// Batch static ornament and glass by material; keep collision meshes and animated lights separate.
for(const mesh of s.meshes)if(mesh.name==='west wall'||mesh.name==='south wall')wallUV(mesh);
retroDisplay(camera,engine);
const batches=new Map();for(const mesh of s.meshes){if(!mesh.isVisible||mesh.checkCollisions||mesh.material===flame||mesh.material===core||mesh.material===dm||!mesh.getTotalVertices())continue;const list=batches.get(mesh.material)||[];list.push(mesh);batches.set(mesh.material,list)}for(const [material,meshes] of batches)if(meshes.length>1&&!glass.includes(material)&&material!==spill)Mesh.MergeMeshes(meshes,true,true);
let playing=false,near=false;const canvas=$('view');function lock(){if(!matchMedia('(pointer:coarse)').matches)canvas.requestPointerLock?.()?.catch(()=>{});}
$('enter').onclick=()=>{playing=true;$('intro').hidden=true;document.body.classList.add('play');camera.checkCollisions=true;camera.applyGravity=true;camera.attachControl(canvas,true);canvas.focus();lock()};canvas.onclick=()=>{if(playing&&$('lore').hidden)lock()};
function read(){if(!near||!playing)return;document.exitPointerLock?.();camera.detachControl();$('lore').hidden=false;$('close').focus()}
$('close').onclick=()=>{$('lore').hidden=true;camera.attachControl(canvas,true);canvas.focus();lock()};window.addEventListener('keydown',e=>{if(e.code==='KeyE'&&$('lore').hidden)read();else if(e.code==='Escape'&&!$('lore').hidden)$('close').click()});
if(matchMedia('(pointer:coarse)').matches){const touch=document.createElement('button');touch.textContent='↑';touch.setAttribute('aria-label','Идти вперёд');touch.style.cssText='position:fixed;bottom:85px;left:6vw;touch-action:none;display:none';document.body.append(touch);$('enter').addEventListener('click',()=>touch.style.display='block');let held=false;touch.onpointerdown=e=>{touch.setPointerCapture(e.pointerId);held=true};touch.onpointerup=touch.onpointercancel=()=>held=false;s.onBeforeRenderObservable.add(()=>{if(held&&$('lore').hidden){const d=camera.getDirection(V(0,0,1));d.y=0;camera.cameraDirection.addInPlace(d.scale(Math.min(engine.getDeltaTime(),35)*.0028))}});canvas.addEventListener('dblclick',read)}
let ac;const audio=$('audio');audio.onclick=async()=>{if(!ac){ac=new AudioContext();const master=ac.createGain();master.gain.value=.19;const lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.value=510;lp.connect(master).connect(ac.destination);for(const [i,hz] of [55,82.41,110,130.81,164.81,220].entries()){const o=ac.createOscillator(),g=ac.createGain(),l=ac.createOscillator(),lg=ac.createGain();o.type=i%2?'triangle':'sine';o.frequency.value=hz;g.gain.value=.105/(i+1);l.frequency.value=.071+i*.023;lg.gain.value=g.gain.value*.65;l.connect(lg).connect(g.gain);o.connect(g).connect(lp);o.start();l.start()}}const on=audio.getAttribute('aria-pressed')!=='true';await (on?ac.resume():ac.suspend());audio.setAttribute('aria-pressed',String(on));audio.textContent=on?'♪  ЗВУК ВКЛ':'♪  ЗВУК ВЫКЛ'};
engine.runRenderLoop(()=>{const t=performance.now()/1000;for(const [i,f] of flicker.entries()){f.scaling.y=.91+.15*Math.sin(t*11+i)+.07*Math.sin(t*23+i)}for(const [i,l] of lamps.entries())l.intensity=(i===3?1.45:1.65)*(1+.065*Math.sin(t*8+i)+.045*Math.cos(t*17+i));for(const [i,p] of dust.entries())p.position.y+=Math.sin(t*.7+i)*.0009;if(playing){near=Math.hypot(camera.position.x-desk.x,camera.position.z-desk.z)<2.8;$('proximity').textContent=near&&$('lore').hidden?(matchMedia('(pointer:coarse)').matches?'ДВА КАСАНИЯ · ПРОЧИТАТЬ':'E · ПРОЧИТАТЬ ФОЛИАНТ'):''}s.render()});window.addEventListener('resize',()=>engine.resize());

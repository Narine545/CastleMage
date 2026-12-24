import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { GeoBuilder } from '../utils/geoBuilder.js';
import { addLampTongue } from './buildLightingProps.js';

/** Camera-space prop; its light stays at the player so the viewmodel never
 * moves the gameplay light source through a wall when inspecting a corner. */
export function buildPlayerTorch(scene,camera,mats) {
  // Drawn over everything, but without wiping the scene depth first: the fog of the Бор is marched
  // against that depth afterwards. The torch gets the nearest 2% of the depth range instead.
  const GROUP=2,gl=scene.getEngine()._gl;
  if(gl?.depthRange) {
    scene.setRenderingAutoClearDepthStencil(GROUP,false);
    scene.onBeforeRenderingGroupObservable.add(()=>gl.depthRange(0,.02),1<<GROUP);
    scene.onAfterRenderingGroupObservable.add(()=>gl.depthRange(0,1),1<<GROUP);
  }
  const root=new TransformNode('carried-torch',scene);
  root.parent=camera;
  function part(name,material,emit) {
    const g=new GeoBuilder(name,null); emit(g);
    const mesh=g.toMesh(scene,material);
    mesh.parent=root;mesh.renderingGroupId=GROUP;mesh.isPickable=false;
    return mesh;
  }
  part('torch-ashwood-handle',mats.cwOak,g=>{
    g.addStrut([.067,-.38,0],[-.035,.073,0],.030,.044,11,.45);
    g.addStrut([.061,-.35,0],[.053,-.317,0],.039,.038,10,.48);
  });
  part('torch-charred-wrap',mats.cwService,g=>{
    g.addLathe(-.038,.009,0,[[.036,0],[.052,.025],[.077,.103],[.063,.168],[.034,.178]],12,
      {uvScaleU:1,uvScaleV:.23});
  });
  part('torch-binding',mats.cwGuide,g=>{
    for(const [y,r] of [[.038,.058],[.074,.071],[.116,.077]]) g.addLathe(-.038,y,0,
      [[r-.002,0],[r+.005,.006],[r+.005,.013],[r-.003,.018]],12,{uvScaleU:1,uvScaleV:.29});
  });
  const fire=part('torch-flame',mats.lampWick,g=>{
    // One luminous body and two intermittent licks on the charred wrap,
    // not two overexposed crosses that fill the corner in the PSX preset.
    addLampTongue(g,-.063,.147,.025,.091,.205,.72,.96);
    addLampTongue(g,-.009,.152,.014,.094,.241,.38,.83);
    addLampTongue(g,-.037,.158,-.013,.164,.306,.22,.74);
  });
  fire.alphaIndex=6;
  const light={x:0,y:0,z:0,r:1,g:.69,b:.39,range:7.4,intensity:2.48};
  let enabled=false;
  root.setEnabled(false);
  function setEnabled(on) { enabled=on;root.setEnabled(on); }
  function update(t) {
    if(!enabled)return null;
    root.position.set(.49+Math.sin(t*1.6)*.011,-.50+Math.sin(t*2.1)*.011,.94);
    root.rotation.z=-.10+Math.sin(t*1.17)*.024;
    light.x=camera.position.x;light.y=camera.position.y-.16;light.z=camera.position.z;
    light.intensity=2.48+Math.sin(t*12.6)*.109+Math.sin(t*19.2)*.070;
    return light;
  }
  return {setEnabled,update};
}

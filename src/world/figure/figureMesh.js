// Babylon side of a skinned figure: vertex streams of the GLB go to the GPU as they lie in the file.
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';

const KIND = { POSITION: 'position', NORMAL: 'normal', TEXCOORD_0: 'uv', JOINTS_0: 'joints', WEIGHTS_0: 'weights', _AUX: 'aux', _FLOW: 'flow' };
export const FIGURE_VTX = Object.freeze(['position', 'normal', 'uv', 'joints', 'weights', 'aux']);

export function figureMesh(scene, name, part, material, { updatable = false } = {}) {
  const engine = scene.getEngine(), mesh = new Mesh(name, scene); mesh.doNotSyncBoundingInfo = true;
  for (const [k, s] of Object.entries(part.streams)) {
    if (updatable && (k === 'POSITION' || k === 'NORMAL')) continue;
    mesh.setVerticesBuffer(new VertexBuffer(engine, s.data, KIND[k], { updatable: false, stride: s.stride * s.data.BYTES_PER_ELEMENT, useBytes: true, size: s.size, type: s.type, normalized: s.normalized }), false);
  }
  let live = null;
  if (updatable) {
    live = new VertexBuffer(engine, updatable, 'position', { updatable: true, stride: 24, useBytes: true, size: 3 });
    mesh.setVerticesBuffer(live, false); mesh.setVerticesBuffer(new VertexBuffer(engine, live.effectiveBuffer ?? live.getBuffer(), 'normal', { stride: 24, offset: 12, useBytes: true, size: 3 }), false);
  }
  mesh.setIndices(part.indices, part.streams.POSITION.count); mesh.material = material; mesh.isPickable = false; mesh.freezeWorldMatrix();
  return { mesh, refresh: () => live?.update(updatable) };
}

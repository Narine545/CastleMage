// What every skinned figure of «Алый Предел» needs from the engine: materials that share one bone palette,
// meshes with a common bounding box, a shadow material for the small moving print.
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { parseFigure } from '../figure/figureRig.js';
import { FIGURE_VTX, figureMesh } from '../figure/figureMesh.js';
import { registerPeopleShaders } from './peopleShaders.js';

export async function fetchFigure(name) {
  const [file, { MeshoptDecoder }] = await Promise.all([fetch(`./models/${name}.glb.gz`), import('meshoptimizer/decoder')]);
  if (!file.ok) throw new Error(`${name}.glb.gz: ${file.status}`);
  const [data] = await Promise.all([file.arrayBuffer(), MeshoptDecoder.ready]);
  // Some static hosts serve .gz as Content-Encoding: gzip (already decoded by fetch).
  const compressed = new Uint8Array(data, 0, 2);
  const glb = compressed[0] === 31 && compressed[1] === 139
    ? await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : data;
  return parseFigure(glb, MeshoptDecoder);
}

/** `make` is buildDusk's material factory, `palette()` returns the bone matrices of this frame. */
export function createStage(scene, make, name, palette, drag) {
  registerPeopleShaders();
  const look = [], meshes = [];
  return {
    look, meshes, refresh: null,
    material(kind, shader, { samplers = [], ...options } = {}) {
      const m = make(`${name}_${kind}`, shader, { attributes: [...FIGURE_VTX, ...(shader === 'dkHair' ? ['flow'] : [])], uniforms: ['uPal', 'uDrag', 'uStar', 'uRune'], samplers, twoSided: true, ...options });
      m.setVector3('uDrag', drag); m.setFloat('uStar', 0); m.setFloat('uRune', 0); m.onBindObservable.add(() => m.getEffect().setFloatArray4('uPal', palette())); look.push(m); return m;
    },
    mesh(figure, part, material, options) { const r = figureMesh(scene, `dusk_${name}_${part}`, figure.meshes.get(part), material, options); if (options) this.refresh = r.refresh; meshes.push(r.mesh); return r.mesh; },
    bound(x, y, z) { const box = new BoundingInfo(new Vector3(x - 1.5, y - 0.3, z - 1.5), new Vector3(x + 1.5, y + 2.7, z + 1.5)); for (const m of meshes) m.setBoundingInfo(box); },
    caster(makeCaster, clip) { const cast = makeCaster('dkCastSkin', FIGURE_VTX.slice(0, 5), clip); cast.onBindObservable.add(() => cast.getEffect().setFloatArray4('uPal', palette())); return cast; },
    set(key, v) { for (const m of look) m.setFloat(key, v); },
  };
}

/** Off-line browser entry. These are the same DynamicTextures and drawing
 * functions CastleMage uses; read the CPU canvas before releasing the scene. */
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '@babylonjs/core/scene.js';
import {
  createLeatherTexture,
  createParchmentEdgesTexture,
  createWaxTexture,
  createBrassTexture,
} from '../../../src/rendering/proceduralTextures.js';
export function impressions() {
  const engine = new NullEngine(),
    scene = new Scene(engine);
  try {
    return Object.fromEntries(
      Object.entries({
        leather: createLeatherTexture,
        edges: createParchmentEdgesTexture,
        wax: createWaxTexture,
        brass: createBrassTexture,
      }).map(([name, make]) => {
        const t = make(scene),
          src = t.getContext().canvas,
          canvas = document.createElement('canvas');
        canvas.width = src.width;
        canvas.height = src.height;
        canvas.getContext('2d').drawImage(src, 0, 0);
        const data = canvas.toDataURL('image/webp', 0.96).split(',')[1];
        t.dispose();
        return [name, data];
      }),
    );
  } finally {
    scene.dispose();
    engine.dispose();
  }
}

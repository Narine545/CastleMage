/** Build the portable display list from the castle's *actual* mesh builders.
 * One small binary, no CastleMage runtime/room graph, no external textures at run time.
 * Run from this repository only, not during the other game's build. */
import { writeFile } from 'node:fs/promises';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { GeoBuilder } from '../../../src/utils/geoBuilder.js';
import { createRng } from '../../../src/utils/rng.js';
import {
  buildGothicBookcase,
  buildBookStack,
  buildTrestleTable,
  buildOpenGrimoire,
} from '../../../src/world/buildFurniture.js';
import { hangLamp, wallCrane } from '../../../src/world/castle/suspension.js';
import { buildPendants } from '../../../src/world/castle/pendants.js';
const meta = [],
  chunks = [],
  rng = createRng(1905);
function save(asset, mat, g) {
  const { positions: p, normals: n, colors: c, uvs: uv, indices: idx } = g,
    count = p.length / 3;
  if (!count) return;
  const bytes = Buffer.alloc(count * 22 + idx.length * 2);
  let i = 0;
  function number(v, s) {
    const q = Math.round(v * s);
    if (Math.abs(q) > 32767 || !Number.isFinite(q)) throw Error(`${asset} out of bounds: ${v}`);
    bytes.writeInt16LE(q, i);
    i += 2;
  }
  for (let k = 0; k < count; k++) {
    for (let j = 0; j < 3; j++) number(p[k * 3 + j], 4096);
    for (let j = 0; j < 3; j++) number(n[k * 3 + j], 16384);
    for (let j = 0; j < 2; j++) number(uv[2 * k + j], 1024);
    for (let j = 0; j < 3; j++) number(c[4 * k + j], 1024);
  }
  for (const v of idx) {
    bytes.writeUInt16LE(v, i);
    i += 2;
  }
  meta.push([asset, mat, count, idx.length]);
  chunks.push(bytes);
}
function bake(name, fn) {
  const g = {};
  fn(new Proxy(g, { get: (o, k) => (o[k] ??= new GeoBuilder(k, null)) }));
  for (const [k, b] of Object.entries(g)) save(name, k, b);
}
bake('case', (b) => buildGothicBookcase(b, 0, 0, 2.65, 2.72, 0.54, 0, 0, rng));
bake('bench', (b) => buildTrestleTable(b, 0, 0, 2.5, 0.98, 0, 0.86));
bake('volumes', (b) => buildBookStack(b, 0, 0, 0, 4, rng));
bake('recipe', (b) => buildOpenGrimoire(b, 0, 0.026, 0, 0.12, 0, 1));
bake('bracket', (b) => wallCrane(b.iron, 0, 0, 0, 0, -1, 0.49));
const lamps = [];
bake('shoe', (b) =>
  hangLamp(b.iron, lamps, 0, 0, 0, 0.52, {
    style: 'vault',
    glazed: true,
    draft: 0.045,
    scale: 1.25,
    group: 'fitting',
  }),
);
const engine = new NullEngine(),
  scene = new Scene(engine),
  l = lamps[0];
const { meshes } = buildPendants(scene, {}, lamps);
for (const m of meshes) {
  const k = m.name.split('-').at(-1),
    p = m.getVerticesData('position');
  if (k === 'pendantWick') for (let i = 1; i < p.length; i += 3) p[i] += 0.074;
  save('lantern', k, {
    positions: p,
    normals: m.getVerticesData('normal'),
    uvs: m.getVerticesData('uv'),
    colors: m.getVerticesData('color'),
    indices: m.getIndices(),
  });
}
bake('lantern', (b) => {
  const y = l.y - 0.018;
  b.wax.addLathe(
    0,
    y,
    0,
    [
      [0.037, 0],
      [0.041, 0.006],
      [0.033, 0.014],
      [0.031, 0.087],
      [0.025, 0.092],
      [0.011, 0.085],
    ],
    14,
    { smooth: true },
  );
  for (let j = 0; j < 5; j++) {
    const a = j * 2.4,
      r = 0.031;
    b.wax.addSweptTube(
      [
        [r * Math.cos(a), y + 0.085, r * Math.sin(a)],
        [(r + 0.002) * Math.cos(a + 0.13), y + 0.068, (r + 0.002) * Math.sin(a + 0.13)],
        [r * Math.cos(a + 0.11), y + 0.054 - 0.019 * Math.cos(j), r * Math.sin(a + 0.11)],
      ],
      0.0035,
      { sides: 5 },
    );
  }
  b.pendantIron.addStrut([0, y + 0.08, 0], [0.001, y + 0.101, 0], 0.004, 0.002, 5);
});
scene.dispose();
engine.dispose();
const header = Buffer.from(JSON.stringify(meta)),
  len = Buffer.alloc(4);
len.writeUInt32LE(header.length);
await writeFile(
  new URL('../linden-house/assets/fittings.bin', import.meta.url),
  Buffer.concat([len, header, ...chunks]),
);
console.log(meta.map(([a, b, n]) => `${a}/${b}: ${n}`).join('; '));

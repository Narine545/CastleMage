import { type Paint, type V } from './geometry';
import { floor, counter } from './plan';
import { hinges, pin, draft } from './lighting';
type Part = { asset: string; material: string; v: Int16Array; i: Uint16Array };
async function read(signal: AbortSignal): Promise<Part[]> {
  const res = await fetch(new URL('./assets/fittings.bin', import.meta.url), { signal });
  if (!res.ok) throw Error('Castle fittings: ' + res.status);
  const buf = await res.arrayBuffer(),
    view = new DataView(buf),
    len = view.getUint32(0, true),
    meta: [string, string, number, number][] = JSON.parse(
      new TextDecoder().decode(new Uint8Array(buf, 4, len)),
    );
  let at = 4 + len;
  return meta.map(([asset, material, n, t]) => {
    const v = new Int16Array(buf.slice(at, (at += n * 22))),
      i = new Uint16Array(buf.slice(at, (at += t * 2)));
    return { asset, material, v, i };
  });
}
const paints: Record<string, [string, V]> = {
  wood: ['room:oak', [1.48, 1.31, 1.08]],
  brass: ['metal:brass', [1.14, 0.9, 0.54]],
  bookshelf: ['room:shelves', [1.2, 1.16, 1.04]],
  leather: ['room:leather', [1.52, 1.43, 1.19]],
  pages: ['room:edges', [0.86, 0.77, 0.59]],
  grimoire: ['room:recipe', [1, 1, 1]],
  velvet: ['room:rug', [0.82, 0.69, 0.6]],
  iron: ['metal:iron', [1.21, 1.14, 0.99]],
  pendantIron: ['swing:iron', [1.44, 1.42, 1.3]],
  pendantBronze: ['swing:brass', [1.71, 1.41, 0.98]],
  pendantPane: ['glass:lampglass', [1, 0.93, 0.75]],
  pendantWick: ['wick:plain', [1, 1, 1]],
  wax: ['swing:wax', [1, 0.86, 0.59]],
};
export async function castleFittings(p: Paint, signal: AbortSignal) {
  const parts = await read(signal);
  function stamp(asset: string, x: number, y: number, z: number, a = 0, s = 1, which = -1) {
    const co = Math.cos(a),
      si = Math.sin(a);
    for (const part of parts.filter((q) => q.asset === asset)) {
      const { v, i, material } = part,
        [key, k] = paints[material],
        b = p(key),
        base = b.pos.length / 3;
      for (let j = 0; j < v.length; j += 11) {
        const X = v[j] / 4096,
          Y = v[j + 1] / 4096,
          Z = v[j + 2] / 4096,
          n = v[j + 3] / 16384,
          m = v[j + 5] / 16384;
        b.vertex(
          [x + (co * X + si * Z) * s, y + Y * s, z + (co * Z - si * X) * s],
          material === 'pendantWick'
            ? [n * s, (v[j + 4] / 16384) * s, 0]
            : [co * n + si * m, v[j + 4] / 16384, co * m - si * n],
          [
            material === 'grimoire' ? (v[j + 6] / 1024 + (X > 0 ? 1 : 0)) / 2 : v[j + 6] / 1024,
            v[j + 7] / 1024,
          ],
          material === 'pendantWick'
            ? k
            : [(v[j + 8] / 1024) * k[0], (v[j + 9] / 1024) * k[1], (v[j + 10] / 1024) * k[2]],
          0,
        );
        if (which >= 0) b.joint.push(x, y + pin * s, z, draft(which));
      }
      for (const j of i) b.idx.push(base + j);
    }
  }
  stamp('case', -0.7, floor, 14.48, Math.PI);
  stamp('bench', -3.68, floor, 11.65, Math.PI / 2);
  const top = floor + 0.977,
    cz = (counter.front + counter.back) / 2;
  stamp('recipe', 0.44, top, cz, Math.PI, 1.13);
  stamp('volumes', 2.76, top, cz + 0.035, 0.34, 1.25);
  stamp('volumes', -3.65, floor + 0.867, 12.58, -0.49);
  hinges.forEach(({ x, y, z, s }, i) => {
    if (i === 4) stamp('bracket', x + 0.49 * s, y - 0.01, z, Math.PI * 0.5, s);
    if (i === 5) stamp('bracket', x, y - 0.01, z + 0.49 * s, 0, s);
    stamp('shoe', x, y, z, 0, s);
    stamp('lantern', x, y, z, 0, s, i);
  });
}

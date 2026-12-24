// Pack the GLB our baker emits (one tightly packed accessor per view). Keep the
// glTF semantics. Integers, morphs and animation are lossless. Only floating
// vertex attributes (position and UV in our baker) use a bounded precision filter.
import { gzipSync } from 'node:zlib';
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptEncoder as enc } from 'meshoptimizer/encoder';
import { MeshoptDecoder as dec } from 'meshoptimizer/decoder';

const [input, output] = process.argv.slice(2);
if (!input || !output) throw Error('Usage: node tools/figures/pack.mjs raw.glb packed.glb.gz');
const raw = readFileSync(input), jsEnd = 20 + raw.readUInt32LE(12), g = JSON.parse(raw.subarray(20, jsEnd));
const ext = 'EXT_meshopt_compression', parts = [];
if (g.buffers.length !== 1 || g.extensionsUsed?.includes(ext)) throw Error('Expected an unpacked figure');
await Promise.all([enc.ready, dec.ready]);
let length = 0;
function append(bytes) {
  const offset = length, padding = (-bytes.length) & 3;
  parts.push(bytes, Buffer.alloc(padding)); length += bytes.length + padding; return offset;
}
const fallback = { byteLength: g.buffers[0].byteLength, extensions: { [ext]: { fallback: true } } };
for (const a of g.accessors) {
  const v = g.bufferViews[a.bufferView], base = jsEnd + 8 + v.byteOffset;
  let bytes = raw.subarray(base, base + v.byteLength);
  if (v.byteLength < 160) { v.byteOffset = append(bytes); continue; }
  const stride = v.byteLength / a.count, mode = v.target === 34963 ? 'TRIANGLES' : 'ATTRIBUTES';
  let filter = 'NONE';
  if (v.target === 34962 && a.componentType === 5126) {
    // Shared exponent per axis. At this scale 17 significant bits put even
    // the largest position changes below a tenth of a millimetre.
    bytes = enc.encodeFilterExp(new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4), a.count, stride, 17, 'SharedComponent');
    filter = 'EXPONENTIAL';
  }
  const packed = enc.encodeGltfBuffer(bytes, a.count, stride, mode);
  if (packed.length + 80 >= bytes.length) { v.byteOffset = append(raw.subarray(base, base + v.byteLength)); continue; }
  v.buffer = 1;
  v.extensions = { [ext]: { buffer: 0, byteOffset: append(packed), byteLength: packed.length, byteStride: stride, count: a.count, mode, filter } };
  if (a.min && filter !== 'NONE') {
    const check = new Uint8Array(v.byteLength); dec.decodeGltfBuffer(check, a.count, stride, packed, mode, filter);
    const floats = new Float32Array(check.buffer), w = stride / 4;
    a.min.fill(Infinity); a.max.fill(-Infinity);
    for (let i = 0; i < floats.length; i++) { const k = i % w; a.min[k] = Math.min(a.min[k], floats[i]); a.max[k] = Math.max(a.max[k], floats[i]); }
  }
}
g.buffers = [{ byteLength: length }, fallback];
(g.extensionsUsed ??= []).push(ext); (g.extensionsRequired ??= []).push(ext);
const text = Buffer.from(JSON.stringify(g)), json = Buffer.alloc((text.length + 3) & ~3, 32); text.copy(json);
const header = Buffer.from(raw.subarray(0, 20)); header.writeUInt32LE(28 + json.length + length, 8); header.writeUInt32LE(json.length, 12);
const chunk = Buffer.alloc(8); chunk.writeUInt32LE(length); chunk.write('BIN\0', 4);
writeFileSync(output, gzipSync(Buffer.concat([header, json, chunk, ...parts]), { level: 9 }));

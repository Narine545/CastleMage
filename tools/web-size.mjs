// Unpacked web payload (decimal MB); not a prediction of network transfer.
// All runtime files, counted once. Docs, build dependencies and the Windows
// runtime are not part of dist. Run after npm run build so the bundle is current.
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
const totals=new Map();let bytes=0,files=0;
function walk(dir){for(const e of readdirSync(dir,{withFileTypes:true})){
  const p=join(dir,e.name);if(e.isDirectory()){walk(p);continue;}
  if(!e.isFile())continue;
  const n=statSync(p).size;
  const group=p.includes('models')?'Skinned figures':/\.(avif|webp|jpg)$/.test(p)?'Textures and sprites':/\.js$/.test(p)?'JavaScript':'HTML, CSS, maps, notices, other';
  totals.set(group,(totals.get(group)??0)+n);bytes+=n;files++;
}}
walk('dist');for(const [group,n] of totals)console.log(`${group.padEnd(34)} ${n.toLocaleString('en-US').padStart(12)} B`);
console.log(`Full web build (${files} files): ${bytes} bytes / ${(bytes/1e6).toFixed(2)} MB`);

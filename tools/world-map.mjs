import { buildBuriedShell } from '../src/world/castle/buriedShell.js';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { LOCATIONS, LEVELS } from '../src/world/locationRegistry.js';
import { buildHall } from '../src/world/buildHall.js';
import { GeoBuilder } from '../src/utils/geoBuilder.js';

import { SETBACK, roomGaps, mountainGap, verifyBuriedCover, verifyShell, planGap } from './scenery-clearance.mjs';
import { WARDS, MOUNTAINS } from '../src/world/exteriorState.js';
import { buildWard } from '../src/world/castle/upperWard.js';
import { buildNeedle, buildRidge } from '../src/world/castle/mountains.js';

const check = process.argv.includes('--check');
function output(path, text) {
  const file = new URL(`../docs/${path}`, import.meta.url);
  if (!check) writeFileSync(file, text);
  else if (readFileSync(file, 'utf8') !== text) {
    console.error(`Stale: docs/${path}`);
    process.exitCode = 1;
  }
}
const n = x => x.toFixed(2);
const bounds = points => {
  const x = points.map(p => p[0]), z = points.map(p => p[1]);
  return [Math.min(...x), Math.max(...x), Math.min(...z), Math.max(...z)];
};
const ids = new Set();
for (const r of LOCATIONS) {
  if (ids.has(r.id) || !LEVELS[r.level] || !r.outline.length ||
      r.outline.some(p => p.length < 3 || p.flat().some(v => !Number.isFinite(v))) ||
      !r.floor.every(Number.isFinite) || r.floor[0] > r.floor[1] ||
      (r.top !== null && (!Number.isFinite(r.top) || r.top < r.floor[1]))) throw Error(`Invalid location: ${r.id}`);
  ids.add(r.id);
}
const esc = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const registry = ['# Реестр локаций', '', 'Сгенерировано: `npm run world:map`. Редактировать [источник](../src/world/locationRegistry.js), не таблицу.', '', 'X/Z — интервалы проектного контура; ΔX × ΔZ — его габарит, а не площадь. Y пола — диапазон уровней; верх — максимальная отметка, не сплошной потолок. «—» означает открытое пространство или отсутствие измеренного потолка.', ''];
if (!check) mkdirSync(new URL('../docs/maps/',import.meta.url),{recursive:true});
for (const [level,title] of Object.entries(LEVELS)) {
  const rooms = LOCATIONS.filter(r => r.level === level);
  const [x0,x1,z0,z1] = bounds(rooms.flatMap(r=>r.outline.flat()));
  const grid = level === 'outside' ? 25 : 5;
  const lines = [];
  for (let x=Math.ceil(x0/grid)*grid; x<=x1; x+=grid) lines.push(`<path d="M ${x} ${-z0} V ${-z1}"/>`);
  for (let z=Math.ceil(z0/grid)*grid; z<=z1; z+=grid) lines.push(`<path d="M ${x0} ${-z} H ${x1}"/>`);
  const shapes = rooms.map((r,i)=>{
    const [a,b,c,d]=bounds(r.outline[0]);
    return `<g><title>${esc(`${i+1}. ${r.name} · Y ${r.floor.map(n).join('…')}`)}</title>${r.outline.map(p=>`<polygon points="${p.map(([x,z])=>`${n(x)},${n(-z)}`).join(' ')}" fill="${r.kind==='space'?'#6293ad':r.kind==='feature'?'#b392d8':'none'}" fill-opacity=".30" stroke="#afc7d9" stroke-width=".17"/>`).join('')}<text x="${n((a+b)/2)}" y="${n(r.id.startsWith('ridge-')?-d:-(c+d)/2)}">${i+1}</text></g>`;
  });
  // The outside sheet is also a registration overlay across all castle levels.
  if (level==='outside') {
    const footprints=LOCATIONS.filter(r=>r.kind!=='scenery').flatMap(r=>r.outline.map(p=>
      `<polygon points="${p.map(([x,z])=>`${n(x)},${n(-z)}`).join(' ')}"><title>${esc(r.name)}</title></polygon>`));
    shapes.unshift(`<g fill="#659ab7" fill-opacity=".24" stroke="#659ab7" stroke-width=".35">${footprints.join('')}</g>`);
  }
  const m=grid*1.4;
  output(`maps/${level}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(x0-m)} ${n(-z1-m)} ${n(x1-x0+2*m)} ${n(z1-z0+2*m)}" width="960" role="img">
<title>${title}</title><rect x="${n(x0-m)}" y="${n(-z1-m)}" width="${n(x1-x0+2*m)}" height="${n(z1-z0+2*m)}" fill="#142131"/>
<g stroke="#39516a" stroke-width=".12">${lines.join('')}</g>
<g font-family="sans-serif" font-size="${grid*.32}" text-anchor="middle" dominant-baseline="central" fill="#fff">${shapes.join('\n')}</g>
<text x="${n(x0)}" y="${n(-z1-grid*.5)}" fill="#fff" font-family="sans-serif" font-size="${grid*.36}">N ↑ (+Z) · E → (+X) · ${grid} m</text></svg>\n`);
  registry.push(`## ${title}`,'',`[План](maps/${level}.svg)`,'','| № | Локация / ID | X | Z | ΔX × ΔZ | Y пола | Верх Y | Источник |','|---:|---|---:|---:|---:|---:|---:|---|');
  rooms.forEach((r,i)=>{
    const [a,b,c,d]=bounds(r.outline.flat());
    registry.push(`| ${i+1} | ${r.name} / \`${r.id}\` | ${n(a)}…${n(b)} | ${n(c)}…${n(d)} | ${n(b-a)} × ${n(d-c)} | ${r.floor.map(n).filter((v,i,a)=>i===0||v!==a[0]).join('…')} | ${r.top===null?'—':n(r.top)} | ${r.source} |`);
  });
  registry.push('');
}
output('maps/legend.json', JSON.stringify(Object.fromEntries(Object.entries(LEVELS).map(([id,title])=>[id,{
  title, places: LOCATIONS.filter(r=>r.level===id).map(({id,name,floor})=>({id,name,floor})),
}])),null,2)+'\n');
output('LOCATION_REGISTRY.md', registry.join('\n'));

// Conservative broad phase: separate outline components, constant Y envelope.
function overlaps(a,b) {
  if (Math.min(a.top??a.floor[1],b.top??b.floor[1])-Math.max(a.floor[0],b.floor[0]) <= .02) return false;
  return a.outline.some(pa=>b.outline.some(pb=>{
    const [x0,x1,z0,z1]=bounds(pa), [u0,u1,v0,v1]=bounds(pb);
    return Math.min(x1,u1)-Math.max(x0,u0)>.02 && Math.min(z1,v1)-Math.max(z0,v0)>.02;
  }));
}
const pairs=[];
const spaces=LOCATIONS.filter(r=>r.kind==='space');
for (const [i,a] of spaces.entries()) for (const b of spaces.slice(i+1)) if (overlaps(a,b)) pairs.push(`- \`${a.id}\` ↔ \`${b.id}\``);

// Every registered scenery volume must contain its real builder output, and
// keep clear of spaces AND features, even on another sheet of the plan.
const shells=new Map([
  ...WARDS.map(w=>[w.id,()=>buildWard(w)]),
  ...MOUNTAINS.map((_,i)=>[`ridge-${i+1}`,()=>buildRidge(i)]),
  ['eastern-needle',buildNeedle],
]);
const sceneryRows=[], mountainRows=[];
for (const r of LOCATIONS.filter(r=>r.kind==='scenery')) {
  const emit=shells.get(r.id);
  if(!emit) throw Error(`No geometry builder for ${r.id}`);
  const mesh=emit();verifyShell(r,mesh);shells.delete(r.id);
  if(!WARDS.some(w=>w.id===r.id)) for(const w of WARDS){
    const gap=mountainGap(LOCATIONS.find(site=>site.id===w.id),mesh);
    if(gap<SETBACK)throw Error(`${w.id} intersects mountain ${r.id}: ${n(gap)} m`);
    mountainRows.push(`| \`${w.id}\` | \`${r.id}\` | ${n(gap)} |`);
  }
  const gaps=roomGaps(r,LOCATIONS), conflicts=gaps.filter(g=>g.gap<SETBACK);
  for (const g of conflicts) {
    console.error(`Scenery clearance: ${r.id} ↔ ${g.room}: ${n(g.gap)} m (need ${SETBACK} m)`);
    process.exitCode=1;
  }
  const nearest=gaps[0];
  sceneryRows.push(`| \`${r.id}\` | ${nearest?'\`'+nearest.room+'\`':'—'} | ${nearest?n(nearest.gap):'—'} | ${conflicts.map(g=>g.room).join(', ')||'—'} |`);
}
const backing=new GeoBuilder('basement-rock',null);buildBuriedShell(backing);verifyBuriedCover(backing,LOCATIONS);
const bank={pos:backing.positions,idx:Uint32Array.from(backing.indices),m:backing.indices.length};
for(const w of WARDS){
  const gap=mountainGap(LOCATIONS.find(site=>site.id===w.id),bank);
  if(gap<SETBACK)throw Error(`${w.id} intersects the basement shoulder: ${n(gap)} m`);
  mountainRows.push(`| \`${w.id}\` | Уступ над техническим ярусом | ${n(gap)} |`);
}
if (shells.size) throw Error(`Unregistered scenery: ${[...shells.keys()]}`);

// Use the actual glazing dimensions returned by the geometry builder. Scan a
// conservative prism outwards, not a ray through the centre of the window alone.
const builder = new Proxy({}, {get:(target,key)=>target[key]??=new GeoBuilder(String(key))});
const {windows}=buildHall(builder,[]);
const apertures=windows.map(({center,inward,right,winHalfW,sillY,topY},i)=>{
  const [x,,z]=center;
  const poly=[...[-1,1].flatMap(s=>[.8,12].map(d=>[x+s*right[0]*winHalfW-inward[0]*d,z+s*right[2]*winHalfW-inward[2]*d]))];
  const candidates=LOCATIONS.filter(r=>!['apse','nave','mezzanine'].includes(r.id)&&(r.kind==='scenery' ? (r.floor[0]<=topY && sillY<=r.top && planGap(r.radial,poly)<=0) : overlaps({outline:[poly],floor:[sillY,sillY],top:topY},r)));
  const obstructions=candidates.filter(r=>r.kind==='scenery');
  if(obstructions.length) {
    console.error(`Scenery inside window ${i+1} clearance: ${obstructions.map(r=>r.id).join(', ')}`);
    process.exitCode=1;
  }
  return `| ${i+1} | ${n(x)}, ${n(z)} | ${n(sillY)}…${n(topY)} | ${candidates.map(r=>'`'+r.id+'`').join(', ')||'—'} |`;
});
output('maps/REVIEW.md', `# Проверка пространственных конфликтов\n\nСгенерировано: \`npm run world:map\`. Для пар помещений это список кандидатов: пересекаются габариты компонентов по X/Z и диапазоны Y (допуск 2 см). Для внешнего окружения ниже действует отдельный обязательный допуск. Наклонные полы и своды проверяйте по мешам.\n\n## Помещения\n\n${pairs.join('\n')||'Нет кандидатов.'}\n\n## Скалы, замки и горы: обязательный отступ\n\nСначала проверены вершины реальных мешей и пустота внутри горных колец. Затем полный цилиндр замка со скалой (либо кольцо гор) проверен против габарита **каждой** части помещений и вложенных элементов всех этажей. Минимум ${SETBACK} м, включая запас по Y; открытое пространство защищено от пола вверх. Зазор ниже — по X/Z при пересечении диапазонов высот с запасом. Несоблюдение завершает команды карты и тестов с ошибкой.\n\n| Окружение | Ближайший контур | Зазор, м | Нарушения |\n|---|---|---:|---|\n${sceneryRows.join('\n')}\n\n## Замки перед горами\n\nОт полного основания каждого замка до габарита ближайшего треугольника каждого хребта и восточного утёса в плане. Высота не освобождает от проверки. Уступ над техническим ярусом — полая наружная оболочка: габариты **каждой грани**, с запасом 5 см, также проверены против многоугольных объёмов всех помещений и элементов.\n\n| Замок | Гора | Зазор не менее, м |\n|---|---|---:|\n${mountainRows.join('\n')}\n\n## Окна нефа и апсиды\n\nГабарит зоны от 0,8 до 12 м наружу от центра остекления. Проверка не моделирует толщину стен, грунт и форму арки. Другие окна и крыши пока требуют ручного разреза.\n\n| № | X, Z | Y | Кандидаты |\n|---:|---:|---:|---|\n${apertures.join('\n')}\n`);

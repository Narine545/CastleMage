/** Human-readable plan and longitudinal section, derived from the walking grid. */
import {
  shell as h,
  steps as s,
  down,
  up,
  service as svc,
  counter as k,
  bottom,
  footZ,
  stepHalf,
  stepCenter,
} from '../linden-house/plan.ts';
import { writeFile } from 'node:fs/promises';
const a = [],
  ink = '#433a2d',
  paper = '#f4ead2',
  pine = '#28574e',
  brass = '#96612e',
  px = (x) => 278 + 41 * x,
  py = (z) => 698 - 41 * z;
function rect(x, z, X, Z, fill, stroke = ink) {
  a.push(
    `<rect x="${px(x)}" y="${py(Z)}" width="${41 * (X - x)}" height="${41 * (Z - z)}" fill="${fill}" stroke="${stroke}"/>`,
  );
}
function text(x, y, t, size = 14, anchor = 'start', fill = ink) {
  a.push(`<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${fill}" font-size="${size}">${t}</text>`);
}
function path(d, color = ink, width = 2, extra = '') {
  a.push(`<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" ${extra}/>`);
}
function wall(x, z, X, Z, w = 6) {
  path(`M ${px(x)} ${py(z)} L ${px(X)} ${py(Z)}`, ink, w);
}
text(35, 42, 'Лавка Мораны', 32);
text(36, 64, 'ПЛАН  •  СЕЧЕНИЕ ЛЕСТНИЦЫ  •  МЕТРЫ', 12);
rect(h.left, 0, h.right, h.end, '#eaddba');
rect(down.left, svc.wall, down.right, down.door, '#d7cdae');
rect(-4.29, svc.wall, svc.side, h.end, '#e4dabc');
for (let i = 0; i < s.count; i++) {
  const z = s.front + i * s.run,
    x = stepCenter(z),
    r = stepHalf(z);
  rect(x - r, z, x + r, z + s.run, '#c8bea3');
}
wall(h.left, 0, h.left, h.end);
wall(h.right, 0, h.right, h.end);
wall(h.left, 0, -0.94, 0);
wall(0.94, 0, h.right, 0);
wall(h.left, h.end, down.left, h.end);
wall(h.left, svc.wall, svc.lo, svc.wall);
wall(svc.hi, svc.wall, h.right, svc.wall);
wall(svc.side, svc.wall, svc.side, svc.opening);
wall(svc.side, svc.endOpening, svc.side, down.door);
rect(k.left, k.front, k.right, k.back, '#aa8457');
rect(0.12, 7.05, 3.08, 7.79, '#658779');
rect(2.86, 0.8, 3.36, 4.58, '#658779');
rect(-4.24, 10.32, -3.12, 13, '#aa8457');
rect(-2.03, 14.16, 0.64, 14.76, '#967b59');
for (let i = 0; i < up.count; i++)
  rect(up.x, up.start + i * up.run, up.x + up.width, up.start + (i + 1) * up.run, '#c7a980');
for (let i = 0; i < down.count; i++)
  rect(down.left, down.start + i * down.run, down.right, down.start + (i + 1) * down.run, '#c5bba1');
wall(down.left, down.door, down.right, down.door, 4);
const route = [
  [0, -3.6],
  [0, 0.6],
  [-0.2, 3],
  [-2.14, 4.48],
  [-2.14, 6.57],
  [-1.22, 6.67],
  [-1.22, 9.1],
  [2.12, 9.1],
  [2.12, down.door - 0.27],
];
path(
  route.map(([x, z], i) => (i ? 'L' : 'M') + px(x) + ' ' + py(z)).join(' '),
  pine,
  3,
  'stroke-dasharray="7 4" marker-end="url(#arr)"',
);
text(px(-3.55), py(3.77), 'Личные', 12, 'middle');
text(px(-3.55), py(3.39), 'покои ↑', 12, 'middle');
text(px(0.71), py(k.front + 0.3), 'прилавок', 13, 'middle');
text(px(-0.3), py(2.78), 'торговый зал', 17, 'middle');
text(px(-1.48), py(12.2), 'задняя', 17, 'middle');
text(px(-1.48), py(11.7), 'комната', 17, 'middle');
text(px(2.19), py(8.62), 'площадка', 12, 'middle');
text(px(0.02), py(-0.74), 'крыльцо', 14, 'middle');
text(px(2.08), py(15.99), 'к Моране', 14, 'middle');
const bx = 485,
  by = 240,
  m = 42;
const sec = (z, y) => [bx + (z - svc.wall) * m, by - y * m];
const ln = (pts) => pts.map(([z, y], i) => (i ? 'L' : 'M') + sec(z, y).join(' ')).join(' ');
text(481, 107, 'Разрез · от перегородки к погребу', 19);
text(482, 131, 'Боковой вход на площадку — до первого подступенка.', 13);
const floor = 0.9,
  stroke = [
    [svc.wall, floor],
    [down.start, floor],
  ];
for (let i = 0; i < down.count; i++)
  stroke.push(
    [down.start + i * down.run, floor - (i + 1) * down.rise],
    [down.start + (i + 1) * down.run, floor - (i + 1) * down.rise],
  );
stroke.push([down.door, bottom]);
path(ln(stroke), brass, 4);
path(
  ln([
    [svc.wall, 0],
    [down.door, 0],
  ]),
  '#aa9c7d',
  1,
  'stroke-dasharray="3 3"',
);
path(
  ln([
    [down.door, bottom],
    [down.door, bottom + 2.2],
  ]),
  ink,
  4,
);
text(485, 185, '+0,90', 13);
text(747, 357, '−2,16', 13);
text(477, 382, '2,28 м от перегородки до начала спуска', 15);
text(477, 407, '17 ступеней · подъём 0,18 м · проступь 0,265 м', 15);
text(475, 468, 'Почему здесь есть поворот', 20);
for (const [i, t] of [
  'Выдвинутый ящик не открывается над провалом.',
  'За спиной продавца — ровный пол и стенка шкафа.',
  'Путь в погреб начинается из рабочей комнаты,',
  'а домашняя лестница остаётся закрытой со стороны зала.',
].entries())
  text(476, 497 + i * 22, t, 13);
text(476, 628, 'Обмер игровой модели, не историческая реконструкция.', 12);
text(476, 649, 'Источник координат: linden-house/plan.ts.', 12);
path('M 480 698 h 123', ink, 2);
for (let i = 0; i < 4; i++) {
  path('M ' + (480 + 41 * i) + ' 693 v 10', ink, 2);
  text(480 + 41 * i, 721, i === 3 ? '3 м' : String(i), 12, 'middle');
}
await writeFile(
  new URL('../gallery/survey.svg', import.meta.url),
  `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="870" viewBox="0 0 900 870" role="img"><title>Игровой план лавки и разрез спуска</title><defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 L10 5 L0 10Z" fill="${pine}"/></marker></defs><rect width="900" height="870" fill="${paper}"/><g font-family="Georgia,DejaVu Serif,serif">${a.join('\n')}</g></svg>`,
);

import { buildCharacter } from './buildMagePreview.js';

export const TARIN = {x:2.85,z:-19.75,height:1.91};
const frame=(name,...alignment)=>[`${import.meta.env?.BASE_URL??'./'}textures/tarin/${name}.webp`,...alignment];

export function buildTarin(scene,colliders) {
  return buildCharacter(scene,colliders,{
    ...TARIN,id:'tarin',speaker:'Тарин',prompt:'ПОГОВОРИТЬ С ТАРИН',heading:Math.PI,
    frames:{
      idle:frame('idle_front',825,28,2701),
      frontLeft:frame('idle_three_quarter_left',730,48,2669,1530,2720),
      left:frame('idle_left_side',710,31,2650,1530,2720),
      frontRight:frame('idle_oblique_right',425,16,1348,768,1376),
      right:frame('idle_right_side',835,31,2698),
      back:frame('idle_back',655,25,2707),
      talk:frame('tallk',825,28,2701),
      think:frame('tallk_think',825,29,2700),
      rest:frame('idle_rest',386,14,1351,768,1376),
      hair:frame('idle_hair',388,13,1366,768,1376),
      glance:frame('idle_glance',388,14,1366,768,1376),
      explain:frame('talk_explain',388,14,1366,768,1376),
    },
    gestures:['talk','think','explain'],
    idleGestures:[{pose:'glance',start:8,duration:1.6},{pose:'rest',start:16,duration:1.1},{pose:'hair',start:23,duration:1.8}],
    lines:[
      'Я Тарин. Если увидишь, что листья повернулись к тебе, не пугайся. Им просто любопытно.',
      'Странно… Сегодня розы распустились раньше, чем луна показалась над крышей.',
      'Подойди к фонтану и прислушайся. За шумом воды слышно, как шуршит старое дерево.',
    ],
  });
}

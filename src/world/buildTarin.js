import { buildCharacter } from './buildMagePreview.js';

export const TARIN = {x:2.85,z:-19.75,height:1.91};
// Align to the stance beneath the torso, not the asymmetric hat, staff or cape.
const frame=(name,...alignment)=>[`${import.meta.env?.BASE_URL??'./'}textures/tarin/${name}.webp`,...alignment];

const generated=(name,...alignment)=>frame(`generated/${name}`,...alignment);

export function buildTarin(scene,colliders) {
  return buildCharacter(scene,colliders,{
    ...TARIN,id:'tarin',speaker:'Тарин',prompt:'ПОГОВОРИТЬ С ТАРИН',heading:Math.PI,
    frames:{
      idle:frame('idle_front',789,28,2701),
      frontLeft:generated('idle_three_quarter_left',776,48,2669,1530,2720),
      left:frame('idle_left_side',665,31,2650,1530,2720),
      frontRight:generated('idle_oblique_right',448,16,1348,768,1376),
      right:frame('idle_right_side',908,31,2698),
      back:frame('idle_back',774,25,2707),
      talk:frame('tallk',789,28,2701),
      think:frame('tallk_think',789,29,2700),
      rest:generated('idle_rest',396,14,1351,768,1376),
      hair:generated('idle_hair',394,13,1352,768,1376),
      glance:generated('idle_glance',395,14,1366,768,1376),
      staffStudy:generated('staff_study',413,9,1020,768,1029),
      secret:generated('talk_secret',386,12,1138,768,1145),
      point:generated('talk_point',390,13,1131,768,1145),
      explain:generated('talk_explain',395,14,1366,768,1376),
    },
    gestures:['talk','think','explain','secret','point'],
    idleGestures:[{pose:'glance',start:8,duration:1.6},{pose:'rest',start:16,duration:1.1},{pose:'hair',start:23,duration:1.8},{pose:'staffStudy',start:30,duration:2.1}],
    lines:[
      'Я Тарин. Если увидишь, что листья повернулись к тебе, не пугайся. Им просто любопытно.',
      'Странно… Сегодня розы распустились раньше, чем луна показалась над крышей.',
      'Подойди к фонтану и прислушайся. За шумом воды слышно, как шуршит старое дерево.',
      'Только никому не говори: листья на моём посохе распускаются раньше здешних роз.',
      'Вон там, за фонтаном, растёт старое дерево. Ночью его листья слышно даже у входа.',
    ],
  });
}

import { buildCharacter } from './buildMagePreview.js';

export const TARIN = {x:2.85,z:-19.75,height:1.91};
// Align to the stance beneath the torso, not the asymmetric hat, staff or cape.
const frame=(name,...alignment)=>[`${import.meta.env?.BASE_URL??'./'}textures/tarin/${name}.webp`,...alignment];

// Keep the five author-supplied WebPs at their native size.
const original=(url,top)=>[url.href,789,top,2701];

export function buildTarin(scene,colliders) {
  return buildCharacter(scene,colliders,{
    ...TARIN,id:'tarin',speaker:'Тарин',prompt:'ПОГОВОРИТЬ С ТАРИН',heading:Math.PI,
    frames:{
      idle:frame('idle_front',789,28,2701),
      left:frame('idle_left_side',665,31,2650,1530,2720),
      right:frame('idle_right_side',908,31,2698),
      back:frame('idle_back',774,25,2707),
      talk:frame('tallk',789,28,2701),
      think:frame('tallk_think',789,29,2700),
      rest:original(new URL('../../Tarin/idle закрыла глаза.webp',import.meta.url),24),
      hair:original(new URL('../../Tarin/idle поправлет волосы.webp',import.meta.url),25),
      smile:original(new URL('../../Tarin/Говорит с улыбкой.webp',import.meta.url),23),
      talkHair:original(new URL('../../Tarin/говорит поправляя волосы.webp',import.meta.url),27),
      talkHip:original(new URL('../../Tarin/говорит поставив руку на бок.webp',import.meta.url),27),
    },
    gestures:['smile','think','talkHip','talkHair','talk'],
    idleGestures:[{pose:'rest',start:9,duration:1.1},{pose:'hair',start:23,duration:1.8}],
    lines:[
      'Я Тарин. Если увидишь, что листья повернулись к тебе, не пугайся. Им просто любопытно.',
      'Странно… Сегодня розы распустились раньше, чем луна показалась над крышей.',
      'Подойди к фонтану и прислушайся. За шумом воды слышно, как шуршит старое дерево.',
      'Только никому не говори: листья на моём посохе распускаются раньше здешних роз.',
      'Вон там, за фонтаном, растёт старое дерево. Ночью его листья слышно даже у входа.',
    ],
  });
}

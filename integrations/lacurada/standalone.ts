/** Isolated art rehearsal, NOT a replacement card table. The working game
 * integration lives in host/linden-approach.ts. Neither entry imports CastleMage. */
import { mountLindenHouse, type LindenWalk } from './linden-house';
const bench = document.querySelector<HTMLElement>('#bench')!;
let walk: LindenWalk | undefined;
try {
  walk = mountLindenHouse(document.body, {
    onCellar: () => {
      walk = undefined;
      bench.innerHTML =
        '<small>ЛАВКА МОРАНЫ · КОНЕЦ АВТОНОМНОЙ ПРОГУЛКИ</small><h1>За этой дверью — тётя.</h1><p>Сцена передала управление через <code>onCellar</code>. В установленной Lacurada здесь открывается её настоящий карточный стол.</p><a href="./">Пройти ещё раз</a>';
    },
  });
  void walk.ready.catch(() => {
    walk?.dispose();
    bench.textContent = 'Не удалось проявить лес. Для прогулки нужен WebGL.';
  });
} catch {
  bench.textContent = 'Не удалось открыть сцену. Для прогулки нужен WebGL.';
}
if (import.meta.hot) import.meta.hot.dispose(() => walk?.dispose());

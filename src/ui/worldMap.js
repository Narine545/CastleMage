import { MAP_WAYPOINTS } from '../world/mapWaypoints.js';
import legend from '../../docs/maps/legend.json';

const plans = import.meta.glob('../../docs/maps/*.svg', { eager: true, query: '?url', import: 'default' });

export function bindWorldMap(onTeleport) {
  const dialog = document.getElementById('world-map');
  const opener = document.getElementById('world-map-open');
  const level = document.getElementById('world-map-level');
  const plan = document.getElementById('world-map-plan');
  const list = document.getElementById('world-map-legend');
  for (const [id, {title}] of Object.entries(legend)) level.add(new Option(title,id));
  level.value = 'main';
  function render() {
    const {title, places} = legend[level.value];
    plan.src = plans[`../../docs/maps/${level.value}.svg`];
    plan.alt = `План сверху: ${title}`;
    list.replaceChildren(...places.map(({id,name,floor:[low,high]})=>{
      const row=document.createElement('li');
      const y = value => Number(value.toFixed(2)).toLocaleString('ru');
      row.textContent = `${name} · Y ${y(low)}${low===high?'':`…${y(high)}`} м`;
      if (Object.hasOwn(MAP_WAYPOINTS,id)) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn-chip map-go';
        button.textContent = 'Перейти';
        button.setAttribute('aria-label', `Перейти: ${name}`);
        button.addEventListener('click',()=>{
          if (onTeleport(MAP_WAYPOINTS[id])) dialog.close('teleport');
          else document.getElementById('world-map-status').textContent = 'Сейчас переход недоступен. Выйдите из движущегося подъёмника и повторите.';
        });
        row.append(' ',button);
      }
      return row;
    }));
  }
  level.addEventListener('change',render);
  opener.addEventListener('click',()=>{ document.getElementById('world-map-status').textContent=''; dialog.returnValue=''; render(); dialog.showModal(); });
  dialog.addEventListener('close',()=>{if(dialog.returnValue!=='teleport') opener.focus();});
  return dialog;
}

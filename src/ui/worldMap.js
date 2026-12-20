import legend from '../../docs/maps/legend.json';

const plans = import.meta.glob('../../docs/maps/*.svg', { eager: true, query: '?url', import: 'default' });

export function bindWorldMap() {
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
    list.replaceChildren(...places.map(({name,floor:[low,high]})=>{
      const row=document.createElement('li');
      const y = value => Number(value.toFixed(2)).toLocaleString('ru');
      row.textContent = `${name} · Y ${y(low)}${low===high?'':`…${y(high)}`} м`;
      return row;
    }));
  }
  level.addEventListener('change',render);
  opener.addEventListener('click',()=>{ render(); dialog.showModal(); });
  dialog.addEventListener('close',()=>opener.focus());
  return dialog;
}

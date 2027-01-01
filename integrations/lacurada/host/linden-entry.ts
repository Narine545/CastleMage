/** Optional entry wrapper for Lacurada 342a52d. main.ts and the visit/album
 * formats remain untouched. Only one canvas/director accepts input at a time. */
import type { LindenWalk } from './linden-house';
let walk: LindenWalk | undefined,
  unloaded = false,
  atTable = false;
// Keep a dark threshold in view while the independently split game loads.
const pending = document.createElement('div');
pending.setAttribute('role', 'status');
pending.style.cssText =
  'position:fixed;inset:0;z-index:119;display:grid;place-content:center;justify-items:center;background:#202a23;color:#ecdcb6;font:italic 20px Georgia,serif';
pending.textContent = 'Проявляется лес…';
document.body.append(pending);
const table = () => {
  if (unloaded || atTable) return;
  atTable = true;
  pending.textContent = 'Снизу слышно, как тасуют карты…';
  document.body.append(pending);
  void import('./main').then(
    () => pending.remove(),
    () => {
      if (unloaded) return;
      pending.textContent = 'Не удалось загрузить карточный стол.';
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.textContent = 'Открыть стол ещё раз';
      retry.onclick = () => {
        const url = new URL(location.href);
        url.searchParams.set('table', '');
        location.assign(url);
      };
      pending.append(retry);
    },
  );
};
async function enter() {
  const q = new URLSearchParams(location.search);
  let resume = false;
  try {
    resume = localStorage.getItem('lacurada.aunt-visit.v1') !== null;
  } catch {
    /* blocked storage */
  }
  const tableSuite =
    import.meta.env.DEV && import.meta.env.VITE_LINDEN_ENTRY === 'table' && !q.has('approach');
  if (
    tableSuite ||
    q.has('table') ||
    (import.meta.env.DEV && q.has('legacy')) ||
    (resume && !q.has('approach'))
  ) {
    table();
    return;
  }
  try {
    const [{ mountLindenHouse }, { readPreferences }] = await Promise.all([
      import('./linden-house'),
      import('./preferences'),
    ]);
    if (unloaded) return;
    const prefs = readPreferences();
    walk = mountLindenHouse(document.body, {
      initialPreset: prefs.quality === 'balanced' ? 'psx' : 'hd',
      reducedMotion: prefs.reducedMotion,
      onCellar: () => {
        walk = undefined;
        if (import.meta.env.DEV) Reflect.deleteProperty(window, '__lindenWalk');
        // A replay link is consumed only after the player actually reaches the table.
        if (q.has('approach')) {
          const url = new URL(location.href);
          url.searchParams.delete('approach');
          try {
            history.replaceState(history.state, '', url);
          } catch {
            /* Sandboxed history must not block the table. */
          }
        }
        table();
      },
    });
    if (import.meta.env.DEV) Object.assign(window, { __lindenWalk: walk });
    await walk.ready;
    if (!atTable) pending.remove();
  } catch (error) {
    walk?.dispose();
    console.error('[Lacurada] Не удалось открыть просеку', error);
    table();
  }
}
void enter();
if (import.meta.hot)
  import.meta.hot.dispose(() => {
    unloaded = true;
    pending.remove();
    walk?.dispose();
    Reflect.deleteProperty(window, '__lindenWalk');
  });

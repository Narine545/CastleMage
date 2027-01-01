import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { layers } from './geometry';
import { Plates } from './render';
import { woodlands } from './botany';
import { house, entranceDoor } from './house';
import { shop } from './shop';
import { castleFittings } from './fittings';
import type { Rest } from './checkpoint';
import { LindenScore } from './score';
import { YAW, spawn, eye, inHouse, walk, support, actionAt, swing, PRESETS, sill, type Preset } from './plan';
import './linden.css';
export interface LindenOptions {
  onCellar: () => void;
  initialPreset?: Preset;
  initialPose?: Rest;
  startPaused?: boolean;
  onCheckpoint?: (pose: Rest) => void;
  onMenu?: () => void;
  onPreset?: (preset: Preset) => void;
  optics?: { scale: number; air: boolean; contactAO: boolean };
  reducedMotion?: boolean;
}
export interface LindenWalk {
  ready: Promise<void>;
  dispose: () => void;
  setPreset: (id: Preset) => void;
  setOptics: (id: Preset, scale: number, air: boolean, ao: boolean) => void;
  setMix: (mix: { music: number; effects: number }) => void;
  setReduced: (value: boolean) => void;
  pause: (value: boolean) => void;
  restart: (pose: Rest) => void;
  snapshot: () => {
    x: number;
    z: number;
    yaw: number;
    pitch: number;
    floor: number;
    door: number;
    action: ReturnType<typeof actionAt>;
    preset: Preset;
    pixels: number;
  };
}
const names = { open: 'Открыть лавку', close: 'Прикрыть дверь', cellar: 'Войти к тёте', private: 'Калитка' };
const presetKey = 'lacurada.linden-print.v1';
/** Mount a temporary canvas, never a second director or a second visit save.
 * On arrival we release the input, audio & GL context BEFORE invoking onCellar. */
export function mountLindenHouse(parent: HTMLElement, options: LindenOptions): LindenWalk {
  const root = document.createElement('section');
  root.className = 'linden-walk';
  root.setAttribute('aria-label', 'Дорога к дому тёти');
  root.innerHTML = `<canvas tabindex="0" aria-label="Прогулка от первого лица: дорожка, лавка и лестница в подвал"></canvas><div class="linden-border"></div><div class="linden-caption"><small>LACURADA · I</small><strong>Липовая просека</strong></div><div class="linden-tools">${options.onMenu ? '<button type="button" data-menu>Меню</button>' : ''}<select aria-label="Графический пресет">${PRESETS.map((g) => `<option value="${g.id}">${g.label}</option>`).join('')}</select><button type="button" data-music aria-label="Музыка прогулки" aria-pressed="false">♫</button><button type="button" data-help aria-label="Управление" aria-expanded="false">?</button></div><aside class="linden-panel" hidden><small>ЛАВКА МОРАНЫ</small><h2>В гости к тёте</h2><p>Идите по просеке к дому. Обойдите прилавок слева и пройдите в заднюю комнату. Вход на лестницу справа, за перегородкой.</p><p>WASD — ходьба, Shift — быстрее. Потяните вид мышью или пальцем. Стрелки ← → поворачивают; ↑ ↓ ведут вперёд и назад.</p><p>E — дверь, V — сменить печать. На сенсорном экране пользуйтесь стрелками и кнопкой у двери.</p><button type="button">Продолжить прогулку</button></aside><div class="linden-whisper" role="status" aria-live="polite"></div><div class="linden-help-line">WASD · мышью тянуть вид · E у двери</div><div class="linden-pad">${[
    ['KeyW', '↑', 'Вперёд'],
    ['KeyA', '←', 'Влево'],
    ['KeyS', '↓', 'Назад'],
    ['KeyD', '→', 'Вправо'],
  ]
    .map(([v, g, a]) => `<button data-key="${v}" aria-label="${a}">${g}</button>`)
    .join(
      '',
    )}</div><button type="button" class="linden-use" hidden></button><div class="linden-status" role="status">Проявляется лес…</div>`;
  parent.append(root);
  const canvas = root.querySelector('canvas')!,
    cut = new AbortController(),
    sig = { signal: cut.signal },
    score = new LindenScore();
  let engine: Engine | undefined,
    scene: Scene | undefined,
    disposed = false,
    running = false,
    paused = options.startPaused ?? false,
    loaded = false,
    arrived = false,
    observer: ResizeObserver | undefined;
  function dispose() {
    if (disposed) return;
    disposed = true;
    cut.abort();
    observer?.disconnect();
    score.stop();
    engine?.stopRenderLoop();
    scene?.dispose();
    engine?.dispose();
    root.remove();
  }
  try {
    const gl = (engine = new Engine(canvas, false, {
      stencil: false,
      alpha: false,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
      loseContextOnDispose: true,
    }));
    const world = (scene = new Scene(gl));
    world.clearColor = new Color4(0.54, 0.63, 0.57, 1);
    world.skipPointerMovePicking = true;
    const initial = options.initialPose ?? { ...spawn, open: false, angle: 0 };
    const p = { x: initial.x, z: initial.z, pitch: initial.pitch, yaw: initial.yaw },
      door = { open: initial.open, angle: initial.angle },
      cam = new FreeCamera('linden/walker', new Vector3(p.x, eye, p.z), world);
    cam.inputs.clear();
    cam.fov = 0.99;
    cam.minZ = 0.047;
    cam.maxZ = 260;
    const plates = new Plates(world);
    world.activeCamera = cam;
    const houseNode = new TransformNode('linden/house-survey', world);
    houseNode.rotation.y = YAW;
    const hinge = new TransformNode('linden/left-jamb', world);
    hinge.parent = houseNode;
    hinge.position.set(sill.x, 0, sill.z);
    const emit = (group: ReturnType<typeof layers>, name: string, root?: TransformNode, casts = true) => {
      for (const [key, b] of group.map) {
        if (!b.idx.length) continue;
        const m = b.flush(name + '/' + key, world, plates.get((root === hinge ? 'door/' : '') + key), root);
        if (root === hinge) m.position.z = -sill.inset; // pivot through the indoor knuckles, not the middle of the board
        if (casts) plates.cast(m, key);
      }
      group.map.clear();
    };

    const belts = new Map<number, ReturnType<typeof layers>>();
    woodlands((z) => {
      const id = Math.floor(z / 19);
      let g = belts.get(id);
      if (!g) belts.set(id, (g = layers()));
      return g.ink;
    });
    for (const [i, g] of belts) emit(g, 'linden/wood-' + i);
    const transported = layers();
    const fittings = castleFittings(transported.ink, cut.signal).then(() => {
      if (!disposed) emit(transported, 'linden/castle', houseNode, false);
    });
    const exterior = layers(),
      interior = layers(),
      leaf = layers();
    house(exterior.ink);
    shop(interior.ink);
    entranceDoor(leaf.ink);
    emit(exterior, 'linden/fabric', houseNode);
    emit(interior, 'linden/shop', houseNode, false);
    emit(leaf, 'linden/door', hinge, false);
    // Render the expensive procedural sky only in pixels left by opaque ink.
    const sky = layers();
    sky.ink('sky:plain').box(0, 0, 0, 240, 240, 240);
    emit(sky, 'linden/horizon', undefined, false);
    world.setRenderingOrder(
      0,
      (a, b) =>
        Number(a.getMesh().name.startsWith('linden/horizon')) -
          Number(b.getMesh().name.startsWith('linden/horizon')) || a._distanceToCamera - b._distanceToCamera,
    );
    const pick = root.querySelector('select')!,
      help = root.querySelector<HTMLButtonElement>('[data-help]')!,
      music = root.querySelector<HTMLButtonElement>('[data-music]')!,
      panel = root.querySelector<HTMLElement>('aside')!,
      use = root.querySelector<HTMLButtonElement>('.linden-use')!,
      label = root.querySelector('strong')!,
      status = root.querySelector<HTMLElement>('.linden-status')!;
    let active: Preset = options.initialPreset ?? 'hd',
      movingMusic = false,
      scale = options.optics?.scale ?? 1,
      air = options.optics?.air ?? true,
      ao = options.optics?.contactAO ?? true;
    try {
      const saved = localStorage.getItem(presetKey);
      if (!options.initialPreset && PRESETS.some((g) => g.id === saved)) active = saved as Preset;
    } catch {
      /* Private mode: stay session-local. */
    }
    const resize = () => {
      if (disposed) return;
      const h = canvas.clientHeight || 1,
        preset = PRESETS.find((v) => v.id === active)!;
      const target = preset.height || Math.min(1080, h * scale * Math.min(devicePixelRatio || 1, 1.65));
      gl.setHardwareScalingLevel(h / Math.min(target, preset.height ? h : Infinity));
      gl.resize();
    };
    function apply(id: Preset, save = true) {
      const v = PRESETS.find((g) => g.id === id);
      if (!v || disposed) return;
      active = id;
      root.toggleAttribute('data-retro', !!v.height);
      pick.value = id;
      plates.levels(v.levels);
      resize();
      if (save && options.onPreset) {
        options.onPreset(id);
        return;
      }
      if (save)
        try {
          localStorage.setItem(presetKey, id);
        } catch {}
    }
    apply(active, false);
    observer = new ResizeObserver(resize);
    observer.observe(canvas);
    const held = new Set<string>(),
      pads = new Map<number, string>();
    let drag: { id: number; x: number; y: number } | null = null;
    const clear = () => {
      held.clear();
      pads.clear();
      drag = null;
    };
    let reduced = options.reducedMotion ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
    let tick = 0,
      shownY = (support(p.x, p.z, door.angle) ?? 0) + eye,
      lastAction: string = '',
      oldZone = -1;
    function drawPose(dt: number) {
      if (panel.hidden && running) {
        const key = (...k: string[]) => Number(k.some((s) => held.has(s) || [...pads.values()].includes(s)));
        p.yaw += (key('ArrowRight') - key('ArrowLeft')) * dt * 1.72;
        const a = key('KeyW', 'ArrowUp') - key('KeyS', 'ArrowDown'),
          b = key('KeyD') - key('KeyA'),
          stride = ((key('ShiftLeft', 'ShiftRight') ? 4.38 : 2.68) * dt) / Math.max(1, Math.hypot(a, b)),
          c = Math.cos(p.yaw),
          s = Math.sin(p.yaw);
        walk(p, (a * s + b * c) * stride, (a * c - b * s) * stride, door.angle);
      }
      swing(p, door, dt);
      hinge.rotation.y = -door.angle;
      const ground = support(p.x, p.z, door.angle) ?? 0;
      shownY += (ground + eye - shownY) * (reduced ? 1 : 1 - Math.exp(-dt * 14));
      cam.position.set(p.x, shownY, p.z);
      cam.rotation.set(p.pitch, p.yaw, 0);
      const q = inHouse(p.x, p.z),
        zone = q.z < 0.27 || p.z < -4 ? 0 : ground < 0.62 ? 2 : 1;
      if (zone !== oldZone) {
        label.textContent = ['Липовая просека', 'Лавка Мораны', 'Под лавкой'][zone];
        oldZone = zone;
        score.room = zone;
      }
      const act = actionAt(p, door);
      if ((act ?? '') !== lastAction) {
        use.hidden = !act;
        use.textContent = act ? `E · ${names[act]}` : '';
        lastAction = act ?? '';
      }
      plates.frame(reduced ? 0 : tick, cam.position, door.angle);
    }
    let saved = '',
      saveIn = 0;
    const checkpoint = () => {
      if (disposed || arrived || !options.onCheckpoint) return;
      const pose = { ...p, ...door },
        k = JSON.stringify(pose);
      if (saved !== k) {
        saved = k;
        options.onCheckpoint(pose);
      }
    };
    const render = () => {
      if (disposed || paused) return;
      const dt = Math.min(0.16, gl.getDeltaTime() / 1000);
      if (!document.hidden) tick += dt;
      if (hush && tick >= hush) {
        whisper.textContent = '';
        hush = 0;
      }
      drawPose(dt);
      world.render();
      saveIn += dt;
      if (saveIn > 0.65) {
        saveIn = 0;
        checkpoint();
      }
    };
    const whisper = root.querySelector<HTMLElement>('.linden-whisper')!;
    let hush = 0;
    function interact() {
      if (!running || arrived || !panel.hidden) return;
      const a = actionAt(p, door);
      if (a === 'cellar') {
        checkpoint();
        arrived = true;
        dispose();
        options.onCellar();
      } else if (a === 'private') {
        score.touch(false);
        whisper.textContent = 'Личные покои закрыты. Морана ждёт внизу.';
        hush = tick + 4;
      } else if (a) {
        door.open = a === 'open';
        score.touch(true);
        checkpoint();
        canvas.focus();
      }
    }
    function showHelp(on: boolean) {
      clear();
      panel.hidden = !on;
      help.setAttribute('aria-expanded', String(on));
      if (on) panel.querySelector('button')!.focus();
      else canvas.focus();
    }
    help.addEventListener('click', () => showHelp(panel.hidden), sig);
    panel.querySelector('button')!.addEventListener('click', () => showHelp(false), sig);
    use.addEventListener('click', interact, sig);
    pick.addEventListener(
      'change',
      () => {
        apply(pick.value as Preset);
        canvas.focus();
      },
      sig,
    );
    music.addEventListener(
      'click',
      async () => {
        if (movingMusic) return;
        movingMusic = true;
        try {
          if (music.getAttribute('aria-pressed') === 'true') {
            score.stop();
            music.setAttribute('aria-pressed', 'false');
          } else {
            await score.start();
            if (!disposed) music.setAttribute('aria-pressed', 'true');
          }
        } catch {
          music.title = 'Звук недоступен в этом браузере';
        } finally {
          ((movingMusic = false),
            (scale = options.optics?.scale ?? 1),
            (air = options.optics?.air ?? true),
            (ao = options.optics?.contactAO ?? true));
          canvas.focus();
        }
      },
      sig,
    );
    const controls = new Set([
      'KeyW',
      'KeyA',
      'KeyS',
      'KeyD',
      'KeyE',
      'KeyM',
      'KeyV',
      'ArrowLeft',
      'ArrowRight',
      'ArrowUp',
      'ArrowDown',
      'ShiftLeft',
      'ShiftRight',
    ]);
    root.addEventListener(
      'keydown',
      (e) => {
        if (e.code === 'Escape') {
          if (!panel.hidden) {
            e.preventDefault();
            showHelp(false);
          } else if (running && options.onMenu) {
            e.preventDefault();
            options.onMenu();
          }
          return;
        }
        if (!running || !panel.hidden || !controls.has(e.code) || e.target === pick) return;
        e.preventDefault();
        held.add(e.code);
        if (!e.repeat) {
          if (e.code === 'KeyE') interact();
          if (e.code === 'KeyM') music.click();
          if (e.code === 'KeyV') apply(PRESETS[(PRESETS.findIndex((g) => g.id === active) + 1) % 3].id);
        }
      },
      sig,
    );
    window.addEventListener(
      'keyup',
      (e) => {
        held.delete(e.code);
        if (running) checkpoint();
      },
      sig,
    );
    window.addEventListener('pagehide', checkpoint, sig);
    window.addEventListener(
      'blur',
      () => {
        clear();
        checkpoint();
      },
      sig,
    );
    root.querySelector('[data-menu]')?.addEventListener(
      'click',
      () => {
        if (running) options.onMenu?.();
      },
      sig,
    );
    root.addEventListener(
      'focusout',
      (e) => {
        if (!root.contains(e.relatedTarget as Node | null)) clear();
      },
      sig,
    );
    canvas.addEventListener(
      'pointerdown',
      (e) => {
        if (drag || e.button !== 0) return;
        canvas.focus();
        canvas.setPointerCapture(e.pointerId);
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      },
      sig,
    );
    canvas.addEventListener(
      'pointermove',
      (e) => {
        if (!drag || drag.id !== e.pointerId || !running || !panel.hidden) return;
        const s = e.pointerType === 'touch' ? 0.0051 : 0.0037;
        p.yaw += (e.clientX - drag.x) * s;
        p.pitch = Math.max(-1.25, Math.min(1.23, p.pitch + (e.clientY - drag.y) * s));
        drag.x = e.clientX;
        drag.y = e.clientY;
      },
      sig,
    );
    canvas.addEventListener(
      'lostpointercapture',
      () => {
        drag = null;
      },
      sig,
    );
    for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-key]')) {
      btn.addEventListener(
        'pointerdown',
        (e) => {
          e.preventDefault();
          btn.setPointerCapture(e.pointerId);
          pads.set(e.pointerId, btn.dataset.key!);
        },
        sig,
      );
      btn.addEventListener('lostpointercapture', (e) => pads.delete(e.pointerId), sig);
    }
    document.addEventListener(
      'visibilitychange',
      () => {
        clear();
        if (document.hidden) {
          checkpoint();
          gl.stopRenderLoop(render);
          score.stop();
          music.setAttribute('aria-pressed', 'false');
        } else if (running) gl.runRenderLoop(render);
      },
      sig,
    );
    gl.onContextLostObservable.add(() => {
      clear();
      status.textContent = 'Восстанавливаем свет…';
    });
    gl.onContextRestoredObservable.add(() => {
      if (!disposed) {
        plates.refreshShadow();
        status.textContent = '';
      }
    });
    drawPose(0);
    function pause(value: boolean) {
      if (disposed) return;
      whisper.textContent = '';
      hush = 0;
      paused = value;
      running = loaded && !paused;
      root.inert = paused;
      clear();
      if (value) {
        checkpoint();
        gl.stopRenderLoop(render);
        score.stop();
        music.setAttribute('aria-pressed', 'false');
      } else if (running && !document.hidden) {
        gl.runRenderLoop(render);
        canvas.focus({ preventScroll: true });
      }
    }
    root.inert = paused;
    const ready = fittings
      .then(async () => {
        if (disposed) return;
        plates.optics(air, ao);
        apply(active, false);
        drawPose(0);
        world.render();
        await world.whenReadyAsync();
        if (disposed) return;
        plates.refreshShadow();
        world.render();
        loaded = true;
        status.textContent = '';
        pause(paused);
      })
      .catch((e) => {
        if (!disposed) {
          dispose();
          throw e;
        }
      });
    return {
      dispose,
      ready,
      pause,
      setReduced: (v) => {
        reduced = v;
      },
      setMix: (mix) => score.setMix(mix),
      setPreset: apply,
      setOptics: (id, sz, a, o) => {
        if (disposed) return;
        scale = sz;
        air = a;
        ao = o;
        plates.optics(a, o);
        apply(id, false);
      },
      restart: (pose) => {
        clear();
        Object.assign(p, { x: pose.x, z: pose.z, yaw: pose.yaw, pitch: pose.pitch });
        Object.assign(door, { angle: pose.angle, open: pose.open });
        shownY = (support(p.x, p.z, door.angle) ?? 0) + eye;
        tick = 0;
        arrived = false;
        saved = '';
        drawPose(0);
        checkpoint();
      },
      snapshot: () => ({
        ...p,
        floor: support(p.x, p.z, door.angle) ?? 0,
        door: door.angle,
        action: actionAt(p, door),
        preset: active,
        pixels: gl.getRenderHeight(),
      }),
    };
  } catch (e) {
    dispose();
    throw e;
  }
}

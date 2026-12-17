import { Color4, Engine, FreeCamera, Scene, Vector3 } from '@babylonjs/core';
import { ARCH, RETRO_PRESETS } from './config.js';
import { DungeonSynthAudio } from './audio/dungeonSynth.js';
import { WalkController } from './gameplay/controller.js';
import { RetroPipeline } from './rendering/retroPost.js';
import { buildCastleScene, getZoneName } from './world/buildScene.js';

const $ = (id) => document.getElementById(id);

function boot() {
  const canvas = $('view');
  const engine = new Engine(canvas, false, {
    preserveDrawingBuffer: false,
    stencil: false,
    antialias: false, // crisp PS1 rasterization
    powerPreference: 'high-performance',
  });
  // Cap hardware scaling for smooth performance on HiDPI screens
  engine.setHardwareScalingLevel(Math.max(1, (window.devicePixelRatio || 1) / 1.0));

  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.02, 0.032, 0.075, 1.0);

  const camera = new FreeCamera('visitor', new Vector3(...ARCH.SPAWN_POS), scene);
  camera.fov = 1.06; // ~61 deg vertical — heroic Gothic verticality without fish-eye
  camera.minZ = 0.12;
  camera.maxZ = 520;
  scene.activeCamera = camera;

  // Build world
  const world = buildCastleScene(scene);

  // Retro PSX post-processing pipeline (default: PSX 360p)
  let presetIndex = 0;
  const retro = new RetroPipeline(camera, engine, world.matLib);
  retro.applyPreset(RETRO_PRESETS[presetIndex]);

  // Audio & smooth walking controller
  const audio = new DungeonSynthAudio();
  const controller = new WalkController(camera, canvas, world.colliders, (fast) => {
    const surf = controller.posX > 33.4 ? 'marble' : (controller.posX > 15.2 ? 'bridge' : (controller.posZ < -15.0 ? 'damp' : 'stone'));
    audio.playFootstep(fast, surf);
  });

  // UI elements
  const intro = $('intro');
  const enterBtn = $('enter-btn');
  const presetBtn = $('preset-btn');
  const audioBtn = $('audio-btn');
  const proximity = $('proximity');
  const zoneLabel = $('zone-label');
  const discoverCount = $('discover-count');
  const toast = $('toast');
  const loreModal = $('lore-modal');
  const loreKicker = $('lore-kicker');
  const loreTitle = $('lore-title');
  const loreBody = $('lore-body');
  const loreMeta = $('lore-meta');
  const loreClose = $('lore-close');
  const loading = $('loading');
  const touchControls = $('touch-controls');

  let playing = false;
  let activeLore = null;
  let nearestItem = null;
  let pulseBoost = 0;
  let toastTimer = null;

  function showToast(msg) {
    toast.textContent = msg;
    toast.hidden = false;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => { toast.hidden = true; }, 350);
    }, 2400);
  }

  function updatePreset() {
    const p = RETRO_PRESETS[presetIndex];
    retro.applyPreset(p);
    presetBtn.textContent = `◈  ${p.label}`;
    showToast(`ГРАФИКА: ${p.label}`);
  }

  async function toggleAudio() {
    try {
      const on = await audio.toggle();
      audioBtn.setAttribute('aria-pressed', String(on));
      audioBtn.textContent = on ? '♪  ЗВУК ВКЛ' : '♪  ЗВУК ВЫКЛ';
    } catch {
      showToast('АУДИО НЕДОСТУПНО');
    }
  }

  function openLore(item) {
    if (!item) return;
    activeLore = item;
    document.exitPointerLock?.();
    controller.setEnabled(false);
    loreKicker.textContent = item.kicker;
    loreTitle.textContent = item.title;
    loreBody.innerHTML = item.body.map((p) => `<p>${p}</p>`).join('');
    loreMeta.textContent = item.meta;
    loreModal.hidden = false;
    loreClose.focus();
    pulseBoost = 1.0;
    audio.playChime();

    if (!item.discovered) {
      item.discovered = true;
      const found = world.interactables.filter((i) => i.discovered).length;
      discoverCount.textContent = `${found} / ${world.interactables.length}`;
      if (found === world.interactables.length) {
        showToast('ВСЕ ВОСЕМЬ ЗАПИСЕЙ АРХИВА ОТКРЫТЫ ✦');
      }
    }
  }

  function closeLore() {
    if (!activeLore) return;
    activeLore = null;
    loreModal.hidden = true;
    if (playing) {
      controller.setEnabled(true);
      canvas.focus();
      controller.requestLock();
    }
  }

  enterBtn.addEventListener('click', () => {
    playing = true;
    intro.classList.add('fade-out');
    setTimeout(() => { intro.hidden = true; }, 420);
    document.body.classList.add('playing');
    controller.setAttractMode(false);
    controller.setEnabled(true);
    canvas.focus();
    controller.requestLock();
    if (matchMedia('(pointer: coarse)').matches) {
      touchControls.hidden = false;
    }
  });

  presetBtn.addEventListener('click', () => {
    presetIndex = (presetIndex + 1) % RETRO_PRESETS.length;
    updatePreset();
    if (playing && !activeLore) canvas.focus();
  });

  audioBtn.addEventListener('click', () => {
    toggleAudio();
    if (playing && !activeLore) canvas.focus();
  });

  loreClose.addEventListener('click', closeLore);

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyE' && playing && !activeLore && nearestItem) {
      openLore(nearestItem);
    } else if (e.code === 'Escape' && activeLore) {
      closeLore();
    } else if (e.code === 'KeyV' && !activeLore) {
      presetIndex = (presetIndex + 1) % RETRO_PRESETS.length;
      updatePreset();
    } else if (e.code === 'KeyM' && !activeLore) {
      toggleAudio();
    } else if ((e.code === 'Enter' || e.code === 'Space') && !playing && !intro.hidden) {
      enterBtn.click();
    }
  });

  // Mobile touch walk buttons
  const bindTouch = (btn, dir) => {
    btn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      btn.setPointerCapture(e.pointerId);
      controller.touchMove = dir;
    });
    const stop = () => { controller.touchMove = 0; };
    btn.addEventListener('pointerup', stop);
    btn.addEventListener('pointercancel', stop);
  };
  bindTouch($('touch-fwd'), 1);
  bindTouch($('touch-back'), -1);
  canvas.addEventListener('dblclick', () => {
    if (playing && !activeLore && nearestItem) openLore(nearestItem);
  });

  // Fade out loading veil once textures & first frame are ready
  scene.executeWhenReady(() => {
    loading.classList.add('done');
    setTimeout(() => { loading.hidden = true; }, 500);
  });
  // Fallback reveal in case a texture is slow
  setTimeout(() => {
    if (!loading.hidden) {
      loading.classList.add('done');
      setTimeout(() => { loading.hidden = true; }, 500);
    }
  }, 3500);

  let lastTime = performance.now();
  let lastZone = '';

  engine.runRenderLoop(() => {
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    const t = now * 0.001;

    pulseBoost = Math.max(0, pulseBoost - dt * 0.45);
    controller.update(t, dt);
    world.update(t, dt, camera.position, pulseBoost);
    retro.update(t);

    if (playing && !activeLore) {
      const px = controller.posX, pz = controller.posZ;
      audio.setEnvironment(px, pz);
      const zone = getZoneName(px, pz);
      if (zone !== lastZone) {
        lastZone = zone;
        zoneLabel.textContent = zone;
      }

      // Find nearest inspectable landmark within radius
      let best = null;
      let bestD = Infinity;
      const fwd = controller.getForward();
      for (const item of world.interactables) {
        const dx = item.x - px, dz = item.z - pz;
        const d = Math.hypot(dx, dz);
        if (d < item.radius) {
          const dot = (dx * fwd.x + dz * fwd.z) / (d || 1);
          if (dot > 0.15 && d < bestD) {
            best = item;
            bestD = d;
          }
        }
      }
      nearestItem = best;
      if (best) {
        const mark = best.discovered ? ' ✦' : '';
        proximity.innerHTML = `<span class="prox-key">E</span> ${best.prompt}${mark}`;
        proximity.classList.add('visible');
        document.body.classList.add('has-target');
      } else {
        proximity.classList.remove('visible');
        document.body.classList.remove('has-target');
      }
    } else {
      proximity.classList.remove('visible');
      document.body.classList.remove('has-target');
    }

    scene.render();
  });

  window.addEventListener('resize', () => {
    engine.resize();
    retro.onResize();
  });

  // Expose minimal debug stats on window for inspection
  window.__CASTLE_STATS__ = world.stats;
}

boot();

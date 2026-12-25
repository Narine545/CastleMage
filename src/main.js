import { LOGGIA_VIEW } from './world/castle/loggiaPlan.js';
import { bindDialogue } from './ui/dialogue.js';
import { createDevCamera } from './gameplay/devCamera.js';
import { bindWorldMap } from './ui/worldMap.js';
import { Color4 } from '@babylonjs/core/Maths/math.color.js';
import { Engine } from '@babylonjs/core/Engines/engine.js';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js';
import { Scene } from '@babylonjs/core/scene.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { ARCH, RETRO_PRESETS } from './config.js';
import { DungeonSynthAudio } from './audio/dungeonSynth.js';
import { WalkController } from './gameplay/controller.js';
import { findNearestTarget } from './gameplay/proximity.js';
import { FULL_HD_SIZE, GRAPHICS_PREFS_KEY, RENDER_SCALES, parseGraphicsPreferences } from './rendering/graphicsPreferences.js';
import { RetroPipeline } from './rendering/retroPost.js';
import { buildPlayerTorch } from './world/buildPlayerTorch.js';
import { buildKeeperEncounter } from './world/buildKeeperEncounter.js';
import { buildCastleScene, getZoneName } from './world/buildScene.js';
import { isPointInCloister, isPointInCloisterGarth } from './world/cloisterState.js';
import { isPointInNecropolis, isPointInNecropolisCourt } from './world/necropolisState.js';
import { HOLLOW, isPointInHollowShore, getShoreSurface } from './world/hollowShoreState.js';
import { isPointInForest, getForestSurface } from './world/forestState.js';
import { isPointInDusk, getDuskSurface } from './world/duskState.js';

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
  const torch=buildPlayerTorch(scene,camera,world.matLib.mats);
  const torchBtn=$('torch-btn');
  let torchOn=false;
  function toggleTorch() {
    torchOn=!torchOn;
    torch.setEnabled(torchOn);
    torchBtn.setAttribute('aria-pressed',String(torchOn));
  }
  torchBtn.addEventListener('click',()=>{if(playing&&!activeLore)toggleTorch();});
  const params = new URLSearchParams(window.location.search);
  // Park the prototype; the normal game remains a peaceful architectural walk.
  const encounter = params.has('debug') && params.get('keeper') === '1'
    ? buildKeeperEncounter(scene,camera,world,$('spell-hud')) : null;
  const actions = encounter ? [...world.actions,encounter.action] : world.actions;

  // Retro PSX post-processing pipeline (default: PSX 360p)
  let presetIndex = 0;
  const retro = new RetroPipeline(camera, engine, world.matLib);
  retro.applyPreset(RETRO_PRESETS[presetIndex]);
  retro.attachAir(world.forest.air, world.dusk.air, world.castleAir);

  // Audio & smooth walking controller
  const audio = new DungeonSynthAudio();
  const controller = new WalkController(camera, canvas, world.colliders, (fast) => {
    const px = controller.posX, pz = controller.posZ;
    let surf = 'stone';
    if (isPointInHollowShore(px, pz)) surf = getShoreSurface(px, pz);
    else if (isPointInForest(px, pz)) surf = getForestSurface(px, pz);
    else if (isPointInDusk(px, pz)) surf = getDuskSurface(px, pz);
    else if (isPointInNecropolis(px, pz)) surf = isPointInNecropolisCourt(px, pz) ? 'crypt' : 'stone';
    else if (isPointInCloister(px, pz)) surf = isPointInCloisterGarth(px, pz) ? 'damp' : 'flagstone';
    else if (px < -37.0 && px > -56.0 && pz > -3.2) surf = 'crypt';
    else if (px < -24.0) surf = 'flagstone';
    else if (px > 33.4) surf = 'marble';
    else if (px > 15.2) surf = 'bridge';
    else if (pz < -15.0) surf = 'damp';
    audio.playFootstep(fast, surf);
  });

  // UI elements
  const intro = $('intro');
  const enterBtn = $('enter-btn');
  const presetBtn = $('preset-btn');
  const audioBtn = $('audio-btn');
  const audioMixBtn = $('audio-mix-btn');
  const audioPanel = $('audio-panel');
  const graphicsBtn = $('graphics-btn');
  const graphicsPanel = $('graphics-panel');
  const resolutionSelect = $('opt-resolution');
  const frameFitSelect = $('opt-frame-fit');
  const resolutionInfo = $('resolution-info');
  const scaleSelect = $('opt-render-scale');
  const fullscreenBtn = $('fullscreen-btn');
  const fpsCounter = $('fps-counter');
  const graphicsFields = { contactAO: $('opt-contact-ao'), cloudShadows: $('opt-cloud-shadows'), fps: $('opt-fps'), floorReflection: $('opt-floor-reflection'), smoothSprites: $('opt-smooth-sprites'), forestAir: $('opt-forest-air') };
  let savedGraphics;
  try { savedGraphics=localStorage.getItem(GRAPHICS_PREFS_KEY); } catch { /* storage unavailable */ }
  const graphicsOptions=parseGraphicsPreferences(savedGraphics);
  let nextFpsUpdate=0;
  function saveGraphicsOptions() {
    try { localStorage.setItem(GRAPHICS_PREFS_KEY,JSON.stringify(graphicsOptions)); } catch { /* storage unavailable */ }
  }
  function updateResolutionInfo() {
    const {x,y}=retro.virtualRes;
    scaleSelect.disabled=RETRO_PRESETS[presetIndex].height>0;
    resolutionInfo.textContent=`Вывод: ${canvas.width} × ${canvas.height} · сцена: ${x} × ${y}`;
  }
  function syncFrameFit() {
    const fixed=graphicsOptions.resolution==='1080p';
    canvas.classList.toggle('fixed-render-aspect',fixed);
    canvas.classList.toggle('show-full-frame',fixed && graphicsOptions.frameFit==='fit');
    frameFitSelect.disabled=!fixed;
  }
  function syncDisplaySize() {
    const fixed=graphicsOptions.resolution==='1080p';
    syncFrameFit();
    const {width,height}=canvas;
    if(fixed) engine.setSize(...FULL_HD_SIZE);
    else engine.resize();
    if(width!==canvas.width || height!==canvas.height) retro.onResize();
    updateResolutionInfo();
  }
  resolutionSelect.value=graphicsOptions.resolution;
  resolutionSelect.addEventListener('change',()=>{
    graphicsOptions.resolution=resolutionSelect.value==='1080p'?'1080p':'auto';
    syncDisplaySize();
    saveGraphicsOptions();
  });
  frameFitSelect.value=graphicsOptions.frameFit;
  frameFitSelect.addEventListener('change',()=>{
    graphicsOptions.frameFit=frameFitSelect.value==='fit'?'fit':'fill';
    syncFrameFit();
    saveGraphicsOptions();
  });
  scaleSelect.value=graphicsOptions.renderScale;
  retro.setRenderScale(RENDER_SCALES[graphicsOptions.renderScale]);
  scaleSelect.addEventListener('change',()=>{
    graphicsOptions.renderScale=Object.hasOwn(RENDER_SCALES,scaleSelect.value)?scaleSelect.value:'100';
    retro.setRenderScale(RENDER_SCALES[graphicsOptions.renderScale]);
    updateResolutionInfo();
    saveGraphicsOptions();
  });
  fullscreenBtn.addEventListener('click',async()=>{
    try {
      if(document.fullscreenElement) await document.exitFullscreen();
      else {
        if(!document.documentElement.requestFullscreen) throw Error('Fullscreen unavailable');
        await document.documentElement.requestFullscreen();
      }
    } catch { showToast('ПОЛНЫЙ ЭКРАН НЕДОСТУПЕН · ОТКРОЙТЕ ИГРУ В ОТДЕЛЬНОЙ ВКЛАДКЕ'); }
  });
  document.addEventListener('fullscreenchange',()=>{
    const active=!!document.fullscreenElement;
    fullscreenBtn.setAttribute('aria-pressed',String(active));
    fullscreenBtn.textContent=active?'ВЫЙТИ ИЗ ПОЛНОГО ЭКРАНА':'НА ВЕСЬ ЭКРАН';
    requestAnimationFrame(syncDisplaySize);
  });
  function applyGraphicsOptions() {
    world.matLib.setGraphicsOptions(graphicsOptions);
    world.castleAir.enabled=world.forest.air.enabled=world.dusk.air.enabled=graphicsOptions.forestAir;
    fpsCounter.hidden=!graphicsOptions.fps;
    nextFpsUpdate=0;
  }
  for(const [key,input] of Object.entries(graphicsFields)) {
    input.checked=graphicsOptions[key];
    input.addEventListener('change',()=>{
      graphicsOptions[key]=input.checked;
      applyGraphicsOptions();
      saveGraphicsOptions();
    });
  }
  applyGraphicsOptions();
  syncDisplaySize();
  const musicVolInput = $('music-vol');
  const musicValLabel = $('music-val');
  const sfxVolInput = $('sfx-vol');
  const sfxValLabel = $('sfx-val');
  const proximity = $('proximity');
  const zoneLabel = $('zone-label');
  const discoverCount = $('discover-count');
  discoverCount.textContent = `0 / ${world.interactables.length}`;
  const toast = $('toast');
  const dialogue = bindDialogue($('dialogue'));
  const loreModal = $('lore-modal');
  const loreKicker = $('lore-kicker');
  const loreTitle = $('lore-title');
  const loreBody = $('lore-body');
  const loreMeta = $('lore-meta');
  const loreClose = $('lore-close');
  const touchControls = $('touch-controls');

  // Persistent HUD prompt nodes: rebuilt DOM every frame caused needless style
  // recalculation while aiming at a target (Pass 19 hot-path cleanup).
  const proxKey = document.createElement('span');
  proxKey.className = 'prox-key';
  proxKey.textContent = 'E';
  const proxLabel = document.createTextNode('');
  proximity.replaceChildren(proxKey, proxLabel);

  let playing = false;
  let activeLore = null;
  let nearestTarget = null;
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

  function activateNearest() {
    if (!nearestTarget) return;
    const { kind, item } = nearestTarget;
    if (kind === 'action') {
      item.activate?.({
        player: { x: controller.posX, y: camera.position.y, z: controller.posZ, radius: ARCH.PLAYER_R },
        controller,
        audio,
        toast: showToast,
        dialogue: data=>dialogue.start(data),
        torchLit: torchOn,
        douseTorch: ()=>{if(torchOn)toggleTorch();},
      });
      // Do not activate the same stale target twice before the next proximity update.
      nearestTarget = null;
    } else {
      openLore(item);
    }
  }

  function updatePreset() {
    const p = RETRO_PRESETS[presetIndex];
    retro.applyPreset(p);
    updateResolutionInfo();
    presetBtn.textContent = `◈  ${p.label}`;
    showToast(`ГРАФИКА: ${p.label}`);
  }

  function syncAudioUI() {
    const st = audio.getState();
    const mPct = Math.round(st.musicVol * 100);
    const sPct = Math.round(st.sfxVol * 100);
    musicVolInput.value = String(mPct);
    musicValLabel.textContent = `${mPct}%`;
    sfxVolInput.value = String(sPct);
    sfxValLabel.textContent = `${sPct}%`;
    audioBtn.setAttribute('aria-pressed', String(st.enabled));
    audioBtn.textContent = st.enabled ? (mPct === 0 && sPct > 0 ? '◈  ТОЛЬКО ЗВУКИ' : '♪  ЗВУК ВКЛ') : '♪  ЗВУК ВЫКЛ';
  }

  // Restore saved split volume preferences
  try {
    const sm = localStorage.getItem('cm_music_vol');
    const ss = localStorage.getItem('cm_sfx_vol');
    if (sm !== null) audio.setMusicVolume(Number(sm) / 100, false);
    if (ss !== null) audio.setSfxVolume(Number(ss) / 100, false);
  } catch { /* ignore storage errors */ }
  syncAudioUI();

  let autoAudio = true;
  try { autoAudio = localStorage.getItem('cm_audio_enabled') !== 'false'; } catch { /* storage unavailable */ }
  async function toggleAudio(remember = true) {
    try {
      const enabled = await audio.toggle();
      if (remember) {
        autoAudio = enabled;
        try { localStorage.setItem('cm_audio_enabled',String(enabled)); } catch { /* storage unavailable */ }
      }
      syncAudioUI();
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
        showToast(`ВСЕ ${world.interactables.length} ЗАПИСЕЙ АРХИВА ОТКРЫТЫ ✦`);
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

  $('crypt-btn').addEventListener('click', () => {
    const {x,z}=HOLLOW.NECRO_RETURN;
    if(controller.teleport(x,z,Math.PI))enterBtn.click();
  });
  $('overlook-btn').addEventListener('click', () => {
    if (controller.teleport(...LOGGIA_VIEW)) enterBtn.click();
  });
  enterBtn.addEventListener('click', () => {
    playing = true;
    if (autoAudio && !audio.getState().enabled) void toggleAudio(false);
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
    if (playing && !activeLore && audioPanel.hidden) canvas.focus();
  });

  const devCameraBtn = $('dev-camera-btn');
  const devCamera = createDevCamera(camera,canvas,()=>controller.requestLock(),$('dev-camera-status'));
  const devCameraTools=$('dev-camera-tools');
  const poseDialog=$('dev-pose-dialog');
  const poseReport=$('dev-pose-report');
  const poseFeedback=$('dev-pose-feedback');
  const poseButton=$('dev-pose-open');
  function setDevCameraEnabled(enabled) {
    devCamera.setEnabled(enabled);
    devCameraTools.hidden=!enabled;
    devCameraBtn.setAttribute('aria-pressed',String(enabled));
  }
  function openPoseReport() {
    if(!devCamera.active || poseDialog.open) return;
    const format=values=>values.map(n=>n.toFixed(2)).join(', ');
    const position=format(camera.position.asArray());
    const {x,y,z}=camera.position;
    const {x:pitch,y:yaw}=camera.rotation;
    const forward=10*Math.cos(pitch);
    const target=format([x+forward*Math.sin(yaw),y-10*Math.sin(pitch),z+forward*Math.cos(yaw)]);
    const mirror=scene.customRenderTargets.includes(world.matLib.mirror)?'ON':'OFF';
    const {width,height}=canvas;
    const {x:sceneWidth,y:sceneHeight}=retro.virtualRes;
    poseReport.value=`pos [${position}], target [${target}] · ${RETRO_PRESETS[presetIndex].label} · вывод ${width}×${height}, сцена ${sceneWidth}×${sceneHeight} · ${Math.round(engine.getFps())} FPS · зеркало ${mirror} · ${Math.round(scene.getActiveIndices()/3)} треуг.`;
    poseFeedback.textContent='';
    devCamera.clear();
    document.exitPointerLock?.();
    poseDialog.showModal();
    poseReport.select();
  }
  poseButton.addEventListener('click',openPoseReport);
  $('dev-pose-copy').addEventListener('click',async()=>{
    try {
      await navigator.clipboard.writeText(poseReport.value);
      poseFeedback.textContent='Скопировано.';
    } catch {
      poseReport.focus();
      poseReport.select();
      poseFeedback.textContent='Строка выделена. Нажмите Ctrl+C (⌘C на Mac).';
    }
  });
  poseDialog.addEventListener('close',()=>{devCamera.clear();canvas.focus();});
  function toggleDevCamera() {
    if(!playing || activeLore || (!devCamera.active && controller.movementLayer?.riding)) return;
    const enable=!devCamera.active;
    controller.setEnabled(false);
    setDevCameraEnabled(enable);
    setGraphicsPanel(false);
    if(!enable) controller._applyCamera(0,0);
    canvas.focus();
    controller.requestLock();
  }
  devCameraBtn.addEventListener('click',toggleDevCamera);

  function setGraphicsPanel(open) {
    graphicsPanel.hidden=!open;
    graphicsBtn.setAttribute('aria-expanded',String(open));
    if(open) {
      audioPanel.hidden=true;
      audioMixBtn.setAttribute('aria-expanded','false');
      document.exitPointerLock?.();
    }
    devCamera.clear();
    controller.setEnabled(playing && !activeLore && !open && !devCamera.active);
  }
  const worldMap = bindWorldMap(([x,z,yaw,level,pitch])=>{
    const layer = level ? world.mapLayers[level] : null;
    if (!playing || activeLore || (level && !layer) || !controller.teleport(x,z,yaw,layer,pitch)) return false;
    if(devCamera.active) setDevCameraEnabled(false);
    setGraphicsPanel(false);
    canvas.focus();
    return true;
  });
  graphicsBtn.addEventListener('click',()=>setGraphicsPanel(graphicsPanel.hidden));
  graphicsPanel.addEventListener('pointerdown',e=>e.stopPropagation());

  audioMixBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = audioPanel.hidden;
    if(open && !graphicsPanel.hidden) setGraphicsPanel(false);
    audioPanel.hidden = !open;
    audioMixBtn.setAttribute('aria-expanded', String(open));
    if (open) document.exitPointerLock?.();
  });

  audioPanel.addEventListener('pointerdown', (e) => e.stopPropagation());
  audioPanel.addEventListener('click', (e) => e.stopPropagation());

  musicVolInput.addEventListener('input', () => {
    const v = Number(musicVolInput.value);
    audio.setMusicVolume(v / 100, true);
    try { localStorage.setItem('cm_music_vol', String(v)); } catch { /* ignore */ }
    syncAudioUI();
  });

  sfxVolInput.addEventListener('input', () => {
    const v = Number(sfxVolInput.value);
    audio.setSfxVolume(v / 100, true);
    try { localStorage.setItem('cm_sfx_vol', String(v)); } catch { /* ignore */ }
    syncAudioUI();
  });

  loreClose.addEventListener('click', closeLore);

  window.addEventListener('keydown', (e) => {
    if(worldMap.open || poseDialog.open) return;
    if(devCamera.active && e.code==='F7' && !e.repeat) {
      e.preventDefault();
      openPoseReport();
      return;
    }
    if(e.code==='F8' && !e.repeat) { e.preventDefault(); toggleDevCamera(); return; }
    if(!graphicsPanel.hidden) {
      if(e.code==='Escape') { setGraphicsPanel(false); graphicsBtn.focus(); }
      return;
    }
    if(devCamera.active && ['KeyE','Space','Digit1','Digit2'].includes(e.code)) return;
    if(dialogue.open && ['KeyE','Escape'].includes(e.code)) {
      e.preventDefault();
      if(!e.repeat) e.code==='KeyE'?dialogue.advance():dialogue.close();
      canvas.focus();
      return;
    }
    if (playing && !activeLore && (e.code === 'Digit1' || e.code === 'Digit2')) {
      encounter?.select(e.code === 'Digit1' ? 'spark' : 'seal');
    } else if (e.code === 'Space' && playing && !activeLore && !e.repeat && encounter?.cast()) {
      e.preventDefault();
    } else if (e.code === 'KeyE' && !e.repeat && playing && !activeLore && nearestTarget) {
      activateNearest();
    } else if (e.code === 'Escape' && activeLore) {
      closeLore();
    } else if (e.code === 'Escape' && !audioPanel.hidden) {
      audioPanel.hidden = true;
      audioMixBtn.setAttribute('aria-expanded', 'false');
    } else if (e.code === 'Escape' && playing && !devCamera.active && controller.isOnLadder()) {
      controller.dismountLadder(false);
    } else if (e.code === 'KeyV' && !activeLore) {
      presetIndex = (presetIndex + 1) % RETRO_PRESETS.length;
      updatePreset();
    } else if (e.code === 'KeyT' && !e.repeat && playing && !activeLore) {
      toggleTorch();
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
  $('spark-select').addEventListener('click',()=>encounter?.select('spark'));
  $('seal-select').addEventListener('click',()=>encounter?.select('seal'));
  $('spell-cast').addEventListener('click',()=>encounter?.cast());
  canvas.addEventListener('pointerdown',e=>{
    if (e.button===0 && e.pointerType==='mouse' && playing && !activeLore) encounter?.cast();
  });
  canvas.addEventListener('dblclick', () => {
    if (playing && !activeLore && !dialogue.open && nearestTarget) activateNearest();
  });

  // Wait for textures & materials before rendering heavy frames (avoids starving
  // the GPU/main thread with repeated full-scene renders during initial load).
  let sceneReady = false;
  let firstFrame = false;
  let bootFrames = 0;
  let lastBootText = '';
  const loadingTextEl = document.querySelector('#loading .loading-text');
  scene.executeWhenReady(() => { sceneReady = true; });
  const initialTexTotal = Math.max(1, scene.textures.length);

  let lastTime = performance.now();
  let lastZone = '';

  function renderFrame() {
    if (!firstFrame) {
      let texReady = 0;
      const texList = scene.textures;
      for (let i = 0; i < texList.length; i++) {
        if (texList[i].isReady() || texList[i].loadingError) texReady++;
      }
      const total = Math.max(initialTexTotal, texList.length);
      if (loadingTextEl && !sceneReady) {
        const pct = Math.min(99, Math.round((texReady / total) * 100));
        const msg = texReady < total
          ? `ВОЗВОДИМ СВОДЫ · ${pct}%`
          : 'ПРОГРЕВАЕМ СВОДЫ...';
        if (msg !== lastBootText) {
          lastBootText = msg;
          loadingTextEl.textContent = msg;
        }
      }
      // Do not block the browser with back-to-back full renders while assets are still loading.
      if (!sceneReady && texReady < total) return;
      if (!sceneReady && !scene.isReady()) return;
      sceneReady = true;
    }

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    const t = now * 0.001;
    if(graphicsOptions.fps && now>=nextFpsUpdate) {
      nextFpsUpdate=now+550;
      fpsCounter.textContent=`${Math.round(engine.getFps())} FPS`;
    }

    pulseBoost = Math.max(0, pulseBoost - dt * 0.45);
    if(devCamera.active) {
      if(graphicsPanel.hidden && !worldMap.open && !poseDialog.open) devCamera.update(t,dt);
      else devCamera.clear();
    } else controller.update(t, dt);
    const worldEvents = world.update(t, dt, camera.position, pulseBoost, torch.update(t), graphicsOptions.smoothSprites) || [];
    for (const event of worldEvents) {
      if (event.startsWith('dusk-')) {
        audio.playDusk(event.slice(5));
        if (event === 'dusk-mercy' && torchOn) toggleTorch();
      }
      if (event === 'press-print') audio.playScriptorium('page');
      if (event === 'archive-open') {
        audio.playScriptorium('archive');
        showToast('ПРОТИВОВЕС ОПУСТИЛ РЕШЁТКУ · АРХИВ ОТКРЫТ');
      }
    }
    retro.update(t);
    encounter?.update(t,dt,{x:controller.posX,z:controller.posZ},playing && !activeLore && !devCamera.active);

    dialogue.update(now,controller.posX,controller.posZ,playing && !activeLore && !devCamera.active && graphicsPanel.hidden && !worldMap.open);
    if (playing && !activeLore && !devCamera.active) {
      const px = controller.posX, pz = controller.posZ;
      audio.setForestHush(world.forest.hush);
      audio.setDuskMood(world.vigil.state.mode === 'chase' ? 0.15 + 0.85 * world.vigil.state.heat : 0, world.vigil.glow);
      audio.setEnvironment(px, pz, world.waterSupply.enabled);
      const zone = controller.movementLayer?.zone?.(px,pz) ?? getZoneName(px, pz);
      if (zone !== lastZone) {
        lastZone = zone;
        zoneLabel.textContent = zone;
      }

      // One 3D crosshair-aligned proximity system for lore entries and mechanism actions.
      nearestTarget = findNearestTarget({
        interactables: world.interactables,
        actions,
        x: px,
        y: camera.position.y,
        z: pz,
        forward: controller.getForward(),
      });
      const best = dialogue.open?null:nearestTarget?.item;
      if (best) {
        const mark = nearestTarget.kind === 'lore' && best.discovered ? ' ✦' : '';
        const prompt = typeof best.prompt === 'function' ? best.prompt() : best.prompt;
        const text = ` ${prompt}${mark}`;
        if (proxLabel.nodeValue !== text) proxLabel.nodeValue = text;
        proximity.classList.add('visible');
        document.body.classList.add('has-target');
      } else {
        proximity.classList.remove('visible');
        document.body.classList.remove('has-target');
      }
    } else {
      nearestTarget = null;
      proximity.classList.remove('visible');
      document.body.classList.remove('has-target');
    }

    if (playing && !activeLore && !devCamera.active) {
      world.stepPortalCrossing(dt, controller, camera, audio, showToast);
    }
    // Defer the planar floor mirror pass until frame 2 so the first frame uncovers promptly.
    if (bootFrames > 0) world.syncFloorReflection(camera);
    else {
      const mIdx = scene.customRenderTargets.indexOf(world.matLib.mirror);
      if (mIdx >= 0) scene.customRenderTargets.splice(mIdx, 1);
    }
    world.syncPortalWindow(t, camera);
    scene.render();
    bootFrames++;
    if (sceneReady && !firstFrame) {
      firstFrame = true;
      window.castleBootReady();
      if (window.__CM_DEBUG__) window.__CM_DEBUG__.ready = true;
    }
  }
  engine.runRenderLoop(() => {
    try {
      renderFrame();
    } catch (error) {
      engine.stopRenderLoop();
      console.error('CastleMage could not render:', error);
      window.castleBootError('Не удалось отрисовать сцену. Попробуйте повторить загрузку.');
    }
  });

  window.addEventListener('resize',syncDisplaySize);

  // Expose minimal debug stats on window for inspection
  window.__CASTLE_STATS__ = world.stats;

  // Curator/QA hook — active ONLY with ?debug=1. Lets the headless screenshot
  // tool (tools/shots.mjs) skip the intro and pose the camera at fixed working
  // points; invisible during normal play.
  if (new URLSearchParams(window.location.search).has('debug')) {
    window.__CM_DEBUG__ = {
      audio,
      camera,
      controller,
      world,
      encounter,
      ready: false,
      enter() {
        enterBtn.click();
        // Freeze the controller so posed cameras never drift or respond to keys.
        controller.setAttractMode(false);
        controller.setEnabled(false);
      },
      setPreset(i) {
        presetIndex = ((i % RETRO_PRESETS.length) + RETRO_PRESETS.length) % RETRO_PRESETS.length;
        const p = RETRO_PRESETS[presetIndex];
        retro.applyPreset(p);
        updateResolutionInfo();
        presetBtn.textContent = `◈  ${p.label}`;
      },
      pose(pos, target) {
        controller.setAttractMode(false);
        controller.setEnabled(false);
        controller.velX = 0;
        controller.velZ = 0;
        controller.ladderClimb = null;
        controller.movementLayer = null;
        controller.posX = pos[0];
        controller.posZ = pos[2];
        controller.floorY = pos[1] - ARCH.EYE_H;
        const dx = target[0] - pos[0];
        const dy = target[1] - pos[1];
        const dz = target[2] - pos[2];
        controller.yaw = Math.atan2(dx, dz);
        controller.pitch = -Math.atan2(dy, Math.hypot(dx, dz) || 1);
        controller._applyCamera(0, 0);
      },
    };
  }
}

try {
  if (!Engine.isSupported()) {
    window.castleBootError('Для запуска игры нужен WebGL. Проверьте аппаратное ускорение браузера.');
  } else {
    boot();
  }
} catch (error) {
  console.error('CastleMage could not start:', error);
  window.castleBootError('Не удалось запустить игру. Попробуйте обновить страницу или открыть превью в отдельной вкладке.');
}

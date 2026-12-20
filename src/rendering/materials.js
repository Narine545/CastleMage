import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { Constants } from '@babylonjs/core/Engines/constants.js';
import { MirrorTexture } from '@babylonjs/core/Materials/Textures/mirrorTexture.js';
import { Plane } from '@babylonjs/core/Maths/math.plane.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js';
import { Vector2, Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { MOON_DIR, MOON_SKY_DIR } from '../config.js';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js';
import { buildLightGrid, encodeWorldLights } from './lightGrid.js';
import { registerShaders } from './shaders.js';
import {
  createBrassTexture,
  createCarvedStoneTexture,
  createClockFaceTexture,
  createCompassFloorTexture,
  createConservatoryGlassTexture,
  createGothicTraceryCutout,
  createGrimoireTexture,
  createHaloTexture,
  createIronTexture,
  createLeatherTexture,
  createLilyPadTexture,
  createMoonCookieTexture,
  createParchmentEdgesTexture,
  createRuneRingTexture,
  createVelvetTexture,
  createWaxTexture,
} from './proceduralTextures.js';

const WORLD_UNIFORMS = [
  'world', 'viewProjection', 'uSnapRes', 'uSnapStrength', 'uTime', 'uSway',
  'uTint', 'uAffine', 'uAlphaCutoff','uThinFoliage','uUtilityWater','uUtilityFlow', 'uCrystalGloss', 'uUvScale',
  'uCameraPos', 'uBumpStrength', 'uSpecStrength', 'uSpecPower', 'uRoughMix',
  'uEmissiveGain', 'uEmissiveTint', 'uClipY', 'uReceiveCookie',
  'uFogColor', 'uMistColor', 'uFogDensity', 'uAmbientSky', 'uAmbientGround',
  'uMoonDir', 'uMoonColor','uContactAO','uCloudShadows', 'uLightGridMin','uLightGridDims','uLightGridTexSize','uLightGridStride','uLightAtlasWidth','uTorchPosRange','uTorchColorInt',
];

function loadTex(scene, url, { repeat = true, mipNearest = true, bilinear = false, hasAlpha = false } = {}) {
  const sampling = bilinear
    ? Texture.BILINEAR_SAMPLINGMODE
    : (mipNearest ? Texture.NEAREST_NEAREST_MIPNEAREST : Texture.NEAREST_SAMPLINGMODE);
  const tex = new Texture(url, scene, !(mipNearest && !bilinear), true, sampling);
  tex.wrapU = tex.wrapV = repeat ? Texture.WRAP_ADDRESSMODE : Texture.CLAMP_ADDRESSMODE;
  if (hasAlpha) tex.hasAlpha = true;
  return tex;
}

export function createMaterialLibrary(scene) {
  registerShaders();

  // Load curated PS1 PNG textures from public/textures/
  const tex = {
    ashlar: loadTex(scene, './textures/stone_ashlar.png'),
    dressed: loadTex(scene, './textures/stone_dressed.png'),
    frieze: loadTex(scene, './textures/stone_frieze.png'),
    vault: loadTex(scene, './textures/stone_vault.png'),
    vaultPlain: loadTex(scene, './textures/stone_vault_plain.png'),
    soot: loadTex(scene, './textures/stone_soot.png'),
    floor: loadTex(scene, './textures/stone_floor.png'),
    floorPolish: loadTex(scene, './textures/stone_floor_polish.png'),
    wood: loadTex(scene, './textures/wood_oak.png'),
    bookshelf: loadTex(scene, './textures/bookshelf.png'),
    rug: loadTex(scene, './textures/rug.png', { repeat: false }),
    banner: loadTex(scene, './textures/banner.png', { repeat: false }),
    tapestry: loadTex(scene, './textures/tapestry.png', { repeat: false }),
    stainedGlass: loadTex(scene, './textures/stained_glass.png', { repeat: false, mipNearest: false }),
    stainedRose: loadTex(scene, './textures/stained_glass_rose.png', { repeat: false, mipNearest: false }),
    // Antique oil painting replacing procedural placeholder over Hall 1 hearth
    painting: loadTex(scene, './textures/painting_spire.png', { repeat: false, bilinear: true }),
    // Unique textures for Hall 2: Moondew Conservatory (Оранжерея Лунной Росы)
    consStone: loadTex(scene, './textures/cons_stone_moss.png'),
    consCobble: loadTex(scene, './textures/cons_cobble.png'),
    consMosaic: loadTex(scene, './textures/cons_mosaic.png'),
    consVerdigris: loadTex(scene, './textures/cons_verdigris.png'),
    consVerdigrisPanel: loadTex(scene, './textures/cons_verdigris_panel.png', { repeat: false }),
    consMarble: loadTex(scene, './textures/cons_marble.png'),
    consTerracotta: loadTex(scene, './textures/cons_terracotta.png'),
    consSoil: loadTex(scene, './textures/cons_soil.png'),
    consGardeningDecals: loadTex(scene, './textures/cons_gardening_decals.png', { repeat: false }),
    consFern: loadTex(scene, './textures/cons_foliage_fern.png', { repeat: false, mipNearest: false }),
    consIvy: loadTex(scene, './textures/cons_ivy_vine.png', { repeat: false, mipNearest: false }),
    consNightrose: loadTex(scene, './textures/cons_nightrose.png', { repeat: false, mipNearest: false }),
    consGlass: createConservatoryGlassTexture(scene),
    consLilyPad: createLilyPadTexture(scene),
    // Unique textures for the Grand East-West Connecting Corridor (Галерея Сводов)
    corrStone: loadTex(scene, './textures/corr_stone.png'),
    corrFloor: loadTex(scene, './textures/corr_floor.png'),
    corrRug: loadTex(scene, './textures/corr_rug.png', { repeat: true }),
    corrPainting1: loadTex(scene, './textures/corr_painting_1.png', { repeat: false, bilinear: true }),
    corrPainting2: loadTex(scene, './textures/corr_painting_2.png', { repeat: false, bilinear: true }),
    // Unique textures for the East Wing: Gothic Viaduct & Eclipse Observatory Tower (Башня Затмений)
    viaductCobble: loadTex(scene, './textures/viaduct_cobble.png'),
    obsStone: loadTex(scene, './textures/obs_stone.png'),
    obsFloor: loadTex(scene, './textures/obs_floor.png', { repeat: false }),
    obsDome: loadTex(scene, './textures/obs_dome.png'),
    obsCopper: loadTex(scene, './textures/obs_copper.png'),
    obsClockRose: loadTex(scene, './textures/obs_clock_rose.png', { repeat: false, mipNearest: false }),
    obsBanner: loadTex(scene, './textures/obs_banner.png', { repeat: false }),
    obsStarchart: loadTex(scene, './textures/obs_starchart.png', { repeat: false, bilinear: true }),
    // Unique textures for the West Wing: Great Hall of Ash & Oaths + Sunken Crypt Stairwell
    cwPipeBronze: loadTex(scene, './textures/cw_pipe_bronze.jpg'),
    cwPipeIron: loadTex(scene, './textures/cw_pipe_iron.jpg'),
    cwCisternStone: loadTex(scene, './textures/cw_cistern_stone.jpg'),
    grottoDoor: loadTex(scene, './textures/grotto_door_slate.jpg'),
    grottoInlay: loadTex(scene, './textures/grotto_door_inlay.png',{repeat:false,bilinear:true,hasAlpha:true}),
    grottoLimestone: loadTex(scene, './textures/grotto_limestone_broken.jpg'),
    grottoGravel: loadTex(scene, './textures/grotto_wet_gravel.jpg'),
    grottoSchist: loadTex(scene, './textures/grotto_schist.jpg'),
    grottoRuin: loadTex(scene, './textures/grotto_ruin.jpg'),
    grottoShore: loadTex(scene, './textures/grotto_shore.jpg'),
    grottoQuartz: loadTex(scene, './textures/grotto_quartz_smoke.jpg'),
    grottoSelenite: loadTex(scene, './textures/grotto_selenite.jpg'),
    grottoCalcite: loadTex(scene, './textures/grotto_rose_calcite.jpg'),
    grottoCrystal: loadTex(scene, './textures/grotto_crystal.jpg'),
    grottoOpal: loadTex(scene, './textures/grotto_opal.jpg'),
    cwServiceMasonry: loadTex(scene, './textures/cw_service_masonry.jpg'),
    cwGrate: loadTex(scene, './textures/cw_service_grate.png', { repeat: false }),
    cwWorkTraces: loadTex(scene, './textures/cw_work_traces.png', { repeat: false }),
    cwGuide: loadTex(scene, './textures/cw_guide_steel.jpg'),
    cwService: loadTex(scene, './textures/cw_service_door.jpg'),
    cwTunnel: loadTex(scene, './textures/cw_tunnel.jpg'),
    cwRibs: loadTex(scene, './textures/cw_ribs.jpg'),
    cwWall: loadTex(scene, './textures/cw_wall.jpg'),
    cwTreads: loadTex(scene, './textures/cw_treads_dark.jpg'),
    cwOak: loadTex(scene, './textures/cw_oak.jpg'),
    cwIron: loadTex(scene, './textures/cw_mechanism.jpg'),
    cwBronze: loadTex(scene, './textures/cw_fittings.jpg'),
    cwBallast: loadTex(scene, './textures/cw_rubble_blocks.jpg'),
    ghStone: loadTex(scene, './textures/gh_stone.png'),
    ghFloor: loadTex(scene, './textures/gh_floor.png'),
    ghTimber: loadTex(scene, './textures/gh_timber.png'),
    ghCarpet: loadTex(scene, './textures/gh_carpet.png', { repeat: true }),
    ghBanner: loadTex(scene, './textures/gh_banner.png', { repeat: false, bilinear: true }),
    ghGlass: loadTex(scene, './textures/gh_glass.png', { repeat: true, mipNearest: false }),
    ghCryptStone: loadTex(scene, './textures/gh_crypt_stone.png'),
    ghRoofSlate: loadTex(scene, './textures/gh_roof_slate.png'),
    // Unique textures for the Open-Air Cloister (Открытый Клуатр — strictly stone, iron, weathered oak & muted foliage)
    cloisterStone: loadTex(scene, './textures/cloister_stone.png'),
    cloisterNightflowers: loadTex(scene, './textures/cloister_nightflowers.png', { repeat: false }),
    cloisterLilac: loadTex(scene, './textures/cloister_lilac.png', { repeat: false }),
    cloisterFern: loadTex(scene, './textures/cloister_fern.png', { repeat: false }),
    cloisterFallenTwig: loadTex(scene, './textures/cloister_fallen_twig.png', { repeat: false }),
    cloisterWhiteCanopy: loadTex(scene, './textures/cloister_white_canopy.png', { repeat: false }),
    cloisterLilacCanopy: loadTex(scene, './textures/cloister_lilac_canopy.png', { repeat: false }),
    cloisterGrassCanopy: loadTex(scene, './textures/cloister_grass_canopy.png', { repeat: false }),
    cloisterIvyRunner: loadTex(scene, './textures/cloister_ivy_runner.png', { repeat: false }),
    cloisterDriedWhite: loadTex(scene, './textures/cloister_dried_white.png', { repeat: false }),
    cloisterDriedLavender: loadTex(scene, './textures/cloister_dried_lavender.png', { repeat: false }),
    cloisterDriedRose: loadTex(scene, './textures/cloister_dried_rose.png', { repeat: false }),
    cloisterOfferingCoin: loadTex(scene, './textures/cloister_offering_coin.jpg', { repeat: false }),
    cloisterIvy: loadTex(scene, './textures/cloister_ivy.png', { repeat: false }),
    cloisterSilverShrub: loadTex(scene, './textures/cloister_silver_shrub.png', { repeat: false }),
    cloisterPrayer: loadTex(scene, './textures/cloister_prayer.jpg', { repeat: false }),
    cloisterGarthStone: loadTex(scene, './textures/cloister_garth_stone.jpg'),
    cloisterPortal: loadTex(scene, './textures/cloister_portal_trim.jpg'),
    cloisterRope: loadTex(scene, './textures/cloister_well_rope.jpg'),
    cloisterCarved: loadTex(scene, './textures/cloister_carved.png'),
    cloisterFlagstone: loadTex(scene, './textures/cloister_flagstone.png'),
    cloisterGravel: loadTex(scene, './textures/cloister_gravel.png'),
    cloisterMoss: loadTex(scene, './textures/cloister_moss.png'),
    cloisterSlate: loadTex(scene, './textures/cloister_slate.png'),
    cloisterTimber: loadTex(scene, './textures/cloister_timber.png'),
    cloisterIron: loadTex(scene, './textures/cloister_iron.png'),
    cloisterBark: loadTex(scene, './textures/cloister_yew_bark.jpg'),
    cloisterYew: loadTex(scene, './textures/cloister_yew_spray.png', { repeat: false }),
    cloisterHerb: loadTex(scene, './textures/cloister_foliage_herb.png', { repeat: false, mipNearest: false }),
    // Pass 16 bespoke single-panel textures: inscription-field epitaph stele & engraved ledger slabs
    cloisterEpitaph: loadTex(scene, './textures/cloister_epitaph.png', { repeat: false }),
    cloisterLedger: loadTex(scene, './textures/cloister_ledger.png', { repeat: false }),
    skylineCrag: loadTex(scene, './textures/skyline_crag.jpg'),
    skylineStone: loadTex(scene, './textures/skyline_ashlar.jpg'),
    skylineSlate: loadTex(scene, './textures/skyline_slate.jpg'),
    necroCeramic: loadTex(scene, './textures/necro_votive_ceramic.jpg'),
    necroStone: loadTex(scene, './textures/necropolis_ashlar.jpg'),
    necroPortal: loadTex(scene, './textures/necro_portal_limestone.jpg'),
    necroCopper: loadTex(scene, './textures/necro_copper_tiles.jpg'),
    necroFrieze: loadTex(scene, './textures/necro_carved_frieze.jpg'),
    necroSlate: loadTex(scene, './textures/necropolis_paving.jpg'),
    necroRelief: loadTex(scene, './textures/necropolis_relief.jpg', { repeat: false }),
    bellOak: loadTex(scene, './textures/bell_headstock_oak.jpg'),
    necroBell: loadTex(scene, './textures/necropolis_bell.jpg'),
    necroVotive: loadTex(scene, './textures/necropolis_votive.png', { repeat: false, hasAlpha: true }),
    necroRoots: loadTex(scene, './textures/necropolis_roots.png', { repeat: false, hasAlpha: true }),
    // Procedural companion textures
    brass: createBrassTexture(scene),
    iron: createIronTexture(scene),
    velvet: createVelvetTexture(scene),
    leather: createLeatherTexture(scene),
    pages: createParchmentEdgesTexture(scene),
    statue: createCarvedStoneTexture(scene),
    wax: createWaxTexture(scene),
    halo: createHaloTexture(scene),
    cookie: createMoonCookieTexture(scene),
    balustrade: createGothicTraceryCutout(scene),
    compass: createCompassFloorTexture(scene),
    runes: createRuneRingTexture(scene),
    grimoire: createGrimoireTexture(scene, false),
    starmap: createGrimoireTexture(scene, true),
    clock: createClockFaceTexture(scene),
  };

  // Real-time planar MirrorTexture for worn dark slate floor reflections
  const mirror = new MirrorTexture('floorMirror', { width: 512, height: 512 }, scene, false);
  mirror.mirrorPlane = new Plane(0, -1, 0, 0.0);
  mirror.updateSamplingMode(Texture.BILINEAR_SAMPLINGMODE);
  mirror.refreshRate = 1;
  mirror.clearColor = scene.clearColor;
  scene.customRenderTargets.push(mirror);

  const worldMats = [];
  const allSnapMats = [];

  const fogColor = Color3.FromHexString('#0c1322');
  const mistColor = Color3.FromHexString('#172940');
  const ambientSky = Color3.FromHexString('#253658');
  const ambientGround = Color3.FromHexString('#171420');
  const moonDir = new Vector3(...MOON_DIR);
  const moonSkyDir = new Vector3(...MOON_SKY_DIR);
  const moonColor = Color3.FromHexString('#88b4ee');

  function makeWorldMat(name, diffuseTex, opts = {}) {
    const m = new ShaderMaterial(name, scene, { vertex: 'psxWorld', fragment: 'psxWorld' }, {
      attributes: ['position', 'normal', 'uv', 'color'],
      uniforms: WORLD_UNIFORMS,
      samplers: ['uDiffuseTex', 'uCookieTex','uLightGrid','uLightAtlas'],
      needAlphaBlending: false,
      needAlphaTesting: (opts.alphaCutoff || 0) > 0.01,
    });
    m.setTexture('uDiffuseTex', diffuseTex);
    m.setTexture('uCookieTex', tex.cookie);
    m.setColor3('uTint', Color3.FromHexString(opts.tint || '#ffffff'));
    m.setFloat('uBumpStrength', opts.bump ?? 0.35);
    m.setFloat('uSpecStrength', opts.spec ?? 0.16);
    m.setFloat('uSpecPower', opts.specPower ?? 20.0);
    m.setFloat('uRoughMix', opts.roughMix ?? 0.65);
    m.setFloat('uEmissiveGain', opts.emissiveGain ?? 0.0);
    m.setColor3('uEmissiveTint', Color3.FromHexString(opts.emissiveTint || '#ffffff'));
    m.setFloat('uAlphaCutoff', opts.alphaCutoff ?? 0.0);
    m.setFloat('uUtilityWater',opts.utilityWater ?? 0);
    m.setFloat('uUtilityFlow',1);
    m.setFloat('uCrystalGloss',opts.crystalGloss??0);
    m.setFloat('uThinFoliage',opts.thinFoliage ?? 0);
    m.setFloat('uSway', opts.sway ?? 0.0);
    m.setFloat('uReceiveCookie', opts.receiveCookie === false ? 0.0 : 1.0);
    m.setVector2('uUvScale', new Vector2(opts.uvScaleU ?? 1.0, opts.uvScaleV ?? 1.0));
    m.setFloat('uClipY', 0.0);
    m.setVector2('uSnapRes', new Vector2(640, 360));
    m.setFloat('uSnapStrength', 0.48);
    m.setFloat('uAffine', 0.08);
    m.setColor3('uFogColor', fogColor);
    m.setColor3('uMistColor', mistColor);
    m.setFloat('uFogDensity', 0.026);
    m.setColor3('uAmbientSky', ambientSky);
    m.setColor3('uAmbientGround', ambientGround);
    m.setVector3('uMoonDir', moonDir);
    m.setColor3('uMoonColor', moonColor);
    m.backFaceCulling = opts.doubleSided ? false : true;
    worldMats.push(m);
    allSnapMats.push(m);
    return m;
  }

  // Reflective slate floor shader material
  const floorMat = new ShaderMaterial('mat_floor', scene, { vertex: 'psxFloor', fragment: 'psxFloor' }, {
    attributes: ['position', 'normal', 'uv', 'color'],
    uniforms: [...WORLD_UNIFORMS, 'uReflectStrength'],
    samplers: ['uDiffuseTex', 'uPolishTex', 'uMirrorTex', 'uCookieTex','uLightGrid','uLightAtlas'],
  });
  floorMat.setTexture('uDiffuseTex', tex.floor);
  floorMat.setTexture('uPolishTex', tex.floorPolish);
  floorMat.setTexture('uMirrorTex', mirror);
  floorMat.setTexture('uCookieTex', tex.cookie);
  floorMat.setColor3('uTint', Color3.FromHexString('#c8d0dc'));
  floorMat.setFloat('uBumpStrength', 0.42);
  floorMat.setFloat('uSpecStrength', 0.42);
  floorMat.setFloat('uSpecPower', 32.0);
  floorMat.setFloat('uRoughMix', 0.35);
  floorMat.setFloat('uEmissiveGain', 0.0);
  floorMat.setColor3('uEmissiveTint', Color3.White());
  floorMat.setFloat('uClipY', 0.0);
  floorMat.setFloat('uReceiveCookie', 1.0);
  floorMat.setFloat('uReflectStrength', 0.62);
  floorMat.setVector2('uSnapRes', new Vector2(640, 360));
  floorMat.setFloat('uSnapStrength', 0.48);
  floorMat.setColor3('uFogColor', fogColor);
  floorMat.setColor3('uMistColor', mistColor);
  floorMat.setFloat('uFogDensity', 0.026);
  floorMat.setColor3('uAmbientSky', ambientSky);
  floorMat.setColor3('uAmbientGround', ambientGround);
  floorMat.setVector3('uMoonDir', moonDir);
  floorMat.setColor3('uMoonColor', moonColor);
  worldMats.push(floorMat);
  allSnapMats.push(floorMat);

  // Sky dome shader
  const skyMat = new ShaderMaterial('mat_sky', scene, { vertex: 'skyDome', fragment: 'skyDome' }, {
    attributes: ['position'],
    uniforms: ['world', 'viewProjection', 'uTime', 'uMoonSkyDir', 'uClipY', 'uCameraPos'],
  });
  skyMat.setVector3('uMoonSkyDir', moonSkyDir);
  skyMat.setFloat('uClipY', 0.0);
  skyMat.backFaceCulling = false;
  skyMat.disableDepthWrite = true;
  const starsMat = new ShaderMaterial('mat_stars', scene, { vertex: 'skyStars', fragment: 'skyStars' }, {
    attributes: ['position','uv','color'],
    uniforms: ['world','viewProjection','uTime','uMoonSkyDir','uClipY'],
    needAlphaBlending: true,
  });
  starsMat.setVector3('uMoonSkyDir',moonSkyDir);
  starsMat.backFaceCulling=false;
  starsMat.disableDepthWrite=true;
  starsMat.alphaMode=Constants.ALPHA_ADD;


  // Stained glass shader (lancets & rose = opaque depth-writing so distant wing windows &
  // candle flames never bleed through; conservatory/clear/cloche = transparent alpha-blended)
  function makeGlassMat(name, glassTex, isRose, transparent = false) {
    const m = new ShaderMaterial(name, scene, { vertex: 'stainedGlass', fragment: 'stainedGlass' }, {
      attributes: ['position', 'normal', 'uv'],
      uniforms: ['world', 'viewProjection', 'uCameraPos', 'uMoonSkyDir', 'uTime', 'uIsRose', 'uClipY'],
      samplers: ['uDiffuseTex'],
      needAlphaBlending: transparent,
    });
    m.setTexture('uDiffuseTex', glassTex);
    m.setVector3('uMoonSkyDir', moonSkyDir);
    m.setFloat('uIsRose', isRose ? 1.0 : 0.0);
    m.setFloat('uClipY', 0.0);
    m.backFaceCulling = false;
    m.disableDepthWrite = transparent;
    return m;
  }

  // Volumetric moonlight shafts
  const godRayMat = new ShaderMaterial('mat_godray', scene, { vertex: 'godRay', fragment: 'godRay' }, {
    attributes: ['position', 'normal', 'uv'],
    uniforms: ['world', 'viewProjection', 'uCameraPos', 'uTime', 'uColor', 'uIntensity'],
    needAlphaBlending: true,
  });
  godRayMat.setColor3('uColor', Color3.FromHexString('#7eaef0'));
  godRayMat.setFloat('uIntensity', 0.16);
  godRayMat.backFaceCulling = false;
  godRayMat.disableDepthWrite = true;
  godRayMat.alphaMode = Constants.ALPHA_ADD;

  // Candle & hearth flames
  function makeFlameMat(name, flutter) {
    const m = new ShaderMaterial(name, scene, { vertex: 'flame', fragment: 'flame' }, {
      attributes: ['position', 'normal', 'uv', 'color'],
      uniforms: ['world', 'viewProjection', 'uTime', 'uFlutter'],
      needAlphaBlending: true,
    });
    m.setFloat('uFlutter', flutter);
    m.backFaceCulling = false;
    m.disableDepthWrite = true;
    m.alphaMode = Constants.ALPHA_ADD;
    return m;
  }

  // Pulsing hearth embers
  const emberMat = new ShaderMaterial('mat_ember', scene, { vertex: 'ember', fragment: 'ember' }, {
    attributes: ['position', 'normal', 'uv'],
    uniforms: ['world', 'viewProjection', 'uTime'],
    samplers: ['uDiffuseTex'],
  });
  emberMat.setTexture('uDiffuseTex', tex.wood);

  // Additive halo coronas (pure analytic falloff in fragment shader — no texture disc edges)
  const haloMat = new ShaderMaterial('mat_halo', scene, { vertex: 'halo', fragment: 'halo' }, {
    attributes: ['position', 'uv', 'normal', 'color'],
    uniforms: ['world', 'view', 'projection', 'uTime'],
    needAlphaBlending: true,
  });
  haloMat.backFaceCulling = false;
  haloMat.disableDepthWrite = true;
  haloMat.alphaMode = Constants.ALPHA_ADD;

  // Arcane shaders (star core, scrying water, rune ring)
  function makeArcaneMat(name, mode, additive = false) {
    const m = new ShaderMaterial(name, scene, { vertex: 'arcane', fragment: 'arcane' }, {
      attributes: ['position', 'normal', 'uv'],
      uniforms: ['world', 'viewProjection', 'uTime', 'uMode', 'uCameraPos', 'uPulseBoost'],
      samplers: ['uDiffuseTex'],
      needAlphaBlending: mode >= 1,
    });
    m.setFloat('uMode', mode);
    m.setFloat('uPulseBoost', 0.0);
    m.setTexture('uDiffuseTex', tex.runes);
    m.backFaceCulling = false;
    if (additive) {
      m.disableDepthWrite = true;
      m.alphaMode = Constants.ALPHA_ADD;
    } else if (mode >= 0.5 && mode < 1.5) {
      // Scrying water draws at alphaIndex=1 with depth write disabled so candle flames (alphaIndex=6) never vanish!
      m.disableDepthWrite = true;
    }
    return m;
  }

  // Dust motes & rising sparks
  const dustMat = new ShaderMaterial('mat_dust', scene, { vertex: 'dust', fragment: 'dust' }, {
    attributes: ['position', 'uv', 'normal', 'color'],
    uniforms: ['view', 'projection', 'uTime'],
    needAlphaBlending: true,
  });
  dustMat.backFaceCulling = false;
  dustMat.disableDepthWrite = true;
  dustMat.alphaMode = Constants.ALPHA_ADD;

  const necroWater = new ShaderMaterial('mat_necroWater', scene, 'necroWater', {
    attributes: ['position'],
    uniforms: ['world', 'viewProjection', 'uTime', 'uCameraPos', 'uStarVisibility'],
  });
  necroWater.setFloat('uStarVisibility',1);

  function skylineMat(name, texture, mode=1) {
    const m = new ShaderMaterial(name, scene, { vertex: 'silhouette', fragment: 'silhouette' }, {
      attributes: ['position', 'normal', 'color','uv'],
      uniforms: ['world', 'viewProjection', 'uMoonSkyDir', 'uClipY','uCameraPos','uTime','uTextured'],
      samplers: ['uSurface'],
    });
    m.setVector3('uMoonSkyDir', moonSkyDir);
    m.setFloat('uClipY', 0);
    m.setFloat('uTextured', mode);
    m.setTexture('uSurface',texture);
    m.backFaceCulling=false;
    return m;
  }
  const silMat=skylineMat('mat_mountainRidge',tex.skylineCrag,2), skylineStone=skylineMat('mat_skylineStone',tex.skylineStone),
    skylineSlate=skylineMat('mat_skylineSlate',tex.skylineSlate);
  const skylineMats=[silMat,skylineStone,skylineSlate];

  const mats = {
    ashlar: makeWorldMat('mat_ashlar', tex.ashlar, { tint: '#cbd0d8', bump: 0.55, spec: 0.14, specPower: 18 }),
    dressed: makeWorldMat('mat_dressed', tex.dressed, { tint: '#d8dbe2', bump: 0.42, spec: 0.22, specPower: 24 }),
    frieze: makeWorldMat('mat_frieze', tex.frieze, { tint: '#dadce2', bump: 0.62, spec: 0.24, specPower: 26 }),
    vault: makeWorldMat('mat_vault', tex.vault, { tint: '#c5ccd6', bump: 0.48, spec: 0.12, specPower: 16, receiveCookie: false }),
    vaultPlain: makeWorldMat('mat_vaultPlain', tex.vaultPlain, { tint: '#c6cdd8', bump: 0.36, spec: 0.10, specPower: 16, receiveCookie: false }),
    soot: makeWorldMat('mat_soot', tex.soot, { tint: '#7b7472', bump: 0.35, spec: 0.04, specPower: 8, receiveCookie: false }),
    floor: floorMat,
    wood: makeWorldMat('mat_wood', tex.wood, { tint: '#e0c6ae', bump: 0.45, spec: 0.26, specPower: 26 }),
    balustrade: makeWorldMat('mat_balustrade', tex.balustrade, { tint: '#e2c4a8', bump: 0.38, spec: 0.22, alphaCutoff: 0.45, doubleSided: true }),
    ironTracery: makeWorldMat('mat_ironTracery', tex.balustrade, { tint: '#5d6370', bump: 0.32, spec: 0.55, specPower: 36, alphaCutoff: 0.45, doubleSided: true }),
    bookshelf: makeWorldMat('mat_bookshelf', tex.bookshelf, { tint: '#f0e2d0', bump: 0.52, spec: 0.22, specPower: 22 }),
    brass: makeWorldMat('mat_brass', tex.brass, { tint: '#f6d89c', bump: 0.28, spec: 0.95, specPower: 42, roughMix: 0.25, emissiveGain: 0.12, emissiveTint: '#c98e3a' }),
    copper: makeWorldMat('mat_copper', tex.brass, { tint: '#ff9a68', bump: 0.22, spec: 0.98, specPower: 46, roughMix: 0.18, emissiveGain: 0.18, emissiveTint: '#df6a36' }),
    iron: makeWorldMat('mat_iron', tex.iron, { tint: '#b5becf', bump: 0.35, spec: 0.65, specPower: 34, roughMix: 0.3 }),
    pewter: makeWorldMat('mat_pewter', tex.iron, { tint: '#d4dbe8', bump: 0.20, spec: 0.88, specPower: 44, roughMix: 0.2, emissiveGain: 0.06, emissiveTint: '#8da2c4' }),
    velvet: makeWorldMat('mat_velvet', tex.velvet, { tint: '#ebccd0', bump: 0.28, spec: 0.14, specPower: 14, roughMix: 0.7 }),
    leather: makeWorldMat('mat_leather', tex.leather, { tint: '#f4eee8', bump: 0.24, spec: 0.30, specPower: 22, roughMix: 0.52 }),
    pages: makeWorldMat('mat_pages', tex.pages, { tint: '#f5ebd6', bump: 0.18, spec: 0.08, specPower: 10, roughMix: 0.85 }),
    statue: makeWorldMat('mat_statue', tex.consMarble, { tint: '#b8c4d4', bump: 0.34, spec: 0.28, specPower: 26, roughMix: 0.52 }),
    wax: makeWorldMat('mat_wax', tex.wax, { tint: '#fff0d8', bump: 0.15, spec: 0.20, specPower: 18, emissiveGain: 0.28, emissiveTint: '#ffb25c' }),
    rug: makeWorldMat('mat_rug', tex.rug, { tint: '#f2e0d2', bump: 0.34, spec: 0.08, specPower: 10, roughMix: 0.8 }),
    banner: makeWorldMat('mat_banner', tex.banner, { tint: '#f5e2d6', bump: 0.26, spec: 0.18, sway: 1.0, doubleSided: true }),
    tapestry: makeWorldMat('mat_tapestry', tex.tapestry, { tint: '#f5e2d6', bump: 0.26, spec: 0.16, doubleSided: true }),
    compass: makeWorldMat('mat_compass', tex.compass, { tint: '#f5e7ce', bump: 0.25, spec: 0.62, specPower: 34, alphaCutoff: 0.4 }),
    grimoire: makeWorldMat('mat_grimoire', tex.grimoire, { tint: '#fff2dc', bump: 0.12, spec: 0.12, emissiveGain: 0.18, emissiveTint: '#e6c08a', doubleSided: true }),
    starmap: makeWorldMat('mat_starmap', tex.starmap, { tint: '#fff0d8', bump: 0.12, spec: 0.18, emissiveGain: 0.14, emissiveTint: '#c9b896' }),
    clock: makeWorldMat('mat_clock', tex.clock, { tint: '#f5e6cc', bump: 0.22, spec: 0.55, specPower: 32, alphaCutoff: 0.4, emissiveGain: 0.22, emissiveTint: '#b89458' }),
    painting: makeWorldMat('mat_painting', tex.painting, { tint: '#f4ece2', bump: 0.14, spec: 0.20, specPower: 26, emissiveGain: 0.20, emissiveTint: '#9ab0cc', receiveCookie: false }),
    potionGreen: makeWorldMat('mat_potionG', tex.wax, { tint: '#46c788', bump: 0.1, spec: 0.9, specPower: 48, emissiveGain: 0.85, emissiveTint: '#36d98a', receiveCookie: false }),
    potionViolet: makeWorldMat('mat_potionV', tex.wax, { tint: '#9a5de0', bump: 0.1, spec: 0.9, specPower: 48, emissiveGain: 0.85, emissiveTint: '#a05eff', receiveCookie: false }),
    // Unique Hall 2 (Moondew Conservatory) materials
    consStone: makeWorldMat('mat_consStone', tex.consStone, { tint: '#cfd8ce', bump: 0.48, spec: 0.14, specPower: 18, receiveCookie: false }),
    consCobble: makeWorldMat('mat_consCobble', tex.consCobble, { tint: '#c0cec8', bump: 0.56, spec: 0.34, specPower: 28, roughMix: 0.45, receiveCookie: false }),
    consMosaic: makeWorldMat('mat_consMosaic', tex.consMosaic, { tint: '#d8e4dc', bump: 0.32, spec: 0.44, specPower: 34, roughMix: 0.38, receiveCookie: false }),
    consVerdigris: makeWorldMat('mat_consVerdigris', tex.consVerdigris, { tint: '#b8dad2', bump: 0.32, spec: 0.62, specPower: 34, roughMix: 0.36, emissiveGain: 0.08, emissiveTint: '#4ca696', receiveCookie: false }),
    consVerdigrisPanel: makeWorldMat('mat_consVerdigrisPanel', tex.consVerdigrisPanel, { tint: '#b4d6ce', bump: 0.44, spec: 0.56, specPower: 30, roughMix: 0.40, emissiveGain: 0.05, emissiveTint: '#489e8e', receiveCookie: false }),
    consMarble: makeWorldMat('mat_consMarble', tex.consMarble, { tint: '#acc8c2', bump: 0.42, spec: 0.32, specPower: 28, roughMix: 0.46, receiveCookie: false }),
    consTerracotta: makeWorldMat('mat_consTerracotta', tex.consTerracotta, { tint: '#e4c8b2', bump: 0.40, spec: 0.12, specPower: 14, roughMix: 0.78, receiveCookie: false }),
    consSoil: makeWorldMat('mat_consSoil', tex.consSoil, { tint: '#c4ccb8', bump: 0.52, spec: 0.08, specPower: 10, roughMix: 0.88, receiveCookie: false }),
    consBark: makeWorldMat('mat_consBark', tex.wood, { tint: '#5a5652', bump: 0.58, spec: 0.12, specPower: 14, roughMix: 0.84, receiveCookie: false }),
    consLilyPad: makeWorldMat('mat_consLilyPad', tex.consLilyPad, { tint: '#c8e4ce', bump: 0.18, spec: 0.42, specPower: 28, roughMix: 0.34, receiveCookie: false }),
    consLotus: makeWorldMat('mat_consLotus', tex.wax, { tint: '#f6dce4', bump: 0.08, spec: 0.25, specPower: 18, emissiveGain: 0.24, emissiveTint: '#e8a4bc', doubleSided: true, receiveCookie: false }),
    consGardeningDecals: makeWorldMat('mat_consGardeningDecals', tex.consGardeningDecals, { tint: '#cfc7af', bump: 0, spec: .08, alphaCutoff: .27, receiveCookie: false }),
    consFern: makeWorldMat('mat_consFern', tex.consFern, { tint: '#dcf4ec', bump: 0.0, spec: 0.12, specPower: 12, emissiveGain: 0.22, emissiveTint: '#62cbb8', alphaCutoff: 0.44, sway: -0.45, doubleSided: true, receiveCookie: false }),
    consNightrose: makeWorldMat('mat_consNightrose', tex.consNightrose, { tint: '#f0dce2', bump: 0.0, spec: 0.12, specPower: 12, emissiveGain: 0.14, emissiveTint: '#b85c78', alphaCutoff: 0.44, sway: -0.40, doubleSided: true, receiveCookie: false }),
    consIvy: makeWorldMat('mat_consIvy', tex.consIvy, { tint: '#c8eadc', bump: 0.0, spec: 0.10, specPower: 10, emissiveGain: 0.16, emissiveTint: '#52b89a', alphaCutoff: 0.44, sway: 0.55, doubleSided: true, receiveCookie: false }),
    consMoonDrop: makeArcaneMat('mat_consMoonDrop', 3.0, false),
    // Unique Grand East-West Corridor materials
    corrStone: makeWorldMat('mat_corrStone', tex.corrStone, { tint: '#c8c6c4', bump: 0.52, spec: 0.16, specPower: 20, receiveCookie: false }),
    corrFloor: makeWorldMat('mat_corrFloor', tex.corrFloor, { tint: '#c6c2bc', bump: 0.42, spec: 0.38, specPower: 30, roughMix: 0.42, receiveCookie: false }),
    corrRug: makeWorldMat('mat_corrRug', tex.corrRug, { tint: '#eddcd0', bump: 0.28, spec: 0.08, specPower: 10, roughMix: 0.84, receiveCookie: false }),
    corrPainting1: makeWorldMat('mat_corrPainting1', tex.corrPainting1, { tint: '#f4ece2', bump: 0.12, spec: 0.20, specPower: 26, emissiveGain: 0.22, emissiveTint: '#9ab0cc', receiveCookie: false }),
    corrPainting2: makeWorldMat('mat_corrPainting2', tex.corrPainting2, { tint: '#f0ece4', bump: 0.12, spec: 0.20, specPower: 26, emissiveGain: 0.22, emissiveTint: '#96beb4', receiveCookie: false }),
    // Unique East Wing (Gothic Viaduct & Eclipse Observatory Tower) materials
    viaductCobble: makeWorldMat('mat_viaductCobble', tex.viaductCobble, { tint: '#bcc8d8', bump: 0.58, spec: 0.52, specPower: 38, roughMix: 0.34, receiveCookie: false }),
    obsStone: makeWorldMat('mat_obsStone', tex.obsStone, { tint: '#b8c0d4', bump: 0.54, spec: 0.20, specPower: 24, roughMix: 0.60, receiveCookie: false }),
    obsFloor: makeWorldMat('mat_obsFloor', tex.obsFloor, { tint: '#e4e2ec', bump: 0.26, spec: 0.68, specPower: 46, roughMix: 0.28, emissiveGain: 0.08, emissiveTint: '#9c8652', receiveCookie: false }),
    obsDome: makeWorldMat('mat_obsDome', tex.obsDome, { tint: '#cfd0ec', bump: 0.16, spec: 0.34, specPower: 30, roughMix: 0.50, emissiveGain: 0.22, emissiveTint: '#7a72b8', receiveCookie: false }),
    obsCopper: makeWorldMat('mat_obsCopper', tex.obsCopper, { tint: '#a4b2c4', bump: 0.42, spec: 0.62, specPower: 36, roughMix: 0.38, receiveCookie: false }),
    obsDarkWood: makeWorldMat('mat_obsDarkWood', tex.wood, { tint: '#543c44', bump: 0.40, spec: 0.32, specPower: 28, roughMix: 0.52, receiveCookie: false }),
    obsBanner: makeWorldMat('mat_obsBanner', tex.obsBanner, { tint: '#f0e8f4', bump: 0.24, spec: 0.18, specPower: 16, roughMix: 0.78, emissiveGain: 0.12, emissiveTint: '#a078b8', doubleSided: true, sway: 0.22, receiveCookie: false }),
    obsStarchart: makeWorldMat('mat_obsStarchart', tex.obsStarchart, { tint: '#fff2dc', bump: 0.10, spec: 0.16, specPower: 18, emissiveGain: 0.18, emissiveTint: '#d8be88', receiveCookie: false }),
    // Unique West Wing (Great Hall of Ash & Oaths + Sunken Crypt) materials
    cwCisternStone: makeWorldMat('mat_cwCisternStone', tex.cwCisternStone, { tint: '#989e89', bump: .54, spec: .18, receiveCookie: false }),
    cwPipeBronze: makeWorldMat('mat_cwPipeBronze', tex.cwPipeBronze, { tint:'#b8a58a', bump:.39, spec:.36, roughMix:.48, receiveCookie:false }),
    cwPipeIron: makeWorldMat('mat_cwPipeIron', tex.cwPipeIron, { tint:'#938f88', bump:.38, spec:.23, receiveCookie:false }),
    grottoDoor: makeWorldMat('mat_grottoDoor',tex.grottoDoor,{bump:.37,spec:.15,receiveCookie:false}),
    grottoInlay: makeWorldMat('mat_grottoInlay',tex.grottoInlay,{alphaCutoff:.34,bump:0,spec:.34,receiveCookie:false}),
    grottoLimestone: makeWorldMat('mat_grottoLimestone',tex.grottoLimestone,{tint:'#ada3b5',bump:.56,spec:.16,doubleSided:true,receiveCookie:false}),
    grottoGravel: makeWorldMat('mat_grottoGravel',tex.grottoGravel,{tint:'#a6afbd',bump:.53,spec:.22,receiveCookie:false}),
    grottoSchist: makeWorldMat('mat_grottoSchist', tex.grottoSchist, {tint:'#c3bad0',bump:.42,spec:.24,doubleSided:true,receiveCookie:false}),
    grottoRuin: makeWorldMat('mat_grottoRuin', tex.grottoRuin, {tint:'#e6dff3',bump:.24,spec:.39,receiveCookie:false}),
    grottoShore: makeWorldMat('mat_grottoShore', tex.grottoShore, {tint:'#bcb8cf',bump:.48,spec:.29,receiveCookie:false}),
    grottoQuartz: makeWorldMat('mat_grottoQuartz',tex.grottoQuartz,{tint:'#d8c6ff',bump:.065,spec:1.2,specPower:74,roughMix:.08,crystalGloss:1,emissiveGain:1.55,emissiveTint:'#bc9bff',receiveCookie:false}),
    grottoSelenite: makeWorldMat('mat_grottoSelenite',tex.grottoSelenite,{tint:'#bdeeff',bump:.043,spec:1.26,specPower:96,roughMix:.08,crystalGloss:1,emissiveGain:1.63,emissiveTint:'#88e9ff',receiveCookie:false}),
    grottoCalcite: makeWorldMat('mat_grottoCalcite',tex.grottoCalcite,{tint:'#ffc0db',bump:.058,spec:1.12,specPower:61,roughMix:.10,crystalGloss:1,emissiveGain:1.55,emissiveTint:'#ec82ca',receiveCookie:false}),
    grottoCrystal: makeWorldMat('mat_grottoCrystal', tex.grottoCrystal, {tint:'#ccbaff',bump:.065,spec:1.20,specPower:74,roughMix:.09,crystalGloss:1,emissiveGain:1.68,emissiveTint:'#b695ff',receiveCookie:false}),
    grottoOpal: makeWorldMat('mat_grottoOpal', tex.grottoOpal, {tint:'#b8ecff',bump:.055,spec:1.22,specPower:86,roughMix:.08,crystalGloss:1,emissiveGain:1.78,emissiveTint:'#8ae2ff',receiveCookie:false}),
    grottoLake: makeWorldMat('mat_grottoLake', tex.grottoSchist, {utilityWater:3,bump:0,spec:.92,specPower:70,roughMix:0,receiveCookie:false}),
    cwSumpWater: makeWorldMat('mat_cwSumpWater', tex.cwCisternStone, { utilityWater:1, bump:0, spec:.83, specPower:58, roughMix:0, receiveCookie:false }),
    cwSumpJet: makeWorldMat('mat_cwSumpJet', tex.cwCisternStone, { utilityWater:2, bump:0, spec:.62, specPower:38, roughMix:0, doubleSided:true, receiveCookie:false }),
    cwServiceMasonry: makeWorldMat('mat_cwServiceMasonry', tex.cwServiceMasonry, { tint: '#a49d8f', bump: .53, spec: .11, receiveCookie: false }),
    cwGrate: makeWorldMat('mat_cwGrate', tex.cwGrate, { tint: '#a1978b', bump: 0, spec: .18, alphaCutoff: .46, doubleSided: true, receiveCookie: false }),
    cwWorkTraces: makeWorldMat('mat_cwWorkTraces', tex.cwWorkTraces, { tint: '#d5c9b7', bump: 0, spec: .05, alphaCutoff: .25, receiveCookie: false }),
    cwGuide: makeWorldMat('mat_cwGuide', tex.cwGuide, { tint: '#a09e9a', bump: .41, spec: .32, roughMix: .78, receiveCookie: false }),
    cwService: makeWorldMat('mat_cwService', tex.cwService, { tint: '#a79a88', bump: .58, spec: .12, receiveCookie: false }),
    cwTunnel: makeWorldMat('mat_cwTunnel', tex.cwTunnel, { tint: '#a8a096', bump: .57, spec: .08, receiveCookie: false }),
    cwRibs: makeWorldMat('mat_cwRibs', tex.cwRibs, { tint: '#9b9690', bump: .56, spec: .08, receiveCookie: false }),
    cwWall: makeWorldMat('mat_cwWall', tex.cwWall, { tint: '#bcb0a4', bump: 0.51, spec: 0.07, receiveCookie: false }),
    cwTreads: makeWorldMat('mat_cwTreads', tex.cwTreads, { tint: '#c5b7a4', bump: 0.42, spec: 0.1, receiveCookie: false }),
    cwOak: makeWorldMat('mat_cwOak', tex.cwOak, { tint: '#bba68a', bump: 0.48, spec: 0.09, receiveCookie: false }),
    cwIron: makeWorldMat('mat_cwIron', tex.cwIron, { tint: '#9fa3a6', bump: 0.34, spec: 0.26, receiveCookie: false }),
    cwBronze: makeWorldMat('mat_cwBronze', tex.cwBronze, { tint: '#b5a797', bump: 0.38, spec: 0.22, receiveCookie: false }),
    cwBallast: makeWorldMat('mat_cwBallast', tex.cwBallast, { tint: '#8d8280', bump: 0.62, spec: 0.08, receiveCookie: false }),
    ghStone: makeWorldMat('mat_ghStone', tex.ghStone, { tint: '#d4cabd', bump: 0.56, spec: 0.18, specPower: 22, roughMix: 0.64, receiveCookie: false }),
    ghFloor: makeWorldMat('mat_ghFloor', tex.ghFloor, { tint: '#c8bfb2', bump: 0.44, spec: 0.42, specPower: 34, roughMix: 0.40, receiveCookie: false }),
    ghTimber: makeWorldMat('mat_ghTimber', tex.ghTimber, { tint: '#c6b09a', bump: 0.48, spec: 0.24, specPower: 24, roughMix: 0.58, receiveCookie: false }),
    ghCarpet: makeWorldMat('mat_ghCarpet', tex.ghCarpet, { tint: '#f0dfd2', bump: 0.28, spec: 0.08, specPower: 10, roughMix: 0.86, receiveCookie: false }),
    ghBanner: makeWorldMat('mat_ghBanner', tex.ghBanner, { tint: '#f2e4d8', bump: 0.22, spec: 0.14, specPower: 14, roughMix: 0.80, emissiveGain: 0.14, emissiveTint: '#b87642', doubleSided: true, sway: 0.18, receiveCookie: false }),
    ghCryptStone: makeWorldMat('mat_ghCryptStone', tex.ghCryptStone, { tint: '#b0b8ae', bump: 0.62, spec: 0.28, specPower: 26, roughMix: 0.54, receiveCookie: false }),
    ghRoofSlate: makeWorldMat('mat_ghRoofSlate', tex.ghRoofSlate, { tint: '#b8b0a8', bump: 0.52, spec: 0.34, specPower: 30, roughMix: 0.48, receiveCookie: false }),
    ghGlass: makeGlassMat('mat_ghGlass', tex.ghGlass, false),
    // Unique Open-Air Cloister materials (cold damp stone, wet slate, weathered oak, blackened iron — NO gold/brass!)
    cloisterStone: makeWorldMat('mat_cloisterStone', tex.cloisterStone, { tint: '#ded6c8', bump: 0.62, spec: 0.16, specPower: 20, roughMix: 0.72, receiveCookie: false }),
    cloisterNightflowers: makeWorldMat('mat_cloisterNightflowers', tex.cloisterNightflowers, { tint: '#e1e1c9', thinFoliage: 1, bump: 0, spec: 0, alphaCutoff: .43, sway: -.20, doubleSided: true, receiveCookie: false }),
    cloisterLilac: makeWorldMat('mat_cloisterLilac', tex.cloisterLilac, { tint: '#e8cbe9', thinFoliage: 1, bump: 0, spec: 0, alphaCutoff: .43, sway: -.20, doubleSided: true, receiveCookie: false }),
    cloisterFern: makeWorldMat('mat_cloisterFern', tex.cloisterFern, { tint: '#b7cdb2', thinFoliage: 1, bump: 0, spec: 0, alphaCutoff: .43, sway: -.20, doubleSided: true, receiveCookie: false }),
    cloisterFallenTwig: makeWorldMat('mat_cloisterFallenTwig', tex.cloisterFallenTwig, { tint: '#b9ada0', thinFoliage: 1, bump: 0, spec: 0, alphaCutoff: .40, receiveCookie: false }),
    cloisterWhiteCanopy: makeWorldMat('mat_cloisterWhiteCanopy', tex.cloisterWhiteCanopy, { tint: '#e8e1cd', thinFoliage: 1, bump: 0, spec: 0, alphaCutoff: .40, receiveCookie: false }),
    cloisterLilacCanopy: makeWorldMat('mat_cloisterLilacCanopy', tex.cloisterLilacCanopy, { tint: '#e0cbec', thinFoliage: 1, bump: 0, spec: 0, alphaCutoff: .40, receiveCookie: false }),
    cloisterGrassCanopy: makeWorldMat('mat_cloisterGrassCanopy', tex.cloisterGrassCanopy, { tint: '#a9bf9c', thinFoliage: 1, bump: 0, spec: 0, alphaCutoff: .40, receiveCookie: false }),
    cloisterIvyRunner: makeWorldMat('mat_cloisterIvyRunner', tex.cloisterIvyRunner, { tint: '#bbd5a9', thinFoliage: 1, bump: 0, spec: 0, alphaCutoff: .42, doubleSided: true, receiveCookie: false }),
    cloisterDriedWhite: makeWorldMat('mat_cloisterDriedWhite', tex.cloisterDriedWhite, { tint: '#c8bea0', thinFoliage: 1, bump: 0, spec: 0, alphaCutoff: .42, receiveCookie: false }),
    cloisterDriedLavender: makeWorldMat('mat_cloisterDriedLavender', tex.cloisterDriedLavender, { tint: '#c5b1bd', thinFoliage: 1, bump: 0, spec: 0, alphaCutoff: .42, receiveCookie: false }),
    cloisterDriedRose: makeWorldMat('mat_cloisterDriedRose', tex.cloisterDriedRose, { tint: '#bba39b', thinFoliage: 1, bump: 0, spec: 0, alphaCutoff: .42, receiveCookie: false }),
    cloisterOfferingCoin: makeWorldMat('mat_cloisterOfferingCoin', tex.cloisterOfferingCoin, { tint: '#ded3ad', bump: .29, spec: .24, roughMix: .76, receiveCookie: false }),
    cloisterIvy: makeWorldMat('mat_cloisterIvy', tex.cloisterIvy, { tint: '#c1d7b0', thinFoliage: 1, bump: 0, spec: 0, alphaCutoff: .43, doubleSided: true, receiveCookie: false }),
    cloisterSilverShrub: makeWorldMat('mat_cloisterSilverShrub', tex.cloisterSilverShrub, { tint: '#afbab0', thinFoliage: 1, bump: 0, spec: 0, alphaCutoff: .43, sway: -.14, doubleSided: true, receiveCookie: false }),
    cloisterPrayer: makeWorldMat('mat_cloisterPrayer', tex.cloisterPrayer, { tint: '#d4cabc', bump: .36, spec: .08, receiveCookie: false }),
    cloisterGarthStone: makeWorldMat('mat_cloisterGarthStone', tex.cloisterGarthStone, { tint: '#d0cbbd', bump: .58, spec: .12, receiveCookie: false }),
    cloisterPortal: makeWorldMat('mat_cloisterPortal', tex.cloisterPortal, { tint: '#adb9ae', bump: .3, spec: .12, receiveCookie: false }),
    cloisterRope: makeWorldMat('mat_cloisterRope', tex.cloisterRope, { tint: '#ada18a', bump: .25, spec: .06, receiveCookie: false }),
    cloisterCarved: makeWorldMat('mat_cloisterCarved', tex.cloisterCarved, { tint: '#dad4c8', bump: 0.46, spec: 0.18, specPower: 22, roughMix: 0.66, receiveCookie: false }),
    cloisterFlagstone: makeWorldMat('mat_cloisterFlagstone', tex.cloisterFlagstone, { tint: '#d5cebf', bump: 0.54, spec: 0.36, specPower: 34, roughMix: 0.38, receiveCookie: false }),
    cloisterGravel: makeWorldMat('mat_cloisterGravel', tex.cloisterGravel, { tint: '#c8c2b1', bump: 0.58, spec: 0.12, specPower: 14, roughMix: 0.84, receiveCookie: false }),
    cloisterMoss: makeWorldMat('mat_cloisterMoss', tex.cloisterMoss, { tint: '#b9ceb1', bump: 0.52, spec: 0.08, specPower: 10, roughMix: 0.90, receiveCookie: false }),
    cloisterSlate: makeWorldMat('mat_cloisterSlate', tex.cloisterSlate, { tint: '#d0d8e2', bump: 0.56, spec: 0.36, specPower: 30, roughMix: 0.46, receiveCookie: false }),
    cloisterTimber: makeWorldMat('mat_cloisterTimber', tex.cloisterTimber, { tint: '#7d7468', bump: 0.56, spec: 0.12, specPower: 14, roughMix: 0.84, receiveCookie: false }), // Pass 17: dark oak — pale tint read as plastic/show-through
    cloisterIron: makeWorldMat('mat_cloisterIron', tex.cloisterIron, { tint: '#b8c0cc', bump: 0.52, spec: 0.48, specPower: 30, roughMix: 0.44, receiveCookie: false }),
    cloisterBark: makeWorldMat('mat_cloisterBark', tex.cloisterBark, { tint: '#ad9e90', bump: .39, spec: .07, receiveCookie: false }),
    cloisterYew: makeWorldMat('mat_cloisterYew', tex.cloisterYew, { tint: '#b1c3b6', thinFoliage: 1, bump: 0.0, spec: 0.0, specPower: 10, alphaCutoff: 0.44, sway: -0.22, doubleSided: true, receiveCookie: false }),
    cloisterHerb: makeWorldMat('mat_cloisterHerb', tex.cloisterHerb, { tint: '#c4cec2', bump: 0.0, spec: 0.08, specPower: 10, alphaCutoff: 0.44, sway: -0.36, doubleSided: true, receiveCookie: false }),
    cloisterEpitaph: makeWorldMat('mat_cloisterEpitaph', tex.cloisterEpitaph, { tint: '#ccd4de', bump: 0.55, spec: 0.14, specPower: 18, roughMix: 0.74, receiveCookie: false }), // Pass 17: relief cross baked in texture — stronger bump
    cloisterLedger: makeWorldMat('mat_cloisterLedger', tex.cloisterLedger, { tint: '#c6d0da', bump: 0.40, spec: 0.20, specPower: 20, roughMix: 0.70, receiveCookie: false }),
    necroStone: makeWorldMat('mat_necroStone', tex.necroStone, { tint: '#c4c4bf', bump: 0.48, spec: 0.18, roughMix: 0.75, receiveCookie: false }),
    necroPortal: makeWorldMat('mat_necroPortal', tex.necroPortal, { tint: '#bdb8b0', bump: .36, spec: .12, receiveCookie: false }),
    necroCopper: makeWorldMat('mat_necroCopper', tex.necroCopper, { tint: '#b8cbc8', bump: .38, spec: .32, roughMix: .72, receiveCookie: false }),
    necroFrieze: makeWorldMat('mat_necroFrieze', tex.necroFrieze, { tint: '#d0c7b8', bump: .53, spec: .10, receiveCookie: false }),
    necroSlate: makeWorldMat('mat_necroSlate', tex.necroSlate, { tint: '#babecb', bump: 0.34, spec: 0.41, roughMix: 0.46, receiveCookie: false }),
    necroRelief: makeWorldMat('mat_necroRelief', tex.necroRelief, { tint: '#dbd0be', bump: 0.52, spec: 0.12, receiveCookie: false }),
    bellOak: makeWorldMat('mat_bellOak', tex.bellOak, { tint: '#d1b895', bump: .48, spec: .10, roughMix: .85, receiveCookie: false }),
    necroBell: makeWorldMat('mat_necroBell', tex.necroBell, { tint: '#d5b083', bump: .49, spec: .38, specPower: 25, roughMix: .55, receiveCookie: false }),
    necroVotive: makeWorldMat('mat_necroVotive', tex.necroVotive, { tint: '#e1ccb1', alphaCutoff: 0.39, spec: 0.32, doubleSided: true, receiveCookie: false }),
    necroRoots: makeWorldMat('mat_necroRoots', tex.necroRoots, { tint: '#a59b91', alphaCutoff: 0.42, doubleSided: true, receiveCookie: false }),
    necroWater,
    // Special FX materials
    sky: skyMat,
    stars: starsMat,
    glass: makeGlassMat('mat_glass', tex.stainedGlass, false),
    glassRose: makeGlassMat('mat_glassRose', tex.stainedRose, true),
    obsClockRose: makeGlassMat('mat_obsClockRose', tex.obsClockRose, true),
    consGlass: makeGlassMat('mat_consGlass', tex.consGlass, false, true),
    clearGlass: makeGlassMat('mat_clearGlass', tex.wax, false, true),
    clocheGlass: makeGlassMat('mat_clocheGlass', tex.wax, false, true),
    godRay: godRayMat,
    flameCandle: makeFlameMat('mat_flameCandle', 0.85),
    flameHearth: makeFlameMat('mat_flameHearth', 2.6),
    ember: emberMat,
    halo: haloMat,
    arcaneStar: makeArcaneMat('mat_arcaneStar', 0.0, false),
    scryingWater: makeArcaneMat('mat_scryingWater', 1.0, false),
    runeRing: makeArcaneMat('mat_runeRing', 2.0, true),
    dust: dustMat,
    silhouette: silMat, skylineStone, skylineSlate,
    necroCeramic: makeWorldMat('mat_necroCeramic',tex.necroCeramic,{tint:'#c79580',bump:.31,spec:.14,receiveCookie:false}),
  };

  // Mark conservatory glasshouse (2.0), antique crown viewing glass (3.0), and curved blown cloche glass (4.0)
  mats.consGlass.setFloat('uIsRose', 2.0);
  mats.clearGlass.setFloat('uIsRose', 3.0);
  mats.clocheGlass.setFloat('uIsRose', 4.0);

  // Dedicated animated fountain water materials (depth write off + alphaIndex = 1 so flames always draw on top!)
  const makeFountainWaterMat = (name, splashRadius, splashCount) => {
    const m = new ShaderMaterial(name, scene, { vertex: 'fountainWater', fragment: 'fountainWater' }, {
      attributes: ['position', 'uv'],
      uniforms: ['world', 'viewProjection', 'uTime', 'uCameraPos', 'uPulseBoost', 'uSplashRadius', 'uSplashCount','uWellRippleAge'],
      needAlphaBlending: splashCount >= 0,
    });
    m.setFloat('uSplashRadius', splashRadius);
    m.setFloat('uSplashCount', splashCount);
    m.setFloat('uWellRippleAge',99);
    m.setFloat('uPulseBoost', 0.0);
    m.backFaceCulling = false;
    m.disableDepthWrite = splashCount >= 0;
    return m;
  };
  const fountainWaterMats = [
    makeFountainWaterMat('mat_fountainWaterMain', 0.392, 8.0),
    makeFountainWaterMat('mat_fountainWaterMid', 0.419, 4.0),
    makeFountainWaterMat('mat_fountainWaterTop', 0.0, 0.0),
    makeFountainWaterMat('mat_cloisterWater', 0.0, -1.0),
    makeFountainWaterMat('mat_wellBucketWater', 0.0, -1.0),
  ];
  mats.fountainWaterMain = fountainWaterMats[0];
  mats.fountainWaterMid = fountainWaterMats[1];
  mats.fountainWaterTop = fountainWaterMats[2];
  mats.cloisterWater = fountainWaterMats[3];
  mats.wellBucketWater = fountainWaterMats[4];

  // Dedicated scrolling translucent parabolic fountain water-jet shader (no diamond grid!)
  const waterJetMat = new ShaderMaterial('mat_waterJet', scene, { vertex: 'waterJet', fragment: 'waterJet' }, {
    attributes: ['position', 'normal', 'uv'],
    uniforms: ['world', 'viewProjection', 'uTime', 'uCameraPos'],
    needAlphaBlending: true,
  });
  waterJetMat.backFaceCulling = false;
  waterJetMat.disableDepthWrite = true;
  mats.waterJet = waterJetMat;
  // Teal-silver volumetric moonbeam shafts for the conservatory cupola
  const consGodRayMat = new ShaderMaterial('mat_consGodRay', scene, { vertex: 'godRay', fragment: 'godRay' }, {
    attributes: ['position', 'normal', 'uv'],
    uniforms: ['world', 'viewProjection', 'uCameraPos', 'uTime', 'uColor', 'uIntensity'],
    needAlphaBlending: true,
  });
  consGodRayMat.setColor3('uColor', Color3.FromHexString('#6ee0cc'));
  consGodRayMat.setFloat('uIntensity', 0.085);
  consGodRayMat.backFaceCulling = false;
  consGodRayMat.disableDepthWrite = true;
  consGodRayMat.alphaMode = Constants.ALPHA_ADD;
  mats.consGodRay = consGodRayMat;

  // Silver-violet volumetric starlight moonbeam streaming down through the open Observatory dome slit!
  const obsGodRayMat = new ShaderMaterial('mat_obsGodRay', scene, { vertex: 'godRay', fragment: 'godRay' }, {
    attributes: ['position', 'normal', 'uv'],
    uniforms: ['world', 'viewProjection', 'uCameraPos', 'uTime', 'uColor', 'uIntensity'],
    needAlphaBlending: true,
  });
  obsGodRayMat.setColor3('uColor', Color3.FromHexString('#9c92f0'));
  obsGodRayMat.setFloat('uIntensity', 0.11);
  obsGodRayMat.backFaceCulling = false;
  obsGodRayMat.disableDepthWrite = true;
  obsGodRayMat.alphaMode = Constants.ALPHA_ADD;
  mats.obsGodRay = obsGodRayMat;

  let grid,gridTexture,lightTexture,lightData,stationary=[];
  function setWorldLights(lights) {
    stationary=lights;
    grid=buildLightGrid(lights);
    gridTexture?.dispose();lightTexture?.dispose();
    const texture=(data,w,h)=>{
      const t=RawTexture.CreateRGBATexture(data,w,h,scene,false,false,Texture.NEAREST_SAMPLINGMODE);
      t.wrapU=t.wrapV=Texture.CLAMP_ADDRESSMODE;
      return t;
    };
    lightData=encodeWorldLights(lights,grid);
    gridTexture=texture(grid.data,grid.width,grid.height);
    lightTexture=texture(lightData,lights.length+1,4);
    for(const m of worldMats) {
      m.setTexture('uLightGrid',gridTexture);m.setTexture('uLightAtlas',lightTexture);
      m.setVector3('uLightGridMin',new Vector3(...grid.min));
      m.setVector3('uLightGridDims',new Vector3(...grid.dims));
      m.setVector2('uLightGridTexSize',new Vector2(grid.width,grid.height));
      m.setFloat('uLightGridStride',grid.stride);m.setFloat('uLightAtlasWidth',lights.length+1);
      m.setArray4('uTorchPosRange',[0,0,0,0]);m.setArray4('uTorchColorInt',[0,0,0,0]);
    }
  }

  let currentSnapStrength = 0.48;
  let currentSnapRes = new Vector2(640, 360);

  // During MirrorTexture pass, disable clip-space vertex snap & clip below y=0
  mirror.onBeforeRenderObservable.add(() => {
    for (const m of allSnapMats) {
      m.setFloat('uClipY', 1.0);
      m.setFloat('uSnapStrength', 0.0);
    }
    skyMat.setFloat('uClipY', 1.0);
    starsMat.setFloat('uClipY',1.0);
    mats.glass.setFloat('uClipY', 1.0);
    mats.glassRose.setFloat('uClipY', 1.0);
    mats.obsClockRose.setFloat('uClipY', 1.0);
    mats.ghGlass.setFloat('uClipY', 1.0);
    mats.consGlass.setFloat('uClipY', 1.0);
    for(const m of skylineMats) m.setFloat('uClipY',1);
  });
  mirror.onAfterRenderObservable.add(() => {
    for (const m of allSnapMats) {
      m.setFloat('uClipY', 0.0);
      m.setFloat('uSnapStrength', currentSnapStrength);
    }
    skyMat.setFloat('uClipY', 0.0);
    starsMat.setFloat('uClipY',0.0);
    mats.glass.setFloat('uClipY', 0.0);
    mats.glassRose.setFloat('uClipY', 0.0);
    mats.obsClockRose.setFloat('uClipY', 0.0);
    mats.ghGlass.setFloat('uClipY', 0.0);
    mats.consGlass.setFloat('uClipY', 0.0);
    for(const m of skylineMats) m.setFloat('uClipY',0);
  });

  // Textures with mipmaps (TRILINEAR in HD, NEAREST_NEAREST_MIPNEAREST in PSX)
  const mipTextures = [
    tex.ashlar, tex.dressed, tex.frieze, tex.vault, tex.vaultPlain, tex.soot,
    tex.floor, tex.floorPolish, tex.wood, tex.bookshelf, tex.rug, tex.banner, tex.tapestry,
    tex.consStone, tex.consCobble, tex.consMosaic, tex.consVerdigris, tex.consVerdigrisPanel,
    tex.consGardeningDecals, tex.consMarble, tex.consTerracotta, tex.consSoil,
    tex.corrStone, tex.corrFloor, tex.corrRug,
    tex.viaductCobble, tex.obsStone, tex.obsFloor, tex.obsDome, tex.obsCopper, tex.obsBanner,
    tex.grottoDoor,tex.grottoLimestone,tex.grottoGravel,
    tex.grottoQuartz,tex.grottoSelenite,tex.grottoCalcite,
    tex.grottoSchist, tex.grottoRuin, tex.grottoShore, tex.grottoCrystal, tex.grottoOpal,
    tex.cwPipeBronze, tex.cwPipeIron, tex.cwCisternStone, tex.cwServiceMasonry, tex.cwGrate, tex.cwWorkTraces, tex.cwGuide, tex.cwService, tex.cwTunnel, tex.cwRibs, tex.cwWall, tex.cwTreads, tex.cwOak, tex.cwIron, tex.cwBronze, tex.cwBallast,
    tex.ghStone, tex.ghFloor, tex.ghTimber, tex.ghCarpet, tex.ghCryptStone, tex.ghRoofSlate,
    tex.cloisterIvyRunner, tex.cloisterDriedWhite, tex.cloisterDriedLavender, tex.cloisterDriedRose, tex.cloisterOfferingCoin,
    tex.cloisterFallenTwig, tex.cloisterWhiteCanopy, tex.cloisterLilacCanopy, tex.cloisterGrassCanopy,
    tex.cloisterNightflowers, tex.cloisterLilac, tex.cloisterFern, tex.cloisterIvy, tex.cloisterSilverShrub, tex.cloisterPrayer, tex.cloisterGarthStone,
    tex.cloisterStone, tex.cloisterPortal, tex.cloisterRope, tex.cloisterCarved, tex.cloisterFlagstone, tex.cloisterGravel,
    tex.cloisterMoss, tex.cloisterBark, tex.cloisterYew, tex.cloisterSlate, tex.cloisterTimber, tex.cloisterIron,
    tex.cloisterEpitaph, tex.cloisterLedger,
    tex.skylineCrag,tex.skylineStone,tex.skylineSlate,tex.necroCeramic,
    tex.necroStone, tex.necroSlate, tex.necroPortal, tex.necroCopper, tex.necroFrieze, tex.necroRelief, tex.necroRoots, tex.necroVotive, tex.necroBell, tex.bellOak,
  ];
  // Procedural DynamicTextures without mipmaps (BILINEAR in HD, NEAREST in PSX — WebGL1 mipmap-safe!)
  const flatTextures = [tex.brass, tex.iron, tex.velvet, tex.leather, tex.pages, tex.wax, tex.consLilyPad];
  const baseBumps = new Map([
    [mats.wood, 0.45],
    [mats.obsDarkWood, 0.40],
    [mats.consVerdigris, 0.32],
    [mats.consVerdigrisPanel, 0.44],
    [mats.consCobble, 0.56],
    [mats.corrFloor, 0.42],
    [mats.viaductCobble, 0.58],
    [mats.obsStone, 0.54],
    [mats.obsCopper, 0.42],
    [mats.ghStone, 0.56],
    [mats.ghFloor, 0.44],
    [mats.ghTimber, 0.48],
    [mats.ghCryptStone, 0.62],
    [mats.ghRoofSlate, 0.52],
    [mats.cloisterStone, 0.62],
    [mats.cloisterCarved, 0.46],
    [mats.cloisterFlagstone, 0.54],
    [mats.cloisterGravel, 0.58],
    [mats.cloisterSlate, 0.56],
    [mats.cloisterTimber, 0.56],
    [mats.cloisterIron, 0.52],
    [mats.necroStone, 0.48],
    [mats.necroSlate, 0.34],
    [mats.necroRelief, 0.52],
  ]);

  function applyRetroParams(snapW, snapH, snapStrength, affine, mirrorNearest = false, smoothHD = false) {
    currentSnapStrength = snapStrength;
    currentSnapRes.set(snapW, snapH);
    for (const m of allSnapMats) {
      m.setVector2('uSnapRes', currentSnapRes);
      m.setFloat('uSnapStrength', snapStrength);
      if (m !== floorMat) m.setFloat('uAffine', affine);
    }
    const mode = smoothHD ? Texture.TRILINEAR_SAMPLINGMODE : Texture.NEAREST_NEAREST_MIPNEAREST;
    for (const t of mipTextures) {
      t.updateSamplingMode(mode);
      t.anisotropicFilteringLevel = smoothHD ? 4 : 1;
    }
    const flatMode = smoothHD ? Texture.BILINEAR_SAMPLINGMODE : Texture.NEAREST_SAMPLINGMODE;
    for (const t of flatTextures) {
      t.updateSamplingMode(flatMode);
    }
    // Gently soften noisy derivative-bump on wood & patinated metal in smooth HD mode
    for (const [m, bVal] of baseBumps) {
      m.setFloat('uBumpStrength', smoothHD ? bVal * 0.72 : bVal);
    }
    mirror.updateSamplingMode(mirrorNearest ? Texture.NEAREST_SAMPLINGMODE : Texture.BILINEAR_SAMPLINGMODE);
  }

  function updateFrame(time, cameraPos, portable, pulseBoost = 0) {
    if(grid)lightTexture.update(encodeWorldLights(stationary,grid,lightData));
    const torchPos=portable?[portable.x,portable.y,portable.z,portable.range]:[0,0,0,0];
    const torchColor=portable?[portable.r,portable.g,portable.b,portable.intensity]:[0,0,0,0];
    for (const m of worldMats) {
      m.setVector3('uCameraPos', cameraPos);
      m.setFloat('uTime', time);
      m.setArray4('uTorchPosRange',torchPos);
      m.setArray4('uTorchColorInt',torchColor);
    }
    skyMat.setFloat('uTime', time);
    skyMat.setVector3('uCameraPos',cameraPos);
    for(const m of skylineMats) {m.setVector3('uCameraPos',cameraPos);m.setFloat('uTime',time);}
    starsMat.setFloat('uTime',time);
    mats.glass.setVector3('uCameraPos', cameraPos);
    mats.glass.setFloat('uTime', time);
    mats.glassRose.setVector3('uCameraPos', cameraPos);
    mats.glassRose.setFloat('uTime', time);
    mats.obsClockRose.setVector3('uCameraPos', cameraPos);
    mats.obsClockRose.setFloat('uTime', time);
    mats.ghGlass.setVector3('uCameraPos', cameraPos);
    mats.ghGlass.setFloat('uTime', time);
    mats.consGlass.setVector3('uCameraPos', cameraPos);
    mats.consGlass.setFloat('uTime', time);
    mats.clearGlass.setVector3('uCameraPos', cameraPos);
    mats.clearGlass.setFloat('uTime', time);
    mats.clocheGlass.setVector3('uCameraPos', cameraPos);
    mats.clocheGlass.setFloat('uTime', time);
    for (const fw of fountainWaterMats) {
      fw.setVector3('uCameraPos', cameraPos);
      fw.setFloat('uTime', time);
      fw.setFloat('uPulseBoost', pulseBoost);
    }
    waterJetMat.setVector3('uCameraPos', cameraPos);
    waterJetMat.setFloat('uTime', time);
    mats.consMoonDrop.setVector3('uCameraPos', cameraPos);
    mats.consMoonDrop.setFloat('uTime', time);
    mats.consMoonDrop.setFloat('uPulseBoost', pulseBoost);
    godRayMat.setVector3('uCameraPos', cameraPos);
    godRayMat.setFloat('uTime', time);
    consGodRayMat.setVector3('uCameraPos', cameraPos);
    consGodRayMat.setFloat('uTime', time);
    obsGodRayMat.setVector3('uCameraPos', cameraPos);
    obsGodRayMat.setFloat('uTime', time);
    mats.flameCandle.setFloat('uTime', time);
    mats.flameHearth.setFloat('uTime', time);
    emberMat.setFloat('uTime', time);
    haloMat.setFloat('uTime', time);
    mats.arcaneStar.setFloat('uTime', time);
    mats.arcaneStar.setVector3('uCameraPos', cameraPos);
    mats.arcaneStar.setFloat('uPulseBoost', pulseBoost);
    mats.scryingWater.setFloat('uTime', time);
    mats.scryingWater.setVector3('uCameraPos', cameraPos);
    mats.scryingWater.setFloat('uPulseBoost', pulseBoost);
    mats.runeRing.setFloat('uTime', time);
    mats.runeRing.setVector3('uCameraPos', cameraPos);
    mats.runeRing.setFloat('uPulseBoost', pulseBoost);
    necroWater.setFloat('uTime', time);
    necroWater.setVector3('uCameraPos', cameraPos);
    dustMat.setFloat('uTime', time);
  }

  let floorReflectionEnabled=true;
  function setGraphicsOptions({contactAO,cloudShadows,floorReflection=true}) {
    floorReflectionEnabled=floorReflection;
    floorMat.setFloat('uReflectStrength',floorReflectionEnabled ? .62 : 0);
    for(const m of worldMats) {
      m.setFloat('uContactAO',contactAO?1:0);
      m.setFloat('uCloudShadows',cloudShadows?1:0);
    }
  }
  setGraphicsOptions({contactAO:true,cloudShadows:true});
  return { mats, tex, mirror, get floorReflectionEnabled() {return floorReflectionEnabled;}, applyRetroParams, updateFrame, setGraphicsOptions, setWorldLights };
}

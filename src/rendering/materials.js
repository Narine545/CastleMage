import { bakeCastleMoon, MOON_SHEET } from './castleMoon.js';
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
import { createCastleTiles } from './castleTiles.js';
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
  'world', 'viewProjection', 'uTime', 'uSway',
  'uTint', 'uAlphaCutoff','uThinFoliage','uUtilityWater','uUtilityFlow', 'uCrystalGloss', 'uNecroWet', 'uUvScale',
  'uCameraPos', 'uBumpStrength', 'uSpecStrength', 'uSpecPower', 'uRoughMix',
  'uEmissiveGain', 'uEmissiveTint', 'uClipY', 'uReceiveCookie',
  'uFogColor', 'uMistColor', 'uFogDensity', 'uAmbientSky', 'uAmbientGround',
  'uMoonDir', 'uMoonColor','uContactAO','uCloudShadows', 'uLightGridMin','uLightGridDims','uLightGridTexSize','uLightGridStride','uLightAtlasWidth','uTorchPosRange','uTorchColorInt',
];

function loadTex(scene, url, { repeat = true, bilinear = false, hasAlpha = false } = {}) {
  const sampling = bilinear ? Texture.BILINEAR_SAMPLINGMODE : Texture.TRILINEAR_SAMPLINGMODE;
  const tex = new Texture(url, scene, bilinear, true, sampling);
  tex.wrapU = tex.wrapV = repeat ? Texture.WRAP_ADDRESSMODE : Texture.CLAMP_ADDRESSMODE;
  if (hasAlpha) tex.hasAlpha = true;
  return tex;
}

export function createMaterialLibrary(scene) {
  registerShaders();

  // Keep the technical damp stone, fractured rock and distant slate in memory.
  // Close to the player use the original, location-specific masonry with mipmaps.
  const quarry = createCastleTiles(scene);
  const tex = {
    ashlar: loadTex(scene, './textures/stone_ashlar.avif'),
    dressed: loadTex(scene, './textures/stone_dressed.avif'),
    frieze: loadTex(scene, './textures/stone_frieze.avif'),
    vault: loadTex(scene, './textures/stone_vault.avif'),
    vaultPlain: loadTex(scene, './textures/stone_vault_plain.avif'),
    soot: loadTex(scene, './textures/stone_soot.avif'),
    floor: loadTex(scene, './textures/stone_floor.avif'),
    floorPolish: loadTex(scene, './textures/stone_floor_polish.avif'),
    wood: loadTex(scene, './textures/wood_oak.avif'),
    bookshelf: loadTex(scene, './textures/bookshelf.avif'),
    rug: loadTex(scene, './textures/rug.avif', { repeat: false }),
    banner: loadTex(scene, './textures/banner.avif', { repeat: false }),
    tapestry: loadTex(scene, './textures/tapestry.avif', { repeat: false }),
    stainedGlass: loadTex(scene, './textures/stained_glass.avif', { repeat: false }),
    stainedRose: loadTex(scene, './textures/stained_glass_rose.avif', { repeat: false }),
    // Antique oil painting replacing procedural placeholder over Hall 1 hearth
    painting: loadTex(scene, './textures/painting_spire.avif', { repeat: false, bilinear: true }),
    // Unique textures for Hall 2: Moondew Conservatory (Оранжерея Лунной Росы)
    consStone: loadTex(scene, './textures/cons_stone_moss.avif'),
    consCobble: loadTex(scene, './textures/cons_cobble.avif'),
    consMosaic: loadTex(scene, './textures/cons_mosaic.avif'),
    consVerdigris: loadTex(scene, './textures/cons_verdigris.avif'),
    consVerdigrisPanel: loadTex(scene, './textures/cons_verdigris_panel.avif', { repeat: false }),
    consMarble: loadTex(scene, './textures/cons_marble.avif'),
    consTerracotta: loadTex(scene, './textures/cons_terracotta.avif'),
    consSoil: loadTex(scene, './textures/cons_soil.avif'),
    consGardeningDecals: loadTex(scene, './textures/cons_gardening_decals.avif', { repeat: false }),
    consFern: loadTex(scene, './textures/cons_foliage_fern.avif', { repeat: false }),
    consIvy: loadTex(scene, './textures/cons_ivy_vine.avif', { repeat: false }),
    consNightrose: loadTex(scene, './textures/cons_nightrose.avif', { repeat: false }),
    consGlass: createConservatoryGlassTexture(scene),
    consLilyPad: createLilyPadTexture(scene),
    // Unique textures for the Grand East-West Connecting Corridor (Галерея Сводов)
    corrStone: loadTex(scene, './textures/corr_stone.avif'),
    corrFloor: loadTex(scene, './textures/corr_floor.avif'),
    corrRug: loadTex(scene, './textures/corr_rug.avif', { repeat: true }),
    corrPainting1: loadTex(scene, './textures/corr_painting_1.avif', { repeat: false, bilinear: true }),
    corrPainting2: loadTex(scene, './textures/corr_painting_2.avif', { repeat: false, bilinear: true }),
    // Unique textures for the East Wing: Gothic Viaduct & Eclipse Observatory Tower (Башня Затмений)
    viaductCobble: loadTex(scene, './textures/viaduct_cobble.avif'),
    windPane: loadTex(scene, './textures/forest_pane.avif', { repeat: false }),
    obsStone: loadTex(scene, './textures/obs_stone.avif'),
    obsFloor: loadTex(scene, './textures/obs_floor.avif', { repeat: false }),
    obsDome: loadTex(scene, './textures/obs_dome.avif'),
    fireIron:loadTex(scene,'./textures/hearth_forge.avif'),
    obsCopper: loadTex(scene, './textures/obs_copper.avif'),
    obsClockRose: loadTex(scene, './textures/obs_clock_rose.avif', { repeat: false }),
    obsBanner: loadTex(scene, './textures/obs_banner.avif', { repeat: false }),
    obsStarchart: loadTex(scene, './textures/obs_starchart.avif', { repeat: false, bilinear: true }),
    // Unique textures for the West Wing: Great Hall of Ash & Oaths + Sunken Crypt Stairwell
    cwPipeBronze: loadTex(scene, './textures/cw_pipe_bronze.avif'),
    cwPipeIron: loadTex(scene, './textures/cw_pipe_iron.avif'),
    cwCisternStone: quarry.damp,
    grottoDoor: loadTex(scene, './textures/grotto_door_slate.avif'),
    grottoInlay: loadTex(scene, './textures/grotto_door_inlay.avif',{repeat:false,bilinear:true,hasAlpha:true}),
    grottoLimestone: loadTex(scene, './textures/grotto_limestone_broken.avif'),
    grottoGravel: loadTex(scene, './textures/grotto_wet_gravel.avif'),
    grottoStair: loadTex(scene, './textures/grotto_stair_basalt.avif'),
    grottoSchist: loadTex(scene, './textures/grotto_schist.avif'),
    grottoRuin: loadTex(scene, './textures/grotto_ruin.avif'),
    grottoShore: loadTex(scene, './textures/grotto_shore.avif'),
    grottoQuartz: loadTex(scene, './textures/grotto_quartz_smoke.avif'),
    grottoSelenite: loadTex(scene, './textures/grotto_selenite.avif'),
    grottoCalcite: loadTex(scene, './textures/grotto_rose_calcite.avif'),
    grottoCrystal: loadTex(scene, './textures/grotto_crystal.avif'),
    grottoOpal: loadTex(scene, './textures/grotto_opal.avif'),
    cwServiceMasonry: quarry.damp,
    cwGrate: loadTex(scene, './textures/cw_service_grate.avif', { repeat: false }),
    cwWorkTraces: loadTex(scene, './textures/cw_work_traces.avif', { repeat: false }),
    cwGuide: loadTex(scene, './textures/cw_guide_steel.avif'),
    cwService: loadTex(scene, './textures/cw_service_door.avif'),
    cwTunnel: loadTex(scene, './textures/cw_tunnel.avif'),
    cwRibs: loadTex(scene, './textures/cw_ribs.avif'),
    cwWall: loadTex(scene, './textures/cw_wall.avif'),
    cwTreads: loadTex(scene, './textures/cw_treads_dark.avif'),
    cwOak: loadTex(scene, './textures/cw_oak.avif'),
    cwIron: loadTex(scene, './textures/cw_mechanism.avif'),
    cwBronze: loadTex(scene, './textures/cw_fittings.avif'),
    cwBallast: loadTex(scene, './textures/cw_rubble_blocks.avif'),
    ghStone: loadTex(scene, './textures/gh_stone.avif'),
    ghFloor: loadTex(scene, './textures/gh_floor.avif'),
    ghTimber: loadTex(scene, './textures/gh_timber.avif'),
    ghCarpet: loadTex(scene, './textures/gh_carpet.avif', { repeat: true }),
    ghBanner: loadTex(scene, './textures/gh_banner.avif', { repeat: false, bilinear: true }),
    ghGlass: loadTex(scene, './textures/gh_glass.avif', { repeat: true }),
    ghCryptStone: loadTex(scene, './textures/gh_crypt_stone.avif'),
    ghRoofSlate: loadTex(scene, './textures/gh_roof_slate.avif'),
    // Unique textures for the Open-Air Cloister (Открытый Клуатр — strictly stone, iron, weathered oak & muted foliage)
    cloisterStone: loadTex(scene, './textures/cloister_stone.avif'),
    cloisterNightflowers: loadTex(scene, './textures/cloister_nightflowers.avif', { repeat: false }),
    cloisterLilac: loadTex(scene, './textures/cloister_lilac.avif', { repeat: false }),
    cloisterFern: loadTex(scene, './textures/cloister_fern.avif', { repeat: false }),
    cloisterFallenTwig: loadTex(scene, './textures/cloister_fallen_twig.avif', { repeat: false }),
    cloisterWhiteCanopy: loadTex(scene, './textures/cloister_white_canopy.avif', { repeat: false }),
    cloisterLilacCanopy: loadTex(scene, './textures/cloister_lilac_canopy.avif', { repeat: false }),
    cloisterGrassCanopy: loadTex(scene, './textures/cloister_grass_canopy.avif', { repeat: false }),
    cloisterIvyRunner: loadTex(scene, './textures/cloister_ivy_runner.avif', { repeat: false }),
    cloisterDriedWhite: loadTex(scene, './textures/cloister_dried_white.avif', { repeat: false }),
    cloisterDriedLavender: loadTex(scene, './textures/cloister_dried_lavender.avif', { repeat: false }),
    cloisterDriedRose: loadTex(scene, './textures/cloister_dried_rose.avif', { repeat: false }),
    cloisterOfferingCoin: loadTex(scene, './textures/cloister_offering_coin.avif', { repeat: false }),
    cloisterIvy: loadTex(scene, './textures/cloister_ivy.avif', { repeat: false }),
    cloisterSilverShrub: loadTex(scene, './textures/cloister_silver_shrub.avif', { repeat: false }),
    cloisterPrayer: loadTex(scene, './textures/cloister_prayer.avif', { repeat: false }),
    cloisterGarthStone: loadTex(scene, './textures/cloister_garth_stone.avif'),
    cloisterPortal: loadTex(scene, './textures/cloister_portal_trim.avif'),
    cloisterRope: loadTex(scene, './textures/cloister_well_rope.avif'),
    cloisterCarved: loadTex(scene, './textures/cloister_carved.avif'),
    cloisterFlagstone: loadTex(scene, './textures/cloister_flagstone.avif'),
    cloisterGravel: loadTex(scene, './textures/cloister_gravel.avif'),
    cloisterMoss: loadTex(scene, './textures/cloister_moss.avif'),
    cloisterSlate: loadTex(scene, './textures/cloister_slate.avif'),
    cloisterTimber: loadTex(scene, './textures/cloister_timber.avif'),
    cloisterIron: loadTex(scene, './textures/cloister_iron.avif'),
    cloisterBark: loadTex(scene, './textures/cloister_yew_bark.avif'),
    cloisterYew: loadTex(scene, './textures/cloister_yew_spray.avif', { repeat: false }),
    cloisterHerb: loadTex(scene, './textures/cloister_foliage_herb.avif', { repeat: false }),
    // Pass 16 bespoke single-panel textures: inscription-field epitaph stele & engraved ledger slabs
    cloisterEpitaph: loadTex(scene, './textures/cloister_epitaph.avif', { repeat: false }),
    cloisterLedger: loadTex(scene, './textures/cloister_ledger.avif', { repeat: false }),
    skylineCrag: quarry.crag,
    skylineSlate: quarry.slate,
    necroCeramic: loadTex(scene, './textures/necro_votive_ceramic.avif'),
    necroStone: loadTex(scene, './textures/necropolis_ashlar.avif'),
    necroPortal: loadTex(scene, './textures/necro_portal_limestone.avif'),
    necroCopper: loadTex(scene, './textures/necro_copper_tiles.avif'),
    necroFrieze: loadTex(scene, './textures/necro_carved_frieze.avif'),
    necroSlate: loadTex(scene, './textures/necropolis_paving.avif'),
    necroRelief: loadTex(scene, './textures/necropolis_relief.avif', { repeat: false }),
    bellOak: loadTex(scene, './textures/bell_headstock_oak.avif'),
    necroBell: loadTex(scene, './textures/necropolis_bell.avif'),
    necroVotive: loadTex(scene, './textures/necropolis_votive.avif', { repeat: false, hasAlpha: true }),
    necroRoots: loadTex(scene, './textures/necropolis_roots.avif', { repeat: false, hasAlpha: true }),
    necroBanner: loadTex(scene, './textures/necro_banner.avif', { repeat: false }),
    necroBannerTall: loadTex(scene, './textures/necro_banner_tall.avif', { repeat: false }),
    necroOculus: loadTex(scene, './textures/necro_stained_oculus.avif', { repeat: false }),
    necroMonumentStone: loadTex(scene, './textures/necro_monument_stone.avif'),
    necroCarvedLimestone: loadTex(scene, './textures/necro_carved_limestone.avif'),
    necroWroughtIron: loadTex(scene, './textures/necro_wrought_iron.avif'),
    necroPortalFrame: loadTex(scene, './textures/necro_portal_frame.avif'),
    necroPortalGlyphs: loadTex(scene, './textures/necro_portal_glyphs.avif', { repeat: false }),
    necroEpitaph: loadTex(scene, './textures/necro_epitaph.avif', { repeat: false }),
    necroLedger: loadTex(scene, './textures/necro_ledger.avif', { repeat: false }),
    necroBark: loadTex(scene, './textures/necro_bark.avif'),
    necroGraveMoss: loadTex(scene, './textures/necro_grave_moss.avif'),
    necroVerdigrisUrn: loadTex(scene, './textures/necro_verdigris_urn.avif'),
    necroNightFlowers: loadTex(scene, './textures/necro_night_flowers.avif', { repeat: false, hasAlpha: true }),
    necroFern: loadTex(scene, './textures/necro_fern.avif', { repeat: false, hasAlpha: true }),
    necroWitheredShrub: loadTex(scene, './textures/necro_withered_shrub.avif', { repeat: false, hasAlpha: true }),
    necroDeadIvy: loadTex(scene, './textures/necro_dead_ivy.avif', { repeat: false, hasAlpha: true }),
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

  tex.windPane.anisotropicFilteringLevel=2; // shared with the forest lamp material

  // Real-time planar MirrorTexture for worn dark slate floor reflections
  const mirror = new MirrorTexture('floorMirror', { width: 512, height: 512 }, scene, false);
  mirror.mirrorPlane = new Plane(0, -1, 0, 0.0);
  mirror.updateSamplingMode(Texture.BILINEAR_SAMPLINGMODE);
  mirror.refreshRate = 1;
  mirror.clearColor = scene.clearColor;
  scene.customRenderTargets.push(mirror);

  const worldMats = [];
  const mirrorClipMats = [];

  const fogColor = Color3.FromHexString('#0c1322');
  const mistColor = Color3.FromHexString('#172940');
  const ambientSky = Color3.FromHexString('#253658');
  const ambientGround = Color3.FromHexString('#171420');
  const moonDir = new Vector3(...MOON_DIR);
  const moonSkyDir = new Vector3(...MOON_SKY_DIR);
  const moonColor = Color3.FromHexString('#88b4ee');

  function makeWorldMat(name, diffuseTex, opts = {}) {
    const m = new ShaderMaterial(name, scene, { vertex: 'psxWorld', fragment: 'psxWorld' }, {
      attributes: ['position', 'normal', 'uv', 'color',...(opts.joint?['joint']:[])],
      uniforms: WORLD_UNIFORMS,
      defines: opts.footing ? ['#define BURIED_SHELL'] : opts.joint?['#define LAMP_JOINT']:[],
      samplers: ['uDiffuseTex', 'uCookieTex','uLightGrid','uLightAtlas','uMasonryDepth'],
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
    m.setFloat('uNecroWet', opts.necroWet ?? 0.0);
    m.setFloat('uThinFoliage',opts.thinFoliage ?? 0);
    m.setFloat('uSway', opts.sway ?? 0.0);
    m.setFloat('uReceiveCookie', opts.receiveCookie === false ? 0.0 : 1.0);
    m.setVector2('uUvScale', new Vector2(opts.uvScaleU ?? 1.0, opts.uvScaleV ?? 1.0));
    m.setFloat('uClipY', 0.0);
    m.setColor3('uFogColor', fogColor);
    m.setColor3('uMistColor', mistColor);
    m.setFloat('uFogDensity', 0.026);
    m.setColor3('uAmbientSky', ambientSky);
    m.setColor3('uAmbientGround', ambientGround);
    m.setVector3('uMoonDir', moonDir);
    m.setColor3('uMoonColor', moonColor);
    m.backFaceCulling = opts.doubleSided ? false : true;
    worldMats.push(m);
    mirrorClipMats.push(m);
    return m;
  }

  // Reflective slate floor shader material
  const floorMat = new ShaderMaterial('mat_floor', scene, { vertex: 'psxFloor', fragment: 'psxFloor' }, {
    attributes: ['position', 'normal', 'uv', 'color'],
    uniforms: [...WORLD_UNIFORMS, 'uReflectStrength'],
    samplers: ['uDiffuseTex', 'uPolishTex', 'uMirrorTex', 'uCookieTex','uLightGrid','uLightAtlas','uMasonryDepth'],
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
  floorMat.setColor3('uFogColor', fogColor);
  floorMat.setColor3('uMistColor', mistColor);
  floorMat.setFloat('uFogDensity', 0.026);
  floorMat.setColor3('uAmbientSky', ambientSky);
  floorMat.setColor3('uAmbientGround', ambientGround);
  floorMat.setVector3('uMoonDir', moonDir);
  floorMat.setColor3('uMoonColor', moonColor);
  worldMats.push(floorMat);
  mirrorClipMats.push(floorMat);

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
    uniforms: ['world','viewProjection','uTime','uMoonSkyDir','uClipY','uCameraPos'],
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
      uniforms: ['world', 'viewProjection', 'uCameraPos', 'uMoonSkyDir', 'uTime', 'uIsRose','uChancel', 'uClipY'],
      samplers: ['uDiffuseTex'],
      needAlphaBlending: transparent,
    });
    m.setTexture('uDiffuseTex', glassTex);
    m.setFloat('uChancel', +(name==='mat_glass' || name==='mat_glassRose'));
    m.setVector3('uMoonSkyDir', moonSkyDir);
    m.setFloat('uIsRose', isRose ? 1.0 : 0.0);
    m.setFloat('uClipY', 0.0);
    m.backFaceCulling = false;
    m.disableDepthWrite = transparent;
    return m;
  }

  const windGlass = new ShaderMaterial('mat_windGlass',scene,{vertex:'stainedGlass',fragment:'windGlass'},{
    attributes:['position','normal','uv','joint'],defines:['#define LAMP_JOINT'],uniforms:['world','viewProjection','uCameraPos','uMoonSkyDir','uTime'],
    samplers:['uPane'],needAlphaBlending:true,
  });
  windGlass.setTexture('uPane',tex.windPane);
  windGlass.setVector3('uMoonSkyDir',moonSkyDir);
  windGlass.backFaceCulling=true;
  windGlass.disableDepthWrite=true;
  windGlass.alphaMode=Constants.ALPHA_COMBINE;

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
  function makeFlameMat(name, flutter, wick=false,joint=false) {
    const m = new ShaderMaterial(name, scene, { vertex: 'flame', fragment: 'flame' }, {
      attributes: ['position', 'normal', 'uv', 'color',...(joint?['joint']:[])],
      uniforms: ['world','view','viewProjection','uTime','uFlutter'],
      defines: [...(wick?['#define WICK_LAMP']:[]),...(joint?['#define LAMP_JOINT']:[])],
      needAlphaBlending: true,
    });
    m.setFloat('uFlutter', flutter);
    m.backFaceCulling = false;
    m.disableDepthWrite = true;
    m.alphaMode = wick ? Constants.ALPHA_COMBINE : Constants.ALPHA_ADD;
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
    attributes: ['position', 'uv'],
    uniforms: ['world', 'viewProjection', 'uTime', 'uCameraPos', 'uStarVisibility', 'uPortalLive', 'uTintA', 'uTintB'],
    samplers: ['uPortalTex'],
  });
  necroWater.backFaceCulling = false;
  necroWater.setFloat('uStarVisibility', 1);
  necroWater.setFloat('uPortalLive', 0);
  necroWater.setColor3('uTintA', Color3.FromHexString('#18589a'));
  necroWater.setColor3('uTintB', Color3.FromHexString('#36c8e8'));
  necroWater.setTexture('uPortalTex', tex.necroSlate);

  function horizonMat(name, shader, samplers, attributes) {
    const m = new ShaderMaterial(name, scene, { vertex:shader, fragment:shader }, {
      attributes, samplers, uniforms:['world','viewProjection','uClipY','uCameraPos','uTime','uTextured','uKey'],
    });
    m.setVector3('uKey',moonSkyDir); m.setFloat('uClipY',0); m.backFaceCulling=false;
    return m;
  }
  const attrs=['position','normal','color','uv'];
  const ridgeMat=horizonMat('mat_schist','silhouette',['uSurface'],attrs);
  const silMat=horizonMat('mat_birds','silhouette',['uSurface'],attrs);
  for(const [m,surface] of [[ridgeMat,1],[silMat,0]]){m.setTexture('uSurface',quarry.crag);m.setFloat('uTextured',surface);}
  const wardMat=horizonMat('mat_upperWard','highWard',['uStone','uSlate','uCliff'],[...attrs,'aux']);
  wardMat.setTexture('uStone',tex.obsStone);wardMat.setTexture('uSlate',quarry.slate);wardMat.setTexture('uCliff',quarry.crag);
  const skylineMats=[ridgeMat,silMat,wardMat];

  const mats = {
    fireIron:makeWorldMat('mat_fireIron',tex.fireIron,{tint:'#d3d7dc',bump:.53,spec:.51,specPower:24,roughMix:.39}),
    pendantIron:makeWorldMat('mat_lampIron',tex.necroWroughtIron,{joint:true,tint:'#b5b7bc',bump:.56,spec:.38,specPower:23}),
    pendantBronze:makeWorldMat('mat_lampBronze',tex.cwPipeBronze,{joint:true,tint:'#d3b397',bump:.42,spec:.49,specPower:29}),
    pendantPane:windGlass,pendantWick:makeFlameMat('mat_suspendedWick',.44,true,true),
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
    brass: makeWorldMat('mat_brass', tex.brass, { tint: '#f6d89c', bump: 0.28, spec: 0.95, specPower: 42, roughMix: 0.25 }),
    copper: makeWorldMat('mat_copper', tex.brass, { tint: '#ff9a68', bump: 0.22, spec: 0.98, specPower: 46, roughMix: 0.18 }),
    iron: makeWorldMat('mat_iron', tex.iron, { tint: '#b5becf', bump: 0.35, spec: 0.65, specPower: 34, roughMix: 0.3 }),
    pewter: makeWorldMat('mat_pewter', tex.iron, { tint: '#d4dbe8', bump: 0.20, spec: 0.88, specPower: 44, roughMix: 0.2, emissiveGain: 0.06, emissiveTint: '#8da2c4' }),
    velvet: makeWorldMat('mat_velvet', tex.velvet, { tint: '#ebccd0', bump: 0.28, spec: 0.14, specPower: 14, roughMix: 0.7 }),
    leather: makeWorldMat('mat_leather', tex.leather, { tint: '#f4eee8', bump: 0.24, spec: 0.30, specPower: 22, roughMix: 0.52 }),
    pages: makeWorldMat('mat_pages', tex.pages, { tint: '#f5ebd6', bump: 0.18, spec: 0.08, specPower: 10, roughMix: 0.85 }),
    statue: makeWorldMat('mat_statue', tex.consMarble, { tint: '#b8c4d4', bump: 0.34, spec: 0.28, specPower: 26, roughMix: 0.52 }),
    wax: makeWorldMat('mat_wax', tex.wax, { tint: '#fff0d8', bump: 0.15, spec: 0.20, specPower: 18, emissiveGain: 0.035, emissiveTint: '#ffb25c' }),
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
    obsDome: makeWorldMat('mat_obsDome', tex.obsDome, { tint: '#cfd0ec', bump: 0.16, spec: 0.34, specPower: 30, roughMix: 0.50, receiveCookie: false }),
    obsCopper: makeWorldMat('mat_obsCopper', tex.obsCopper, { tint: '#a4b2c4', bump: 0.42, spec: 0.62, specPower: 36, roughMix: 0.38, receiveCookie: false }),
    obsDarkWood: makeWorldMat('mat_obsDarkWood', tex.wood, { tint: '#543c44', bump: 0.40, spec: 0.32, specPower: 28, roughMix: 0.52, receiveCookie: false }),
    obsBanner: makeWorldMat('mat_obsBanner', tex.obsBanner, { tint: '#f0e8f4', bump: 0.24, spec: 0.18, specPower: 16, roughMix: 0.78, emissiveGain: 0.12, emissiveTint: '#a078b8', doubleSided: true, sway: 0.22, receiveCookie: false }),
    obsStarchart: makeWorldMat('mat_obsStarchart', tex.obsStarchart, { tint: '#fff2dc', bump: 0.10, spec: 0.16, specPower: 18, emissiveGain: 0.18, emissiveTint: '#d8be88', receiveCookie: false }),
    // Unique West Wing (Great Hall of Ash & Oaths + Sunken Crypt) materials
    castleFooting: makeWorldMat('mat_castleFooting', quarry.crag, { tint:'#bbb9c4', bump:.46, spec:.10, footing:true, receiveCookie:false }),
    cwCisternStone: makeWorldMat('mat_cwCisternStone', tex.cwCisternStone, { tint: '#989e89', bump: .54, spec: .18, receiveCookie: false }),
    cwPipeBronze: makeWorldMat('mat_cwPipeBronze', tex.cwPipeBronze, { tint:'#b8a58a', bump:.39, spec:.36, roughMix:.48, receiveCookie:false }),
    cwPipeIron: makeWorldMat('mat_cwPipeIron', tex.cwPipeIron, { tint:'#938f88', bump:.38, spec:.23, receiveCookie:false }),
    grottoDoor: makeWorldMat('mat_grottoDoor',tex.grottoDoor,{bump:.37,spec:.15,receiveCookie:false}),
    grottoInlay: makeWorldMat('mat_grottoInlay',tex.grottoInlay,{alphaCutoff:.34,bump:0,spec:.34,receiveCookie:false}),
    grottoLimestone: makeWorldMat('mat_grottoLimestone',tex.grottoLimestone,{tint:'#ada3b5',bump:.56,spec:.16,doubleSided:true,receiveCookie:false}),
    grottoGravel: makeWorldMat('mat_grottoGravel',tex.grottoGravel,{tint:'#a6afbd',bump:.53,spec:.22,receiveCookie:false}),
    grottoStair: makeWorldMat('mat_grottoStair', tex.grottoStair, {tint:'#c9c6d6',bump:.35,spec:.19,receiveCookie:false}),
    grottoSignalIdle: makeWorldMat('mat_grottoSignalIdle',tex.grottoSelenite,{tint:'#72c3f1',spec:.33,emissiveGain:.68,emissiveTint:'#488bd6',receiveCookie:false}),
    grottoSignalActive: makeWorldMat('mat_grottoSignalActive',tex.grottoSelenite,{tint:'#ffb16e',spec:.33,emissiveGain:1.14,emissiveTint:'#ff862c',receiveCookie:false}),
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
    necroStone: makeWorldMat('mat_necroStone', tex.necroStone, { tint: '#c4c4bf', bump: 0.68, spec: 0.16, roughMix: 0.78, receiveCookie: false }),
    necroPortal: makeWorldMat('mat_necroPortal', tex.necroPortal, { tint: '#bdb8b0', bump: 0.56, spec: 0.12, receiveCookie: false }),
    necroCopper: makeWorldMat('mat_necroCopper', tex.necroCopper, { tint: '#b8cbc8', bump: 0.58, spec: 0.30, roughMix: 0.74, receiveCookie: false }),
    necroFrieze: makeWorldMat('mat_necroFrieze', tex.necroFrieze, { tint: '#d0c7b8', bump: 0.72, spec: 0.10, receiveCookie: false }),
    necroSlate: makeWorldMat('mat_necroSlate', tex.necroSlate, { tint: '#b0b6c4', bump: 0.68, spec: 0.08, specPower: 12, roughMix: 0.92, necroWet: 1.0, receiveCookie: false }),
    necroRelief: makeWorldMat('mat_necroRelief', tex.necroRelief, { tint: '#dbd0be', bump: 0.76, spec: 0.12, receiveCookie: false }),
    necroBanner: makeWorldMat('mat_necroBanner', tex.necroBanner, { tint: '#dedae2', bump: 0.42, spec: 0.16, specPower: 14, roughMix: 0.80, emissiveGain: 0.09, emissiveTint: '#94a2be', doubleSided: true, sway: 0.58, receiveCookie: false }),
    necroBannerTall: makeWorldMat('mat_necroBannerTall', tex.necroBannerTall, { tint: '#dedae2', bump: 0.44, spec: 0.16, specPower: 14, roughMix: 0.80, emissiveGain: 0.09, emissiveTint: '#94a2be', doubleSided: true, sway: 0.58, receiveCookie: false }),
    necroOculus: makeGlassMat('mat_necroOculus', tex.necroOculus, true),
    necroMonumentStone: makeWorldMat('mat_necroMonumentStone', tex.necroMonumentStone, { tint: '#d4d6da', bump: 0.74, spec: 0.12, specPower: 14, roughMix: 0.86, receiveCookie: false }),
    necroCarvedLimestone: makeWorldMat('mat_necroCarvedLimestone', tex.necroCarvedLimestone, { tint: '#c8ccd2', bump: 0.78, spec: 0.10, specPower: 14, roughMix: 0.90, receiveCookie: false }),
    necroWroughtIron: makeWorldMat('mat_necroWroughtIron', tex.necroWroughtIron, { tint: '#949aa6', bump: 0.70, spec: 0.34, specPower: 22, roughMix: 0.72, receiveCookie: false }),
    necroPortalFrame: makeWorldMat('mat_necroPortalFrame', tex.necroPortalFrame, { tint: '#c2c0bc', bump: 0.80, spec: 0.20, specPower: 22, roughMix: 0.78, receiveCookie: false }),
    necroPortalGlyphs: makeWorldMat('mat_necroPortalGlyphs', tex.necroPortalGlyphs, { tint: '#c6c9cf', bump: 0.80, spec: 0.16, specPower: 18, roughMix: 0.82, receiveCookie: false }),
    necroEpitaph: makeWorldMat('mat_necroEpitaph', tex.necroEpitaph, { tint: '#d8dade', bump: 0.78, spec: 0.10, specPower: 12, roughMix: 0.88, receiveCookie: false }),
    necroLedger: makeWorldMat('mat_necroLedger', tex.necroLedger, { tint: '#d2d6dc', bump: 0.76, spec: 0.12, specPower: 14, roughMix: 0.86, receiveCookie: false }),
    necroBark: makeWorldMat('mat_necroBark', tex.necroBark, { tint: '#c0bec0', bump: 0.80, spec: 0.05, specPower: 8, roughMix: 0.95, receiveCookie: false }),
    necroGraveMoss: makeWorldMat('mat_necroGraveMoss', tex.necroGraveMoss, { tint: '#b8c4b4', bump: 0.66, spec: 0.04, specPower: 8, roughMix: 0.96, receiveCookie: false }),
    necroVerdigrisUrn: makeWorldMat('mat_necroVerdigrisUrn', tex.necroVerdigrisUrn, { tint: '#c8d2ce', bump: 0.62, spec: 0.26, specPower: 22, roughMix: 0.64, receiveCookie: false }),
    necroNightFlowers: makeWorldMat('mat_necroNightFlowers', tex.necroNightFlowers, { tint: '#d8d6dc', bump: 0.20, spec: 0.06, specPower: 8, roughMix: 0.92, alphaCutoff: 0.42, doubleSided: true, thinFoliage: 0.85, sway: -0.22, receiveCookie: false }),
    necroFern: makeWorldMat('mat_necroFern', tex.necroFern, { tint: '#bcc8c4', bump: 0.22, spec: 0.06, specPower: 8, roughMix: 0.92, alphaCutoff: 0.42, doubleSided: true, thinFoliage: 0.80, sway: -0.20, receiveCookie: false }),
    necroWitheredShrub: makeWorldMat('mat_necroWitheredShrub', tex.necroWitheredShrub, { tint: '#d2cfd6', bump: 0.22, spec: 0.05, specPower: 8, roughMix: 0.94, alphaCutoff: 0.42, doubleSided: true, thinFoliage: 0.80, sway: -0.18, receiveCookie: false }),
    necroDeadIvy: makeWorldMat('mat_necroDeadIvy', tex.necroDeadIvy, { tint: '#b6bfb6', bump: 0.26, spec: 0.06, specPower: 8, roughMix: 0.92, alphaCutoff: 0.40, doubleSided: true, thinFoliage: 0.80, sway: 0.32, receiveCookie: false }),
    bellOak: makeWorldMat('mat_bellOak', tex.bellOak, { tint: '#d1b895', bump: 0.68, spec: 0.10, roughMix: 0.85, receiveCookie: false }),
    necroBell: makeWorldMat('mat_necroBell', tex.necroBell, { tint: '#d5b083', bump: 0.68, spec: 0.38, specPower: 25, roughMix: 0.55, receiveCookie: false }),
    necroVotive: makeWorldMat('mat_necroVotive', tex.necroVotive, { tint: '#e1ccb1', bump: 0.46, alphaCutoff: 0.39, spec: 0.32, doubleSided: true, receiveCookie: false }),
    necroRoots: makeWorldMat('mat_necroRoots', tex.necroRoots, { tint: '#a59b91', bump: 0.52, alphaCutoff: 0.42, doubleSided: true, receiveCookie: false }),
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
    lampWick: makeFlameMat('mat_lampWick', .45, true),
    flameCandle: makeFlameMat('mat_flameCandle', 0.85),
    flameHearth: makeFlameMat('mat_flameHearth', 2.6),
    ember: emberMat,
    halo: haloMat,
    arcaneStar: makeArcaneMat('mat_arcaneStar', 0.0, false),
    scryingWater: makeArcaneMat('mat_scryingWater', 1.0, false),
    runeRing: makeArcaneMat('mat_runeRing', 2.0, true),
    dust: dustMat,
    silhouette:silMat, mountain:ridgeMat, upperWard:wardMat,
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

  // Cool silver-indigo volumetric moonlight shaft slanting across the sunken Lower Necropolis
  const necroGodRayMat = new ShaderMaterial('mat_necroGodRay', scene, { vertex: 'godRay', fragment: 'godRay' }, {
    attributes: ['position', 'normal', 'uv'],
    uniforms: ['world', 'viewProjection', 'uCameraPos', 'uTime', 'uColor', 'uIntensity'],
    needAlphaBlending: true,
  });
  necroGodRayMat.setColor3('uColor', Color3.FromHexString('#7ea4d8'));
  necroGodRayMat.setFloat('uIntensity', 0.088);
  necroGodRayMat.backFaceCulling = false;
  necroGodRayMat.disableDepthWrite = true;
  necroGodRayMat.alphaMode = Constants.ALPHA_ADD;
  mats.necroGodRay = necroGodRayMat;

  // Ethereal sapphire-cyan astral column hovering over the Star Basin inside the Crypt
  const necroStarBeamMat = new ShaderMaterial('mat_necroStarBeam', scene, { vertex: 'godRay', fragment: 'godRay' }, {
    attributes: ['position', 'normal', 'uv'],
    uniforms: ['world', 'viewProjection', 'uCameraPos', 'uTime', 'uColor', 'uIntensity'],
    needAlphaBlending: true,
  });
  necroStarBeamMat.setColor3('uColor', Color3.FromHexString('#4a92ff'));
  necroStarBeamMat.setFloat('uIntensity', 0.14);
  necroStarBeamMat.backFaceCulling = false;
  necroStarBeamMat.disableDepthWrite = true;
  necroStarBeamMat.alphaMode = Constants.ALPHA_ADD;
  mats.necroStarBeam = necroStarBeamMat;

  // Soft animated creeping ground mist drifting low across the sunken Necropolis court
  const necroMistMat = new ShaderMaterial('mat_necroMist', scene, { vertex: 'necroMist', fragment: 'necroMist' }, {
    attributes: ['position', 'uv'],
    uniforms: ['world', 'viewProjection', 'uTime', 'uCameraPos', 'uColor', 'uOpacity'],
    needAlphaBlending: true,
  });
  necroMistMat.setColor3('uColor', Color3.FromHexString('#253654'));
  necroMistMat.setFloat('uOpacity', 0.13);
  necroMistMat.backFaceCulling = false;
  necroMistMat.disableDepthWrite = true;
  mats.necroMist = necroMistMat;

  // Soft curling vertical incense wisps rising from swinging bronze crypt censers
  const necroIncenseMat = new ShaderMaterial('mat_necroIncense', scene, { vertex: 'necroIncense', fragment: 'necroIncense' }, {
    attributes: ['position', 'uv', 'color'],
    uniforms: ['world', 'viewProjection', 'uTime', 'uColor'],
    needAlphaBlending: true,
  });
  necroIncenseMat.setColor3('uColor', Color3.FromHexString('#cdd8e8'));
  necroIncenseMat.backFaceCulling = false;
  necroIncenseMat.disableDepthWrite = true;
  mats.necroIncense = necroIncenseMat;

  function setMasonryDepth(casters) {
    const depth=RawTexture.CreateRGBATexture(bakeCastleMoon(casters),MOON_SHEET.w,MOON_SHEET.h,scene,false,false,Texture.NEAREST_SAMPLINGMODE);
    depth.name='masonry-moon-depth';depth.wrapU=depth.wrapV=Texture.CLAMP_ADDRESSMODE;
    for(const m of worldMats)m.setTexture('uMasonryDepth',depth);
    return depth;
  }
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


  // During MirrorTexture pass, clip below y=0
  mirror.onBeforeRenderObservable.add(() => {
    for (const m of mirrorClipMats) {
      m.setFloat('uClipY', 1.0);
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
    for (const m of mirrorClipMats) {
      m.setFloat('uClipY', 0.0);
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

  // World textures use trilinear mipmaps in every preset; pixel edges belong to the final image.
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
    tex.skylineCrag,tex.skylineSlate,tex.necroCeramic,
    tex.necroStone, tex.necroSlate, tex.necroPortal, tex.necroCopper, tex.necroFrieze, tex.necroRelief, tex.necroRoots, tex.necroVotive, tex.necroBell, tex.bellOak,
    tex.necroBanner, tex.necroBannerTall, tex.necroOculus, tex.necroMonumentStone, tex.necroCarvedLimestone, tex.necroWroughtIron, tex.necroPortalFrame, tex.necroPortalGlyphs, tex.necroEpitaph, tex.necroLedger, tex.necroBark, tex.necroGraveMoss, tex.necroVerdigrisUrn,
    tex.necroNightFlowers, tex.necroFern, tex.necroWitheredShrub, tex.necroDeadIvy,
  ];
  // Procedural DynamicTextures without mipmaps use bilinear sampling.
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
    [mats.necroStone, 0.68],
    [mats.necroPortal, 0.56],
    [mats.necroCopper, 0.58],
    [mats.necroFrieze, 0.72],
    [mats.necroSlate, 0.66],
    [mats.necroRelief, 0.76],
    [mats.necroBanner, 0.42],
    [mats.necroBannerTall, 0.44],
    [mats.necroMonumentStone, 0.74],
    [mats.necroCarvedLimestone, 0.78],
    [mats.necroWroughtIron, 0.70],
    [mats.necroPortalFrame, 0.80],
    [mats.necroPortalGlyphs, 0.80],
    [mats.necroEpitaph, 0.78],
    [mats.necroLedger, 0.76],
    [mats.necroBark, 0.80],
    [mats.necroGraveMoss, 0.66],
    [mats.necroVerdigrisUrn, 0.62],
    [mats.necroBell, 0.68],
    [mats.bellOak, 0.68],
    [mats.necroCeramic, 0.50],
  ]);

  function applyRetroParams(smoothHD = false) {
    for (const t of mipTextures) {
      t.anisotropicFilteringLevel = smoothHD ? 4 : 2;
    }
    for (const t of flatTextures) t.updateSamplingMode(Texture.BILINEAR_SAMPLINGMODE);
    // Preserve crisp authored bump relief in HD mode; soften gently in retro mode to avoid aliasing.
    for (const [m, bVal] of baseBumps) {
      m.setFloat('uBumpStrength', bVal * (smoothHD ? 0.96 : 0.62));
    }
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
    starsMat.setVector3('uCameraPos',cameraPos);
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
    windGlass.setVector3('uCameraPos',cameraPos);windGlass.setFloat('uTime',time);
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
    necroGodRayMat.setVector3('uCameraPos', cameraPos);
    necroGodRayMat.setFloat('uTime', time);
    necroStarBeamMat.setVector3('uCameraPos', cameraPos);
    necroStarBeamMat.setFloat('uTime', time);
    necroMistMat.setVector3('uCameraPos', cameraPos);
    necroMistMat.setFloat('uTime', time);
    necroIncenseMat.setFloat('uTime', time);
    mats.necroOculus.setVector3('uCameraPos', cameraPos);
    mats.necroOculus.setFloat('uTime', time);
    mats.lampWick.setFloat('uTime', time);mats.pendantWick.setFloat('uTime',time);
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
  return { mats, tex, mirror, get floorReflectionEnabled() {return floorReflectionEnabled;}, applyRetroParams, updateFrame, setGraphicsOptions, setWorldLights, setMasonryDepth };
}

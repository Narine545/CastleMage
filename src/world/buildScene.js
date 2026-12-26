import { interiorLightRoom } from '../rendering/lightRooms.js';
import { buildPendants } from './castle/pendants.js';
import { ForestAir } from './forest/forestAir.js';
import { CASTLE_AIR_SHADER, castleAirZone } from '../rendering/castleAir.js';
import { loggiaFloor } from './castle/loggiaPlan.js';
import { buildTarin } from './buildTarin.js';
import { buildMagePreview } from './buildMagePreview.js';
import { Frustum } from '@babylonjs/core/Maths/math.frustum.js';
import { Plane } from '@babylonjs/core/Maths/math.plane.js';
import { splitSpatialBatches } from '../utils/spatialBatches.js';
import { CLOISTER_PRAYER } from './cloisterGarth.js';
import { buildCounterweight } from './buildCounterweight.js';
import { CW, counterweightFloor } from './counterweightState.js';
import { buildBell } from './buildBell.js';
import { ARCH, LORE_ENTRIES } from '../config.js';
import { createMaterialLibrary } from '../rendering/materials.js';
import { GeoBuilder } from '../utils/geoBuilder.js';
import { createRng } from '../utils/rng.js';
import { buildConservatory } from './buildConservatory.js';
import { buildCorridor } from './buildCorridor.js';
import { buildExterior } from './buildExterior.js';
import { buildFurniture } from './buildFurniture.js';
import { buildGreatHall } from './buildGreatHall.js';
import { buildCloister } from './buildCloister.js';
import { CLOISTER, isPointInCloister } from './cloisterState.js';
import { buildHall } from './buildHall.js';
import { buildLightingProps } from './buildLightingProps.js';
import { buildObservatory } from './buildObservatory.js';
import { buildNecropolis } from './buildNecropolis.js';
import { buildNecropolisDetails } from './buildNecropolisDetails.js';
import { createHollowShore } from './buildHollowShore.js';
import { registerPortalCrystal } from '../rendering/portalCrystal.js';
import { HOLLOW, shoreMovementLayer, getShoreZoneName, isPointInHollowShore } from './hollowShoreState.js';
import { buildForest } from './buildForest.js';
import { FOREST, forestMovementLayer, getForestZoneName, isPointInForest } from './forestState.js';
import { buildDusk } from './buildDusk.js';
import { DUSK, DUSK_ORIGIN, duskMovementLayer, getDuskFloorHeight, getDuskZoneName, isPointInDusk } from './duskState.js';
import { createDuskEncounter } from '../gameplay/duskEncounter.js';
import { createPortalRouter } from './portalWindow.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import {
  NECROPOLIS,
  isPointInNecropolis,
  isPointInNecropolisCourt,
  isPointInNecropolisLanding,
} from './necropolisState.js';
import { buildScriptorium } from './buildScriptorium.js';
import { isPointInScriptorium, SCRIPTORIUM } from './scriptoriumState.js';

/** World-space interaction anchors shared by the scene and navigation tests. */
export const LORE_ANCHORS = {
  grimoire: { x: 0.0, y: ARCH.DAIS_Y + 1.35, z: 7.65, radius: 2.35 },
  telescope: { x: 2.95, y: 1.55, z: -0.15, radius: 2.25 },
  hearth: { x: -2.28, y: 0.85, z: -0.78, radius: 2.15 },
  alchemy: { x: 2.30, y: 1.05, z: 4.85, radius: 2.25 },
  basin: { x: 3.45, y: 1.15, z: -6.45, radius: 2.25 },
  fountain: { x: 0.0, y: 1.25, z: -22.20, radius: 3.10 },
  moontree: { x: 0.0, y: 1.65, z: -27.15, radius: 2.75 },
  herbarium: { x: 6.25, y: 1.10, z: -22.20, radius: 2.55 },
  gate_west: { x: -13.90, y: 1.55, z: -12.85, radius: 2.65 },
  gate_east: { x: 14.10, y: 1.55, z: -12.85, radius: 2.55 },
  viaduct: { x: 24.40, y: 1.35, z: -12.20, radius: 2.85 },
  armillary: { x: 39.80, y: 2.10, z: -12.20, radius: 3.35 },
  astrolabe_clock: { x: 44.30, y: 1.35, z: -12.20, radius: 2.55 },
  great_stairs: { x: -27.20, y: 3.25, z: -8.20, radius: 2.85 },
  banquet_hall: { x: -40.20, y: 1.15, z: -10.55, radius: 2.85 },
  great_hearths: { x: -39.92, y: 1.65, z: -4.95, radius: 3.20 },
  ash_throne: { x: -51.60, y: 2.35, z: -12.20, radius: 3.45 },
  crypt_gate: { x: -46.16, y: -5.60, z: 33.45, radius: 2.85 },
  first_castellan: { x: -46.16, y: -5.55, z: 27.00, radius: 3.55 },
  scriptorium_catalog: { x: -9.0, y: 1.10, z: 5.55, radius: 2.15 },
  scriptorium_desks: { x: -9.90, y: 1.10, z: 7.55, radius: 2.35 },
  scriptorium_press: { x: SCRIPTORIUM.press.x + 0.62, y: 1.15, z: SCRIPTORIUM.press.z + 0.35, radius: 2.15 },
  sealed_archive: { x: -8.70, y: 1.02, z: 2.83, radius: 2.20 },
  counterweight_lower_door: { x:CW.X, y:CW.Y_SHIFT-CW.DROP-CW.LIFT_TRAVEL+1.22, z:CW.END+CW.Z_SHIFT+.10, radius:1.55, maxDy:.65 },
  counterweight_register: { x: CW.X-4.8, y: CW.Y_SHIFT+.9, z: CW.Z_SHIFT-25.2, radius: 1.6 },
  cloister_epitaph: { x: CLOISTER.X_W + 0.38, y: 1.45, z: CLOISTER.CZ, radius: 2.35 },
  cloister_prayer: { ...CLOISTER_PRAYER, radius: 1.85, maxDy:.85 },
  necro_tomb: { x: 8.14, y: NECROPOLIS.COURT_FLOOR_Y + 1.6, z: -40.2, radius: 3.3 },
  necro_basin: { x: 24, y: NECROPOLIS.COURT_FLOOR_Y + 1.85, z: -52.55, radius: 3.4 },
  forest_shrine: { x: FOREST.STELE.x, y: 0.35, z: FOREST.STELE.z + 0.3, radius: 2.7, maxDy: 1.6 },
  forest_chapel: { x: FOREST.ALTAR.x, y: 1.95, z: FOREST.ALTAR.z, radius: 2.6, maxDy: 1.6 },
  forest_menhirs: { x: FOREST.CLEARINGS.circle.x, y: FOREST.CLEARINGS.circle.y + 0.8, z: FOREST.CLEARINGS.circle.z, radius: 2.4, maxDy: 1.6 },
  forest_tree: { x: FOREST.CLEARINGS.elder.x - 2.5, y: 1.35, z: FOREST.CLEARINGS.elder.z, radius: 2.5, maxDy: 1.8 },
  dusk_swords: { x: DUSK.SWORDS.x, y: getDuskFloorHeight(DUSK.SWORDS.x, DUSK.SWORDS.z) + 1.0, z: DUSK.SWORDS.z, radius: 3.4, maxDy: 1.8 },
  dusk_tower: { x: DUSK_ORIGIN.x + DUSK.TOWER.x - DUSK.TOWER.half, y: DUSK.WARD_Y + 1.6, z: DUSK_ORIGIN.z + DUSK.TOWER.z, radius: 2.6, maxDy: 1.6 },
  dusk_mourner: { x: DUSK_ORIGIN.x + DUSK.MOURNER.x, y: DUSK.TERRACE.y + 1.0, z: DUSK_ORIGIN.z + DUSK.MOURNER.z, radius: 2.5, maxDy: 2.2, priority: 0.3 },
  dusk_balcony: { x: DUSK_ORIGIN.x, y: DUSK.TERRACE.y + 1.1, z: DUSK_ORIGIN.z + DUSK.BALCONY.z - DUSK.BALCONY.r + 0.3, radius: 2.6, maxDy: 1.6 },
};

/**
 * Assemble the entire Nocturnal Chancel (Ночной придел) scene into batched draw calls,
 * wire the real-time planar floor MirrorTexture, collect colliders & inspectables,
 * and return an update(time, dt, cameraPos, pulseBoost) handle + geometry stats.
 */
export function buildCastleScene(scene) {
  const rng = createRng(1489);
  const matLib = createMaterialLibrary(scene);
  const { mats, mirror } = matLib;

  // One batched GeoBuilder per static material -> ~20 draw calls for the entire cathedral!
  // Borrow material instances, not other rooms' bounds. A shaft on the oriel
  // must not bring the whole crypt or conservatory into the camera frustum.
  const chapelStone={chapelLime:mats.necroPortal, chapelMarble:mats.consMarble,
    chapelTrim:mats.cloisterPortal, watchPanel:mats.grottoStair, watchFlags:mats.cloisterFlagstone, chancelSlate:mats.ghRoofSlate};
  const keys = [
    ...Object.keys(chapelStone),
    'fireIron', 'ashlar', 'dressed', 'statue', 'frieze', 'vault', 'vaultPlain', 'soot', 'floor',
    'wood', 'balustrade', 'bookshelf', 'brass', 'iron', 'pewter', 'velvet',
    'leather', 'pages', 'wax', 'rug', 'banner', 'tapestry', 'compass', 'grimoire',
    'starmap', 'clock', 'painting', 'potionGreen', 'potionViolet', 'ember', 'glass', 'glassRose',
    // Hall 2: Moondew Conservatory unique static material buckets
    'consStone', 'consCobble', 'consMosaic', 'consVerdigris', 'consVerdigrisPanel',
    'consMarble', 'consTerracotta', 'consSoil', 'consBark',
    'consGardeningDecals', 'consLilyPad', 'consLotus', 'consFern', 'consNightrose', 'consIvy', 'consGlass',
    // Grand East-West Connecting Corridor (Галерея Сводов)
    'corrStone', 'corrFloor', 'corrRug', 'corrPainting1', 'corrPainting2',
    // East Wing: Gothic Viaduct & Eclipse Observatory Tower (Башня Затмений)
    'viaductCobble', 'obsStone', 'obsFloor', 'obsDome', 'obsCopper',
    'obsDarkWood', 'obsBanner', 'obsStarchart', 'obsClockRose',
    // West Wing: Great Hall of Ash & Oaths + Sunken Crypt
    'cwPipeBronze', 'cwPipeIron', 'castleFooting','cwSumpJet', 'cwCisternStone', 'cwSumpWater', 'cwGrate', 'cwServiceMasonry', 'cwWorkTraces', 'cwGuide', 'cwService', 'cwTunnel', 'cwRibs', 'cwWall', 'cwTreads', 'cwOak', 'cwIron', 'cwBronze', 'cwBallast',
    'ghStone', 'ghFloor', 'ghTimber', 'ghCarpet', 'ghBanner',
    'ghCryptStone', 'ghRoofSlate', 'ghGlass',
    // Open-Air Cloister (Открытый Клуатр — 12 bespoke austere textures, ZERO gold/brass)
    'cloisterIvyRunner', 'cloisterDriedWhite', 'cloisterDriedLavender', 'cloisterDriedRose', 'cloisterOfferingCoin',
    'cloisterFallenTwig', 'cloisterWhiteCanopy', 'cloisterLilacCanopy', 'cloisterGrassCanopy',
    'cloisterNightflowers', 'cloisterLilac', 'cloisterFern', 'cloisterIvy', 'cloisterSilverShrub', 'cloisterGarthStone', 'cloisterPrayer',
    'cloisterStone', 'cloisterCarved', 'cloisterPortal', 'cloisterFlagstone', 'cloisterGravel', 'cloisterMoss',
    'cloisterSlate', 'cloisterBark', 'cloisterTimber', 'cloisterIron', 'cloisterYew', 'cloisterHerb',
    'cloisterEpitaph', 'cloisterLedger',
    // Lower Necropolis: turning stair, burial galleries, crypt and star basin
    'necroStone', 'necroSlate', 'necroCeramic', 'necroPortal', 'necroCopper', 'necroFrieze', 'necroRelief', 'necroBell', 'necroVotive', 'necroRoots', 'necroWater', 'necroWroughtIron', 'necroPortalFrame', 'necroPortalGlyphs',
    // Shared specialty transparent static buckets
    'clearGlass', 'clocheGlass', 'waterJet',
  ];
  const builders = {};
  for (const k of keys) builders[k] = new GeoBuilder(`batch_${k}`);
  // Banners, glass, foliage cutouts, and embers don't need corner-floor AO clamping
  builders.glass.defaultAoFn = null;
  builders.glassRose.defaultAoFn = null;
  builders.obsClockRose.defaultAoFn = null;
  builders.obsBanner.defaultAoFn = null;
  builders.ghGlass.defaultAoFn = null;
  builders.ghBanner.defaultAoFn = null;
  builders.consGlass.defaultAoFn = null;
  builders.clearGlass.defaultAoFn = null;
  builders.clocheGlass.defaultAoFn = null;
  builders.waterJet.defaultAoFn = null;
  builders.consLotus.defaultAoFn = null;
  builders.consFern.defaultAoFn = null;
  builders.consNightrose.defaultAoFn = null;
  builders.consIvy.defaultAoFn = null;
  builders.cloisterYew.defaultAoFn = null;
  builders.cloisterHerb.defaultAoFn = null;
  for(const key of ['Nightflowers','Lilac','Fern','Ivy','IvyRunner','SilverShrub','WhiteCanopy','LilacCanopy','GrassCanopy']) builders['cloister'+key].defaultAoFn=null;
  builders.necroRoots.defaultAoFn = null;
  builders.ember.defaultAoFn = null;

  const colliders = [];

  // 1. Build Gothic architecture shell (Hall 1)
  const { windows } = buildHall(builders, colliders);
  const magePreview = buildMagePreview(scene, colliders);

  // 2. Build Hall 1 furniture, hearth, bookcases, armillary sphere, tabernacles, organ, banners & rugs
  const { animated, candleSpots, lanternAnchors } = buildFurniture(scene, builders, mats, colliders, rng);

  // 2a. Build Grand East-West Connecting Corridor («Галерея Сводов», x in [-14.8, 14.8], z in [-14.2, -10.2])
  buildCorridor(builders, colliders, candleSpots, lanternAnchors, rng);

  // 2b. Build Hall 2: Moondew Conservatory & Cloister connected South of the corridor at z = -15.40!
  const conservatory = buildConservatory(scene, builders, mats, colliders, candleSpots, lanternAnchors, rng);
  const tarin = buildTarin(scene,colliders);

  // 2c. Build East Wing: Open-Air Gothic Viaduct & «Башня Затмений» Observatory Rotunda (x = 15.42 .. 46.0)!
  const observatory = buildObservatory(scene, builders, mats, colliders, candleSpots, lanternAnchors);

  // 2c-1. Lower Necropolis: a real exterior stair and open grave court beyond
  // the Viaduct's south parapet opening.
  const necropolis = buildNecropolis(builders, colliders, lanternAnchors, candleSpots);
  const necroDetails = buildNecropolisDetails(scene, mats, colliders, lanternAnchors);
  const hollowShore = createHollowShore(scene, matLib.tex);
  const forest = buildForest(scene, matLib.tex);
  for (const m of forest.meshes) m.setEnabled(false);
  const dusk = buildDusk(scene, matLib.tex), vigil = createDuskEncounter();
  for (const m of dusk.meshes) m.setEnabled(false);
  let lastRealm = 'castle'; // 'castle' | 'shore' | 'forest' | 'dusk'
  let portalBusy = false;
  let portalCooldown = 0;
  let warpPhase = null; // null | 'in' | 'out'
  let warpT = 0;
  let warpPending = null;
  const BASE_FOV = 1.06;

  // Carved Astral Selector Pedestal next to the Star Portal in the Necropolis crypt (21.25, -50.65)
  const dialX = 21.25, dialZ = -50.65, dialY = NECROPOLIS.COURT_FLOOR_Y;
  builders.necroSlate.addLathe(dialX, dialY, dialZ, [[0.34, 0], [0.30, 0.12], [0.16, 0.22], [0.13, 0.92], [0.24, 1.04], [0.28, 1.12]], 8);
  builders.iron.addLathe(dialX, dialY + 1.12, dialZ, [[0.22, 0], [0.26, 0.05], [0.20, 0.08]], 8);
  colliders.push({ type:'circle',x:dialX,z:dialZ,r:.34, tag: 'portal-selector-pedestal' });
  registerPortalCrystal();
  const dialCrystalMat = new ShaderMaterial('mat_portalDialCrystal', scene, { vertex: 'portalCrystal', fragment: 'portalCrystal' }, {
    attributes: ['position', 'normal'],
    uniforms: ['world', 'viewProjection', 'uBaseColor', 'uRimColor', 'uTime', 'uPulse', 'uCameraPos'],
  });
  dialCrystalMat.setColor3('uBaseColor', Color3.FromHexString('#146080'));
  dialCrystalMat.setColor3('uRimColor', Color3.FromHexString('#56f0ff'));
  dialCrystalMat.setFloat('uPulse', 0.22);
  const dialCrystalBuf = new GeoBuilder('portal_dialCrystal', null);
  dialCrystalBuf.addLathe(0, -0.24, 0, [[0.015, 0], [0.14, 0.24], [0.11, 0.34], [0.015, 0.54]], 6, { capBottom: true, capTop: true });
  const dialCrystal = dialCrystalBuf.toMesh(scene, dialCrystalMat);
  dialCrystal.position.set(dialX, dialY + 1.56, dialZ);
  dialCrystal.isPickable = false;
  const bell = buildBell(scene,mats);

  // 2d. Build West Wing: Ascending Stairs, Upper Landing, «Великий Зал Пепла и Клятв» & Crypt Stairwell!
  const greatHall = buildGreatHall(builders, colliders, candleSpots, lanternAnchors, rng);
  const waterSupply={enabled:true};
  let lastWaterSupply=true;
  const counterweight = buildCounterweight(scene, builders, mats, colliders, lanternAnchors, waterSupply);

  // 2e. Hidden western Scriptorium & Library. Its moving props own their colliders.
  // A separate RNG keeps this prototype from changing the established wings' random layout.
  const scriptorium = buildScriptorium(scene, builders, mats, colliders, candleSpots, createRng(0x5c821));

  // 2f. Open-Air Cloister («Открытый Клуатр») opening West off the Moondew Conservatory (separate RNG!).
  const cloister = buildCloister(scene, builders, mats, colliders, lanternAnchors, createRng(0x7c105));

  // 3. Build the star field, crag-top wards, mountain ranges and ravens.
  const exterior = buildExterior(scene, mats);

  // 4. Build chandeliers, floating candles, braziers, flames, halos, god rays, dust motes & flickering light rig
  const lighting = buildLightingProps(scene, builders, mats, windows, candleSpots, lanternAnchors, rng, [
    ...observatory.brazierSpots, ...greatHall.brazierSpots, ...necropolis.brazierSpots,
  ]);
  const pendants=buildPendants(scene,mats,lanternAnchors);
  lighting.lightDefs.push(...pendants.lights,...scriptorium.lightDefs, ...cloister.lightDefs, ...necropolis.lightDefs, ...necroDetails.lightDefs, ...counterweight.lightDefs);
  for(const l of lighting.lightDefs)l.room=interiorLightRoom(l);
  matLib.setWorldLights(lighting.lightDefs);
  const casters=['ashlar','dressed','vault','vaultPlain','chancelSlate','chapelLime','chapelMarble',
    'chapelTrim','watchPanel','obsStone','obsCopper','obsDome','viaductCobble','watchFlags','corrStone','necroStone','necroSlate','necroCopper'];
  const depth=matLib.setMasonryDepth(casters.map(k=>builders[k]));
  const castleAir=new ForestAir(scene,{name:'castle',shader:CASTLE_AIR_SHADER,shadow:depth});

  // 5. Compile batched meshes and populate the planar floor MirrorTexture renderList!
  const meshes = {};
  let totalTris = 0;
  let totalVerts = 0;
  const reflectedKeys = new Set([
    'fireIron', 'ashlar', 'dressed', 'statue', 'frieze', 'vault', 'vaultPlain', 'wood', 'balustrade',
    'bookshelf', 'brass', 'iron', 'pewter', 'banner', 'clock', 'painting',
    'ember', 'glass', 'glassRose', 'wax', 'chapelLime','chapelMarble','chapelTrim',
  ]);

  // These opaque batches span unrelated wings and otherwise share a single
  // huge frustum bound. Keep small, animated and blended batches untouched.
  // The same worn metals now occur on a viaduct console, in the ossuary,
  // and deep in the pump gallery. Do not submit the whole plumbing run
  // because one rivet on a fire basket is in view.
  const tiledKeys=new Set(['cwPipeBronze','necroWroughtIron','fireIron','dressed','iron','brass','chapelLime','chapelMarble','chapelTrim']);
  const tiledMeshes=new Set();
  for (const k of keys) {
    const material=chapelStone[k] ?? mats[k];
    if(tiledKeys.has(k)) {
      for(const {id,...data} of splitSpatialBatches(builders[k],14)) {
        const batchKey=`${k}_${id}`;
        const builder=new GeoBuilder(`batch_${batchKey}`,null);
        Object.assign(builder,data);
        const mesh=builder.toMesh(scene,material);
        meshes[batchKey]=mesh;
        tiledMeshes.add(mesh);
        totalTris+=builder.triangleCount;
        totalVerts+=builder.vertexCount;
        if(reflectedKeys.has(k)) mirror.renderList.push(mesh);
      }
      continue;
    }
    const m = builders[k].toMesh(scene, material);
    if (!m) continue;
    // Strict deterministic alphaIndex ordering: water=1, leaded glass=2, clear glass/jets/crystal=3,
    // runeRing=4, godRays=5, candle/hearth flames=6, halos=7, dust=8 (prevents flames vanishing over water!)
    if (k === 'glass') m.alphaIndex = 2;
    if (k === 'glassRose') m.alphaIndex = 2;
    if (k === 'obsClockRose') m.alphaIndex = 2;
    if (k === 'ghGlass') m.alphaIndex = 2;
    if (k === 'consGlass') m.alphaIndex = 2;
    if (k === 'clearGlass') m.alphaIndex = 3;
    if (k === 'clocheGlass') m.alphaIndex = 3;
    if (k === 'waterJet') m.alphaIndex = 3;
    meshes[k] = m;
    totalTris += builders[k].triangleCount;
    totalVerts += builders[k].vertexCount;
    if (reflectedKeys.has(k)) mirror.renderList.push(m);
  }
  // An explicit RTT renderList bypasses normal camera frustum selection.
  // This callback runs after MirrorTexture installs the reflected view matrix.
  const reflectedPlanes=Array.from({length:6},()=>new Plane(0,0,0,0));
  const reflectionSelection=[];
  mirror.getCustomRenderList=(_pass,list,length)=>{
    Frustum.GetPlanesToRef(scene.getTransformMatrix(),reflectedPlanes,scene.getEngine().isNDCHalfZRange);
    reflectionSelection.length=0;
    for(let i=0;i<length;i++) {
      const mesh=list[i];
      if(!tiledMeshes.has(mesh) || mesh.getBoundingInfo().isInFrustum(reflectedPlanes)) reflectionSelection.push(mesh);
    }
    return reflectionSelection;
  };
  // Include sky, exterior spires, chandeliers, flames, halos, floating candles & armillary in floor reflection!
  for (const mesh of scriptorium.reflectMeshes) mirror.renderList.push(mesh);
  if (exterior.skyDome) mirror.renderList.push(exterior.skyDome,exterior.stars);
  if (exterior.silMesh) mirror.renderList.push(exterior.silMesh,...exterior.towerMeshes);
  for(const m of pendants.meshes){tiledMeshes.add(m);mirror.renderList.push(m);}
  for (const ch of lighting.chandeliers) {
    for (const m of ch.meshes){tiledMeshes.add(m);mirror.renderList.push(m);}
  }
  for (const fc of lighting.floatingCandles) {
    for (const m of fc.meshes) mirror.renderList.push(m);
  }
  if (lighting.flameHearthMesh) mirror.renderList.push(lighting.flameHearthMesh);
  if (lighting.flameCandleMesh) mirror.renderList.push(lighting.flameCandleMesh);
  if (lighting.wickMesh) mirror.renderList.push(lighting.wickMesh);
  if (lighting.haloMesh) mirror.renderList.push(lighting.haloMesh);
  for (const r of animated.armillaryRings) mirror.renderList.push(r.mesh);
  if (animated.starCore) mirror.renderList.push(animated.starCore);
  if (animated.runeRing) {
    animated.runeRing.alphaIndex = 4;
    mirror.renderList.push(animated.runeRing);
  }

  // 6. Inspectable landmark anchors (matching LORE_ENTRIES by id across Hall 1, Corridor & Conservatory)
  const anchorMap = LORE_ANCHORS;
  const interactables = LORE_ENTRIES.map((entry) => ({
    ...entry,
    ...anchorMap[entry.id],
    discovered: false,
    hidden: false,
  }));
  scriptorium.bindLore(interactables);

  function realmAt(x, z) {
    if (isPointInHollowShore(x, z)) return 'shore';
    if (isPointInForest(x, z)) return 'forest';
    if (isPointInDusk(x, z)) return 'dusk';
    return 'castle';
  }

  // The castle stands 260 m from the open realms, yet its wide batches still cross the view frustum.
  // Drop them while the player is out there; anything carried by the camera stays.
  const hiddenByRealm = [];
  function setRealmIsolation(on) {
    if (!on) { for (const m of hiddenByRealm.splice(0)) m.isVisible = true; return; }
    if (hiddenByRealm.length) return;
    const ownVisibility = new Set([...forest.meshes, ...dusk.meshes, ...hollowShore.meshes]); // asked each time: the knight arrives after the rest
    for (const m of scene.meshes) {
      if (ownVisibility.has(m) || !m.isVisible) continue;
      let top = m; while (top.parent) top = top.parent;
      if (top === scene.activeCamera || top.getClassName().includes('Camera')) continue;
      m.isVisible = false; hiddenByRealm.push(m);
    }
  }

  // 6. Hide castle distant silhouette/sky/ravens while inside any open portal realm!
  let showWards;
  const wardMeshes=[exterior.silMesh,...exterior.towerMeshes];
  function setWards(show){
    if(show===showWards)return;
    showWards=show;for(const mesh of wardMeshes)mesh.setEnabled(show);
  }
  function setRealmVisibility(realm) {
    const inShore = realm === 'shore';
    const inForest = realm === 'forest';
    const inDusk = realm === 'dusk';
    const inCastle = realm === 'castle';
    hollowShore.show(inShore);
    for (const m of forest.meshes) m.setEnabled(inForest);
    for (const m of dusk.meshes) m.setEnabled(inDusk);
    if (!inDusk) dusk.leave();
    if (!inForest) forest.leave();
    setRealmIsolation(!inCastle);
    if (exterior.skyDome) exterior.skyDome.setEnabled(inCastle);
    if (exterior.stars) exterior.stars.setEnabled(inCastle);
    setWards(inCastle);
    for (const rv of exterior.ravens || []) rv.node?.setEnabled(inCastle);
  }

  // 7. Per-frame animation & flickering light update
  function update(time, dt, cameraPos, pulseBoost = 0, portableLight = null, smoothSprites = false) {
    magePreview.update(time,cameraPos,smoothSprites);
    tarin.update(time,cameraPos,smoothSprites);
    // Counter-rotating armillary sphere rings (accelerate gently when pulsing after inspecting lore!)
    const speedMul = 1.0 + pulseBoost * 2.4;
    for (const r of animated.armillaryRings) {
      r.mesh.rotation.x += r.speed[0] * dt * speedMul;
      r.mesh.rotation.y += r.speed[1] * dt * speedMul;
      r.mesh.rotation.z += r.speed[2] * dt * speedMul;
    }
    if (animated.moonOrbit) animated.moonOrbit.rotation.y += 0.36 * dt * speedMul;
    if (animated.runeRing) animated.runeRing.rotation.y -= 0.18 * dt * speedMul;
    if (animated.starCore) {
      const s = 1.0 + 0.08 * Math.sin(time * 2.8) + pulseBoost * 0.35;
      animated.starCore.scaling.set(s, s, s);
    }

    // Slow ticking astronomical clock on South choir gallery (midnight approach!)
    if (animated.clockHandMin) animated.clockHandMin.rotation.z = -0.04 * time + 0.18;
    if (animated.clockHandHour) animated.clockHandHour.rotation.z = -0.0033 * time + 0.08;

    // Floating glowing crystalline Moon-Droplet above the Conservatory fountain
    if (conservatory.animated.moonDrop) {
      const md = conservatory.animated.moonDrop;
      md.node.position.y = md.baseY + Math.sin(time * 1.45) * 0.09;
      md.node.rotation.y += 0.42 * dt * speedMul;
    }

    // Grand 5-ring Celestial Armillary Sphere & Astral Clocktower Rose hands inside «Башня Затмений»
    for (const r of observatory.animated.armillaryRings) {
      r.mesh.rotation.x += r.speed[0] * dt * speedMul;
      r.mesh.rotation.y += r.speed[1] * dt * speedMul;
      r.mesh.rotation.z += r.speed[2] * dt * speedMul;
    }
    if (observatory.animated.starCore) {
      const sc = 1.0 + 0.09 * Math.sin(time * 2.3) + pulseBoost * 0.35;
      observatory.animated.starCore.scaling.set(sc, sc, sc);
      observatory.animated.starCore.rotation.y += 0.55 * dt * speedMul;
    }
    if (observatory.animated.clockHandMin) observatory.animated.clockHandMin.rotation.x = 0.032 * time + 0.35;
    if (observatory.animated.clockHandHour) observatory.animated.clockHandHour.rotation.x = 0.0028 * time - 0.85;

    // Imperceptibly slow atmospheric pendulum sway on hanging chandeliers
    for (const ch of lighting.chandeliers) {
      ch.pivot.rotation.z = Math.sin(time * 0.42 + ch.phase) * 0.011;
      ch.pivot.rotation.x = Math.cos(time * 0.34 + ch.phase * 1.3) * 0.007;
      const m=ch.pivot.computeWorldMatrix().m;
      ch.light.x=m[12]+m[4]*ch.localY;ch.light.y=m[13]+m[5]*ch.localY;ch.light.z=m[14]+m[6]*ch.localY;
    }

    // Enchanted floating votive tapers gently bobbing beneath the ribbed vaults
    for (const fc of lighting.floatingCandles) {
      fc.node.position.y = fc.baseY + Math.sin(time * fc.speed + fc.phase) * 0.16;
      fc.node.position.x = fc.baseX + Math.cos(time * fc.speed * 0.6 + fc.phase) * 0.06;
    }

    // Distant nocturnal ravens silently circling the moonlit spire
    for (const rv of exterior.ravens) {
      rv.angle += rv.speed * dt;
      rv.node.position.set(
        Math.cos(rv.angle) * rv.radius,
        rv.height + Math.sin(time * 1.1 + rv.flapPhase) * 0.45,
        Math.sin(rv.angle) * rv.radius
      );
      rv.node.rotation.y = -rv.angle+(rv.speed<0?Math.PI:0);
      rv.node.rotation.z = Math.sin(time * .84 + rv.flapPhase) * 0.21;
    }

    pendants.update(time);
    // Organic flickering for all 12 dynamic point lights
    for (const l of lighting.lightDefs) {
      const n = Math.sin(time * l.sp + l.phase) * 0.55
        + Math.cos(time * l.sp * 1.93 + l.phase * 1.4) * 0.30
        + Math.sin(time * l.sp * 3.17 + l.phase * 0.7) * 0.15;
      l.intensity = l.base * (1.0 + l.fl * n)*(1+(l.pulse||0)*pulseBoost);
    }
    // Arcane star, scrying basin & conservatory fountain swell softly on lore discovery

    bell.update(time);
    cloister.wellMechanism.update(time,waterSupply.enabled);
    if(lastWaterSupply!==waterSupply.enabled) {
      lastWaterSupply=waterSupply.enabled;
      cloister.wellWaterMesh?.setEnabled(lastWaterSupply);
      meshes.waterJet?.setEnabled(lastWaterSupply);
      meshes.cwSumpJet?.setEnabled(lastWaterSupply);
      mats.fountainWaterMain.setFloat('uSplashCount',lastWaterSupply?8:0);
      mats.fountainWaterMid.setFloat('uSplashCount',lastWaterSupply?4:0);
      mats.cwSumpWater.setFloat('uUtilityFlow',lastWaterSupply?1:0);
    }
    counterweight.update(time);
    const scriptoriumEvents = scriptorium.update(dt);
    const realm = realmAt(cameraPos.x, cameraPos.z);
    if (realm !== lastRealm) {
      lastRealm = realm;
      setRealmVisibility(realm);
    }
    if(realm==='castle'){
      const zone=castleAirZone(cameraPos);
      if(zone&&castleAir.supported&&castleAir.enabled)castleAir.sync(time,dt,null,1,0);
      // Legacy geometry only for devices without sampleable scene depth.
      lighting.godRayMesh.isVisible=!castleAir.supported&&castleAir.enabled;
      observatory.animated.obsGodRayMesh.isVisible=lighting.godRayMesh.isVisible;
      // Opaque, depth-writing cathedral panes supply their own transmitted sky.
      // No silhouette can be visible in either the view or its floor reflection here.
      const enclosed=Math.abs(cameraPos.x)<4.7 && cameraPos.y>0 && cameraPos.y<7.35 && cameraPos.z> -6.4 && cameraPos.z<9.4;
      setWards(!enclosed);
    }
    if (realm !== 'dusk') dusk.idle();
    if (realm === 'shore') hollowShore.update(time, dt, scene.activeCamera, portableLight, matLib.floorReflectionEnabled, castleAir.enabled);
    else if (realm === 'forest') forest.update(time, cameraPos, portableLight);
    else if (realm === 'dusk') {
      const pose = vigil.update(dt, cameraPos, !!portableLight);
      dusk.glow = vigil.glow;
      dusk.update(time, scene.activeCamera, portableLight, pose);
      for (const e of vigil.drain()) scriptoriumEvents.push(`dusk-${e}`);
    }
    else {
      dialCrystal.rotation.y = time * 0.95;
      dialCrystal.position.y = dialY + 1.56 + Math.sin(time * 2.1) * 0.055;
      dialCrystalMat.setFloat('uTime', time);
      dialCrystalMat.setVector3('uCameraPos', cameraPos);
    }
    matLib.updateFrame(time, cameraPos, portableLight, pulseBoost);
    return scriptoriumEvents;
  }

  // Lightweight zero-RTT destination router & selector crystal sync
  const portalWindow = createPortalRouter({ necroWaterMat: mats.necroWater });
  function syncDialCrystal() {
    const dest = portalWindow.getActiveDestination();
    dialCrystalMat.setColor3('uBaseColor', dest.tintA);
    dialCrystalMat.setColor3('uRimColor', Color3.FromHexString(dest.crystalHex));
    return dest;
  }
  syncDialCrystal();

  const portalSelectorAction = {
    id: 'portal-destination-select',
    x: dialX,
    y: dialY + 1.55,
    z: dialZ,
    radius: 2.35,
    maxDy: 1.5,
    aimX: dialX,
    aimY: dialY + 1.55,
    aimZ: dialZ,
    minDot: 0.65,
    priority: 0.28,
    isEnabled: () => !portalBusy,
    prompt: () => {
      return `СМЕНИТЬ: ${portalWindow.getActiveDestination().shortLabel} → ${portalWindow.getNextDestination().shortLabel}`;
    },
    activate: (ctx) => {
      const dest = portalWindow.cycleDestination();
      syncDialCrystal();
      ctx.audio?.playBell?.();
      ctx.toast?.(`ПОРТАЛ НАСТРОЕН: ${dest.label}`);
      return { ok: true, destination: dest.id };
    },
  };

  const LAYERS = { shore: shoreMovementLayer, forest: forestMovementLayer, dusk: duskMovementLayer };
  function beginPortalWarp(controller, audio, toast, target, layer, toastText) {
    if (portalBusy || !controller) return;
    portalBusy = true;
    portalCooldown = 1.8;
    warpPhase = 'in';
    warpT = 0;
    warpPending = { controller, toast, target, layer, toastText };
    const veil = typeof document !== 'undefined' ? document.getElementById('portal-veil') : null;
    if (veil) veil.classList.add('active');
    audio?.playBell?.();
  }

  function stepPortalCrossing(dt, controller, camera, audio, toast) {
    if (portalCooldown > 0) portalCooldown = Math.max(0, portalCooldown - dt);
    if (warpPhase === 'in') {
      warpT = Math.min(1, warpT + dt / 0.24);
      const e = warpT * warpT;
      if (camera) camera.fov = BASE_FOV + e * 0.44;
      if (warpT >= 1 && warpPending) {
        const { controller: ctrl, toast: tst, target, layer, toastText } = warpPending;
        warpPending = null;
        ctrl.teleport(target.x, target.z, target.yaw, layer);
        if (tst && toastText) tst(toastText);
        const nextRealm = realmAt(target.x, target.z);
        if (nextRealm !== lastRealm) {
          lastRealm = nextRealm;
          setRealmVisibility(nextRealm);
        }
        warpPhase = 'out';
        warpT = 0;
        const veil = typeof document !== 'undefined' ? document.getElementById('portal-veil') : null;
        if (veil) setTimeout(() => veil.classList.remove('active'), 110);
      }
      return;
    }
    if (warpPhase === 'out') {
      warpT = Math.min(1, warpT + dt / 0.42);
      const e = 1 - Math.pow(1 - warpT, 3);
      if (camera) camera.fov = BASE_FOV + (1 - e) * 0.34;
      if (warpT >= 1) {
        if (camera) camera.fov = BASE_FOV;
        warpPhase = null;
        portalBusy = false;
      }
      return;
    }
    if (!controller || portalCooldown > 0) return;
    const px = controller.posX;
    const pz = controller.posZ;
    const py = controller.floorY;
    const curRealm = realmAt(px, pz);
    // Physical walk-through triggers for the crypt and its three destinations.
    if (curRealm === 'castle') {
      if (Math.abs(px - 24.0) < 1.18 && py < NECROPOLIS.COURT_FLOOR_Y + 2.2 && pz <= -52.18 && pz >= -53.20) {
        const dest = portalWindow.getActiveDestination();
        beginPortalWarp(controller, audio, toast, dest.spawn, LAYERS[dest.realm], dest.label);
      }
    } else if (curRealm === 'shore') {
      const rp = HOLLOW.RETURN_PORTAL;
      if (Math.abs(px - rp.x) < 1.18 && py < rp.y + 2.2 && pz >= rp.z - 0.78 && pz <= rp.z + 0.55) {
        beginPortalWarp(controller, audio, toast, HOLLOW.NECRO_RETURN, null, 'НИЖНИЙ НЕКРОПОЛЬ · КРИПТА');
      }
    } else if (curRealm === 'forest') {
      const fp = FOREST.RETURN_PORTAL;
      if (Math.abs(px - fp.x) < 1.18 && py < fp.y + 2.2 && pz >= fp.z - 0.78 && pz <= fp.z + 0.55) {
        beginPortalWarp(controller, audio, toast, FOREST.NECRO_RETURN, null, 'НИЖНИЙ НЕКРОПОЛЬ · КРИПТА');
      }
    } else if (curRealm === 'dusk') {
      const dp = DUSK.RETURN_PORTAL, she = vigil.state;
      if (she.mode === 'take') {                                   // whoever is robbed looks at the one who does it
        const turn = Math.atan2(she.x + DUSK_ORIGIN.x - px, she.z + DUSK_ORIGIN.z - pz) - controller.yaw, k = 1 - Math.exp(-6.5 * dt);
        controller.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * k; controller.pitch -= controller.pitch * k;
      }
      if (vigil.takeCaught()) beginPortalWarp(controller, audio, toast, DUSK.MERCY, duskMovementLayer, 'ОНА ЗАБРАЛА ОГОНЬ И ОСТАВИЛА ТЕБЯ СРЕДИ ЛИЛИЙ');
      else if (Math.abs(px - dp.x) < 1.18 && py < dp.y + 2.2 && pz >= dp.z - 0.55 && pz <= dp.z + 0.78) {
        beginPortalWarp(controller, audio, toast, DUSK.NECRO_RETURN, null, 'НИЖНИЙ НЕКРОПОЛЬ · КРИПТА');
      }
    }
  }

  function syncPortalWindow() {}

  // The planar target has one receiver batch. If its bounds are outside the
  // current frustum, no visible pixel can sample the target this frame.
  function syncFloorReflection(camera) {
    const floor = meshes.floor;
    let visible=false;
    const {x,y,z}=camera.position;
    // Neither receiver (the nave or the hidden scriptorium floor) has a line
    // of sight through the east masonry from the deck. Avoid rendering a whole
    // mirror just because its AABB falls in the frustum behind the lancets.
    const onViaduct=x>=16.4 && x<=32.4 && z>=-13.95 && z<=-5.28 && y>=0 && y<5.5;
    if(!onViaduct && matLib.floorReflectionEnabled && floor?.isEnabled() && realmAt(x,z)==='castle') {
      camera.getViewMatrix();
      camera.getProjectionMatrix();
      visible=camera.isInFrustum(floor);
    }
    const targets = scene.customRenderTargets;
    const index = targets.indexOf(mirror);
    if (visible && index < 0) {
      mirror.resetRefreshCounter();
      targets.push(mirror);
    } else if (!visible && index >= 0) targets.splice(index, 1);
    return visible;
  }
  const grottoStats=counterweight.grottoStats;
  return {
    matLib,
    waterSupply,
    pendants,lights:lighting.lightDefs,
    mapLayers:counterweight.mapLayers,
    syncFloorReflection,
    syncPortalWindow,
    stepPortalCrossing,
    portalWindow,
    meshes,
    colliders,
    interactables,
    actions: [magePreview.action,tarin.action,...scriptorium.actions,bell.action,cloister.wellMechanism.action, ...counterweight.actions, portalSelectorAction, ...hollowShore.actions, ...vigil.actions],
    bell,
    scriptorium,
    hollowShore,
    forest,
    castleAir,
    dusk,
    vigil,
    duskMovementLayer,
    shoreMovementLayer,
    forestMovementLayer,
    setPortalDestination: (id) => { const d = portalWindow.setDestination(id); syncDialCrystal(); return d; },
    enterPortal: (controller, audio, toast) => {
      const dest = portalWindow.getActiveDestination();
      beginPortalWarp(controller, audio, toast, dest.spawn, LAYERS[dest.realm], dest.label);
    },
    returnPortal: (controller, audio, toast) => beginPortalWarp(controller, audio, toast, HOLLOW.NECRO_RETURN, null, 'НИЖНИЙ НЕКРОПОЛЬ · КРИПТА'),
    update,
    stats: {
      drawCalls: (grottoStats?.drawCalls??0) + (grottoStats?.dynamicDrawCalls??0) + Object.keys(meshes).length + pendants.meshes.length + lighting.chandeliers.length * 6 + 12 + scriptorium.stats.dynamicDrawCalls + counterweight.stats.dynamicDrawCalls,
      staticTriangles: totalTris+(grottoStats?.triangles??0),
      staticVertices: totalVerts+(grottoStats?.vertices??0),
      dynamicTriangles: pendants.meshes.reduce((n,m)=>n+m.getTotalIndices()/3,0)+scriptorium.stats.dynamicTriangles + counterweight.stats.dynamicTriangles+(grottoStats?.dynamicTriangles??0),
      dynamicDrawCalls: pendants.meshes.length+scriptorium.stats.dynamicDrawCalls + counterweight.stats.dynamicDrawCalls+(grottoStats?.dynamicDrawCalls??0),
      candles: candleSpots.length + 18 + 8 + 8 + 72 + lighting.floatingCandles.length,
    },
  };
}

/**
 * Determine evocative Russian room-zone label for HUD based on player position.
 */
export function getZoneName(x, z) {
  if (isPointInHollowShore(x, z)) return getShoreZoneName(x, z);
  if (isPointInForest(x, z)) return getForestZoneName(x, z);
  if (isPointInDusk(x, z)) return getDuskZoneName(x, z);
  if (isPointInScriptorium(x, z)) return 'ЗАБРОШЕННЫЙ СКРИПТОРИЙ · БИБЛИОТЕКА';
  if (isPointInNecropolis(x, z)) {
    if (isPointInNecropolisCourt(x, z)) {
      if (z < NECROPOLIS.CRYPT_FRONT) return 'НИЖНИЙ НЕКРОПОЛЬ · КРИПТА НЕВИДИМОГО НЕБА';
      if (z < -31.6 && z > -45.8 && x < 13.3) return 'НИЖНИЙ НЕКРОПОЛЬ · ЗАПАДНАЯ ГАЛЕРЕЯ';
      if (z < -31.6 && z > -45.8 && x > 34.7) return 'НИЖНИЙ НЕКРОПОЛЬ · ВОСТОЧНАЯ ГАЛЕРЕЯ';
      return 'НИЖНИЙ НЕКРОПОЛЬ · ПОГРЕБАЛЬНЫЙ ДВОР';
    }
    if (isPointInNecropolisLanding(x, z)) return 'НИЖНИЙ НЕКРОПОЛЬ · ПРОМЕЖУТОЧНАЯ ПЛОЩАДКА';
    return 'НИЖНИЙ НЕКРОПОЛЬ · КАМЕННЫЙ СПУСК';
  }
  if (isPointInCloister(x, z)) {
    if (x > CLOISTER.X_E) return 'ВРАТА КЛУАТРА · ПЕРЕХОД';
    if (Math.hypot(x - CLOISTER.WELL_X, z - CLOISTER.WELL_Z) < 2.25) return 'КЛУАТР · СТАРЫЙ КОЛОДЕЦ';
    if (x < CLOISTER.GX_W && Math.abs(z - CLOISTER.CZ) < 2.3) return 'КЛУАТР · ЗАПАДНАЯ НИША';
    if (x > CLOISTER.GX_W && x < CLOISTER.GX_E && z > CLOISTER.GZ_S && z < CLOISTER.GZ_N) {
      return 'ОТКРЫТЫЙ КЛУАТР · ВНУТРЕННИЙ ДВОР';
    }
    return 'ОТКРЫТЫЙ КЛУАТР · ТИХИЕ АРКАДЫ';
  }
  if (counterweightFloor(x,z) !== null) {
    if(z>CW.THROAT_Z+CW.Z_SHIFT) return 'ЗАПАДНЫЙ БАСТИОН · ТУННЕЛЬНЫЙ СПУСК';
    return z<CW.LANDING+CW.Z_SHIFT ? 'ПАЛАТА ПРОТИВОВЕСОВ · НИЖНИЙ ПОСТ' : 'ПАЛАТА ПРОТИВОВЕСОВ';
  }
  if (x < -15.4) {
    if (z > -3.2 && x < -37.0 && x > -56.0) {
      if (z >= 20.0) return 'НИЖНЯЯ УСЫПАЛЬНИЦА КАСТЕЛЯНОВ';
      if (z >= 16.4) return 'ПРЕДДВЕРИЕ УСЫПАЛЬНИЦЫ';
      if (z >= 4.0 && z <= 7.6) return 'СПУСК · ПОВОРОТНАЯ ПЛОЩАДКА';
      return 'СПУСК В УСЫПАЛЬНИЦУ';
    }
    if (x >= -20.22) return 'ЗАПАДНЫЙ ПОДЪЁМ';
    if (x >= -24.32) return 'ВЕРХНИЕ СЕНИ · ПОРТАЛ';
    if (x >= -27.52) return 'ГАЛЕРЕЯ ГЕРОЛЬДОВ · ТЕРРАСА';
    if (x <= -48.60) return 'ПРЕСТОЛ ПЕПЛА И КЛЯТВ';
    if (Math.abs(x + 39.92) < 4.5 && (z > -7.2 || z < -17.2)) return 'ВЕЛИКИЙ ЗАЛ · ОЧАГИ';
    return 'ВЕЛИКИЙ ЗАЛ ПЕПЛА И КЛЯТВ';
  }
  if (x > 33.4) {
    if (Math.hypot(x - 39.8, z + 12.2) < 3.1) return 'БАШНЯ ЗАТМЕНИЙ · АРМИЛЛА';
    if (x > 42.6 && Math.abs(z + 12.2) < 2.6) return 'АСТРАЛЬНЫЕ КУРАНТЫ';
    if (z < -14.8 && Math.abs(x - 39.8) < 2.2) return 'ЭКВАТОРИАЛЬНЫЙ РЕФРАКТОР';
    if (x < 35.8 && Math.abs(z + 12.2) < 2.2) return 'ПОРТАЛ БАШНИ ЗАТМЕНИЙ';
    return 'БАШНЯ ЗАТМЕНИЙ · ОБСЕРВАТОРИЯ';
  }
  if (loggiaFloor(x,z)!==null) return 'СЕВЕРНАЯ СМОТРОВАЯ ЛОДЖИЯ';
  if (x > 15.2) return 'ВИАДУК ШЕПЧУЩИХ ВЕТРОВ';
  if (z < -15.35) {
    if (Math.hypot(x, z + 22.2) < 3.4) return 'ФОНТАН ЛУННОЙ РОСЫ';
    if (z < -24.8 && Math.abs(x) < 2.8) return 'АЛТАРЬ СЕРЕБРЯНОЙ ИВЫ';
    if (x > 3.2 && Math.abs(z + 22.2) < 3.2) return 'СТОЛ ТРАВНИКА';
    if (x < -3.2 && Math.abs(z + 22.2) < 3.2) return 'АРКА КЛУАТРА';
    return 'ОРАНЖЕРЕЯ ЛУННОЙ РОСЫ';
  }
  if (z < -14.15) return 'ЮЖНЫЙ ПОРТАЛ · ОРАНЖЕРЕЯ';
  if (z < -10.15) {
    if (x < -10.2) return 'ЗАПАДНЫЕ ВРАТА · ВЕЛИКИЙ ЗАЛ';
    if (x > 10.2) return 'ВОСТОЧНЫЕ ВРАТА · ВИАДУК';
    if (Math.abs(x) < 2.4) return 'ПЕРЕКРЁСТОК ГАЛЕРЕИ';
    return 'ГАЛЕРЕЯ СВОДОВ';
  }
  if (z < -8.05) return 'СЕВЕРНЫЙ ПОРТАЛ · ПРИДЕЛ';
  if (z > ARCH.DAIS_Z0) return 'ЗВЁЗДНАЯ АПСИДА · ЗОДИЙ';
  if (x < -1.1 && Math.abs(z) < 2.4) return 'ЗАПАДНЫЙ ОЧАГ';
  if (x < -1.2 && z >= 2.4) return 'СКРИПТОРИЙ АЛХИМИКА';
  if (x < -1.2 && z <= -2.4) return 'ЗАПАДНАЯ БИБЛИОТЕКА';
  if (x > 1.2 && Math.abs(z) < 2.3) return 'ВОСТОЧНАЯ АРКАДА';
  if (x > 1.5 && z < -4.2) return 'УГОЛ КУПЕЛИ';
  if (z < -5.2) return 'ЮЖНЫЙ ПОРТАЛ И ХОРЫ';
  return 'НЕФ ОБСЕРВАТОРИИ';
}

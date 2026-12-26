#!/usr/bin/env node
/**
 * CastleMage headless visual-control tool (Pass 19).
 *
 * Renders curated working points of the castle in real Chromium/WebGL
 * (SwiftShader) and saves numbered frames to shots/ for curator review.
 * Uses the ?debug=1 hook in src/main.js (no debug code runs in normal play).
 *
 * Usage:
 *   npm run shots                       # dev server must be running on :5173
 *   node tools/shots.mjs --url http://localhost:5173 --out shots
 *   node tools/shots.mjs --only 01-nave-apse,10-great-hall-throne
 *   node tools/shots.mjs --preset crisp  # full-HD acceptance frames (slow on
 *                                        # SwiftShader; default is PSX 360p)
 *
 * Exit code is non-zero on page/console errors or missing frames, so it can
 * double as a runtime smoke test for the production code path.
 */
import { execFileSync } from 'node:child_process';
import {HUB_REPORTS} from './fixtures/hub-reports.mjs';
import {checkHubFittings} from './check-hub-fittings.mjs';
import {checkShoreWater} from './check-shore-water.mjs';
import { checkPortalCircuit } from './check-portal-circuit.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import Chromium, { inflate } from '@sparticuz/chromium';

// Curated working points: slug, eye position [x, y, z], look-at target [x, y, z].
// Eye height is 1.65 m above the local floor unless noted.
const VIEWPOINTS = [
  { slug: '01-nave-apse', pos: [-0.25, 1.65, -4.95], target: [0.15, 2.85, 8.8] },
  { slug: '02-dais-grimoire', pos: [0.0, 1.65, 3.6], target: [0.0, 1.9, 7.65] },
  { slug: '03-hearth-west', pos: [1.4, 1.65, -0.8], target: [-2.28, 1.2, -0.78] },
  { slug: '04-corridor-west-gate', pos: [0.0, 1.65, -12.2], target: [-13.9, 1.55, -12.85] },
  { slug: '73-conservatory-planter-ao-on', pos: [-4.99,1.36,-24.73], target: [-6.23,.42,-26.69], ao: true },
  { slug: '74-conservatory-planter-ao-off', pos: [-4.99,1.36,-24.73], target: [-6.23,.42,-26.69], ao: false },
  { slug: '75-conservatory-basin-ao-on', pos: [2.80,1.30,-18.93], target: [1.11,.34,-20.82], ao: true },
  { slug: '76-conservatory-basin-ao-off', pos: [2.80,1.30,-18.93], target: [1.11,.34,-20.82], ao: false },
  { slug: '77-conservatory-bench-ao-on', pos: [4.84,1.16,-20.65], target: [6.08,.14,-21.35], ao: true },
  { slug: '78-conservatory-bench-ao-off', pos: [4.84,1.16,-20.65], target: [6.08,.14,-21.35], ao: false },
  { slug: '79-conservatory-tree-ao-on', pos: [2.63,1.31,-25.43], target: [.33,.36,-27.00], ao: true },
  { slug: '80-conservatory-tree-ao-off', pos: [2.63,1.31,-25.43], target: [.33,.36,-27.00], ao: false },
  { slug: '70-conservatory-seed-packet', pos: [5.20,1.36,-23.53], target: [6.00,.84,-23.27], torch: true },
  { slug: '71-conservatory-potting-traces', pos: [4.76,1.01,-20.80], target: [5.35,.04,-21.47], torch: true },
  { slug: '72-conservatory-wet-leaf', pos: [-4.76,.87,-16.46], target: [-5.26,.02,-17.21], torch: true },
  { slug: '05-conservatory-fountain', pos: [0.0, 1.65, -18.4], target: [0.0, 1.35, -22.2] },
  { slug: '06-cloister-well', pos: [-15.4, 1.65, -17.7], target: [-15.4, 1.0, -22.2] },
  { slug: '49-cloister-portal', pos: [-4.8,1.65,-21.0], target: [-8.5,2.05,-22.2] },
  { slug: '57-cloister-wild-garth', pos: [-14.96,1.65,-18.7], target: [-14.21,.84,-23.8] },
  { slug: '58-cloister-rain-bowl', pos: [-14.12,1.65,-24.94], target: [-12.37,.53,-24.14] },
  { slug: '59-cloister-prayer', pos: [-20.37,1.65,-20.74], target: [-21.75,1.50,-20.745] },
  { slug: '90-cloister-bucket-on-rim', pos: [-14.14,1.62,-21.55], target: [-15.15,1.00,-22.19], torch: true },
  { slug: '92-service-cistern-jamb-north', pos: [-34.38,-9.43,-61.84], target: [-35.36,-9.46,-62.60], torch: true },
  { slug: '93-service-cistern-jamb-east', pos: [-33.55,-9.43,-63.10], target: [-35.36,-9.44,-62.60], torch: true },
  { slug: '95-service-cistern-crouched-rim', pos: [-32.95,-10.23,-62.87], target: [-33.09,-11.15,-64.57], torch: true },
  { slug: '97-grotto-service-door', pos: [-25.54,-9.44,-59.89], target: [-22.99,-9.58,-59.89], torch: true },
  { slug: '98-grotto-lift-room', pos: [-7.28,-12.65,-59.74], target: [-1.44,-12.28,-59.95], grotto: true },
  { slug: '102-grotto-open-slider', pos: [-25.83,-9.43,-60.77], target: [-22.93,-9.61,-60.90], grottoOpen: true, torch: true },
  { slug: '104-grotto-crystal-vault', pos: [13.15,-24.67,-60.05], target: [19.4,-14.1,-58.6], grotto: true },
  { slug: '105-grotto-stone-abutment', pos: [5.31,-24.72,-61.82], target: [6.60,-26.31,-59.89], grotto: true, torch: true },
  { slug: '106-grotto-lift-stone-reveal', pos: [2.34,-24.72,-61.7], target: [.96,-24.30,-61.52], grotto: true, torch: true },
  { slug: '103-grotto-eroded-vault', pos: [12.53,-24.65,-59.82], target: [20.32,-13.85,-63.22], grotto: true },
  { slug: '99-grotto-silver-lake', pos: [4.80,-24.63,-61.12], target: [27.90,-24.13,-59.40], grotto: true },
  { slug: '101-grotto-lift-to-lake', pos: [3.95,-24.64,-60.22], target: [28.60,-23.40,-59.60], lower: true, service: true, grottoCycle: true },
  { slug: '100-grotto-observatory', pos: [16.65,-24.64,-59.92], target: [27.89,-23.62,-59.77], grotto: true },
  { slug: '96-cloister-hook-seated', pos: [-14.58,1.59,-21.26], target: [-15.288,1.43,-22.20], wellAttach: true, torch: true },
  { slug: '94-service-wall-lantern', pos: [-31.31,-9.45,-59.89], target: [-31.86,-9.10,-58.96] },
  { slug: '91-service-flanged-return', pos: [-45.95,-9.60,-71.19], target: [-47.16,-9.96,-72.68], torch: true },
  { slug: '60-cloister-well-lowered', pos: [-15.12,1.65,-19.96], target: [-15.42,.57,-22.20], wellCycle: true },
  { slug: '61-cloister-groundcover', pos: [-15.1,1.65,-20.4], target: [-13.51,-.03,-20.21] },
  { slug: '62-cloister-visible-ivy', pos: [-14.35,1.65,-24.05], target: [-11.64,1.53,-25.55] },
  { slug: '63-cloister-ledger-offering', pos: [-12.15,1.65,-21.15], target: [-13.44,.04,-20.17] },
  { slug: '64-cloister-wrapped-ivy', pos: [-11.78,1.65,-23.96], target: [-11.35,1.55,-25.64] },
  { slug: '65-cloister-mason-dividers', pos: [-20.38,1.02,-22.12], target: [-21.39,.68,-22.20] },
  { slug: '66-cloister-dried-rose', pos: [-17.42,1.02,-23.46], target: [-17.43,.06,-24.38] },
  { slug: '46-cloister-hinges', pos: [-10.06,1.65,-23.70], target: [-8.60,1.60,-22.87] },
  { slug: '47-cloister-garth-arch', pos: [-10.21,1.65,-22.2], target: [-15.4,1.8,-22.2] },
  { slug: '48-cloister-yew-ledger', pos: [-15.80,1.65,-23.30], target: [-17.85,1.08,-24.55] },
  { slug: '07-cloister-epitaph', pos: [-18.6, 1.65, -22.2], target: [-21.42, 1.45, -22.2] },
  { slug: '08-viaduct', pos: [17.8, 1.65, -12.2], target: [30.0, 1.2, -12.2] },
  { slug: '107-loggia', pos:[22.64,2.13,-8.66], target:[6.48,17.66,71.06] },
  { slug: '108-eastern-needle', pos:[22.4,2.13,-5.99], target:[105,44,147] },
  { slug: '109-ciborium', pos:[.36,1.65,3.95], target:[-.1,3.69,10], torch:true },
  { slug: '110-loggia-approach', pos:[22.49,1.65,-12.85], target:[22.35,2.82,-5.45] },
  { slug: '111-loggia-parapet', pos:[22.4,2.13,-5.99], target:[4,14,72] },
  { slug: '112-south-meridian', pos:[18.3,1.65,-13.47], target:[13.85,16.35,-49], torch:true },
  { slug: '113-service-clearance', pos:[-13.53,8.33,-56.27], target:[-45,-6,-78], torch:true },
  { slug: '114-loggia-corbel', pos:[29.65,-3.58,-1.0], target:[22.43,-1.56,-9.14] },
  // Five reported views. The DEV overlay supplied the eye, not the look target.
  { slug:'115-loggia-stair-joint', pos:[22.30,2.13,-8], target:[23.90,1.04,-9.43] },
  { slug:'116-bell-arcade', pos:[-65.75,6.71,-76.20], target:[-61.3,9.2,-109] },
  { slug:'117-service-bedrock', pos:[-8.73,15.07,-40.10], target:[-31.20,-8.20,-62.4] },
  { slug:'118-roofs-over-mist', pos:[10.88,18.78,-44.73], target:[27.7,2.45,-13.4] },
  { slug:'119-loggia-eave', pos:[25.14,4.77,-2.86], target:[24.03,4.30,-5.42] },
  { slug:'120-loggia-wick', pos:[21.25,2.13,-7.28], target:[20.13,2.4,-7.97] },
  { slug:'121-rotunda-moon', pos:[37.31,1.65,-15.52], target:[41.78,4.48,-8.12] },
  // Reported eyes 20–21, the weather faces of the same stonework, and shore walking views.
  { slug:'122-masonry-pier', pos:[21.04,2.98,-6.55], target:[19.58,3.23,-8.23] },
  { slug:'123-masonry-canopy', pos:[-3.71,5.85,8.22], target:[0,5.72,9.94] },
  { slug:'124-masonry-pier-reverse', pos:[23.3,3.13,-6.73], target:[24.98,3.1,-8.31] },
  { slug:'125-masonry-canopy-inside', pos:[0,4.77,9.1], target:[-1.5,5.4,10.1] },
  { slug:'126-masonry-pier-weather', pos:[17.36,2.86,-7.67], target:[19.74,3.17,-7.52] },
  { slug:'127-masonry-pier-lamp-back', pos:[18.69,2.96,-10.07], target:[19.72,3.08,-8.32] },
  { slug:'128-masonry-canopy-back', pos:[2.84,6.03,11.74], target:[0.1,5.91,9.74] },
  { slug:'129-shore-arrival', pos:[263.8,2.371,-233.9], target:[260.35,1.83,-246.2], shore:true },
  { slug:'130-shore-effigy', pos:[247.6,2.396,-288.3], target:[248,17.5,-313], shore:true },
  { slug:'131-shore-tidal-eye', pos:[282.65,5.494,-283.1], target:[284.3,7.81,-289.6], shore:true },
  { slug:'132-shore-sun', pos:[271.7,4.6,-242.2], target:[277,5.221,-252], shore:true },
  { slug:'133-shore-tide-gate', pos:[260.7,2.072,-235.9], target:[260,2.94,-227], shore:true },
  { slug:'134-shore-mirror', pos:[244,2.418,-285], target:[259,3.2,-227], shore:true },
  { slug:'135-portal-circuit', pos:[24,-5.55,-49.85], target:[24,-5.6,-52.6], portalCircuit:true },
  { slug:'136-shore-two-faces', pos:[269.1,4.447,-234.9], target:[266.7,7,-310], shore:true },
  { slug:'137-shore-far-bank', pos:[281,4.007,-294], target:[248,13.3,-313], shore:true },
  { slug:'138-shore-quay', pos:[266.24,2.421,-238.24], target:[261.65,0.51,-243.4], shore:true },
  { slug:'139-shore-bell', pos:[159.12,40.17,-373.27], target:[157.09,40.9,-375], shore:true },
  { slug:'140-shore-ridge', pos:[183.45,24.91,-351.45], target:[157,30.71,-375], shore:true },
  { slug:'141-shore-alder', pos:[265.52,3.659,-227.42], target:[267.5,4.36,-226], shore:true },
  { slug:'142-shore-switchback', pos:[153.31,10.28,-355.508], target:[160.171,13.777,-362.08], shore:true },
  { slug:'143-shore-reedbeds', pos:[318.1,3.852,-301], target:[330.8,3.18,-310.1], shore:true },
  { slug:'144-shore-jetty', pos:[178.48,1.86,-346.76], target:[164.675,4.35,-359.628], shore:true },
  // Reported DEV eyes; quay and bell stayed playable but changed elevation/site.
  { slug:'145-shore-salt-road', pos:[285.96,6.39,-296.6], target:[263,0.1,-307], shore:true },
  { slug:'146-shore-occiput', pos:[246.91,21.6,-340.57], target:[248.5,18.8,-313], shore:true },
  { slug:'147-shore-belfry', pos:[161.25,30.37,-369.35], target:[157,30.6,-375], shore:true },
  { slug:'148-shore-capstan', pos:[168.41,1.61,-361.25], target:[169.2,0.87,-362.9], shore:true },
  { slug:'149-shore-berth', pos:[172.32,1.02,-361.52], target:[169.1,0.67,-363.1], shore:true },
  { slug:'150-shore-far-range', pos:[323.07,3.67,-288.82], target:[351.1,5.4,-269.9], shore:true },
  { slug:'151-shore-keel', pos:[195.1,4.07,-296.27], target:[197.2,0.3,-300.75], shore:true },
  { slug:'152-shore-reef', pos:[165.3,1.44,-344.43], target:[167.036,0.47,-346.76], shore:true },
  { slug:'153-shore-hull', pos:[264.47,2.49,-240.957], target:[260.35,0.19,-244.8], shore:true },
  { slug:'154-shore-lantern', pos:[264.32,2.49,-235.5], target:[265.453,2.92,-236.771], shore:true },
  { slug:'155-shore-first-arch', pos:[168.58,2.505,-363.359], target:[161.53,5.236,-356.135], shore:true },
  { slug:'156-shore-winder', pos:[153.924,35.978,-371.342], target:[152.32,38.113,-375.039], shore:true },
  { slug:'157-shore-bridge', pos:[243.7,1.86,-287.3], target:[232.453,4,-294.584], shore:true },
  { slug:'158-shore-reef-back', pos:[169.79,1.03,-349.8], target:[167.036,0.46,-346.76], shore:true },
  ...HUB_REPORTS,
  { slug:'159-shore-waterline', pos:[266.24,2.421,-238.24], target:[261.65,0.51,-243.4], shore:true, waterCheck:true },
  { slug: '41-viaduct-moon-silhouettes', pos: [23.1, 1.65, -10.65], target: [25.1, 11.55, 24.0] },
  { slug: '37-viaduct-abyss', pos: [23.2, 1.65, -9.55], target: [19.5, -18, -3.0] },
  { slug: '09-observatory-armillary', pos: [36.0, 1.9, -12.2], target: [39.8, 2.1, -12.2] },
  { slug: '10-great-hall-throne', pos: [-34.5, 1.65, -12.2], target: [-51.6, 2.35, -12.2] },
  { slug: '11-great-hall-banquet', pos: [-33.5, 1.65, -10.5], target: [-40.2, 1.15, -10.55] },
  { slug: '12-crypt-sarcophagus', pos: [-46.16, -5.55, 21.5], target: [-46.16, -5.4, 27.0] },
  { slug: '50-counterweight-threshold', pos: [-46.16,1.65,-18.1], target: [-46.16,1,-27] },
  { slug: '51-counterweight-shaft', pos: [-49.9,-.51,-38], target: [-45.1,-.96,-49.7] },
  { slug: '52-counterweight-docked', pos: [-50.85,-4.71,-53.92], target: [-43.12,-5.06,-54.35], docked: true },
  { slug: '53-counterweight-tunnel', pos: [-45.48,1.11,-26.8], target: [-46.18,-.2,-34.6] },
  { slug: '54-counterweight-brake', pos: [-50.85,-4.71,-54.15], target: [-52.45,-5.2,-54.45] },
  { slug: '81-counterweight-stair-seam', pos: [-45.88,-.51,-35.55], target: [-47.49,-1.44,-33.69], torch: true },
  { slug: '82-service-tunnel-bend', pos: [-46.19,-9.46,-59.74], target: [-43.17,-9.41,-61.95], service: true, lower: true },
  { slug: '83-service-inspection-grate', pos: [-44.08,-9.92,-60.56], target: [-42.64,-10.96,-61.27], torch: true },
  { slug: '84-service-pressure-main', pos: [-40.85,-9.41,-60.31], target: [-30.0,-9.23,-62.15] },
  { slug: '85-service-cistern', pos: [-32.40,-9.52,-62.65], target: [-33.93,-10.86,-64.36] },
  { slug: '86-service-return', pos: [-40.75,-9.42,-71.27], target: [-31.8,-9.56,-72.46] },
  { slug: '88-service-return-corner', pos: [-44.52,-9.45,-70.80], target: [-47.34,-10.35,-72.88], torch: true },
  { slug: '89-service-master-valve', pos: [-41.75,-9.41,-60.90], target: [-41.66,-9.34,-61.75], torch: true },
  { slug: '87-service-threshold', pos: [-46.13,-9.73,-57.69], target: [-46.16,-10.91,-55.98], torch: true },
  { slug: '55-counterweight-service-door', pos: [-44.52,-9.41,-54.12], target: [-46.28,-10.12,-56.1], lower: true },
  { slug: '67-counterweight-work-traces', pos: [-50.80,-5.18,-53.35], target: [-51.95,-6.10,-54.28], torch: true },
  { slug: '69-counterweight-crumpled-paper', pos: [-52.13,-5.51,-55.02], target: [-52.70,-6.35,-55.86], torch: true },
  { slug: '68-counterweight-iron-filings', pos: [-52.07,-5.49,-52.90], target: [-52.64,-6.34,-53.37], torch: true },
  { slug: '56-counterweight-torch', pos: [-50.40,-4.71,-53.10], target: [-52.83,-5.08,-53.52], torch: true },
  { slug: '13-scriptorium-press', pos: [-9.5, 1.65, 6.8], target: [-12.25, 1.5, 3.85] },
  { slug: '14-necropolis-portal', pos: [23.1, 1.65, -10.94], target: [22.25, 1.95, -15.3] },
  { slug: '15-necropolis-landing', pos: [23.4, -1.59, -20.46], target: [27.55, -3.8, -31.2] },
  { slug: '38-necropolis-upper-stair', pos: [27.3,1.15,-24.4], target: [24,-4.4,-40.2] },
  { slug: '39-necropolis-oblique', pos: [37.7,1.4,-25.5], target: [22.3,-3.7,-42.6] },
  { slug: '16-necropolis-court', pos: [27.3, -5.55, -31.1], target: [22.6, -4.85, -46.85] },
  { slug: '44-necropolis-west-vault-joint', pos: [10.8,-5.55,-43.15], target: [10.9,-4.1,-51.5] },
  { slug: '45-necropolis-east-vault-joint', pos: [37.4,-5.55,-43.15], target: [37.1,-4.1,-51.5] },
  { slug: '42-necropolis-crypt-light', pos: [24,-5.55,-43.1], target: [24,-4.7,-56.9] },
  { slug: '43-necropolis-ossuary-light', pos: [37.1,-5.55,-44.3], target: [37.1,-4.7,-56.9] },
  { slug: '40-necropolis-votives', pos: [11.15,-5.55,-34.6], target: [9.2,-6.48,-35.68] },
  { slug: '17-necropolis-gallery', pos: [10.1, -5.55, -34.0], target: [10.4, -5.05, -43.5] },
  { slug: '19-necropolis-portal-join', pos: [21.22, 1.65, -11.73], target: [22.82, 1.05, -15.72] },
  { slug: '20-necropolis-pier-join', pos: [16.8, -5.55, -33.4], target: [12.6, -4.75, -35.15] },
  { slug: '21-keeper-tablet', pos: [11.1,-5.55,-38.85], target: [8.38,-5.24,-40.2] },
  { slug: '22-gallery-soffit', pos: [14.9,-5.55,-37.48], target: [11.85,-3.75,-38.76] },
  { slug: '23-crypt-jamb', pos: [28.23,-5.55,-42.15], target: [27.52,-2.90,-46.25] },
  { slug: '24-lower-landing', pos: [27.1,-2.68,-24.47], target: [24.9,-2.32,-20.7] },
  { slug: '25-bell-and-fires', pos: [27.3,-5.55,-31.1], target: [26.7,-4.5,-43.4] },
  { slug: '26-portal-from-landing', pos: [22.4,-1.59,-22.07], target: [22.4,.0,-18.93] },
  { slug: '27-keeper-reveal', pos: [10.38,-5.55,-37.12], target: [8.3,-5.36,-40.04] },
  { slug: '28-stair-foot', pos: [27.0,-5.55,-31.4], target: [26.95,-4.09,-26.35] },
  { slug: '29-bell-interior', pos: [30.79,-5.55,-39.37], target: [30.8,-4.97,-37.8] },
  { slug: '30-crypt-pediment', pos: [24,-5.55,-42.76], target: [24,-3.27,-46.45] },
  { slug: '31-armillary', pos: [25.8,-5.55,-49.1], target: [25.8,-6.26,-50.67] },
  { slug: '32-keeper-fight', pos: [19.0,-5.55,-39.0], target: [17.6,-6.02,-42], encounter: true },
  { slug: '33-bell-roof', pos: [32.58,-5.55,-35.08], target: [30.68,-3.44,-37.8] },
  { slug: '34-gallery-exterior-return', pos: [22.12,-1.59,-21.0], target: [15.11,-1.35,-14.78] },
  { slug: '35-night-sky-zenith', pos: [26.96,-4.7,-25.6], target: [27.04,10.8,-29.15] },
  { slug: '36-night-sky-moon', pos: [26.96,-4.7,-25.6], target: [34.4,11.2,-7.0] },
  { slug: '18-necropolis-basin', pos: [24.5, -5.55, -49.66], target: [24, -6.8, -53.5] },
];

function parseArgs(argv) {
  const args = { url: 'http://localhost:5173', out: 'shots', only: null, preset: 'psx360', width:960, height:540 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--url') args.url = argv[++i];
    else if (a === '--out') args.out = argv[++i];
    else if (a === '--only') args.only = new Set(argv[++i].split(',').map((s) => s.trim()));
    else if (a === '--viewport') {
      const size=/^([1-9]\d{1,3})x([1-9]\d{1,3})$/.exec(argv[++i] ?? '');
      if(!size) throw Error('--viewport must be WIDTHxHEIGHT (e.g. 900x722)');
      args.width=Number(size[1]); args.height=Number(size[2]);
    }
    else if (a === '--canvas') args.canvas = true;
    else if (a === '--preset') args.preset = argv[++i];
    else if (a === '--help' || a === '-h') { args.help = true; }
    else { console.error(`Unknown argument: ${a}`); process.exit(2); }
  }
  const presets = { crisp: 0, psx360: 1, psx1997: 2 };
  if (!(args.preset in presets)) {
    console.error(`Unknown --preset "${args.preset}" (expected: ${Object.keys(presets).join(', ')})`);
    process.exit(2);
  }
  args.presetIndex = presets[args.preset];
  return args;
}

async function waitFrames(page, count) {
  await page.evaluate((n) => new Promise((resolve) => {
    let seen = 0;
    const tick = () => {
      if (++seen >= n) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }), count);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log('Usage: node tools/shots.mjs [--url URL] [--out DIR] [--only slug1,slug2] [--preset crisp|psx360|psx1997] [--viewport WIDTHxHEIGHT] [--canvas]');
    return;
  }

  const outDir = path.resolve(args.out);
  fs.mkdirSync(outDir, { recursive: true });

  const viewpoints = VIEWPOINTS.filter((v) => args.only ? args.only.has(v.slug) : !v.portalCircuit && !v.waterCheck && !v.encounter && !v.docked && !v.lower && !v.torch && !v.wellCycle && !v.wellAttach && !v.grottoOpen && !v.grotto && !v.service && v.slug !== '31-armillary');
  if (viewpoints.length === 0) {
    console.error('No viewpoints match --only filter.');
    process.exit(2);
  }

  const pageErrors = [];
  const consoleErrors = [];

  const executablePath = await Chromium.executablePath();

  // Minimal containers (this QA sandbox included) often lack the system NSS
  // libraries chromium links against, and their apt mirrors may be blocked.
  // @sparticuz/chromium ships real Amazon Linux builds of exactly these libs in
  // al2023.tar.br but only unpacks them inside AWS environments — so detect a
  // missing host NSS and wire the bundled libs up manually. On normal dev
  // machines the system libraries are used untouched.
  const env = { ...process.env };
  let nssMissing = false;
  try {
    const ldd = execFileSync('ldd', [executablePath], { encoding: 'utf8' });
    nssMissing = ldd.split('\n').some((l) => l.includes('not found') && /libnss|libnspr/.test(l));
  } catch { /* ldd unavailable: assume system libs are fine */ }
  if (nssMissing) {
    const al2023Lib = path.join(os.tmpdir(), 'al2023', 'lib');
    if (!fs.existsSync(path.join(al2023Lib, 'libnss3.so'))) {
      const binDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'node_modules', '@sparticuz', 'chromium', 'bin');
      await inflate(path.join(binDir, 'al2023.tar.br'));
    }
    env.LD_LIBRARY_PATH = [al2023Lib, env.LD_LIBRARY_PATH].filter(Boolean).join(':');
    env.FONTCONFIG_PATH ??= path.join(os.tmpdir(), 'fonts');
    console.log(`Host NSS missing — using bundled libs from ${al2023Lib}`);
  }

  console.log(`Launching Chromium…`);
  const browser = await puppeteer.launch({
    executablePath,
    args: [...Chromium.args, '--no-sandbox', '--disable-setuid-sandbox'],
    headless: true,
    env,
    // SwiftShader frames of this scene are slow; a single capture must not be
    // killed by the default 180 s protocol timeout on large views.
    protocolTimeout: 600_000,
    // Persistent profile reuses the ANGLE/SwiftShader shader cache and the HTTP
    // cache for the 60 textures between runs — much faster iteration.
    userDataDir: path.join(os.tmpdir(), 'castlemage-shots-profile'),
    defaultViewport: { width: args.width, height: args.height, deviceScaleFactor: 1 },
  });

  try {
    const page = await browser.newPage();
    page.on('pageerror', (err) => pageErrors.push(String(err)));
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    const keeper = viewpoints.some(v => v.encounter || v.slug === '31-armillary');
    const url = `${args.url.replace(/\/$/, '')}/?debug=1${keeper ? '&keeper=1' : ''}`;
    console.log(`Loading ${url}`);
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60_000 });

    await page.waitForFunction(
      () => window.__CM_DEBUG__ && window.__CM_DEBUG__.ready === true,
      { timeout: 120_000, polling: 250 },
    );
    console.log('Scene ready.');

    // Faster render preset for SwiftShader iteration (see --preset).
    await page.evaluate((i) => window.__CM_DEBUG__.setPreset(i), args.presetIndex);
    console.log(`Graphics preset: ${args.preset}`);

    if (!args.canvas) {
      // Title frame (intro card over the attract-mode apse framing).
      await waitFrames(page, 4);
      await page.screenshot({ path: path.join(outDir, '00-intro.png') });
      console.log('  saved 00-intro.png');
    }

    await page.evaluate(() => {
      // The automation does not need pointer lock; pose() drives the camera.
      const debug = window.__CM_DEBUG__;
      debug.controller.requestLock = () => {};
      debug.enter();
    });
    // Let the intro veil fade out (420 ms) and the first posed frames render.
    await new Promise((r) => setTimeout(r, 800));

    if (args.only?.has('45-necropolis-east-vault-joint')) {
      await page.evaluate(()=>{
        document.querySelector('#graphics-btn').click();
        for(const id of ['opt-contact-ao','opt-cloud-shadows','opt-fps']) document.getElementById(id).click();
        const saved=JSON.parse(localStorage.getItem('cm_graphics_options'));
        if(saved.contactAO || saved.cloudShadows || !saved.fps) throw new Error('Graphics toggles did not save');
      });
      await page.waitForFunction(()=>/^\d+ FPS$/.test(document.querySelector('#fps-counter').textContent),{timeout:15000});
      await page.evaluate(()=>{
        for(const id of ['opt-contact-ao','opt-cloud-shadows','opt-fps']) document.getElementById(id).click();
        document.querySelector('#graphics-btn').click();
        if(!document.querySelector('#fps-counter').hidden) throw new Error('FPS counter should be hidden');
      });
      console.log('Graphics options and FPS checked.');
    }

    let bridgeTested=false;
    for (const vp of viewpoints) {
      if(vp.hubCheck)await checkHubFittings(page,(name,buffer)=>fs.writeFileSync(path.join(outDir,`181-${name}.png`),buffer));
      if(vp.portalCircuit)await checkPortalCircuit(page);
      if(vp.waterCheck)await checkShoreWater(page,(name,buffer)=>fs.writeFileSync(path.join(outDir,`159-${name}.png`),buffer));
      if ((vp.docked || vp.lower) && !bridgeTested) {
        await page.evaluate(() => window.__CM_DEBUG__.pose([-51.15,-4.71,-54.45],[-52.24,-5.18,-54.45]));
        await page.waitForFunction(() => document.body.innerText.includes('ПОДНЯТЬ МОСТ'), {timeout: 25000});
        await page.keyboard.press('e');
        await page.waitForFunction(() => window.__CM_DEBUG__.world.colliders.find(c => c.tag==='counterweight-undocked')?.enabled===false, {timeout: 60000});
        await page.evaluate(() => {
          const c=window.__CM_DEBUG__.controller, original=[c.posX,c.posZ];
          try {
            c.posX=-50.85; c.posZ=-53.65;
            for(let i=0;i<95;i++) [c.posX,c.posZ]=c._resolveCollisions(c.posX+.1,c.posZ);
            if(c.posX < -42.2) throw new Error('Docked bridge did not permit a full crossing');
          } finally { [c.posX,c.posZ]=original; }
        });
        bridgeTested=true;
        console.log('Brake activated with E; bridge seated and collision traversal checked.');
      }
      if (vp.lower) {
        await page.evaluate(() => window.__CM_DEBUG__.pose([-44.64,-4.71,-53.63],[-43.86,-5.10,-53.03]));
        await page.waitForFunction(() => document.body.innerText.includes('СПУСТИТЬСЯ НА ПОДЪЁМНИКЕ'), {timeout: 25000});
        await page.keyboard.press('e');
        await page.waitForFunction(() => window.__CM_DEBUG__.controller.movementLayer?.zone().includes('СЛУЖЕБНЫЙ ЯРУС'), {timeout: 60000});
        await page.evaluate(() => {
          const c=window.__CM_DEBUG__.controller, layer=c.movementLayer;
          if(Math.abs(c.floorY+11.06)>.025) throw new Error('Lift did not deliver the camera to the service level');
          const p=layer.move(-46.16,-56.0,c);
          if(p[1]>-55.8) throw new Error('Lower platform did not open onto the service landing');
        });
        console.log('Rode the lift down with E and verified access to the service landing.');
      }
      if (vp.service) {
        await page.evaluate(()=>{
          const c=window.__CM_DEBUG__.controller;
          c.posX=-46.16; c.posZ=-55.61; c.yaw=Math.PI; c.pitch=.55; c._applyCamera(0,0);
        });
        await page.waitForFunction(()=>document.body.innerText.includes('ОТКРЫТЬ СЛУЖЕБНЫЙ ВХОД'),{timeout:25000});
        await page.keyboard.press('e');
        await page.waitForFunction(()=>window.__CM_DEBUG__.camera.getScene().getTransformNodeByName('cw-service-door-hinge').rotation.y>1.48,{timeout:25000});
        await page.evaluate(()=>{
          const c=window.__CM_DEBUG__.controller,layer=c.movementLayer;
          const walk=(dx,dz,n)=>{for(let i=0;i<n;i++) [c.posX,c.posZ]=layer.move(c.posX+dx,c.posZ+dz,c);};
          walk(0,-.08,63); walk(.08,0,53);
          if(c.posX<-42.1||c.posZ>-60.45) throw new Error('Service corridor could not be traversed');
          walk(-.08,0,53); walk(0,.08,63);
          if(c.posZ<-55.70) throw new Error('Could not return to the lift landing');
        });
        await page.evaluate(()=>{
          const c=window.__CM_DEBUG__.controller,layer=c.movementLayer;
          const walk=(dx,dz,n)=>{for(let i=0;i<n;i++) [c.posX,c.posZ]=layer.move(c.posX+dx,c.posZ+dz,c);};
          walk(0,-.08,65); const origin=[c.posX,c.posZ];
          walk(.08,0,265);
          if(c.posX>-24.7||c.posX<-25.3) throw new Error('Pressure gallery is blocked');
          walk(0,-.08,125);
          if(c.posZ>-70.4) throw new Error('Pump hall does not reach the return');
          walk(-.08,0,265); walk(0,.08,125);
          if(Math.hypot(c.posX-origin[0],c.posZ-origin[1])>.08) throw new Error('Service loop cannot return to the valve bay');
        });
        console.log('Opened service door with E and completed the pressure / return gallery loop.');
        await page.evaluate(()=>{
          const d=window.__CM_DEBUG__,c=d.controller,l=c.movementLayer;
          d.pose([-41.75,-9.41,-60.90],[-41.66,-9.34,-61.75]); c.movementLayer=l;
        });
        await page.waitForFunction(()=>document.body.innerText.includes('ПЕРЕКРЫТЬ ВОДУ'),{timeout:25000});
        await page.keyboard.press('e');
        await page.waitForFunction(()=>{
          const {world,camera}=window.__CM_DEBUG__;
          return !world.waterSupply.enabled && !world.meshes.waterJet.isEnabled() &&
            !world.meshes.cwSumpJet.isEnabled() && !camera.getScene().getMeshByName('cloisterWellWater').isEnabled();
        },{timeout:25000});
        await page.waitForFunction(()=>document.body.innerText.includes('ОТКРЫТЬ ПОДАЧУ ВОДЫ'),{timeout:25000});
        await page.keyboard.press('e');
        await page.waitForFunction(()=>{
          const {world,camera}=window.__CM_DEBUG__;
          return world.waterSupply.enabled && world.meshes.waterJet.isEnabled() &&
            world.meshes.cwSumpJet.isEnabled() && camera.getScene().getMeshByName('cloisterWellWater').isEnabled();
        },{timeout:25000});
        console.log('The master valve shut off both streams and the well surface, then restored them with E.');
      }
      if(vp.grottoCycle) {
        await page.evaluate(()=>{
          const d=window.__CM_DEBUG__, c=d.controller, l=c.movementLayer;
          d.pose([-46.16,-9.44,-60.10],[-23,-9.44,-59.92]); c.movementLayer=l;
          const walk=(dx,dz,n)=>{for(let i=0;i<n;i++) [c.posX,c.posZ]=l.move(c.posX+dx,c.posZ+dz,c);};
          walk(.08,0,270);walk(0,.06,3);
          c._applyCamera(0,0);
          if(c.posX<-24.65) throw new Error('The utility loop did not reach the grotto door');
        });
        await page.waitForFunction(()=>document.body.innerText.includes('ОТКРЫТЬ ДВЕРЬ В ГРОТ'),{timeout:45000});
        await page.keyboard.press('e');
        await page.waitForFunction(()=>document.body.innerText.includes('ЗАКРЫТЬ ДВЕРЬ В ГРОТ'),{timeout:45000});
        await page.evaluate(()=>{
          const d=window.__CM_DEBUG__,c=d.controller,l=c.movementLayer;
          for(let i=0;i<460;i++) [c.posX,c.posZ]=l.move(c.posX+.055,c.posZ,c);
          if(c.posX< -2.5 || c.posX> .75) throw new Error('Could not walk through the door and down to the grotto lift');
          if(l.floor(c.posX)>-14.30) throw new Error('Ramp did not change the floor height');
          d.pose([-.92,-12.68,-59.92],[.14,-13.06,-61.02]); c.movementLayer=l;
        });
        await page.waitForFunction(()=>document.body.innerText.includes('СПУСТИТЬСЯ К ОЗЕРУ'),{timeout:45000});
        await page.keyboard.press('e');
        await page.waitForFunction(()=>window.__CM_DEBUG__.controller.movementLayer?.zone().includes('СЕРЕБРЯНОЕ ОЗЕРО'),{timeout:65000});
        await page.evaluate(()=>{
          const d=window.__CM_DEBUG__,c=d.controller,l=c.movementLayer;
          for(let i=0;i<70;i++) [c.posX,c.posZ]=l.move(c.posX+.075,c.posZ,c);
          if(c.posX<3) throw new Error('Could not leave the lower lift landing');
        });
        console.log('Opened the new door with E, walked the ramp, and rode the lift to the lake.');
      }
      await page.evaluate((p, t) => window.__CM_DEBUG__.pose(p, t), vp.pos, vp.target);
      if(vp.shore) { // wait for first-arrival sculpture, shore tiles and mirror shaders
        await waitFrames(page,2);
        await page.evaluate(()=>window.__CM_DEBUG__.camera.getScene().whenReadyAsync());
      }
      if(vp.grottoOpen) {
        await page.evaluate(()=>window.__CM_DEBUG__.pose([-24.62,-9.44,-59.92],[-22.98,-9.64,-59.92]));
        await page.waitForFunction(()=>document.body.innerText.includes('ОТКРЫТЬ ДВЕРЬ В ГРОТ'),{timeout:45000});
        await page.keyboard.press('e');
        await page.waitForFunction(()=>window.__CM_DEBUG__.camera.getScene().getTransformNodeByName('grotto-sliding-door').position.z<-62.34,{timeout:45000});
        await page.evaluate((p,t)=>window.__CM_DEBUG__.pose(p,t),vp.pos,vp.target);
      }
      if(vp.wellCycle || vp.wellAttach) {
        const poseCrank=()=>window.__CM_DEBUG__.pose([-15.10,1.65,-20.09],[-15.15,1.67,-21.11]);
        await page.evaluate(()=>window.__CM_DEBUG__.pose([-14.14,1.62,-21.55],[-14.67,1.13,-22.10]));
        await page.waitForFunction(()=>document.body.innerText.includes('ПОДВЕСИТЬ ВЕДРО'),{timeout:25000});
        await page.keyboard.press('e');
        await page.waitForFunction(()=>window.__CM_DEBUG__.world.actions.find(a=>a.id==='cloister_well_crank').prompt()==='ОПУСТИТЬ ВЕДРО',{timeout:40000});
        if(vp.wellAttach) await page.evaluate((p,t)=>window.__CM_DEBUG__.pose(p,t),vp.pos,vp.target);
        else {
          await page.evaluate(poseCrank);
          await page.waitForFunction(()=>document.body.innerText.includes('ОПУСТИТЬ ВЕДРО'),{timeout:40000});
          await page.keyboard.press('e');
          await page.waitForFunction(()=>document.body.innerText.includes('ПОДНЯТЬ ВЕДРО'),{timeout:42000});
          // Confirm that the second prompt remains available well beyond the
          // old automatic return time, then capture the submerged state.
          await new Promise(r=>setTimeout(r,4000));
          if(!(await page.evaluate(()=>document.body.innerText.includes('ПОДНЯТЬ ВЕДРО')))) throw new Error('Bucket rose before a second interaction');
          await page.evaluate((p,t)=>window.__CM_DEBUG__.pose(p,t),vp.pos,vp.target);
        }
      }
      if (vp.ao !== undefined) {
        await page.evaluate((enabled) => {
          const option=document.getElementById('opt-contact-ao');
          if(option.checked!==enabled) option.click();
          if(option.checked!==enabled) throw new Error('Contact AO checkbox did not update');
        },vp.ao);
      }
      if (vp.torch) {
        await page.keyboard.press('t');
        const on=await page.$eval('#torch-btn', el=>el.getAttribute('aria-pressed'));
        if(on!=='true') throw new Error('Carried torch did not switch on');
      }
      if (vp.encounter) {
        // Check the real crosshair ray, ward phase and scene/UI integration.
        await page.evaluate(() => {
          const d=window.__CM_DEBUG__, e=d.encounter;
          e.action.activate({});
          const s=e.state;
          s.timer=.001;
          e.update(0,.01,{x:19,z:-39},true);
          if (s.phase!=='warning') throw new Error('Keeper did not start the warning phase');
          d.pose([19,-5.55,-39],[s.enemy[0],-6.0,s.enemy[1]]);
          if (!e.cast()) throw new Error('Spark did not start');
          e.update(.02,.01,{x:19,z:-39},true);
          if (s.phase!=='exposed') throw new Error('Clear spark ray did not interrupt the Keeper');
          s.cooldown=0;
          e.select('seal');
          e.cast();
          e.update(.66,.60,{x:19,z:-39},true);
          if (s.shade!==2) throw new Error('Charged seal did not reach the exposed Keeper');
        });
      }
      const file = path.join(outDir, `${vp.slug}.png`);
      if (args.canvas) {
        // Read on the render callback while the WebGL drawing buffer is still
        // live. Avoids headless compositor stalls without changing the game.
        const image = await page.evaluate(() => new Promise((resolve) => {
          const scene = window.__CM_DEBUG__.camera.getScene();
          scene.onAfterRenderObservable.addOnce(() => {
            resolve(scene.getEngine().getRenderingCanvas().toDataURL('image/png').split(',')[1]);
          });
        }));
        fs.writeFileSync(file, Buffer.from(image, 'base64'));
      } else {
        await waitFrames(page, 4);
        await new Promise((r) => setTimeout(r, 200));
        await page.screenshot({ path: file });
      }
      // Log the controller position actually rendered into this frame — guards
      // against silent pose/compositor mismatches during curator review.
      const pos = await page.evaluate(() => {
        const c = window.__CM_DEBUG__.controller;
        return `${c.posX.toFixed(2)},${c.posZ.toFixed(2)}`;
      });
      console.log(`  saved ${vp.slug}.png  (controller ${pos})`);
      if(vp.wellCycle) {
        await page.evaluate(()=>window.__CM_DEBUG__.pose([-15.10,1.65,-20.09],[-15.15,1.67,-21.11]));
        await page.waitForFunction(()=>document.body.innerText.includes('ПОДНЯТЬ ВЕДРО'),{timeout:42000});
        await page.keyboard.press('e');
        await page.evaluate(()=>window.__CM_DEBUG__.pose([-14.14,1.62,-21.55],[-15.288,1.29,-22.20]));
        await page.waitForFunction(()=>document.body.innerText.includes('СНЯТЬ ВЕДРО'),{timeout:42000});
        await page.keyboard.press('e');
        await page.evaluate(()=>window.__CM_DEBUG__.pose([-14.14,1.62,-21.55],[-14.67,1.13,-22.10]));
        await page.waitForFunction(()=>document.body.innerText.includes('ПОДВЕСИТЬ ВЕДРО'),{timeout:25000});
        console.log('Well bucket attached, lowered, retained, raised and returned to the rim.');
      }
      if(vp.torch) {
        await page.keyboard.press('t');
        const off=await page.$eval('#torch-btn',el=>el.getAttribute('aria-pressed'));
        if(off!=='false') throw new Error('Carried torch did not switch off');
      }
    }

    const stats = await page.evaluate(() => window.__CASTLE_STATS__ || null);
    if (stats) {
      console.log('Scene stats:', JSON.stringify(stats));
    }
  } finally {
    await browser.close();
  }

  const files = fs.readdirSync(outDir).filter((f) => f.endsWith('.png'));
  console.log(`\n${files.length} frame(s) in ${outDir}`);

  if (pageErrors.length || consoleErrors.length) {
    console.error('\nPAGE ERRORS:');
    for (const e of pageErrors) console.error('  ' + e);
    console.error('CONSOLE ERRORS:');
    for (const e of consoleErrors) console.error('  ' + e);
    process.exit(1);
  }
  console.log('No page/console errors.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

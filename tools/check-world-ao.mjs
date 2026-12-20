// Run against a Vite dev/preview server, e.g. npm run check:ao -- http://localhost:5175
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';
import { getNecropolisFloorHeight } from '../src/world/necropolisState.js';

const views = [
  ['Нижний марш некрополя', [27.3,-2.53,-24.35], [27.3,-6.92,-30.1], true],
  ['Крипта некрополя', [10.8,-5.55,-43.15], [10.9,-4.1,-51.5], true],
  ['Клумба оранжереи', [-4.99,1.36,-24.73], [-6.23,.42,-26.69], true],
  ['Чаша фонтана', [2.80,1.30,-18.93], [1.11,.34,-20.82], true],
  ['Подход к лифту грота', [-7.28,-12.65,-59.74], [-1.44,-13.6,-59.95], true],
  ['Бездна с виадука', [23.2,1.65,-9.55], [19.5,-18,-3], false],
  ['Тис в клуатре', [-15.80,1.65,-23.30], [-17.85,1.08,-24.55], false],
];
// Each sweep pairs AO off/on at exactly the same camera pose. Sample routes at
// fixed steps so the result does not depend on browser speed or manual input.
const routes = [
  {name:'Спуск по нижнему маршу', contact:true, poses:[[27.3,-2.53,-24.35,27.3,-6.92,-30.1],[27.3,-5.37,-30.25,27.3,-6.92,-33.5]], stairs:true},
  {name:'Поворот над бездной', contact:false, poses:[[23.2,1.65,-9.55,24,-12,-2],[23.4,1.65,-9.55,18,-22,-4]]},
  {name:'Поворот у тиса', contact:false, poses:[[-15.80,1.65,-23.30,-17.85,1.08,-24.55],[-15.6,1.65,-24.10,-17.5,.85,-24.65]]},
  {name:'Подход к клумбе', contact:true, poses:[[-4.99,1.36,-24.73,-6.23,.42,-26.69],[-5.15,1.30,-25.35,-6.10,.49,-26.70]]},
  {name:'Обход фонтана', contact:true, poses:[[2.80,1.30,-18.93,1.11,.34,-20.82],[2.95,1.40,-19.75,1.12,.40,-21.08]]},
];
const args = process.argv.slice(2);
const motion = args.includes('--motion');
const url = new URL(args.find(arg=>!arg.startsWith('--')) ?? 'http://localhost:5175');
const sequences = motion ? routes.map(({name,contact,poses:[a,b],stairs})=>({
  name, contact, poses:Array.from({length:9},(_,i)=>{
    const [x,y,z,...target]=a.map((v,j)=>v+(b[j]-v)*i/8);
    return [[x,stairs?getNecropolisFloorHeight(x,z)+1.65:y,z],target];
  }),
})) : views.map(([name,pos,target,contact])=>({name,contact,poses:[[pos,target]]}));
url.searchParams.set('debug','1');
const browser = await puppeteer.launch({
  executablePath:await chromium.executablePath(), args:chromium.args, headless:true,
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{ if(message.type()==='error') errors.push(message.text()); });
  await page.setViewport({width:400,height:300});
  await page.goto(url.href,{timeout:65000});
  await page.waitForFunction(()=>window.__CM_DEBUG__?.ready,{timeout:70000});
  await page.evaluate(()=>window.__CM_DEBUG__.camera.getScene().getEngine().stopRenderLoop());
  for(const preset of motion ? [0,1] : [0]) {
    await page.evaluate(preset=>window.__CM_DEBUG__.setPreset(preset),preset);
    await page.waitForFunction(()=>window.__CM_DEBUG__.camera._postProcesses.filter(Boolean).every(p=>p.isReady()));
    const results = await page.evaluate(sequences=>{
      const debug = window.__CM_DEBUG__;
      const scene = debug.camera.getScene();
      const gl = scene.getEngine()._gl;
      const toggle = document.getElementById('opt-contact-ao');
      const pixelCount = gl.drawingBufferWidth*gl.drawingBufferHeight;
      const frames = [new Uint8Array(pixelCount*4),new Uint8Array(pixelCount*4)];
      const measure = (pos,target)=>{
        debug.pose(pos,target);
        for(const [i,enabled] of [false,true].entries()) {
          toggle.checked = enabled;
          toggle.dispatchEvent(new Event('change'));
          scene.render();
          gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,frames[i]);
        }
        let darker=0, brighter=0;
        for(let i=0;i<frames[0].length;i+=4) {
          let diff=0;
          for(let c=0;c<3;c++) diff+=frames[0][i+c]-frames[1][i+c];
          if(diff>=8) darker++;
          if(diff<=-8) brighter++;
        }
        return {darker,brighter};
      };
      return sequences.map(({name,contact,poses})=>({name,contact,pixelCount,
        samples:poses.map(([pos,target])=>measure(pos,target)),
      }));
    },sequences);
    const failures=[];
    for(const {name,contact,pixelCount,samples} of results) {
      if(contact && !samples.some(({darker})=>darker>=5)) failures.push(`${name}: no contact detected`);
      samples.forEach(({darker,brighter},i)=>{
        const previous=samples[i-1];
        if(!contact ? darker+brighter!==0 : brighter>Math.max(4,darker*.1)) failures.push(`${name}, frame ${i+1}: unexpected AO delta (${darker}/${brighter})`);
        // A sudden broad mask change is a useful warning even if the frame only gets darker.
        if(previous && Math.abs(darker-previous.darker)>.075*pixelCount) failures.push(`${name}, frame ${i+1}: AO coverage jump >7.5 pp`);
      });
    }
    console.log(`\n${preset===0?'Чёткий HD':'PSX 360p'}`);
    console.table(results.map(({name,samples})=>({name,frames:samples.length,
      darker:samples.map(s=>s.darker).join(', '),maxBrighter:Math.max(...samples.map(s=>s.brighter)),
    })));
    if(failures.length) throw new Error(failures.join('\n'));
  }
  if(errors.length) throw new Error(errors.join('\n'));
} finally { await browser.close(); }

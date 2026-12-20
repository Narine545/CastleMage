// Run against a Vite dev/preview server, e.g. npm run check:ao -- http://localhost:5175
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';

const views = [
  ['Нижний марш некрополя', [27.3,-2.53,-24.35], [27.3,-6.92,-30.1], true],
  ['Крипта некрополя', [10.8,-5.55,-43.15], [10.9,-4.1,-51.5], true],
  ['Клумба оранжереи', [-4.99,1.36,-24.73], [-6.23,.42,-26.69], true],
  ['Чаша фонтана', [2.80,1.30,-18.93], [1.11,.34,-20.82], true],
  ['Подход к лифту грота', [-7.28,-12.65,-59.74], [-1.44,-13.6,-59.95], true],
  ['Бездна с виадука', [23.2,1.65,-9.55], [19.5,-18,-3], false],
  ['Тис в клуатре', [-15.80,1.65,-23.30], [-17.85,1.08,-24.55], false],
];
const url = new URL(process.argv[2] ?? 'http://localhost:5175');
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
  await page.evaluate(()=>window.__CM_DEBUG__.setPreset(0));
  await page.waitForFunction(()=>window.__CM_DEBUG__.camera._postProcesses.filter(Boolean).every(p=>p.isReady()));
  const results = await page.evaluate(views=>{
    const debug = window.__CM_DEBUG__;
    const scene = debug.camera.getScene();
    const engine = scene.getEngine();
    const gl = engine._gl;
    engine.stopRenderLoop(); // Do not advance time, lights or animation between A/B frames.
    const toggle = document.getElementById('opt-contact-ao');
    return views.map(([location,pos,target,expectsContact])=>{
      debug.pose(pos,target);
      const frames = [false,true].map(enabled=>{
        toggle.checked = enabled;
        toggle.dispatchEvent(new Event('change'));
        scene.render();
        const rgba = new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
        gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
        return rgba;
      });
      let darker=0, brighter=0;
      for(let i=0;i<frames[0].length;i+=4) {
        let diff=0;
        for(let c=0;c<3;c++) diff+=frames[0][i+c]-frames[1][i+c];
        if(diff>=8) darker++;
        if(diff<=-8) brighter++;
      }
      return {location,expectsContact,darker,brighter};
    });
  }, views);
  console.table(results);
  if(errors.length) throw new Error(errors.join('\n'));
  if(results.some(({expectsContact,darker,brighter})=>expectsContact ? darker<5 || brighter>darker*.1 : darker+brighter>0)) throw new Error('AO A/B comparison failed');
} finally { await browser.close(); }

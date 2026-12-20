// Run against a Vite dev/preview server, e.g. npm run check:ao -- http://localhost:5175
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';

const views = [
  ['Неф', [1.4,1.65,-.8], [-2.28,1.2,-.78]],
  ['Великий зал', [-33.5,1.65,-10.5], [-40.2,1.15,-10.55]],
  ['Оранжерея', [-4.99,1.36,-24.73], [-6.23,.42,-26.69]],
  ['Туннель грота', [-7.28,-12.65,-59.74], [-1.44,-13.6,-59.95]],
  ['Усыпальница', [-46.16,-5.55,21.5], [-46.16,-5.4,27]],
  ['Технические галереи', [-34.38,-9.43,-61.84], [-35.36,-9.46,-62.60]],
  ['Клуатр', [-14.96,1.65,-18.7], [-14.21,.84,-23.8]],
  ['Обсерватория', [36,1.9,-12.2], [39.8,2.1,-12.2]],
  ['Виадук', [17.8,1.65,-12.2], [30,1.2,-12.2]],
  ['Некрополь', [10.8,-5.55,-43.15], [10.9,-4.1,-51.5]],
  ['Скрипторий', [-9.5,1.65,6.8], [-12.25,1.5,3.85]],
  ['Галерея сводов', [0,1.65,-12.2], [-13.9,1.55,-12.85]],
  ['Противовесы', [-50.85,-4.71,-54.15], [-52.45,-5.2,-54.45]],
  ['Серебряное озеро', [4.8,-24.63,-61.12], [27.9,-24.13,-59.40]],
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
  await page.waitForFunction(()=>window.__CM_DEBUG__.camera._postProcesses.filter(Boolean).every(p=>p.isReady()));
  const results = await page.evaluate(views=>{
    const debug = window.__CM_DEBUG__;
    const scene = debug.camera.getScene();
    const engine = scene.getEngine();
    const gl = engine._gl;
    engine.stopRenderLoop(); // Do not advance time, lights or animation between A/B frames.
    const toggle = document.getElementById('opt-contact-ao');
    return views.map(([location,pos,target])=>{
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
      return {location,darker,brighter};
    });
  }, views);
  console.table(results);
  if(errors.length) throw new Error(errors.join('\n'));
  if(results.some(({darker,brighter})=>darker<10 || brighter>darker*.1)) throw new Error('AO A/B comparison failed');
} finally { await browser.close(); }

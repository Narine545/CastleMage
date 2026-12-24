'use strict';
const {createServer} = require('node:http');
const {createHash} = require('node:crypto');
const {createReadStream,readFileSync,statSync} = require('node:fs');
const {join,extname} = require('node:path');
const {spawn} = require('node:child_process');

const host = '127.0.0.1';
const port = 41791;
const authority = `${host}:${port}`;
const url = `http://${authority}/`;
const root = join(__dirname,'game');
const mime = {
  '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8',
  '.js':'text/javascript; charset=utf-8', '.json':'application/json',
  '.svg':'image/svg+xml', '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg',
  '.avif':'image/avif', '.webp':'image/webp', '.ico':'image/x-icon', '.ogg':'audio/ogg', '.opus':'audio/ogg',
  '.wav':'audio/wav', '.mp3':'audio/mpeg', '.m4a':'audio/mp4', '.woff2':'font/woff2',
};
let files;
try {
  const manifest=JSON.parse(readFileSync(join(__dirname,'game.sha256.json'),'utf8'));
  files=new Map(Object.entries(manifest).map(([name,expected])=>{
    if(!name.split('/').every(segment=>/^[\w .()-]+$/.test(segment)&&segment!=='.'&&segment!=='..')) throw Error(`Invalid file name: ${name}`);
    const absolute=join(root,...name.split('/'));
    const actual=createHash('sha256').update(readFileSync(absolute)).digest('hex');
    if(actual!==expected) throw Error(`Checksum mismatch: ${name}`);
    return [name,{absolute,size:statSync(absolute).size}];
  }));
  if(!files.has('index.html')) throw Error('Incomplete package');
} catch(error) {
  console.error(`${error.message}\nExtract the whole original ZIP again before starting CastleMage.`);
  process.exit(1);
}

const server=createServer((req,res)=>{
  // No public listener, directory listings, writes, or arbitrary paths.
  if(req.headers.host!==authority) return res.writeHead(403).end();
  if(req.method!=='GET'&&req.method!=='HEAD') return res.writeHead(405,{Allow:'GET, HEAD'}).end();
  let name;
  try { name=decodeURIComponent(req.url.split('?')[0]).slice(1)||'index.html'; }
  catch { return res.writeHead(400).end(); }
  const file=files.get(name);
  if(!file) return res.writeHead(404).end();
  res.writeHead(200,{
    'Content-Type':mime[extname(name).toLowerCase()]??'application/octet-stream',
    'Content-Length':file.size,'X-Content-Type-Options':'nosniff','Cache-Control':'no-cache',
  });
  if(req.method==='HEAD') return res.end();
  const stream=createReadStream(file.absolute);
  res.once('close',()=>stream.destroy());
  stream.on('error',()=>res.destroy());
  stream.pipe(res);
});
server.on('error',error=>{
  console.error(error.code==='EADDRINUSE' ? `CastleMage is already running or port ${port} is busy. Try ${url}` : error.message);
  process.exitCode=1;
});
server.listen(port,host,()=>{
  console.log(`Files verified. CastleMage: ${url}\nLeave this window open while playing. Close it to stop.`);
  if(process.platform==='win32'&&!process.argv.includes('--no-open')) {
    const opener=spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{stdio:'ignore',windowsHide:true});
    opener.on('error',()=>console.log(`Open ${url} in your browser.`));
    opener.unref();
  }
});

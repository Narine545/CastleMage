// Build on Linux/macOS or in WSL with Node, npm, curl, tar and zip installed.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const runtime = {
  version:'24.24.0',
  integrity:'3ZX45wc1m2tT3N/wBIqR2WlsmrdjJXJmjx99iR8PeYEdf0ZnYdSGPXITCanxm9fWG9fGSvi7YePeBhoiM4lqvw==',
  licenseSha:'0d3371e921ea91519c5fb046f169eb2fb3ac3a9cee53d06a7e87604425dc491b',
};
const run = (cmd,args,opts={})=>execFileSync(cmd,args,{stdio:'inherit',...opts});
const hash = (algorithm,bytes,encoding='hex')=>createHash(algorithm).update(bytes).digest(encoding);
const tmp = mkdtempSync(join(tmpdir(),'castlemage-package-'));
const name='CastleMage-Windows-x64';
const stage=join(tmp,name);
const output=resolve('release');
const archive=join(output,`${name}.zip`);

function inventory(dir,prefix='') {
  const entries={};
  for(const item of readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))) {
    const path=join(dir,item.name), name=prefix+item.name;
    if(item.isDirectory()) Object.assign(entries,inventory(path,`${name}/`));
    else if(item.isFile()) entries[name]=hash('sha256',readFileSync(path));
    else throw Error(`Unexpected file type: ${path}`);
  }
  return entries;
}
function download(url,headers=[]) {
  return execFileSync('curl',['--fail','--silent','--show-error','--max-time','120','--proto','=https',...headers,url],{maxBuffer:160*1024*1024});
}

try {
  // npm ci installs exactly the lockfile version and validates tarball integrity.
  run('npm',['ci','--no-audit','--no-fund']);
  run('npm',['run','world:check']);
  run('npm',['run','build']);
  const tarball=join(tmp,'runtime.tgz');
  const bytes=download(`https://registry.npmjs.org/node-win-x64/-/node-win-x64-${runtime.version}.tgz`);
  if(hash('sha512',bytes,'base64')!==runtime.integrity) throw Error('Windows runtime integrity mismatch');
  writeFileSync(tarball,bytes);
  mkdirSync(join(stage,'runtime'),{recursive:true});
  const node=execFileSync('tar',['-xOzf',tarball,'package/bin/node.exe'],{maxBuffer:160*1024*1024});
  if(node.subarray(0,2).toString()!=='MZ') throw Error('Unexpected Windows runtime format');
  writeFileSync(join(stage,'runtime','node.exe'),node);
  const license=download(`https://api.github.com/repos/nodejs/node/contents/LICENSE?ref=v${runtime.version}`,['-H','Accept: application/vnd.github.raw+json']);
  if(hash('sha256',license)!==runtime.licenseSha) throw Error('Node.js license integrity mismatch');
  writeFileSync(join(stage,'runtime','LICENSE.txt'),license);
  cpSync('dist',join(stage,'game'),{recursive:true});
  mkdirSync(join(stage,'licenses'));
  cpSync('LICENSE',join(stage,'licenses','CastleMage.txt'));
  cpSync('docs/THIRD_PARTY_NOTICES.md',join(stage,'licenses','THIRD_PARTY_NOTICES.md'));
  cpSync('node_modules/@babylonjs/core/license.md',join(stage,'licenses','BabylonJS.txt'));
  cpSync('tools/portable/server.cjs',join(stage,'server.cjs'));
  for(const file of ['Start.cmd','PLAY.txt']) {
    writeFileSync(join(stage,file),readFileSync(`tools/portable/${file}`,'utf8').replace(/\r?\n/g,'\r\n'));
  }
  writeFileSync(join(stage,'game.sha256.json'),JSON.stringify(inventory(join(stage,'game')),null,2)+'\n');
  mkdirSync(output,{recursive:true});
  const pending=join(tmp,`${name}.zip`);
  run('zip',['-q','-r',pending,name],{cwd:tmp});
  cpSync(pending,archive);
  writeFileSync(`${archive}.sha256`,`${hash('sha256',readFileSync(archive))}  ${name}.zip\n`);
  console.log(`Created ${archive}`);
} finally {rmSync(tmp,{recursive:true,force:true});}

const fs=require('fs');
const path=require('path');
const root=__dirname,out=path.join(root,'public');
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
const allowed=new Set(['.html','.js','.css','.svg','.png','.jpg','.jpeg','.webp','.ico','.xml','.txt','.webmanifest']);
const skip=new Set(['build-static.js','tailwind.input.css','tailwind.config.js','package.json','vercel.json']);
for(const name of fs.readdirSync(root)){
  const src=path.join(root,name);if(!fs.statSync(src).isFile()||skip.has(name)||!allowed.has(path.extname(name).toLowerCase()))continue;
  fs.copyFileSync(src,path.join(out,name));
}
if(!fs.existsSync(path.join(out,'index.html')))throw new Error('index.html missing from static output');
if(!fs.existsSync(path.join(out,'tailwind.generated.css')))throw new Error('tailwind.generated.css missing from static output');

// ---- Content-hash cache busting (output only; source files keep their manual ?v= values) ----
// Every literal reference like "/app.js?v=36.26" in the output is rewritten to "/app.js?v=<hash>",
// where <hash> covers the file content AND the hashes of the files it references. Dynamic loaders in
// index.html (`?v='+V`) and the service worker cache name receive a build-wide id.
const crypto=require('crypto');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex').slice(0,10);
const REF=/\/([A-Za-z0-9._-]+\.(?:js|css|svg|png|jpg|jpeg|webp|ico|webmanifest))\?v=[A-Za-z0-9._-]+/g;
const TEXT=new Set(['.html','.js','.css','.webmanifest']);
const names=fs.readdirSync(out).filter(n=>fs.statSync(path.join(out,n)).isFile());
const original=new Map(names.map(n=>[n,fs.readFileSync(path.join(out,n))]));
const memo=new Map();
function hashFor(name,stack=new Set()){
  if(memo.has(name))return memo.get(name);
  const buf=original.get(name);let seed=buf.toString('binary');
  if(TEXT.has(path.extname(name))&&!stack.has(name)){
    stack.add(name);
    for(const m of buf.toString('utf8').matchAll(REF))if(original.has(m[1])&&m[1]!==name)seed+='|'+m[1]+':'+hashFor(m[1],stack);
    stack.delete(name);
  }
  const h=sha(seed);memo.set(name,h);return h;
}
const BUILD_ID=sha(names.filter(n=>n!=='sw.js').sort().map(n=>n+':'+hashFor(n)).join('|'));
let rewritten=0;
for(const name of names){
  if(!TEXT.has(path.extname(name)))continue;
  const file=path.join(out,name);let text=original.get(name).toString('utf8');
  text=text.replace(REF,(all,ref)=>{if(!original.has(ref))return all;rewritten++;return '/'+ref+'?v='+hashFor(ref)});
  if(name==='index.html'){
    const before=text;
    text=text.replace(/const V='([^']+)'/,(_,v)=>`const V='${v}-${BUILD_ID}'`);
    if(text===before)throw new Error('index.html loader version (const V=...) not found for build id injection');
  }
  if(name==='sw.js'){
    const before=text;
    text=text.replace(/const VERSION='([^']+)'/,(_,v)=>`const VERSION='${v}-${BUILD_ID}'`);
    if(text===before)throw new Error('sw.js VERSION not found for build id injection');
  }
  fs.writeFileSync(file,text);
}
fs.writeFileSync(path.join(out,'build-id.txt'),BUILD_ID+'\n');
console.log('Static dashboard packaged:',names.length,'files; build',BUILD_ID+';',rewritten,'asset references content-hashed');

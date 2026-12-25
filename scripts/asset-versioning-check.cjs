'use strict';
// Quality gate: verifies build-static.js content-hashed every local asset reference in public/
// and injected the build id into the boot loader and service worker.
const fs=require('fs'),path=require('path'),assert=require('assert');
const out=path.join(__dirname,'..','public');
const id=fs.readFileSync(path.join(out,'build-id.txt'),'utf8').trim();
assert.match(id,/^[0-9a-f]{10}$/,'build id missing');
const REF=/(?:src|href)=["']\/([A-Za-z0-9._-]+\.(?:js|css))(\?v=([^"'&#]*))?["']/g;
let checked=0;
for(const name of fs.readdirSync(out).filter(n=>n.endsWith('.html'))){
  const html=fs.readFileSync(path.join(out,name),'utf8');
  for(const m of html.matchAll(REF)){
    if(!fs.existsSync(path.join(out,m[1])))continue;
    assert(m[2],`${name}: /${m[1]} has no ?v= cache key (would be served without a content hash)`);
    assert.match(m[3],/^[0-9a-f]{10}$/,`${name}: /${m[1]}?v=${m[3]} is not a content hash`);
    checked++;
  }
}
assert(checked>20,'too few asset references verified: '+checked);
assert(fs.readFileSync(path.join(out,'index.html'),'utf8').includes(`-${id}',DATA_TIMEOUT`),'index.html loader version lacks build id');
assert(fs.readFileSync(path.join(out,'sw.js'),'utf8').includes(`-${id}';`),'sw.js VERSION lacks build id');
const cfg=JSON.parse(fs.readFileSync(path.join(__dirname,'..','vercel.json'),'utf8'));
for(const h of cfg.headers){
  const immutable=h.headers.some(x=>x.key==='Cache-Control'&&/immutable/.test(x.value));
  if(immutable)assert((h.has||[]).some(x=>x.type==='query'&&x.key==='v'),`vercel.json: ${h.source} is immutable without requiring ?v=`);
}
console.log(`Asset versioning: ${checked} references content-hashed, build ${id}: PASS`);

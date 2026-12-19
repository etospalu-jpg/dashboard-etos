/* Safe, versioned rich-text codec shared by the browser editor and public readers. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.GGRichText=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const PREFIX='ETOS_RICH_V1\n';
 const IMAGE_PATH=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.jpg$/i;
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const cleanText=(value,max)=>String(value??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'').slice(0,max);
 function safeLink(value){
  const link=String(value||'').trim().slice(0,1200);
  if(!link)return null;
  try{const url=new URL(link);return ['http:','https:','mailto:'].includes(url.protocol)?url.href:null}catch(_){return null}
 }
 function imageValue(value){
  if(!value||typeof value!=='object'||!IMAGE_PATH.test(String(value.path||'')))return null;
  return {path:String(value.path),alt:cleanText(value.alt,180),caption:cleanText(value.caption,300),align:['left','center','right'].includes(value.align)?value.align:'center',width:[50,75,100].includes(Number(value.width))?Number(value.width):100};
 }
 function attributes(value,line=false){
  if(!value||typeof value!=='object')return undefined;
  const out={};
  if(line){
   if([2,3].includes(Number(value.header)))out.header=Number(value.header);
   if(value.blockquote===true)out.blockquote=true;
   if(['bullet','ordered'].includes(value.list))out.list=value.list;
   if(['left','center','right'].includes(value.align))out.align=value.align;
  }else{
   if(value.bold===true)out.bold=true;
   if(value.italic===true)out.italic=true;
   if(value.underline===true)out.underline=true;
   const link=safeLink(value.link);if(link)out.link=link;
  }
  return Object.keys(out).length?out:undefined;
 }
 function normalizeOps(input){
  const source=Array.isArray(input)?input:Array.isArray(input?.ops)?input.ops:[];
  const out=[];
  for(const raw of source.slice(0,5000)){
   if(!raw||typeof raw!=='object')continue;
   if(typeof raw.insert==='string'){
    const text=cleanText(raw.insert,50000);if(!text)continue;
    const attr=attributes(raw.attributes,text==='\n');
    out.push(attr?{insert:text,attributes:attr}:{insert:text});
   }else{
    const image=imageValue(raw.insert?.etosImage);
    if(image)out.push({insert:{etosImage:image}});
   }
  }
  if(!out.length||typeof out[out.length-1]?.insert!=='string'||!out[out.length-1].insert.endsWith('\n'))out.push({insert:'\n'});
  return out;
 }
 function tokenizeInline(text){
  const ops=[],pattern=/(\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g;let last=0,match;
  while((match=pattern.exec(text))){
   if(match.index>last)ops.push({insert:text.slice(last,match.index)});
   const token=match[0],bold=token.startsWith('**');ops.push({insert:bold?token.slice(2,-2):token.slice(1,-1),attributes:bold?{bold:true}:{italic:true}});last=pattern.lastIndex;
  }
  if(last<text.length)ops.push({insert:text.slice(last)});return ops;
 }
 function markdownToDelta(text){
  const ops=[];
  for(const raw of String(text||'').replace(/\r/g,'').split('\n')){
   let line=raw.trim(),attr;
   if(line.startsWith('## ')){line=line.slice(3);attr={header:2}}
   else if(line.startsWith('### ')){line=line.slice(4);attr={header:3}}
   else if(line.startsWith('> ')){line=line.slice(2);attr={blockquote:true}}
   else if(/^[-*] /.test(line)){line=line.slice(2);attr={list:'bullet'}}
   else if(/^\d+[.)] /.test(line)){line=line.replace(/^\d+[.)] /,'');attr={list:'ordered'}}
   tokenizeInline(line).forEach(op=>ops.push(op));ops.push(attr?{insert:'\n',attributes:attr}:{insert:'\n'});
  }
  return {ops:normalizeOps(ops)};
 }
 function decode(body){
  const value=String(body||'');
  if(!value.startsWith(PREFIX))return markdownToDelta(value);
  try{const parsed=JSON.parse(value.slice(PREFIX.length));return {ops:normalizeOps(parsed)}}catch(_){return markdownToDelta(value)}
 }
 function encode(delta){return PREFIX+JSON.stringify({v:1,ops:normalizeOps(delta)})}
 function plain(body){
  const delta=typeof body==='string'?decode(body):{ops:normalizeOps(body)};const chunks=[];
  for(const op of delta.ops){
   if(typeof op.insert==='string')chunks.push(op.insert);
   else if(op.insert?.etosImage){const image=imageValue(op.insert.etosImage);if(image)chunks.push('\n'+(image.caption||image.alt)+'\n')}
  }
  return chunks.join('').replace(/\s+/g,' ').trim();
 }
 function paths(body){
  const delta=typeof body==='string'?decode(body):{ops:normalizeOps(body)};
  return [...new Set(delta.ops.map(op=>imageValue(op.insert?.etosImage)?.path).filter(Boolean))];
 }
 function inline(text,attr){
  let html=esc(text).replace(/\n/g,'<br>');
  if(attr?.bold)html='<strong>'+html+'</strong>';
  if(attr?.italic)html='<em>'+html+'</em>';
  if(attr?.underline)html='<u>'+html+'</u>';
  const link=safeLink(attr?.link);if(link)html='<a href="'+esc(link)+'" target="_blank" rel="noopener noreferrer">'+html+'</a>';
  return html;
 }
 function render(body,options={}){
  const delta=typeof body==='string'?decode(body):{ops:normalizeOps(body)},base=String(options.mediaBase||'').replace(/\/$/,'');
  const out=[];let line='',listType=null,list=[];
  const flushList=()=>{if(!list.length)return;const tag=listType==='ordered'?'ol':'ul';out.push('<'+tag+'>'+list.map(item=>'<li>'+item+'</li>').join('')+'</'+tag+'>');list=[];listType=null};
  const flushLine=attr=>{
   if(attr?.list){if(listType&&listType!==attr.list)flushList();listType=attr.list;list.push(line||'<br>');line='';return}
   flushList();if(!line){line='';return}
   if(attr?.header===2)out.push('<h2>'+line+'</h2>');
   else if(attr?.header===3)out.push('<h3>'+line+'</h3>');
   else if(attr?.blockquote)out.push('<blockquote>'+line+'</blockquote>');
   else out.push('<p'+(attr?.align?' class="text-'+attr.align+'"':'')+'>'+line+'</p>');line='';
  };
  for(const op of delta.ops){
   const image=imageValue(op.insert?.etosImage);
   if(image){flushLine();flushList();const src=base+'/'+image.path;out.push('<figure class="article-inline-image align-'+image.align+' width-'+image.width+'"><img src="'+esc(src)+'" alt="'+esc(image.alt||image.caption||'Foto dokumentasi artikel')+'" loading="lazy">'+(image.caption?'<figcaption>'+esc(image.caption)+'</figcaption>':'')+'</figure>');continue}
   if(typeof op.insert!=='string')continue;
   const parts=op.insert.split('\n');
   parts.forEach((part,index)=>{if(part)line+=inline(part,attributes(op.attributes));if(index<parts.length-1)flushLine(attributes(op.attributes,true))});
  }
  flushLine();flushList();return out.join('\n');
 }
 return {PREFIX,IMAGE_PATH,isRich:body=>String(body||'').startsWith(PREFIX),decode,encode,plain,paths,render,normalizeOps,markdownToDelta,imageValue};
});

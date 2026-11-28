(function(root){
'use strict';
const labels={in_review:'Dalam review',revision_requested:'Perlu revisi',approved:'Disetujui',comment:'Masukan',accepted:'Poin disetujui',revise:'Perlu revisi',discuss:'Perlu pendalaman'};
const label=v=>labels[v]||'Menunggu review';
const node=(tag,value,cls)=>{const n=document.createElement(tag);if(value!=null)n.textContent=String(value);if(cls)n.className=cls;return n};
const format=v=>v?new Intl.DateTimeFormat('id-ID',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Makassar'}).format(new Date(v))+' WITA':'—';
const pointTitle=(key,index)=>{if(key==='overall')return 'Masukan umum';const s=root.ETOS_IDP_SCHEMA.sections.find(x=>x.key===key);return (s?.title||key)+(s?.repeat?' · Poin '+(index+1):'')};
function noteCard(n){const box=node('article',null,'orb-note');const line=node('div',null,'orb-note-meta');line.append(node('strong',label(n.decision)),node('span',n.reviewer_name+' · '+(n.reviewer_role==='central'?'Tim Pusat':'Palu')));box.append(line,node('p',n.note),node('small',format(n.created_at)));return box}
function renderHistory(rootEl,reviews,notes,exclude){rootEl.replaceChildren();const list=reviews.filter(r=>r.id!==exclude);if(!list.length){rootEl.append(node('p','Belum ada riwayat review sebelumnya.','orb-muted'));return}
 for(const r of list){const d=node('details',null,'orb-history');d.append(node('summary','Versi '+r.revision+' · '+label(r.status)));const mine=notes.filter(n=>n.review_id===r.id);if(!mine.length)d.append(node('p','Belum ada masukan.','orb-muted'));for(const n of mine){const item=node('div',null,'orb-history-item');item.append(node('strong',pointTitle(n.section_key,n.item_index)),noteCard(n));d.append(item)}rootEl.append(d)}
}
function render(rootEl,opts){
 const sections=root.ETOS_IDP_SCHEMA.sections,payload=opts.payload||{},notes=opts.notes||[],review=opts.review||null;
 let active=sections.some(s=>s.key===opts.initialSection)?opts.initialSection:sections[0].key;
 const layout=node('div',null,'orb-document'),nav=node('nav',null,'orb-doc-nav'),content=node('div',null,'orb-doc-content');
 nav.setAttribute('aria-label','Bagian IDP yang dipaparkan');
 const sectionNodes=new Map(),buttons=new Map();
 const choose=key=>{if(key!==active)sectionNodes.get(active)?.querySelectorAll('form.orb-review-form').forEach(f=>f.ETOSFlush?.());active=key;for(const [k,el] of sectionNodes)el.hidden=k!==key;for(const [k,b] of buttons)b.setAttribute('aria-current',String(k===key));rootEl.dataset.section=key;opts.onSection?.(key)};
 for(const [i,s] of sections.entries()){
  const mine=notes.filter(n=>n.section_key===s.key);
  const b=node('button',null,'orb-nav-button');b.type='button';b.append(node('span',String(i+1).padStart(2,'0'),'orb-nav-number'),node('span',s.title,'orb-nav-label'));if(mine.length)b.append(node('small',String(mine.length),'orb-note-count'));b.addEventListener('click',()=>choose(s.key));buttons.set(s.key,b);nav.append(b);
  const block=node('section',null,'orb-doc-section');block.dataset.orbSection=s.key;block.append(node('div','BAGIAN '+String(i+1).padStart(2,'0')+' / '+sections.length,'orb-kicker'),node('h2',s.title),node('p',s.hint||'Isi IDP dari versi yang dikirim.','orb-muted'));
  const entries=s.repeat?(Array.isArray(payload[s.key])?payload[s.key]:[]):(payload[s.key]&&typeof payload[s.key]==='object'?[payload[s.key]]:[]);
  if(!entries.length)block.append(node('p','Bagian ini belum diisi pada versi tersebut.','orb-empty'));
  for(const [index,entry] of entries.entries()){
   const item=node('article',null,'orb-point'),main=node('div',null,'orb-point-data'),side=node('aside',null,'orb-point-review');main.append(node('div',s.repeat?'POIN '+String(index+1).padStart(2,'0'):'RINGKASAN BAGIAN','orb-kicker'));
   const dl=node('dl',null,'orb-values');
   for(const [key,title] of s.fields){dl.append(node('dt',title),node('dd',String(entry?.[key]??'').replace(/^\s*:\s*/,'').trim()||'—'))}main.append(dl);
   const pointNotes=mine.filter(n=>n.item_index===index),noteList=node('div',null,'orb-point-notes');const noteCount=node('p',pointNotes.length?pointNotes.length+' catatan':'Belum ada catatan.','orb-muted');side.append(node('h3','Masukan review IDP'),noteCount,noteList);for(const n of pointNotes)noteList.append(noteCard(n));
   if(opts.canReview){
    const form=node('form',null,'orb-review-form'),decision=node('select'),ta=node('textarea'),submit=node('button','Simpan sekarang','secondary'),status=node('small','Tersimpan otomatis saat berpindah kolom','orb-autosave-status');
    const optsList=[['comment','Masukan'],['accepted','Poin disetujui'],['revise','Perlu revisi'],['discuss','Perlu pendalaman']];
    for(const [v,l] of optsList){const o=node('option',l);o.value=v;decision.append(o)}decision.setAttribute('aria-label','Keputusan poin');ta.rows=3;ta.maxLength=4000;ta.placeholder='Tulis masukan untuk poin ini…';ta.setAttribute('aria-label','Catatan reviewer');submit.type='submit';status.setAttribute('role','status');form.append(decision,ta,status,submit);
    let timer=null,saving=false,again=false;const key=s.key+':'+index;const initial=opts.getDraft?.(key);if(initial){ta.value=initial.note;decision.value=initial.decision;}
    let saved=initial?.saved||'';const signature=()=>JSON.stringify([decision.value,ta.value.trim()]);
    function changed(){return (ta.value.trim()!==''||decision.value!=='comment')&&signature()!==saved}
    function message(t,state){status.textContent=t;status.dataset.state=state}
    function remember(){opts.setDraft?.(key,{note:ta.value,decision:decision.value,saved,dirty:changed()})}
    async function flush(){clearTimeout(timer);if(saving){again=true;return}if(!changed())return;const sig=signature(),v={section:s.key,index,decision:decision.value,note:ta.value.trim()||optsList.find(x=>x[0]===decision.value)?.[1]||'Masukan'};saving=true;again=false;remember();message('Menyimpan…','saving');try{const n=await opts.onNote(v,s.key);if(!n?.id)throw Error('Konfirmasi simpan belum diterima.');saved=sig;remember();if(!pointNotes.some(x=>x.id===n.id)){pointNotes.push(n);noteList.append(noteCard(n));noteCount.textContent=pointNotes.length+' catatan'}message('Tersimpan','saved')}catch(error){message('Belum tersimpan · klik Simpan sekarang untuk coba lagi','error');opts.onError?.(error)}finally{saving=false;if(again&&changed())flush()}}
    function schedule(){remember();clearTimeout(timer);if(changed()){message('Perubahan belum disimpan','pending');timer=setTimeout(flush,1600)}else message('Tidak ada perubahan baru','saved')}
    ta.addEventListener('input',schedule);decision.addEventListener('change',()=>{schedule();flush()});form.addEventListener('focusout',e=>{if(!form.contains(e.relatedTarget))flush()});form.addEventListener('submit',e=>{e.preventDefault();flush()});form.ETOSFlush=flush;form.ETOSDirty=changed;side.append(form);
   }
   item.append(main,side);block.append(item);
  }
  const bottom=node('div',null,'orb-pagination');
  if(i>0){const b=node('button','← Sebelumnya','secondary');b.type='button';b.addEventListener('click',()=>choose(sections[i-1].key));bottom.append(b)}
  if(i<sections.length-1){const b=node('button','Bagian berikutnya →','secondary');b.type='button';b.addEventListener('click',()=>choose(sections[i+1].key));bottom.append(b)}
  block.append(bottom);sectionNodes.set(s.key,block);content.append(block);
 }
 layout.append(nav,content);rootEl.replaceChildren(layout);choose(active);
 const overall=notes.filter(n=>n.section_key==='overall');if(overall.length){const sum=node('section',null,'orb-decision');sum.append(node('h3','Masukan umum IDP'));for(const n of overall)sum.append(noteCard(n));rootEl.append(sum)}
}
root.ETOS_ORB={render,renderHistory,label,format,pointTitle,noteCard};
})(window);

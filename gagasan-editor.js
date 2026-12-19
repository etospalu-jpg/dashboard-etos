/* Ruang Gagasan v3: professional rich-text authoring with safe inline images. */
(()=>{'use strict';
const G=window.GG,$=G.$,s=G.s,Pic=window.GGCovers,Rich=window.GGRichText;
let draftTimer=null,lastRange={index:0,length:0},selectedImage=null,replaceImage=false;
const uploadedNow=new Set();
if(!window.Quill)throw Error('Editor tulisan gagal dimuat. Muat ulang halaman dan periksa koneksi internet.');
const BlockEmbed=Quill.import('blots/block/embed');
class EtosImage extends BlockEmbed{
 static create(raw){
  const value=Rich.imageValue(raw);if(!value)throw Error('Data foto artikel tidak valid.');
  const node=super.create();node.dataset.path=value.path;node.dataset.alt=value.alt;node.dataset.caption=value.caption;node.dataset.align=value.align;node.dataset.width=String(value.width);
  node.className='etos-inline-image align-'+value.align+' width-'+value.width;node.setAttribute('contenteditable','false');
  const img=document.createElement('img');img.src=G.media(value.path);img.alt=value.alt||value.caption||'Foto dokumentasi artikel';img.loading='lazy';node.appendChild(img);
  if(value.caption){const caption=document.createElement('figcaption');caption.textContent=value.caption;node.appendChild(caption)}
  const badge=document.createElement('span');badge.className='inline-image-edit-hint';badge.textContent='Klik untuk mengatur foto';node.appendChild(badge);return node;
 }
 static value(node){return Rich.imageValue({path:node.dataset.path,alt:node.dataset.alt,caption:node.dataset.caption,align:node.dataset.align,width:Number(node.dataset.width)})}
}
EtosImage.blotName='etosImage';EtosImage.tagName='figure';EtosImage.className='etos-inline-image';Quill.register(EtosImage);
const quill=new Quill('#article-body',{theme:'snow',placeholder:'Ada banyak hal yang layak ditulis. Mulailah dari satu kalimat…',modules:{toolbar:{container:'#rich-toolbar',handlers:{image:()=>chooseInline(false),undo:()=>quill.history.undo(),redo:()=>quill.history.redo()}},history:{delay:700,maxStack:100,userOnly:true}},formats:['header','bold','italic','underline','list','blockquote','link','align','etosImage']});
const key=()=>('etos-gagasan-draft-'+(s.user?.id||'guest')),bodyValue=()=>Rich.encode(quill.getContents());
function count(){const n=Rich.plain(quill.getContents()).split(/\s+/).filter(Boolean).length;$('word-count').textContent=n.toLocaleString('id-ID')+' kata';$('read-time').value=Math.max(1,Math.ceil(n/200))+' menit'}
function localSave(){if(s.editing||!s.member)return;try{localStorage.setItem(key(),JSON.stringify({title:$('article-title').value,body:bodyValue(),category:$('article-category').value}))}catch(_){}}
function restore(){try{const d=JSON.parse(localStorage.getItem(key())||'null');if(d){$('article-title').value=d.title||'';quill.setContents(Rich.decode(d.body),'silent');$('article-category').value=G.categories.includes(d.category)?d.category:'Opini'}}catch(_){}}
function open(a=null){
 if(!s.member){s.pendingAuthorView='editor';return G.requireAuthor(()=>{})}if(a&&!G.own(a))return G.notice('Kamu hanya dapat mengedit tulisan sendiri.',true);
 s.editing=a?.id||null;$('article-form').reset();uploadedNow.clear();hideImagePanel();$('article-title').value=a?.title||'';$('article-category').value=a?.category||'Opini';quill.setContents(Rich.decode(a?.body||''),'silent');if(!a)restore();
 $('editor-heading').textContent=a?'Sunting tulisanmu.':'Tulis sesuatu yang berarti.';$('editor-status').textContent=a?(a.status==='published'?'Tulisan terbit':a.status==='hidden'?'Tulisan disembunyikan':'Draf pribadi'):'Tulisan baru';$('article-cover').value='';Pic.preview(a?G.cover(a):null);$('editor-preview').hidden=true;$('show-preview').textContent='◉ Pratinjau';count();G.view('editor');quill.focus();
}
function validate(status){
 const title=$('article-title').value.trim(),body=bodyValue(),plain=Rich.plain(body),category=$('article-category').value;
 if(title.length<2||title.length>180)throw Error('Judul harus antara 2 sampai 180 karakter.');if(!G.categories.includes(category))throw Error('Pilih kategori tulisan.');if(body.length>50000)throw Error('Isi tulisan terlalu panjang. Kurangi teks, caption, atau jumlah foto.');if(status==='published'&&(title.length<6||plain.length<120))throw Error('Judul minimal 6 karakter dan isi tulisan minimal 120 karakter untuk diterbitkan.');return {title,body,category,excerpt:plain.slice(0,320)};
}
async function cleanRemovedImages(oldBody,newBody){const keep=new Set(Rich.paths(newBody)),old=Rich.paths(oldBody||'');await Promise.all([...new Set([...old,...uploadedNow])].filter(path=>!keep.has(path)).map(path=>Pic.cleanup(path)));uploadedNow.clear()}
async function save(status){
 if(s.saving)return;if(!s.member)return G.requireAuthor(()=>{});let d;try{d=validate(status)}catch(e){return G.notice(e.message,true)}
 s.saving=true;const buttons=[$('save-draft'),$('publish-article')];buttons.forEach(b=>b.disabled=true);quill.disable();let newCover=null,stored=false;
 try{
  const old=s.articles.find(a=>a.id===s.editing)||null;let cover_path=old?.cover_path||null;if(Pic.selected()||(status==='published'&&!cover_path)){G.notice('Menyiapkan foto sampul yang sudah dikompresi…');newCover=await Pic.upload(Pic.selected(),d.title,d.category);cover_path=newCover}
  const payload={awardee_id:s.member,...d,slug:G.slug(d.title),cover_path,status,share_enabled:status==='published',published_at:status==='published'?(old?.published_at||new Date().toISOString()):old?.published_at||null};
  const res=old?await G.sb.from('gagasan_articles').update(payload).eq('id',old.id).eq('awardee_id',s.member).select('id').single():await G.sb.from('gagasan_articles').insert(payload).select('id').single();const saved=G.check(res);stored=true;if(newCover&&old?.cover_path)await Pic.cleanup(old.cover_path);await cleanRemovedImages(old?.body,d.body);try{localStorage.removeItem(key())}catch(_){}s.editing=saved.id;
  try{await G.refresh()}catch(_){const replacementRow={id:saved.id,awardee_id:s.member,author_name:s.name,...payload,created_at:new Date().toISOString(),updated_at:new Date().toISOString()};s.articles=[replacementRow,...s.articles.filter(a=>a.id!==saved.id)];window.GGFeed?.draw();G.notice('Tulisan tersimpan. Sinkronisasi daftar masih tertunda; tautannya tetap tersedia.')}
  if(status==='published'){G.notice('Tulisan terbit. Foto dan formatnya sudah siap dibagikan.');window.GGFeed.read(saved.id)}else{G.notice('Draf berhasil disimpan.');G.view('mine')}
 }catch(e){if(newCover&&!stored)await Pic.cleanup(newCover);G.notice('Gagal menyimpan tulisan: '+(e.message||'Coba lagi.'),true)}finally{s.saving=false;buttons.forEach(b=>b.disabled=false);quill.enable()}
}
async function importDocument(file){
 if(!file)return;if(file.size>5*1024*1024||!file.size)throw Error('Dokumen maksimal 5 MB.');const name=String(file.name||''),extension=name.split('.').pop().toLowerCase();if(!['docx','txt','md'].includes(extension))throw Error('Pilih dokumen DOCX, TXT atau MD.');if(Rich.plain(quill.getContents())&&!confirm('Ganti isi tulisan sekarang dengan isi dokumen?'))return;
 let text='';if(extension==='docx'){if(!window.mammoth?.extractRawText)throw Error('Pembaca Word belum termuat. Coba salin isi tulisan atau muat ulang.');text=(await window.mammoth.extractRawText({arrayBuffer:await file.arrayBuffer()})).value||''}else text=await file.text();text=text.replace(/\r\n/g,'\n').trim();if(!text||text.length>50000)throw Error('Isi dokumen kosong atau melebihi 50.000 karakter.');quill.setContents(Rich.markdownToDelta(text),'user');if(!$('article-title').value.trim())$('article-title').value=name.replace(/\.(docx|txt|md)$/i,'').replace(/[-_]+/g,' ').slice(0,180);changed();G.notice('Isi dokumen berhasil dimuat. Periksa hasilnya sebelum terbit.');
}
function uploadStatus(message,problem=false){const box=$('inline-upload-status');box.hidden=!message;box.textContent=message||'';box.classList.toggle('error',problem)}
function changed(){count();clearTimeout(draftTimer);draftTimer=setTimeout(localSave,600)}
function chooseInline(replacing){if(Rich.paths(bodyValue()).length>=20)return G.notice('Maksimal 20 foto dokumentasi dalam satu tulisan.',true);replaceImage=!!replacing;$('inline-image-input').value='';$('inline-image-input').click()}
async function receiveInline(file){
 if(!file)return;const range=lastRange||{index:Math.max(0,quill.getLength()-1),length:0};uploadStatus('Mengompresi dan mengunggah foto…');quill.disable();
 try{const path=await Pic.uploadInline(file);uploadedNow.add(path);const value={path,alt:'',caption:'',align:'center',width:100};if(replaceImage&&selectedImage){const old=selectedImage.value.path,index=selectedImage.index;quill.deleteText(index,1,'user');quill.insertEmbed(index,'etosImage',value,'user');selectedImage={index,value};if(uploadedNow.has(old)){await Pic.cleanup(old);uploadedNow.delete(old)}}else{const index=Math.min(range.index,Math.max(0,quill.getLength()-1));quill.insertEmbed(index,'etosImage',value,'user');quill.setSelection(index+1,0,'silent')}uploadStatus('Foto berhasil dimasukkan. Klik fotonya untuk mengatur caption, ukuran, dan posisi.');changed()}catch(err){uploadStatus(err.message||'Upload foto gagal.',true);G.notice('Foto gagal dimasukkan: '+err.message,true)}finally{quill.enable();replaceImage=false}
}
function findImage(node){const figure=node.closest?.('figure.etos-inline-image');if(!figure)return null;const blot=Quill.find(figure);if(!blot)return null;return {index:quill.getIndex(blot),value:EtosImage.value(figure)}}
function showImagePanel(selection){selectedImage=selection;$('inline-image-caption').value=selection.value.caption;$('inline-image-alt').value=selection.value.alt;$('inline-image-width').value=String(selection.value.width);$('inline-image-align').value=selection.value.align;$('inline-image-panel').hidden=false;$('inline-image-caption').focus({preventScroll:true})}
function hideImagePanel(){selectedImage=null;$('inline-image-panel').hidden=true}
function replaceEmbed(value){if(!selectedImage)return;const index=selectedImage.index;quill.deleteText(index,1,'user');quill.insertEmbed(index,'etosImage',value,'user');selectedImage={index,value};changed()}
$('article-form').addEventListener('submit',e=>{e.preventDefault();save('published')});$('save-draft').addEventListener('click',()=>save('draft'));
$('article-import').addEventListener('change',async e=>{const file=e.target.files?.[0];try{await importDocument(file)}catch(err){G.notice('Impor dokumen gagal: '+err.message,true)}finally{e.target.value=''}});$('inline-image-input').addEventListener('change',e=>receiveInline(e.target.files?.[0]));
$('article-body').addEventListener('click',e=>{const found=findImage(e.target);if(found)showImagePanel(found)});
$('inline-image-apply').addEventListener('click',()=>{if(!selectedImage)return;replaceEmbed({...selectedImage.value,caption:$('inline-image-caption').value.trim(),alt:$('inline-image-alt').value.trim(),width:Number($('inline-image-width').value),align:$('inline-image-align').value});G.notice('Pengaturan foto diterapkan.')});$('inline-image-replace').addEventListener('click',()=>chooseInline(true));
$('inline-image-delete').addEventListener('click',async()=>{if(!selectedImage||!confirm('Hapus foto ini dari isi tulisan?'))return;const {index,value}=selectedImage;quill.deleteText(index,1,'user');if(uploadedNow.has(value.path)){await Pic.cleanup(value.path);uploadedNow.delete(value.path)}hideImagePanel();changed();G.notice('Foto dihapus dari tulisan.')});
quill.on('selection-change',range=>{if(range)lastRange=range});quill.on('text-change',()=>changed());$('editor-cancel').addEventListener('click',()=>{localSave();G.view('mine')});$('mine-create').addEventListener('click',()=>open());$('create-cta').addEventListener('click',()=>open());$('explore-cta').addEventListener('click',()=>{G.view('feed');document.getElementById('feed-view').scrollIntoView({behavior:'smooth'})});
document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>{const view=b.dataset.view;if(view==='editor')open();else if(view==='mine'&&!s.member){s.pendingAuthorView='mine';G.requireAuthor(()=>{})}else G.view(view)}));['article-title','article-category'].forEach(id=>$(id).addEventListener('input',changed));
$('show-preview').addEventListener('click',()=>{const block=$('editor-preview');block.hidden=!block.hidden;$('preview-content').innerHTML=G.md(bodyValue());$('show-preview').textContent=block.hidden?'◉ Pratinjau':'Tutup pratinjau'});
$('login-form').addEventListener('submit',async e=>{e.preventDefault();const b=e.target.querySelector('button[type=submit]');b.disabled=true;try{const username=$('login-username').value.trim().toUpperCase(),pin=$('login-pin').value.trim();if(!/^ETOS26-[A-F0-9]{10}$/.test(username)||!/^\d{10}$/.test(pin))throw Error('Periksa username dan PIN 10 digit.');G.check(await G.sb.auth.signInWithPassword({email:username.toLowerCase()+'@readmap.etosidpalu.com',password:pin}));$('login-pin').value='';const target=s.pendingAuthorView;s.pendingAuthorView=null;await G.boot();if(s.member&&target==='editor')open();else if(s.member&&target==='mine')G.view('mine')}catch(err){G.notice('Login gagal: '+(err.message||'Periksa kembali akunmu.'),true)}finally{b.disabled=false}});
$('logout').addEventListener('click',async()=>{await G.sb.auth.signOut();s.member=null;s.user=null;s.articles=[];s.editing=null;await G.boot();G.notice('Berhasil keluar. Kamu tetap bisa membaca seluruh tulisan.')});window.GGEditor={open,save,validate,quill};G.boot();
})();

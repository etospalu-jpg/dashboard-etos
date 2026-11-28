(function(){
'use strict';
if(window.ETOS_V369_BACKOFFICE)return;window.ETOS_V369_BACKOFFICE=true;

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const IDP_META_KEY='etos-idp-active-v369',IDP_OVERVIEW_KEY='etos-idp-overview-v369';
let profileInflight=null,idpInflight=null,dcOriginalParent=null;

function fmtDate(v){if(!v)return'—';const d=new Date(v);return Number.isNaN(d.getTime())?'—':d.toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'})}
function cacheRead(k,maxAge){try{const x=JSON.parse(localStorage.getItem(k)||'null');return x?.t&&Date.now()-x.t<maxAge?x.data:null}catch(_){return null}}
function cacheWrite(k,data){try{localStorage.setItem(k,JSON.stringify({t:Date.now(),data}))}catch(_){}}
function toastMsg(m,t){window.toast?.(m,t)}

function renderProfile(p){
  if(!p)return;
  const set=(id,v)=>{const el=document.getElementById(id);if(el)el.textContent=v||'—'};
  set('profile-name',p.name||p.nama||p.full_name||'Fasilitator ETOS Palu');
  set('profile-region',p.wilayah||p.region||'Palu');
  set('profile-bio',p.bio||'Profil fasilitator belum dilengkapi.');
  set('profile-email',p.email||'—');
  set('profile-wa',p.whatsapp||p.no_wa||'—');
  document.getElementById('view-profile')?.classList.add('etos-data-ready');
}
async function getProfile(force=false){
  if(!force&&state?.facilitatorProfile)return state.facilitatorProfile;
  if(profileInflight&&!force)return profileInflight;
  profileInflight=(async()=>{
    let data;
    if(force&&window.etosAPI?.liveCall){const r=await window.etosAPI.liveCall('getFasilitatorProfile',{});if(!r||r.success===false)throw new Error(r?.error||'Profil fasilitator gagal dimuat.');data=r.data}
    else data=await window.api('getFasilitatorProfile',{},false);
    state.facilitatorProfile=data||{};return state.facilitatorProfile;
  })().finally(()=>{profileInflight=null});
  return profileInflight;
}
window.loadProfile=async function(force=false){if(!force&&state?.facilitatorProfile){renderProfile(state.facilitatorProfile);getProfile(false).catch(()=>{});return state.facilitatorProfile}const p=await getProfile(force);renderProfile(p);return p};
function warmProfile(){try{if(state?.auth)getProfile(false).catch(()=>{})}catch(_){}}

function idpPill(meta){return String(meta?.mode||'').includes('uploaded')?'pill-green':'pill-gray'}
function applyIDPMeta(meta){
  if(!meta)return;cacheWrite(IDP_META_KEY,meta);
  const mode=document.getElementById('rest-idp-mode'),note=document.getElementById('rest-idp-note');
  if(mode){mode.textContent=String(meta.mode||'').includes('uploaded')?'IDP Palu Tersimpan':'IDP Palu';mode.className='pill '+idpPill(meta)}
  if(note){const when=meta.uploadedAt||meta.sourceModifiedAt;note.textContent=String(meta.mode||'').includes('uploaded')?`Workbook aktif: ${meta.title||'IDP Palu'} • tersimpan ${fmtDate(when)} • ${Number(meta.sheetCount||0)} sheet. File tetap aktif setelah refresh.`:`Sumber IDP: ${meta.title||'Palu-IDP KI.xlsx'} • ${Number(meta.sheetCount||0)} sheet.`}
  const box=document.getElementById('settings-idp-status');
  if(box)box.innerHTML=`<div class="flex items-center gap-3"><span class="w-2.5 h-2.5 rounded-full bg-[#3f78b3] shadow-[0_0_0_5px_rgba(32,165,107,.10)]"></span><div class="min-w-0"><div class="text-[11px] font-extrabold truncate">${esc(meta.title||'IDP Palu')}</div><div class="text-[9px] text-[#71839a] mt-1">${esc(String(meta.mode||'').includes('uploaded')?'Tersimpan permanen di database':'Sumber Palu aktif')} • ${esc(String(meta.sheetCount||0))} sheet • ${esc(fmtDate(meta.uploadedAt||meta.sourceModifiedAt))}</div></div><span class="pill pill-green ml-auto">Aktif</span></div>`;
}
async function getIDPHealth(force=false){const cached=cacheRead(IDP_META_KEY,7*24*60*60*1000);if(cached)applyIDPMeta(cached);const r=await fetch('/api/idp-live?source_health=1'+(force?'&_='+Date.now():''),{credentials:'same-origin',cache:'no-store'}),b=await r.json().catch(()=>({}));if(!r.ok||b.success===false)throw new Error(b.error||'Status IDP belum dapat dibaca.');applyIDPMeta(b.data);return b.data}
function idpKpi(label,value,note){return`<div class="card-flat p-4"><div class="text-[9px] uppercase tracking-[.12em] font-bold text-[#70839a]">${esc(label)}</div><div class="metric-number text-[24px] font-extrabold mt-2">${esc(value)}</div><div class="text-[9px] text-[#71839a] mt-1">${esc(note)}</div></div>`}
function renderIDPOverview(data){
  if(!data)return;cacheWrite(IDP_OVERVIEW_KEY,data);
  const items=Array.isArray(data.items)?data.items:[],body=document.getElementById('rest-idp-body'),k=document.getElementById('rest-idp-kpis');
  if(k)k.innerHTML=[idpKpi('Mahasiswa Aktif',data.totalActive||items.length,'Awardee dalam pembinaan'),idpKpi('IDP Terhubung',data.connected||0,'tab berhasil dicocokkan'),idpKpi('Belum Terhubung',data.missing||0,'nama/tab perlu diperiksa'),idpKpi('Sumber',data.sourceName||'IDP Palu','workbook aktif')].join('');
  if(body)body.innerHTML=items.length?items.map(x=>`<tr><td class="font-semibold">${esc(x.nama||'—')}</td><td>${esc(x.angkatan||'—')}</td><td><span class="pill ${x.connected?'pill-green':'pill-gold'}">${x.connected?'Terhubung':'Belum terhubung'}</span></td><td><div class="text-[10px]">${x.connected?`${Number(x.filledRows||0)} baris • ${Number(x.filledCells||0)} sel terisi`:'Nama tab belum cocok'}</div>${x.sheetName?`<div class="text-[9px] text-[#71839a] mt-1">${esc(x.sheetName)}</div>`:''}</td><td class="text-right">${x.connected?`<button class="btn btn-ghost" onclick="openRestoredIDPDetail(decodeURIComponent('${encodeURIComponent(String(x.nama||''))}'))">Detail</button>`:'—'}</td></tr>`).join(''):'<tr><td colspan="5" class="empty">Workbook aktif tersimpan, tetapi belum ada tab IDP yang dapat ditampilkan.</td></tr>';
  window.lucide?.createIcons?.();
}
async function fetchIDPOverview(force=false){const cached=cacheRead(IDP_OVERVIEW_KEY,7*24*60*60*1000);if(cached&&!force)renderIDPOverview(cached);const r=await fetch('/api/idp-live',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({function:'getIDPOverview',params:{forceRefresh:!!force}})}),b=await r.json().catch(()=>({}));if(!r.ok||b.success===false)throw new Error(b.error||'IDP Palu belum dapat dibaca.');renderIDPOverview(b.data);return b.data}
function patchIDPLoader(){
  const current=window.loadIDPCenter;if(typeof current!=='function'||current.__v369)return;
  const robust=async function(force=false){if(idpInflight&&!force)return idpInflight;idpInflight=(async()=>{const cachedMeta=cacheRead(IDP_META_KEY,7*24*60*60*1000);if(cachedMeta)applyIDPMeta(cachedMeta);const cachedOverview=cacheRead(IDP_OVERVIEW_KEY,7*24*60*60*1000);if(cachedOverview)renderIDPOverview(cachedOverview);try{await current.apply(this,arguments)}catch(_){}const results=await Promise.allSettled([getIDPHealth(force)]);const ok=results.some(x=>x.status==='fulfilled');if(!ok&&!cachedMeta&&!cachedOverview)throw (results.find(x=>x.status==='rejected')?.reason||new Error('IDP belum tersedia.'));return cachedOverview})().finally(()=>{idpInflight=null});return idpInflight};
  robust.__v369=true;window.loadIDPCenter=robust;
}
async function ensureIDPTools(){if(typeof window.openUpdateIDP!=='function')await window.etosLoadModule?.('app-restore-idp');if(typeof window.uploadRestoredIDP!=='function'||!String(window.uploadRestoredIDP).includes('/api/idp-live'))await window.etosLoadModule?.('app-idp-upload-v365');patchIDPLoader()}
window.openBackofficeIDPUpload=async function(){try{await ensureIDPTools();window.openUpdateIDP?.()}catch(e){toastMsg(e.message||String(e),'error')}};

const MANAGE_GROUPS=[
  {title:'Data Utama',note:'Data yang tampil langsung pada dashboard dan profil Awardee.',items:[['awardees','Awardee','users','Direktori, status, angkatan dan identitas'],['awardee_contacts','Kontak Awardee','phone','Email, WhatsApp dan kontak'],['academic_records','Akademik','graduation-cap','Semester dan IPK'],['achievements','Prestasi','trophy','Prestasi dan tingkat capaian'],['organization_records','Organisasi','network','Riwayat organisasi']]},
  {title:'Pembinaan',note:'Semua proses development dan pendampingan.',items:[['coaching_sessions','Coaching','messages-square','Catatan coaching'],['competencies','Kompetensi','badge-check','Kompetensi Awardee'],['mentoring_cases','Case Pendampingan','briefcase-business','Case dan tindak lanjut'],['facilitator_journal_entries','Jurnal Pendampingan','notebook-tabs','Jurnal fasilitator'],['facilitator_monthly_summaries','Ringkasan Bulanan','calendar-range','Rekap bulanan']]},
  {title:'Absensi & Refleksi',note:'Master dan transaksi pembinaan terjadwal.',items:[['attendance_sessions','Sesi Absensi','calendar-check-2','Sesi pembinaan'],['attendance_records','Detail Absensi','clipboard-check','Status hadir/izin/sakit/alpa'],['reflection_forms','Form Refleksi','file-pen-line','Form kajian'],['reflection_responses','Refleksi Awardee','message-circle-more','Jawaban refleksi']]},
  {title:'Tim & Governance',note:'Pengelola, keamanan, dan jejak perubahan.',items:[['facilitators','Fasilitator','user-round-cog','Profil fasilitator'],['audit_logs','Audit Log','history','Riwayat perubahan sistem']]}
];
function itemCard(x){const [table,label,icon,note]=x;return`<div class="bo-item card-flat p-4"><div class="flex items-start gap-3"><div class="w-9 h-9 rounded-xl bg-[#e9f1fb] text-[#315f96] flex items-center justify-center shrink-0"><i data-lucide="${icon}" class="w-4 h-4"></i></div><div class="min-w-0 flex-1"><div class="text-[11px] font-extrabold">${esc(label)}</div><div class="text-[9px] text-[#71839a] mt-1 leading-4">${esc(note)}</div></div></div><div class="flex gap-2 mt-4"><button class="btn btn-soft flex-1" onclick="openSettingsDataTable('${esc(table)}',false)">Kelola</button>${table==='audit_logs'?'':`<button class="btn btn-primary !px-3" title="Tambah ${esc(label)}" onclick="openSettingsDataTable('${esc(table)}',true)"><i data-lucide="plus" class="w-4 h-4"></i></button>`}</div></div>`}
function ensureSettingsHub(){
  const view=document.getElementById('view-settings'),anchor=document.getElementById('attendance-settings-root');if(!view||!anchor)return false;if(document.getElementById('settings-backoffice-hub'))return true;
  const hub=document.createElement('div');hub.id='settings-backoffice-hub';hub.innerHTML=`<section class="bo-hero mb-5 overflow-hidden relative rounded-[26px] bg-[#142c49] text-white p-6 md:p-8"><div class="relative z-10 max-w-3xl"><div class="text-[9px] uppercase tracking-[.2em] font-extrabold text-[#bfd5f4]">Dashboard Back Office</div><h2 class="section-title text-[28px] md:text-[34px] mt-3 text-white">Pengaturan & Manajemen</h2><p class="text-[11px] md:text-[12px] text-white/55 leading-6 mt-3">Satu tempat untuk menambah, mengedit, menonaktifkan, dan menghapus data yang digunakan dashboard ETOS ID Palu.</p><div class="flex flex-wrap gap-2 mt-5"><button class="btn bg-white text-[#142c49]" onclick="openAttendancePeriodSettings()"><i data-lucide="calendar-plus" class="w-4 h-4"></i>Tambah Periode</button><button class="btn bg-white/10 text-white border border-white/10" onclick="openAttendanceAgendaSettings()"><i data-lucide="list-plus" class="w-4 h-4"></i>Tambah Agenda</button><button class="btn bg-white/10 text-white border border-white/10" onclick="openBackofficeIDPUpload()"><i data-lucide="upload" class="w-4 h-4"></i>Ganti IDP</button></div></div><div class="absolute -right-16 -bottom-28 w-72 h-72 rounded-full border-[46px] border-white/[.035]"></div></section>
  <section class="grid lg:grid-cols-[1.2fr_.8fr] gap-4 mb-5"><div class="card p-5 md:p-6"><div class="eyebrow">IDP DIGITAL · REVIEW SEMESTER</div><h3 class="section-title text-[19px] mt-2">IDP Live</h3><p class="text-[11px] text-[#71839a] mt-3">IDP diisi langsung oleh Awardee. Pantau IDP terbaru dan salin tautan privat Tim Pusat melalui Monitoring Awardee. Akses dan masukan tersedia kapan saja.</p><a class="btn btn-primary w-full mt-3" href="/idp-monitor.html?mode=admin"><i data-lucide="arrow-right" class="w-4 h-4"></i>Buka Monitoring Awardee</a></div><div class="card p-5 md:p-6"><div class="eyebrow">Quick Control</div><h3 class="section-title text-[19px] mt-2">Kontrol Cepat</h3><div class="grid grid-cols-2 gap-2 mt-4"><button class="btn btn-soft !justify-start" onclick="openSettingsDataTable('awardees',true)"><i data-lucide="user-plus" class="w-4 h-4"></i>Tambah Awardee</button><button class="btn btn-soft !justify-start" onclick="openSettingsDataTable('achievements',true)"><i data-lucide="trophy" class="w-4 h-4"></i>Tambah Prestasi</button><button class="btn btn-soft !justify-start" onclick="openSettingsDataTable('academic_records',true)"><i data-lucide="graduation-cap" class="w-4 h-4"></i>Tambah Akademik</button><button class="btn btn-soft !justify-start" onclick="openSettingsDataTable('facilitators',false)"><i data-lucide="user-round-cog" class="w-4 h-4"></i>Fasilitator</button></div></div></section>
  <section class="card p-5 md:p-6 mb-5"><div><div class="eyebrow">All Dashboard Controls</div><h3 class="section-title text-[20px] mt-2">Kelola Seluruh Data Dashboard</h3><p class="text-[10px] text-[#71849b] mt-2">Setiap kartu membuka workspace CRUD. Tombol + langsung membuka form data baru; penghapusan tersedia sesuai hak Superadmin/Admin.</p></div><div class="mt-5 space-y-6">${MANAGE_GROUPS.map(g=>`<div><div class="flex items-end justify-between gap-3 mb-3"><div><div class="text-[12px] font-extrabold">${esc(g.title)}</div><div class="text-[9px] text-[#71839a] mt-1">${esc(g.note)}</div></div></div><div class="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">${g.items.map(itemCard).join('')}</div></div>`).join('')}</div></section>
  <section id="settings-data-manager" class="card p-0 overflow-hidden mb-5 hidden"><div class="px-5 py-4 border-b border-[#e2eaf4] flex items-center justify-between gap-3"><div><div class="eyebrow">Inline Data Manager</div><h3 id="settings-data-title" class="section-title text-[18px] mt-1">Kelola Data</h3></div><button class="btn btn-ghost" onclick="closeSettingsDataManager()"><i data-lucide="x" class="w-4 h-4"></i>Tutup</button></div><div id="settings-data-workspace"></div></section>`;
  view.insertBefore(hub,anchor);const style=document.createElement('style');style.id='settings-backoffice-style';style.textContent=`#attendance-settings-root>.flex.mb-5{display:none!important}.bo-item{min-height:150px}.bo-item .btn{min-height:38px}#settings-data-workspace>#dc-workspace{border:0!important;border-radius:0!important;box-shadow:none!important}.bo-hero .btn{backdrop-filter:blur(8px)}@media(max-width:640px){.bo-item{min-height:0}}`;document.head.appendChild(style);
  window.lucide?.createIcons?.();return true;
}
window.refreshBackofficeIDP=async function(){try{const b=document.getElementById('settings-idp-status');if(b)b.innerHTML='<div class="text-[10px] text-[#71839a]">Memeriksa database…</div>';await getIDPHealth(true);toastMsg('Status IDP diperbarui.','success')}catch(e){toastMsg(e.message||String(e),'error')}};
async function ensureDataCenter(table='awardees'){if(typeof window.loadDataCenter!=='function')await window.etosLoadModule?.('app-data-center');await window.loadDataCenter?.(false,table)}
function moveDCBack(){const ws=document.getElementById('dc-workspace'),view=document.getElementById('view-datacenter');if(ws&&view&&ws.parentElement?.id==='settings-data-workspace')view.appendChild(ws)}
window.openSettingsDataTable=async function(table,create=false){try{ensureSettingsHub();const box=document.getElementById('settings-data-manager');box?.classList.remove('hidden');const title=document.getElementById('settings-data-title');if(title)title.textContent='Kelola '+String(table||'').replaceAll('_',' ');await ensureDataCenter(table);const ws=document.getElementById('dc-workspace'),slot=document.getElementById('settings-data-workspace');if(!ws||!slot||!box)throw new Error('Workspace data belum tersedia.');if(!dcOriginalParent)dcOriginalParent=ws.parentElement;slot.appendChild(ws);box.scrollIntoView({behavior:'smooth',block:'start'});if(create)setTimeout(()=>window.openNewDataCenterRecord?.(),40)}catch(e){toastMsg(e.message||String(e),'error')}};
window.closeSettingsDataManager=function(){const box=document.getElementById('settings-data-manager');box?.classList.add('hidden');if(dcOriginalParent){const ws=document.getElementById('dc-workspace');if(ws)dcOriginalParent.appendChild(ws)}};
function patchSettingsLoader(){const current=window.loadSettings;if(typeof current!=='function'||current.__v369)return;const wrapped=async function(force=false){ensureSettingsHub();const out=await current.apply(this,arguments);ensureSettingsHub();getIDPHealth(!!force).catch(()=>{});return out};wrapped.__v369=true;window.loadSettings=wrapped}
function patchNavigation(){const current=window.goView;if(typeof current!=='function'||current.__backoffice369)return;const wrapped=async function(view,force=false){if(String(view)==='datacenter')moveDCBack();const out=await current.apply(this,arguments);if(String(view)==='settings')ensureSettingsHub();return out};wrapped.__backoffice369=true;window.goView=wrapped}
function patchPinSubmit(){const current=window.submitPin;if(typeof current!=='function'||current.__warmProfile369)return;const wrapped=async function(){const out=await current.apply(this,arguments);setTimeout(warmProfile,0);return out};wrapped.__warmProfile369=true;window.submitPin=wrapped}
function activate(){ensureSettingsHub();patchSettingsLoader();patchNavigation();patchIDPLoader();patchPinSubmit();warmProfile();const p=document.querySelector('.nav-btn[data-view="profile"]');if(p&&!p.dataset.warm369){p.dataset.warm369='1';p.addEventListener('pointerenter',warmProfile,{passive:true});p.addEventListener('focus',warmProfile,{passive:true})}}
try{window.etosAuth?.onChange?.((_e,s)=>{if(s)setTimeout(warmProfile,0)})}catch(_){}
window.addEventListener('etos:enhancements-ready',()=>setTimeout(activate,0));activate();setTimeout(activate,250);setTimeout(()=>{getIDPHealth(false).catch(()=>{});warmProfile()},900);
})();
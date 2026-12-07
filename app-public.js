async function loadDashboard(force=false){const [stats,featured,list,academic]=await Promise.all([api('getDashboardStats',null,force),api('getFeaturedAwardees',null,force).catch(()=>[]),api('getAwardeeList',null,force),api('getAkademikList',null,force)]);const arr=Array.isArray(list)?list:(list?.items||[]);state.directory=arr;const alumni=arr.filter(x=>String(x.status||'').toLowerCase()==='lulus');const active=arr.filter(x=>String(x.status||'').toLowerCase()!=='lulus');state.activeAwardees=active;const ac=Array.isArray(academic)?academic:(academic?.items||[]);const avg=ac.filter(x=>num(x.ipk)>0).reduce((s,x)=>s+num(x.ipk),0)/(ac.filter(x=>num(x.ipk)>0).length||1);document.getElementById('stat-total').textContent=stats?.total??arr.length;document.getElementById('stat-active').textContent=stats?.aktif??active.length;document.getElementById('stat-alumni').textContent=stats?.alumni??alumni.length;document.getElementById('stat-ipk').textContent=(stats?.avgIPK??stats?.rataIPK??avg).toFixed?Number(stats?.avgIPK??stats?.rataIPK??avg).toFixed(2):'—';renderFeatured(Array.isArray(featured)?featured:(featured?.items||[]));renderDashboardCharts(arr,ac)}
function renderFeatured(items){const h=document.getElementById('featured-grid');if(!items.length){h.innerHTML='<div class="empty col-span-2">Belum ada spotlight awardee.</div>';return}h.innerHTML=items.slice(0,4).map(x=>`<button onclick="openAwardee('${esc(x.id||x.ID_Awardee||x.legacy_id)}')" class="text-left card-flat p-4 hover:border-[#b9cbc1] transition"><div class="flex items-center gap-3"><div class="avatar">${x.foto||x.photo_url?`<img src="${esc(x.foto||x.photo_url)}" onerror="this.remove()">`:esc((x.nama||x.name||'A').charAt(0))}</div><div class="min-w-0"><div class="text-[12px] font-extrabold truncate">${esc(x.nama||x.name||'Awardee')}</div><div class="text-[10px] text-[#71849b] mt-1 truncate">${esc(x.jurusan||x.kampus||'ETOS ID Palu')}</div></div><i data-lucide="arrow-up-right" class="w-4 h-4 ml-auto text-[#97a39c]"></i></div></button>`).join('');lucide.createIcons()}
function renderDashboardCharts(list,academic){const cohorts={};list.forEach(x=>{const c=String(x.angkatan||x.cohort||'—').replace(/\.0$/,'');cohorts[c]=(cohorts[c]||0)+1});chart('cohort-chart',{type:'doughnut',data:{labels:Object.keys(cohorts),datasets:[{data:Object.values(cohorts),backgroundColor:['#244b79','#4775af','#79a1d5','#acbdd5','#dae5f3'],borderWidth:0,hoverOffset:3}]},options:{responsive:true,maintainAspectRatio:false,cutout:'72%',plugins:{legend:{position:'bottom',labels:{boxWidth:9,boxHeight:9,usePointStyle:true,padding:18,font:{size:10},color:'#70849d'}}}}});const sem={};academic.forEach(x=>{const s=String(x.semester||x.sem||'');const v=num(x.ipk);if(v>0&&Number(s)>=1&&Number(s)<=14){sem[s]=sem[s]||[];sem[s].push(v)}});const labs=Object.keys(sem).sort((a,b)=>a-b),vals=labs.map(s=>sem[s].reduce((a,b)=>a+b,0)/sem[s].length);chart('academic-trend-chart',{type:'line',data:{labels:labs.map(x=>'S'+x),datasets:[{data:vals,borderColor:'#3b6b9e',backgroundColor:'rgba(59,107,158,.10)',fill:true,tension:.35,pointRadius:3,pointBackgroundColor:'#3b6b9e',borderWidth:2}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{y:{min:2.5,max:4.1,grid:{color:'#e7edf6'},ticks:{font:{size:10},color:'#70849d'}},x:{grid:{display:false},ticks:{font:{size:10},color:'#70849d'}}}}})}

async function loadDirectory(force=false){const data=await api('getAwardeeList',null,force);state.directory=Array.isArray(data)?data:(data?.items||[]);const cohorts=[...new Set(state.directory.map(x=>String(x.angkatan||'').replace(/\.0$/,'')).filter(Boolean))].sort();const s=document.getElementById('directory-cohort');s.innerHTML='<option value="">Semua angkatan</option>'+cohorts.map(c=>`<option>${esc(c)}</option>`).join('');renderDirectory()}
function renderDirectory(){const q=document.getElementById('directory-search').value.toLowerCase(),st=document.getElementById('directory-status').value.toLowerCase(),co=document.getElementById('directory-cohort').value;const rows=state.directory.filter(x=>{const text=[x.nama,x.name,x.kampus,x.jurusan,x.angkatan].join(' ').toLowerCase();return(!q||text.includes(q))&&(!st||String(x.status||'').toLowerCase()===st)&&(!co||String(x.angkatan||'').replace(/\.0$/,'')===co)});document.getElementById('directory-body').innerHTML=rows.length?rows.map(x=>`<tr><td><div class="flex items-center gap-3"><div class="avatar">${esc((x.nama||x.name||'A').charAt(0))}</div><div><div class="font-bold text-[#223028]">${esc(x.nama||x.name)}</div><div class="text-[10px] text-[#71839a] mt-1">${esc(x.legacy_id||'Belum ada ID ETOS')}</div></div></div></td><td><div class="font-semibold">${esc(x.kampus||'—')}</div><div class="text-[10px] text-[#71849b] mt-1">${esc(x.jurusan||'Belum diisi')}</div></td><td>${esc(String(x.angkatan||'—').replace(/\.0$/,''))}</td><td><span class="pill ${String(x.status).toLowerCase()==='aktif'?'pill-green':'pill-gray'}">${esc(x.status||'—')}</span></td><td class="text-right"><button class="btn btn-ghost" onclick="openAwardee('${esc(x.id||x.legacy_id)}')">360°<i data-lucide="arrow-right" class="w-3.5 h-3.5"></i></button></td></tr>`).join(''):'<tr><td colspan="5" class="empty">Data tidak ditemukan.</td></tr>';lucide.createIcons()}

async function loadAlumni(force=false){const data=await api('getAlumniList',null,force);state.alumni=Array.isArray(data)?data:(data?.items||[]);document.getElementById('alumni-grid').innerHTML=state.alumni.length?state.alumni.map(x=>`<div class="card p-5"><div class="flex items-start gap-3"><div class="avatar">${esc((x.nama||x.name||'A').charAt(0))}</div><div class="min-w-0"><div class="font-extrabold text-[13px]">${esc(x.nama||x.name)}</div><div class="text-[10px] text-[#71849b] mt-1">${esc(x.jurusan||x.kampus||'')}</div></div><span class="pill pill-gray ml-auto">Alumni</span></div><div class="mt-5 pt-4 border-t border-[#eaf0f8] flex justify-between text-[11px]"><span class="text-[#71849b]">Angkatan</span><b>${esc(String(x.angkatan||'—').replace(/\.0$/,''))}</b></div></div>`).join(''):'<div class="empty col-span-3">Belum ada data alumni.</div>'}

async function loadAcademic(force=false){const data=await api('getAkademikList',null,force);state.academic=Array.isArray(data)?data:(data?.items||[]);if(!state.directory.length)await loadDirectory();const cohorts=[...new Set(state.directory.map(x=>String(x.angkatan||'').replace(/\.0$/,'')).filter(Boolean))].sort();document.getElementById('academic-cohort').innerHTML='<option value="">Semua angkatan</option>'+cohorts.map(c=>`<option>${esc(c)}</option>`).join('');renderAcademic()}
function renderAcademic(){const c=document.getElementById('academic-cohort').value;const cohortByName=new Map(state.directory.map(x=>[String(x.nama||x.name),String(x.angkatan||'').replace(/\.0$/,'')]));const rows=state.academic.filter(x=>!c||cohortByName.get(String(x.nama||x.name))===c);document.getElementById('academic-body').innerHTML=rows.length?rows.slice().reverse().map(x=>{const v=num(x.ipk),sig=v>=3.75?'Kuat':v>=3.25?'Stabil':v>0?'Perlu perhatian':'Belum diisi';return`<tr><td class="font-semibold">${esc(x.nama||x.name||'Unknown')}</td><td>${esc(x.semester||x.sem||'—')}</td><td class="font-extrabold">${v?v.toFixed(2):'—'}</td><td><span class="pill ${v>=3.75?'pill-green':v>0?'pill-gray':'pill-gold'}">${sig}</span></td></tr>`}).join(''):'<tr><td colspan="4" class="empty">Belum ada data akademik.</td></tr>';const sem={};rows.forEach(x=>{const s=Number(x.semester||x.sem),v=num(x.ipk);if(s>=1&&s<=14&&v){sem[s]=sem[s]||[];sem[s].push(v)}});const labs=Object.keys(sem).sort((a,b)=>a-b);chart('academic-page-chart',{type:'line',data:{labels:labs.map(s=>'Semester '+s),datasets:[{data:labs.map(s=>sem[s].reduce((a,b)=>a+b,0)/sem[s].length),borderColor:'#3b6b9e',backgroundColor:'rgba(59,107,158,.09)',fill:true,tension:.35,borderWidth:2,pointRadius:3}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{y:{min:2.5,max:4.1,grid:{color:'#e7edf6'}},x:{grid:{display:false}}}}})}

async function loadAchievements(force=false){const data=await api('getPrestasiList',null,force);state.achievements=Array.isArray(data)?data:(data?.items||[]);renderAchievements()}
function renderAchievements(){const q=document.getElementById('achievement-search').value.toLowerCase();const rows=state.achievements.filter(x=>[x.nama,x.name,x.prestasi,x.achievement_name,x.tingkat].join(' ').toLowerCase().includes(q));document.getElementById('achievement-body').innerHTML=rows.length?rows.map(x=>`<tr><td class="font-semibold">${esc(x.nama||x.name||'—')}</td><td>${esc(x.prestasi||x.achievement_name||'—')}</td><td>${esc(x.thn||x.tahun||x.year||'—')}</td><td><span class="pill pill-gray">${esc(x.tingkat||x.level||'—')}</span></td></tr>`).join(''):'<tr><td colspan="4" class="empty">Belum ada data prestasi.</td></tr>'}

async function loadAttendance(force=false){
  const selected=document.getElementById('attendance-period')?.value||null;
  const [data,list]=await Promise.all([
    api('getAbsensiList',selected?{periodeId:selected}:null,force),
    state.directory?.length&&!force?Promise.resolve(state.directory):api('getAwardeeList',null,force).catch(()=>state.directory||[])
  ]);
  state.attendanceOptions=data;
  const directory=Array.isArray(list)?list:(list?.items||[]);
  if(directory.length)state.directory=directory;
  const periods=data?.periods||[],sel=data?.selectedPeriod,p=document.getElementById('attendance-period');
  if(p)p.innerHTML=periods.length?periods.map(x=>`<option value="${esc(x.id)}" ${sel&&x.id===sel.id?'selected':''}>${esc(x.nama||x.name||x.id)}</option>`).join(''):'<option>Belum ada periode</option>';
  const raw=data?.items||[],byId=new Map(raw.map(x=>[String(x.id||''),x])),byName=new Map(raw.map(x=>[String(x.nama||'').trim().toLowerCase(),x]));
  const active=directory.filter(x=>String(x.status||'').toLowerCase()==='aktif');
  const items=active.map(a=>{
    const key=String(a.id||a.legacy_id||''),name=String(a.nama||a.name||'');
    const hit=byId.get(key)||byName.get(name.trim().toLowerCase());
    return hit||{id:key,nama:name,angkatan:a.angkatan,h:0,i:0,s:0,a:0,total:0,eligible:0,pct:null,recorded:false};
  });
  const sm=data?.summary||{},total=sm.total!=null?num(sm.total):raw.reduce((s,x)=>s+num(x.total),0),hadir=sm.hadir!=null?num(sm.hadir):raw.reduce((s,x)=>s+num(x.h),0),izin=sm.izin!=null?num(sm.izin):raw.reduce((s,x)=>s+num(x.i),0),sakit=sm.sakit!=null?num(sm.sakit):raw.reduce((s,x)=>s+num(x.s),0),alpa=sm.alpa!=null?num(sm.alpa):raw.reduce((s,x)=>s+num(x.a),0);
  document.getElementById('attendance-summary').innerHTML=[['Total Catatan',total],['Hadir',hadir],['Izin',izin],['Sakit',sakit],['Alpa',alpa]].map(([l,v])=>`<div class="card-flat p-4"><div class="text-[9px] uppercase tracking-[.12em] font-bold text-[#70839a]">${l}</div><div class="metric-number text-[25px] font-extrabold mt-2">${v}</div></div>`).join('');
  document.getElementById('attendance-awardee-summary-table')?.classList.remove('hidden');
  document.getElementById('attendance-body').innerHTML=items.length?items.map(x=>{
    const eligible=num(x.eligible),pct=eligible>0?num(x.pct):null;
    const presence=eligible>0?`<span class="pill ${pct>=80?'pill-green':'pill-gold'}">${pct}%</span>`:'<span class="pill pill-gray">Belum ada kegiatan</span>';
    return `<tr><td class="font-semibold">${esc(x.nama)}</td><td>${esc(x.angkatan||'—')}</td><td>${eligible}</td><td>${num(x.h)}</td><td>${num(x.i)}</td><td>${num(x.s)}</td><td>${num(x.a)}</td><td>${presence}</td></tr>`;
  }).join(''):'<tr><td colspan="8" class="empty">Belum ada Awardee aktif.</td></tr>';
}
async function openAttendanceEntry(){const opts=await api('getAbsensiEntryOptions',{},true);state.attendanceOptions=opts;document.getElementById('attendance-form-period').innerHTML=(opts.periods||[]).map(x=>`<option value="${esc(x.id)}">${esc(x.nama||x.name||x.id)}</option>`).join('');document.getElementById('attendance-form-target').innerHTML='<option>Umum</option>'+(opts.cohorts||[]).map(x=>`<option>${esc(x)}</option>`).join('');document.getElementById('attendance-form-date').value=new Date().toISOString().slice(0,10);document.getElementById('attendance-entry-list').innerHTML=(opts.awardees||[]).map(x=>`<div class="px-4 py-3 flex items-center gap-3"><div class="flex-1"><div class="text-[12px] font-bold">${esc(x.nama)}</div><div class="text-[10px] text-[#71849b] mt-1">${esc(x.angkatan||'')}</div></div><select class="input select !w-[120px] attendance-status" data-id="${esc(x.id)}"><option value="">—</option><option>Hadir</option><option>Izin</option><option>Sakit</option><option>Alpa</option></select></div>`).join('');openModal('attendance-modal')}
async function saveAttendance(e){e.preventDefault();const statuses={};document.querySelectorAll('.attendance-status').forEach(s=>{if(s.value)statuses[s.dataset.id]=s.value});const payload={periodeId:document.getElementById('attendance-form-period').value,namaKegiatan:document.getElementById('attendance-form-agenda').value,tanggal:document.getElementById('attendance-form-date').value,targetAngkatan:document.getElementById('attendance-form-target').value,statuses};try{showLoader(true);const r=await etosAPI.call('saveAbsensiEntry',payload);if(r.success===false)throw new Error(r.error);closeModal('attendance-modal');state.cache={};toast('Absensi berhasil disimpan.');loadAttendance(true)}catch(err){toast(err.message,'error')}finally{showLoader(false)}}

// Full coaching narratives stay in memory and are displayed on demand only.
let coachingDetailRows=[];
function coachingPreview(value,max=110){
 const clean=String(value??'').replace(/\s+/g,' ').trim();
 if(!clean)return 'Belum dicatat';
 return clean.length>max?clean.slice(0,max).replace(/\s+\S*$/,'')+'…':clean;
}
function openCoachingDetail(index){
 const row=coachingDetailRows[Number(index)],modal=document.getElementById('coaching-detail-modal');
 if(!row||!modal)return;
 const put=(id,value)=>{const el=document.getElementById(id);if(el)el.textContent=String(value??'—').trim()||'—'};
 put('coaching-detail-name',row.nama||'Awardee');
 put('coaching-detail-facilitator',row.fasilitator||'Belum ditetapkan');
 put('coaching-detail-date',row.tgl||'—');
 put('coaching-detail-topic',row.topik||'Belum dicatat');
 put('coaching-detail-solution',row.solusi||'Belum dicatat');
 const follow=String(row.rtl||row.follow_up_plan||'').trim();
 document.getElementById('coaching-detail-followup-section').hidden=!follow;
 put('coaching-detail-followup',follow);
 openModal('coaching-detail-modal');
 modal.querySelector('.coaching-detail-close')?.focus();
}
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&document.getElementById('coaching-detail-modal')?.classList.contains('open')){closeModal('coaching-detail-modal');event.stopPropagation()}});
async function loadCoaching(force=false){
 const [co,dir]=await Promise.all([api('getCoachingList',null,force),state.directory.length?state.directory:api('getAwardeeList')]);
 state.directory=Array.isArray(dir)?dir:(dir?.items||state.directory);
 state.activeAwardees=state.directory.filter(x=>String(x.status||'').toLowerCase()!=='lulus');
 const rows=Array.isArray(co)?co:(co?.items||[]);
 coachingDetailRows=rows;
 const host=document.getElementById('coaching-body');if(!host)return;
 host.innerHTML=rows.length?rows.map((x,i)=>`<tr class="coaching-compact-row">
  <td data-label="Awardee"><strong class="coaching-person">${esc(x.nama||'—')}</strong></td>
  <td data-label="Fasilitator"><span class="coaching-facilitator">${esc(x.fasilitator||'Belum ditetapkan')}</span></td>
  <td data-label="Tanggal"><span class="coaching-date">${esc(x.tgl||'—')}</span></td>
  <td data-label="Ringkasan"><span class="coaching-summary">${esc(coachingPreview(x.topik))}</span></td>
  <td data-label="Aksi"><button type="button" class="coaching-open-detail" onclick="openCoachingDetail(${i})" aria-label="Lihat detail coaching ${esc(x.nama||'Awardee')}">Lihat detail <span aria-hidden="true">↗</span></button></td>
 </tr>`).join(''):'<tr><td colspan="5" class="empty">Belum ada catatan coaching substantif.</td></tr>';
 window.lucide?.createIcons?.();
}

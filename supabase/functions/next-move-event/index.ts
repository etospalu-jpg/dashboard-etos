import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import * as crypto from "node:crypto";
const ROOT=Deno.env.get('SUPABASE_URL')||'', KEY=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
async function verifyPin(req){
 const packed=req.headers.get('x-etos-session-cookie')||'';
 let cookie='';try{cookie=Buffer.from(packed,'base64url').toString('utf8')}catch{return false}
 if(!/(?:^|;\s*)etos_session=/.test(cookie))return false;
 try{const r=await fetch('https://etosidpalu.vercel.app/api/pin-login',{headers:{Cookie:cookie,'Cache-Control':'no-store'},redirect:'manual'});const b=await r.json();const s=b?.data?.session;return !!(r.ok&&b?.success!==false&&s&&String(s.role||'').toLowerCase()==='superadmin'&&s.scope==='etos-operational'&&Number(s.expires_at||0)>Math.floor(Date.now()/1000))}catch{return false}
}
import {Buffer} from "node:buffer";
const BANK=[["Kalau semester ini dijadikan film, apa judulnya dan adegan apa yang tidak boleh dihilangkan?","Jika dirimu sebelum menjadi Etoser bertemu dengan dirimu hari ini, hal apa yang paling membuatnya terkejut?","Apa kejadian yang awalnya kamu anggap sebagai kesialan, tetapi ternyata membawa kebaikan?","Kalau boleh memberikan penghargaan kepada dirimu sendiri atas sesuatu yang tidak diketahui orang lain, penghargaan apa itu?","Apa pengalaman yang membuatmu berpikir bahwa kehidupan mahasiswa tidak seperti yang kubayangkan?","Jika seluruh kenangan semester ini akan terhapus kecuali satu, kenangan mana yang ingin kamu pertahankan?","Apa kejadian paling lucu selama menjadi Etoser yang ternyata menyimpan sebuah pelajaran?","Kalau perjalananmu semester ini memiliki satu plot twist, apa yang terjadi?"],["Apa kemampuan yang sebenarnya kamu miliki, tetapi belum cukup berani kamu tunjukkan?","Jika seluruh prestasi dan pencapaianmu dihilangkan, kualitas apa dalam dirimu yang tetap kamu hargai?","Apa hal yang dahulu sangat penting bagimu, tetapi sekarang tidak lagi menjadi prioritas? Mengapa?","Pernahkah kamu merasa sangat sibuk, tetapi sebenarnya tidak sedang menuju ke mana-mana? Apa yang kamu pelajari?","Apa nasihat yang mudah kamu berikan kepada orang lain, tetapi sulit kamu terapkan pada dirimu sendiri?","Dalam situasi seperti apa kamu merasa menjadi versi terbaik dari dirimu?","Apa satu hal tentang dirimu yang baru kamu pahami semester ini?","Jika rasa takut gagal tidak lagi menghalangimu, kemampuan atau kesempatan apa yang ingin kamu eksplorasi?"],["Apa kebaikan kecil dari seorang Etoser yang mungkin sudah dilupakannya, tetapi masih kamu ingat sampai sekarang?","Jika setiap Etoser memiliki satu kekuatan unik, kekuatan kolektif seperti apa yang bisa kita bangun bersama?","Apa hal berharga yang kamu pelajari dari seseorang yang kepribadiannya sangat berbeda denganmu?","Jika diberikan kesempatan membuat satu proyek bersama seluruh Etoser, persoalan apa yang ingin kalian selesaikan?","Pengalaman pembinaan apa yang menurutmu perlu dialami juga oleh Etoser generasi berikutnya?","Apa bentuk dukungan sederhana yang paling berarti ketika kamu sedang menghadapi kesulitan?","Bayangkan sepuluh tahun lagi kita berkumpul kembali. Cerita keberhasilan bersama seperti apa yang ingin kamu dengar?","Apa satu tradisi baik yang ingin kamu bangun dan wariskan di Etos ID Palu?"],["Kamu memiliki pilihan menjadi sangat berhasil dalam bidang yang tidak kamu sukai atau memulai dari nol dalam bidang yang kamu cintai. Apa pilihanmu?","Jika tidak ada sertifikat, penghargaan, atau pengakuan, hal baik apa yang tetap ingin kamu kerjakan?","Jika beasiswa ini berakhir besok, bekal apa yang membuatmu percaya diri melanjutkan perjalanan?","Kamu diberi kesempatan melihat masa depanmu atau memperbaiki satu keputusan masa lalu. Mana yang kamu pilih?","Jika harus memilih antara menjadi orang yang dikagumi atau orang yang dibutuhkan, mana yang kamu pilih? Mengapa?","Apa impian yang benar-benar berasal dari dirimu, bukan dari ekspektasi orang lain?","Jika enam bulan mendatang hanya boleh digunakan untuk memperjuangkan satu perubahan besar dalam dirimu, apa yang kamu pilih?","Apa perbedaan antara menjadi manusia yang berhasil dan menjadi manusia yang berarti?"]];
const TWISTS=['DEEPER LEVEL — Mengapa pengalaman atau pilihan itu berarti bagimu?','DOUBLE QUEST — Undi satu teman untuk memberikan perspektif lain.','CHAIN REACTION — Teman yang memiliki pengalaman serupa boleh melanjutkan cerita.','GOLDEN QUESTION — Buka tanggapan untuk seluruh lingkaran selama satu menit.','PLOT TWIST — Jika situasinya berubah, apakah jawabanmu tetap sama?'];
const hash=t=>crypto.createHash('sha256').update(t).digest('hex');
const choose=a=>a[crypto.randomInt(a.length)];
const fail=(m,s=400)=>{throw Object.assign(Error(m),{status:s})};
function reply(res,s,d){return new Response(JSON.stringify(d),{status:s,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}})}
async function db(path,method='GET',body){if(!ROOT||!KEY)fail('Database kegiatan belum tersedia.',503);const r=await fetch(ROOT+'/rest/v1/'+path,{method,headers:{apikey:KEY,Authorization:'Bearer '+KEY,'Content-Type':'application/json',Prefer:'return=representation'},body:body===undefined?undefined:JSON.stringify(body)});if(!r.ok)fail('Database kegiatan tidak dapat diakses.',502);return r.json()}
const roster=()=>db('awardees?status=eq.Aktif&select=id,name,angkatan&order=name.asc');
const event=async()=>{const a=await db('next_move_event?id=eq.dec2026&select=rev,state');if(!a.length)fail('Kegiatan belum tersedia.',503);return a[0]};
const entries=()=>db('next_move_entries?select=awardee_id,joined_at,roadmap,note,sealed_at,updated_at');
async function change(e,s){const a=await db('next_move_event?id=eq.dec2026&rev=eq.'+e.rev,'PATCH',{rev:e.rev+1,state:s});if(!a.length)fail('Data berubah. Silakan ulangi.',409)}
function validId(v){if(!/^[0-9a-f-]{36}$/i.test(String(v)))fail('Identitas tidak valid.');return v}
async function entry(token){if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))fail('Pilih namamu terlebih dahulu.',401);const a=await db('next_move_entries?token_hash=eq.'+hash(token)+'&select=awardee_id,joined_at,roadmap,letter,sealed_at');if(!a.length)fail('Sesi nama sudah tidak berlaku. Pilih nama kembali.',401);return a[0]}
function publicState(s){return {phase:s.phase,round:s.round,played:s.played,current:s.current,question:s.question,twist:s.twist,partner:s.partner,presented:s.presented,speaker:s.speaker,deadline:s.deadline,present:s.present}}
const phases=['draft','lobby','game','prepare','summit','legacy','completed'];
Deno.serve(async(req)=>{const res=null;try{
 if(req.method==='GET'&&new URL(req.url).searchParams.get('next_move_health')==='1'){await event();return reply(res,200,{success:true,data:{ready:true,active:(await roster()).length,entryMode:'name-selection'}})}
 if(req.method!=='POST')fail('Method not allowed',405);
 const payload=await req.json().catch(()=>({}));const p=payload?.params||{},a=String(p.action||'');if(JSON.stringify(p).length>16000)fail('Permintaan terlalu panjang.',413);
 const adminActions=['admin','releaseName','attendance','phase','draw','reveal','twist','skip','done','speaker','speakerDone','note'];
 if(adminActions.includes(a)&&!(await verifyPin(req)))fail('Masuk dengan PIN Superadmin pada dashboard terlebih dahulu.',401);
 const e=await event(),s=e.state;
 if(a==='admin'){return reply(res,200,{success:true,data:{state:s,roster:await roster(),entries:await entries()}})}
 if(a==='names'){
   const [people,registered]=await Promise.all([roster(),entries()]);
   const names=people.filter(x=>['draft','lobby'].includes(s.phase)||s.present.includes(x.id)).map(x=>({id:x.id,name:x.name,angkatan:x.angkatan,joined:!!registered.find(y=>y.awardee_id===x.id)?.joined_at}));
   return reply(res,200,{success:true,data:{names,phase:s.phase}});
 }
 if(a==='claim'){
   const id=validId(p.id);
   if(s.phase==='completed')fail('Kegiatan telah selesai. Gunakan perangkat yang dipakai sebelumnya.',403);
   if(!(await roster()).some(x=>x.id===id)||(!['draft','lobby'].includes(s.phase)&&!s.present.includes(id)))fail('Nama tidak tersedia untuk kegiatan.',404);
   const old=await db('next_move_entries?awardee_id=eq.'+id+'&select=awardee_id,joined_at,roadmap,sealed_at');
   if(old[0]?.joined_at||old[0]?.sealed_at||Object.values(old[0]?.roadmap||{}).some(v=>String(v||'').trim()))fail('Nama ini sudah dipilih. Jika keliru, minta peserta tersebut mengganti nama atau hubungi fasilitator.',409);
   const token=crypto.randomBytes(32).toString('hex'),patch={token_hash:hash(token),joined_at:new Date().toISOString()};
   if(old.length){const rows=await db('next_move_entries?awardee_id=eq.'+id+'&joined_at=is.null&sealed_at=is.null','PATCH',patch);if(!rows.length)fail('Nama baru saja dipilih peserta lain.',409)}
   else await db('next_move_entries','POST',{awardee_id:id,...patch});
   return reply(res,200,{success:true,data:{token}});
 }
 if(a==='release'||a==='releaseName'){
   const me=a==='release'?await entry(p.token):null,id=me?.awardee_id||validId(p.id);
   const rows=await db('next_move_entries?awardee_id=eq.'+id+'&select=awardee_id,roadmap,sealed_at');
   const x=rows[0];if(!x)return reply(res,200,{success:true,data:{released:true}});
   if(x.sealed_at||Object.values(x.roadmap||{}).some(v=>String(v||'').trim()))fail('Nama sudah memiliki hasil refleksi. Data tidak dilepas otomatis untuk melindungi isinya.',409);
   const q='next_move_entries?awardee_id=eq.'+id+(me?'&token_hash=eq.'+hash(p.token):'')+'&sealed_at=is.null&roadmap=eq.'+encodeURIComponent(JSON.stringify(x.roadmap||{}));
   const changed=await db(q,'PATCH',{token_hash:hash(crypto.randomBytes(32).toString('hex')),joined_at:null});
   if(!changed.length)fail('Sesi sudah berubah.',409);
   return reply(res,200,{success:true,data:{released:true}});
 }
 if(a==='attendance'){
   if(!['draft','lobby'].includes(s.phase))fail('Kehadiran hanya diatur sebelum permainan.');
   const ids=await roster();s.present=[...new Set(Array.isArray(p.ids)?p.ids:[])].filter(id=>ids.some(x=>x.id===id));
 }else if(a==='phase'){
   const next=String(p.phase);if(!phases.includes(next)||phases.indexOf(next)!==phases.indexOf(s.phase)+1)fail('Urutan tahap tidak valid.');
   if(next==='game'&&!s.present.length){const active=await roster(),joined=await entries();s.present=active.filter(x=>joined.some(y=>y.awardee_id===x.id&&y.joined_at)).map(x=>x.id);if(!s.present.length)fail('Tentukan peserta yang hadir atau tunggu Etoser bergabung.');}
   if(next==='prepare'&&(s.current||s.played.length!==s.present.length))fail('Selesaikan seluruh giliran sharing dahulu.');
   if(next==='legacy'&&(s.speaker||s.presented.length!==s.present.length))fail('Selesaikan seluruh giliran presentasi dahulu.');
   s.phase=next;s.deadline=null;
 }else if(a==='draw'){
   if(s.phase!=='game'||s.current)fail('Selesaikan giliran aktif terlebih dahulu.');
   const pool=s.present.filter(id=>!s.played.includes(id));if(!pool.length)fail('Semua peserta sudah mendapatkan giliran.');
   s.round=Math.min(3,Math.floor(s.played.length*4/s.present.length));s.current=choose(pool);s.question=null;s.twist=null;s.partner=null;s.deadline=null;
 }else if(a==='reveal'||a==='card'||a==='skip'){
   if(s.phase!=='game'||!s.current)fail('Belum ada giliran aktif.');
   if(a==='card'){const me=await entry(p.token);if(me.awardee_id!==s.current)fail('Bukan giliranmu.',403);if(!Number.isInteger(p.card)||p.card<1||p.card>6)fail('Kartu tidak valid.')}
   if(a!=='skip'&&s.question)fail('Kartu sudah dibuka.',409);
   const pool=BANK[s.round].map((q,i)=>({q,key:s.round+':'+i})).filter(x=>!s.used.includes(x.key));
   if(!pool.length)fail('Pertanyaan babak ini habis. Fasilitator dapat melanjutkan sharing lisan.');
   const q=choose(pool);s.used.push(q.key);s.question=q.q;s.twist=null;s.partner=null;s.deadline=Date.now()+(s.round===0?120:180)*1000;
 }else if(a==='twist'){
   if(s.phase!=='game'||!s.question||s.twist)fail('Kejutan tidak tersedia.');
   s.twist=choose(TWISTS);if(s.twist.startsWith('DOUBLE')){const pool=s.present.filter(x=>x!==s.current);s.partner=pool.length?choose(pool):null}
 }else if(a==='done'){
   if(s.phase!=='game'||!s.current)fail('Tidak ada giliran.');
   s.history.push({id:s.current,round:s.round,question:s.question,twist:s.twist});s.played.push(s.current);s.current=null;s.question=null;s.twist=null;s.partner=null;s.deadline=null;
 }else if(a==='speaker'){
   if(s.phase!=='summit'||s.speaker)fail('Selesaikan pembicara aktif.');
   const pool=s.present.filter(x=>!s.presented.includes(x));if(!pool.length)fail('Semua sudah presentasi.');s.speaker=choose(pool);s.deadline=Date.now()+180000;
 }else if(a==='speakerDone'){
   if(s.phase!=='summit'||!s.speaker)fail('Tidak ada presentasi aktif.');s.presented.push(s.speaker);s.speaker=null;s.deadline=null;
 }else if(a==='note'){
   const id=validId(p.id);if(!s.present.includes(id))fail('Peserta tidak terdaftar.');const changed=await db('next_move_entries?awardee_id=eq.'+id,'PATCH',{note:String(p.note||'').slice(0,3000)});if(!changed.length)fail('Peserta belum bergabung melalui pilihan nama.');return reply(res,200,{success:true,data:{saved:true}});
 }else if(['join','poll','save','seal'].includes(a)){
   const me=await entry(p.token),id=me.awardee_id;
   if(!['draft','lobby'].includes(s.phase)&&!s.present.includes(id))fail('Hubungi fasilitator untuk konfirmasi kehadiran.',403);
   if(a==='join'&&!me.joined_at){fail('Pilih namamu kembali.',401)}
   if(a==='save'){
     if(!['prepare','summit'].includes(s.phase))fail('Sesi pengisian belum dibuka atau sudah selesai.');
     const keys=['growth','discovery','direction','move','impact'];const road=Object.fromEntries(keys.map(k=>[k,String(p.roadmap?.[k]||'').slice(0,1800)]));const saved=await db('next_move_entries?awardee_id=eq.'+id+'&token_hash=eq.'+hash(p.token),'PATCH',{roadmap:road,updated_at:new Date().toISOString()});if(!saved.length)fail('Sesi nama berubah.',409);me.roadmap=road;
   }
   if(a==='seal'){
     if(s.phase!=='legacy'||me.sealed_at)fail('Surat belum dapat disegel atau sudah disegel.');
     const letter=String(p.letter||'').trim();if(!letter||letter.length>5000)fail('Surat tidak valid.');
     const saved=await db('next_move_entries?awardee_id=eq.'+id+'&token_hash=eq.'+hash(p.token)+'&sealed_at=is.null','PATCH',{letter,sealed_at:new Date().toISOString()});if(!saved.length)fail('Surat sudah disegel.',409);me.sealed_at=saved[0].sealed_at;me.letter=letter;
   }
   const names=(await roster()).filter(x=>['draft','lobby'].includes(s.phase)||s.present.includes(x.id));return reply(res,200,{success:true,data:{state:publicState(s),names,me:{id,roadmap:me.roadmap,sealed:!!me.sealed_at,letter:Date.now()>=Date.parse('2027-06-01T00:00:00+08:00')?me.letter:null}}});
 }else fail('Aksi tidak dikenal.',404);
 await change(e,s);return reply(res,200,{success:true,data:publicState(s)});
}catch(e){return reply(res,e.status||500,{success:false,error:e.status?e.message:'Layanan kegiatan mengalami kendala.'})}});

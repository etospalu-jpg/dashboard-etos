'use strict';
const session=require('../server-session');
const crypto=require('node:crypto');
const QUESTIONS=[
  "Jika dirimu sebelum menjadi Etoser bertemu dengan dirimu hari ini, apa yang paling membuatnya terkejut?",
  "Apa pencapaian kecil yang mungkin tidak diketahui siapa pun di lingkaran ini, tetapi sangat kamu banggakan?",
  "Apa hal yang dahulu kamu anggap tidak mampu kamu lakukan, tetapi ternyata berhasil kamu lewati?",
  "Apa cara berpikir lama yang mulai kamu tinggalkan selama menjalani pembinaan?",
  "Apa perubahan baik dalam dirimu yang justru paling sulit kamu pertahankan?",
  "Dalam perjalanan pembinaan ini, kapan kamu merasa sedang menjadi versi terbaik dari dirimu?",
  "Apa pertarungan terbesar dalam dirimu yang mungkin tidak diketahui teman-temanmu?",
  "Apa hal yang sering kamu tunda, padahal kamu tahu itu penting bagi masa depanmu?",
  "Jika rasa takut bukan lagi hambatan, apa yang sebenarnya ingin kamu lakukan?",
  "Apa potensi dalam dirimu yang selama ini belum kamu beri kesempatan untuk berkembang?",
  "Apa kegagalan yang ternyata memberikan pelajaran berharga dalam perjalananmu?",
  "Apa satu hal tentang dirimu yang baru benar-benar kamu pahami belakangan ini?",
  "Siapa di lingkaran ini yang pernah memberikan pengaruh baik kepadamu tanpa ia sadari? Ceritakan.",
  "Kapan kamu merasa bahwa Etos bukan sekadar tempat menerima beasiswa?",
  "Apa momen sederhana bersama Etoser yang ingin kamu ingat lima tahun dari sekarang?",
  "Apa pelajaran hidup yang justru kamu dapatkan dari teman-temanmu, bukan dari materi pembinaan?",
  "Menurutmu, apa kekuatan terbesar dari orang-orang yang sedang duduk melingkar hari ini?",
  "Jika suatu hari kalian menjalani kehidupan masing-masing, apa yang kamu harap tidak pernah berubah dari hubungan kalian?",
  "Jika tidak ada lagi jadwal pembinaan, absensi, dan pengingat, kebiasaan baik apa yang akan tetap kamu jalankan?",
  "Apa yang ingin kamu buktikan kepada dirimu sendiri dalam enam bulan ke depan?",
  "Jika kamu diberi kesempatan meninggalkan satu warisan kebaikan di Etos, apa yang ingin kamu tinggalkan?",
  "Jika enam bulan ke depan hidupmu masih sama seperti hari ini, apa yang paling kamu sesalkan?",
  "Apa kontribusi yang ingin kamu berikan, tetapi selama ini belum benar-benar kamu mulai?",
  "Jika perjalananmu sebagai Etoser adalah sebuah buku, apa judul bab berikutnya yang ingin kamu tulis?"
];
function send(res,status,body){res.status(status).setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify(body))}
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
module.exports=async function(req,res){
 if(!session.originAllowed(req))return send(res,403,{success:false,error:'Asal permintaan tidak diizinkan.'});
 const p=req.body?.params||{},action=String(p.action||'status'),admin=!!session.verify(req);
 if(!['status','draw','skip','done','open','close','reset'].includes(action))return send(res,400,{success:false,error:'Aksi tidak valid.'});
 if(['open','close','reset'].includes(action)&&!admin)return send(res,401,{success:false,error:'PIN Superadmin diperlukan.'});
 const person=uuid.test(String(p.person||''))?p.person:null,round=uuid.test(String(p.round||''))?p.round:null;
 const token=uuid.test(String(p.device||''))?crypto.createHash('sha256').update(p.device).digest('hex'):null;
 if(['draw','skip','done'].includes(action)&&(!person||!round||!token))return send(res,400,{success:false,error:'Pilih nama terlebih dahulu.'});
 const key=session.secret(),kind=session.kind(key);
 if(!['legacy','secret'].includes(kind))return send(res,503,{success:false,error:'Layanan Closing Circle belum tersedia.'});
 const headers={'Content-Type':'application/json',apikey:key};
 if(kind==='legacy')headers.Authorization='Bearer '+key;
 try{
 const r=await session.directFetch(session.PROJECT_URL+'/rest/v1/rpc/closing_circle_action',{method:'POST',headers,body:JSON.stringify({p_action:action,p_person:person,p_token:token,p_card:Number.isInteger(p.card)?p.card:null,p_admin:admin,p_round:round})});
 const data=await r.json();
 if(!r.ok){const msg=String(data.message||'');const safe=/^(Akses fasilitator|Sesi tidak aktif|Pilih nama peserta|Nama ini|Kamu sudah|Kartu sudah|Kesempatan ganti|Buka kartu|Aksi tidak valid)/.test(msg);if(!safe)console.warn('[closing-circle]',r.status,data.code||'');return send(res,safe?409:503,{success:false,error:safe?msg:'Koneksi Closing Circle belum tersedia. Coba lagi.'})}
 if(data.own){const index=data.own.question;delete data.own.question;data.own.question=QUESTIONS[index-1]||null;}
 return send(res,200,{success:true,data});
 }catch(e){console.warn('[closing-circle]',e.message);return send(res,503,{success:false,error:'Koneksi Closing Circle gagal. Coba lagi.'})}
};

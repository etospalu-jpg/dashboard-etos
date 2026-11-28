(function(root){
'use strict';
const sections=[
 {key:'identity',title:'Identitas diri',hint:'Lengkapi data yang belum tersedia di profil.',fields:[['age','Usia'],['education','Jenjang pendidikan'],['university','Universitas'],['mentor','Mentor / fasilitator'],['mbti','MBTI (opsional)'],['prepared','Tanggal disusun (arsip / opsional)'],['lastRevision','Revisi terakhir (arsip / opsional)']]},
 {key:'self',title:'Profil & visi hidup',fields:[['profile','Profil diri'],['vision','Visi hidup']]},
 {key:'goals',title:'Tujuan strategis (3–5 tahun)',repeat:true,fields:[['goal','Tujuan'],['indicator','Indikator keberhasilan'],['deadline','Tenggat waktu'],['status','Status / realisasi']]},
 {key:'gaps',title:'Analisis kebutuhan (GAP)',repeat:true,fields:[['competency','Kompetensi yang dibutuhkan'],['current','Kondisi saat ini'],['need','Kebutuhan pengembangan']]},
 {key:'actions',title:'Rencana pengembangan',repeat:true,fields:[['activity','Aktivitas'],['time','Waktu'],['output','Output'],['resources','Sumber belajar']]},
 {key:'social',title:'Rencana peran sosial',repeat:true,fields:[['activity','Kegiatan sosial'],['description','Deskripsi kegiatan'],['role','Peran'],['time','Waktu pelaksanaan'],['evaluation','Evaluasi']]},
 {key:'monitoring',title:'Monitoring & evaluasi',repeat:true,fields:[['activity','Aktivitas'],['schedule','Jadwal'],['people','Pihak yang terlibat'],['tools','Tools pendukung'],['result','Catatan hasil']]},
 {key:'strategy',title:'Strategi implementasi & tindak lanjut',fields:[['strategy','Strategi'],['followup','Tindak lanjut']]},
 {key:'semester',title:'Implementasi satu semester',repeat:true,fields:[['month','Bulan'],['focus','Fokus pengembangan'],['activity','Aktivitas & praktik'],['resources','Sumber belajar'],['indicator','Indikator keberhasilan'],['evaluation','Evaluasi']]},
 {key:'milestones',title:'Peta perjalanan',repeat:true,fields:[['milestone','Penanda kemajuan'],['activity','Aktivitas kunci'],['achievement','Capaian ideal'],['followup','Rencana tindak lanjut'],['time','Target waktu']]},
 {key:'support',title:'Ekosistem pendukung',repeat:true,fields:[['component','Komponen'],['detail','Keterangan']]},
 {key:'reflection',title:'Refleksi proses',repeat:true,fields:[['activity','Refleksi proses'],['challenge','Tantangan'],['solution','Solusi'],['legacyMentorNote','Catatan mentor dari arsip (opsional)']]}
];
const initial=()=>({monitoring:[{activity:'Mentoring',schedule:'2 bulan sekali'},{activity:'Refleksi mandiri',schedule:'2 pekan sekali'},{activity:'Uji dampak',schedule:'1 bulan sekali'},{activity:'Dokumentasi & publikasi',schedule:'3 bulan sekali'}],support:['Mentor','Komunitas Belajar','Sumber Belajar','Lingkungan Praktik','Dukungan Khusus'].map(component=>({component,detail:''}))});
const filled=(data,s)=>{const rows=s.repeat?(Array.isArray(data[s.key])?data[s.key]:[]):[data[s.key]||{}];return rows.some(r=>s.fields.every(([key])=>['mbti','status','prepared','lastRevision','legacyMentorNote'].includes(key)||String(r[key]??'').trim().length>0))};
const completeness=data=>sections.filter(s=>filled(data,s)).length;
root.ETOS_IDP_SCHEMA={sections,initial,completeness};
if(typeof module!=='undefined')module.exports=root.ETOS_IDP_SCHEMA;
})(typeof window!=='undefined'?window:globalThis);

'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const X=require('../attendance-export.js');
const a={id:'A',nama:'Awardee A',angkatan:'2023'},b={id:'B',nama:'Awardee B',angkatan:'2026'},c={id:'C',nama:'Awardee C',angkatan:'2026'};
const data={selectedPeriod:{nama:'Semester Uji',mulai:'2026-09-01',selesai:'2026-12-31'},roster:[b,a,c],sessions:[
{id:'4',nama:'Asrama · Kajian Islam',tanggal:'2026-10-15',target:'Umum',records:[{...a,status:'Hadir'}]},
{id:'2',nama:'Tahsin Al-Qur’an 2026',tanggal:'2026-10-02',target:'2026',records:[{...b,status:'Tidak hadir'},{...c,status:'Belum dicatat'}]},
{id:'1',nama:'Pembukaan Pembinaan',tanggal:'2026-09-19',target:'Umum',records:[{...a,status:'Hadir'},{...b,status:'Izin'},{...c,status:'Sakit'}]},
{id:'3',nama:'Kajian Keislaman',tanggal:'2026-10-14',target:'Umum',records:[{...a,status:'Alpa'},{...b,status:'Hadir'},{...c,status:'Hadir'}]}
]};
const m=X.model(data);assert.deepEqual(m.members.map(v=>v.id),['A','B','C']);assert.equal(m.excluded,1);
assert.deepEqual(m.rows.map(r=>r.session.id),['1','2','3']);
assert.deepEqual(m.rows.map(r=>r.values),[['Hadir','Izin','Sakit'],['','Alpa','Belum dicatat'],['Alpa','Hadir','Hadir']]);
assert.equal(X.model(data,'all').rows.length,4);assert(!X.isAsrama({nama:'Kajian Keislaman'}));
const bytes=Buffer.from(X.build(data));const raw=bytes.toString('utf8');
assert.equal(bytes.subarray(0,2).toString(),'PK');assert(raw.includes('Matriks Semester'));assert(raw.includes('Rekap Awardee'));assert(raw.includes('Rekap Agenda'));assert(raw.includes('Detail Absensi'));assert(!raw.includes('Asrama · Kajian Islam'));
assert(raw.includes('xSplit="3" ySplit="5"'));assert(raw.includes('mergeCell ref="A7:A8"'));assert(raw.includes('mergeCell ref="E4:F4"'));assert(raw.includes('dataValidation type="list"'));assert(raw.includes('COUNTIF('));assert(raw.includes('fullCalcOnLoad="1"'));
assert(Buffer.from(X.build(data,'all')).toString('utf8').includes('Asrama · Kajian Islam'));
const ui=fs.readFileSync('app-attendance-detail.js','utf8'),api=fs.readFileSync('attendance-entry-handler.js','utf8');new vm.Script(ui);new vm.Script(api);assert(ui.includes('if(!pin())return needPin(()=>window.downloadAttendanceExcel())'));assert(ui.includes('XLSX.download(data,selected)'));assert(api.includes('attendancePages(path,a.c)'));assert(api.includes('ids.slice(i,i+50)'));assert(api.includes('roster,from:'));
if(process.env.ETOS_TEST_XLSX_PATH)fs.writeFileSync(process.env.ETOS_TEST_XLSX_PATH,bytes);
console.log('Attendance semester matrix, non-asrama exclusion, cohort targeting, editable statuses and paging contracts: PASS');

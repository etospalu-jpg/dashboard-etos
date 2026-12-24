/* ETOS attendance workbook: browser-native XLSX, no third-party scripts or upload. */
(function(root){
'use strict';
const enc=new TextEncoder();
const xml=s=>String(s??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const u16=(n)=>[n&255,(n>>>8)&255],u32=n=>[n&255,(n>>>8)&255,(n>>>16)&255,(n>>>24)&255];
const table=Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
function crc(data){let c=0xffffffff;for(const b of data)c=table[(c^b)&255]^(c>>>8);return(c^0xffffffff)>>>0}
function zip(files){let parts=[],directory=[],offset=0,centralLength=0;for(const [name,source] of Object.entries(files)){const n=enc.encode(name),data=enc.encode(source),sum=crc(data);const local=Uint8Array.from([...u32(0x04034b50),...u16(20),...u16(0x800),...u16(0),...u16(0),...u16(0x21),...u32(sum),...u32(data.length),...u32(data.length),...u16(n.length),...u16(0)]);parts.push(local,n,data);const header=Uint8Array.from([...u32(0x02014b50),...u16(20),...u16(20),...u16(0x800),...u16(0),...u16(0),...u16(0x21),...u32(sum),...u32(data.length),...u32(data.length),...u16(n.length),...u16(0),...u16(0),...u16(0),...u16(0),...u32(0),...u32(offset)]);directory.push(header,n);centralLength+=header.length+n.length;offset+=local.length+n.length+data.length}const count=Object.keys(files).length,end=Uint8Array.from([...u32(0x06054b50),...u16(0),...u16(0),...u16(count),...u16(count),...u32(centralLength),...u32(offset),...u16(0)]);const result=new Uint8Array(offset+centralLength+end.length);let pos=0;for(const part of [...parts,...directory,end]){result.set(part,pos);pos+=part.length}return result}

const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pk='http://schemas.openxmlformats.org/package/2006/relationships';
const head='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const clean=v=>String(v??'').trim();
function isAsrama(s){return /^(?:pembinaan\s+)?asrama\b/i.test(clean(s.nama))||/^(?:pembinaan\s+)?asrama\b/i.test(clean(s.category))}
function selectSessions(data,scope='non-asrama'){return (data.sessions||[]).filter(s=>scope==='all'||!isAsrama(s)).slice().sort((a,b)=>month(a).localeCompare(month(b))||clean(a.tanggal).localeCompare(clean(b.tanggal))||clean(a.nama).localeCompare(clean(b.nama),'id')||clean(a.id).localeCompare(clean(b.id)))}
function month(s){return clean(s.reportingMonth||s.tanggal).slice(0,7)}
const months=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
function monthLabel(v){const [y,m]=v.split('-');return months[Number(m)-1]?months[Number(m)-1]+' '+y:'Bulan tidak diketahui'}
function key(r){return clean(r.id)||clean(r.angkatan)+'|'+clean(r.nama)}
function status(s){const t=clean(s).toLowerCase();return ({hadir:'Hadir',izin:'Izin',sakit:'Sakit',alpa:'Alpa','tidak hadir':'Alpa','belum dicatat':'Belum dicatat'})[t]||'Belum dicatat'}
const labels=['Hadir','Izin','Sakit','Alpa','Belum dicatat'];
function tally(values){const c=labels.map(l=>values.filter(v=>v===l).length);return{c,total:c.slice(0,4).reduce((a,b)=>a+b,0)}}
function model(data,scope='non-asrama'){
 const sessions=selectSessions(data,scope),people=new Map();
 for(const r of data.roster||[])people.set(key(r),r);
 for(const s of sessions)for(const r of s.records||[])people.set(key(r),r);
 const members=[...people.values()].sort((a,b)=>clean(a.angkatan).localeCompare(clean(b.angkatan),'id',{numeric:true})||clean(a.nama).localeCompare(clean(b.nama),'id')||key(a).localeCompare(key(b)));
 const rows=sessions.map(s=>{const m=new Map((s.records||[]).map(r=>[key(r),status(r.status)]));return{session:s,values:members.map(a=>m.get(key(a))||'')}});
 return{sessions,members,rows,excluded:(data.sessions||[]).length-sessions.length};
}
function col(n){let s='';for(;n>0;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s}
function serial(v){if(!/^\d{4}-\d{2}-\d{2}$/.test(clean(v)))return '';const d=Date.parse(v+'T00:00:00Z');return Number.isFinite(d)?d/86400000+25569:''}
function cell(v,s=0){return {v,s}}
function formula(f,v,s=0){return{f,v,s}}
function row(cells,h=18){return{cells,h}}
function cellXml(c,r,j){const ref=col(j+1)+r,s=c.s||0,v=c.v;if(c.f)return '<c r="'+ref+'" s="'+s+'"><f>'+xml(c.f)+'</f>'+((v!==''&&Number.isFinite(v))?'<v>'+v+'</v>':'')+'</c>';if(typeof v==='number'&&Number.isFinite(v))return '<c r="'+ref+'" s="'+s+'"><v>'+v+'</v></c>';if(v===''||v==null)return '<c r="'+ref+'" s="'+s+'"/>';return '<c r="'+ref+'" s="'+s+'" t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>'}
const styles={normal:0,title:1,note:2,header:3,month:4,agenda:5,date:6,green:7,gold:8,blue:9,purple:10,teal:11,pct:12,num:13,missing:14,blank:15,bold:16};
function sheet({rows,widths,freezeX=0,freezeY=0,merges=[],filter='',validations=[],conditionalRange=''}){const last=col(Math.max(...rows.map(r=>r.cells.length),1))+rows.length;const pane=freezeX||freezeY?'<pane'+(freezeX?' xSplit="'+freezeX+'"':'')+(freezeY?' ySplit="'+freezeY+'"':'')+' topLeftCell="'+col(freezeX+1)+(freezeY+1)+'" activePane="'+(freezeX&&freezeY?'bottomRight':freezeY?'bottomLeft':'topRight')+'" state="frozen"/>':'';return head+'<worksheet xmlns="'+ns+'"><dimension ref="A1:'+last+'"/><sheetViews><sheetView showGridLines="0" workbookViewId="0">'+pane+'</sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols>'+widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('')+'</cols><sheetData>'+rows.map((r,i)=>'<row r="'+(i+1)+'" ht="'+r.h+'" customHeight="1">'+r.cells.map((c,j)=>cellXml(c,i+1,j)).join('')+'</row>').join('')+'</sheetData>'+(filter?'<autoFilter ref="'+filter+'"/>':'')+(merges.length?'<mergeCells count="'+merges.length+'">'+merges.map(v=>'<mergeCell ref="'+v+'"/>').join('')+'</mergeCells>':'')+(conditionalRange?'<conditionalFormatting sqref="'+conditionalRange+'">'+labels.map((l,i)=>'<cfRule type="cellIs" dxfId="'+i+'" priority="'+(i+1)+'" operator="equal"><formula>&quot;'+xml(l)+'&quot;</formula></cfRule>').join('')+'</conditionalFormatting>':'')+(validations.length?'<dataValidations count="'+validations.length+'">'+validations.map(v=>'<dataValidation type="list" allowBlank="0" showErrorMessage="1" errorTitle="Status tidak valid" error="Pilih status dari daftar." sqref="'+v+'"><formula1>&quot;Hadir,Izin,Sakit,Alpa,Belum dicatat&quot;</formula1></dataValidation>').join('')+'</dataValidations>':'')+'<pageMargins left="0.3" right="0.3" top="0.5" bottom="0.5" header="0.2" footer="0.2"/></worksheet>'}
function styleXml(){
 const fills=['173B61','E7EEF7','C00000','DCE9F7','F8DFDF','A9D18E','FFD966','BDD7EE','D9C2E9','AFE0DC','FFF2CC','F0F3F6'];
 const fill=c=>'<fill><patternFill patternType="solid"><fgColor rgb="FF'+c+'"/><bgColor indexed="64"/></patternFill></fill>';
 const font=(bold=false,color='172C44',size=10)=>'<font>'+(bold?'<b/>':'')+'<sz val="'+size+'"/><color rgb="FF'+color+'"/><name val="Arial"/><family val="2"/></font>';
 const xf=(fontId,fillId,borderId=1,h='left',num=0)=>'<xf numFmtId="'+num+'" fontId="'+fontId+'" fillId="'+fillId+'" borderId="'+borderId+'" xfId="0" applyAlignment="1" applyNumberFormat="1"><alignment horizontal="'+h+'" vertical="center" wrapText="1"/></xf>';
 const xfs=[xf(0,0,1),xf(2,0,0),xf(0,3,0),xf(1,2,1,'center'),xf(1,4,1,'center'),xf(0,5),xf(0,6,1,'center',164),xf(3,7,1,'center'),xf(3,8,1,'center'),xf(3,9,1,'center'),xf(3,10,1,'center'),xf(3,11,1,'center'),xf(3,0,1,'center',165),xf(0,0,1,'center'),xf(0,12,1,'center'),xf(0,13,1,'center'),xf(3,0)];
 const dx=['E2F0D9','FFF2CC','DDEBF7','F8D7DA','FFF2CC'].map(c=>'<dxf>'+fill(c)+'</dxf>');
 return head+'<styleSheet xmlns="'+ns+'"><numFmts count="2"><numFmt numFmtId="164" formatCode="dd-mmm-yyyy"/><numFmt numFmtId="165" formatCode="0.0%"/></numFmts><fonts count="4">'+font()+font(true,'FFFFFF')+font(true,'173B61',16)+font(true)+'</fonts><fills count="'+(2+fills.length)+'"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'+fills.map(fill).join('')+'</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFD7DFE8"/></left><right style="thin"><color rgb="FFD7DFE8"/></right><top style="thin"><color rgb="FFD7DFE8"/></top><bottom style="thin"><color rgb="FFD7DFE8"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="'+xfs.length+'">'+xfs.join('')+'</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles><dxfs count="'+dx.length+'">'+dx.join('')+'</dxfs></styleSheet>'
}
function build(data,scope='non-asrama'){
 const m=model(data,scope),members=m.members,records=m.rows,first=6,last=first+records.length-1,lastCol=col(Math.max(4,members.length+3));
 const period=clean(data.selectedPeriod?.nama)||'Periode Pembinaan';
 const title='Absensi Pembinaan — '+period+(scope==='all'?' · Semua kegiatan':' · Non-Asrama');
 const from=data.from||data.selectedPeriod?.mulai||'',to=data.to||data.selectedPeriod?.selesai||'';
 const note=[from&&to?from+' s.d. '+to:'Cakupan periode terpilih',records.length+' agenda',members.length+' Awardee',m.excluded+' agenda asrama dikecualikan'].join(' | ');
 const merge=['A1:'+lastCol+'1','A2:'+lastCol+'2','A3:'+lastCol+'3','A4:C4'];
 const matrix=[row([cell(title,1)],30),row([cell(note,2)],24),row([cell('Kosong = bukan peserta agenda; Belum dicatat = status belum diinput. Dropdown hanya untuk peserta. Persentase = Hadir / (Hadir + Izin + Sakit + Alpa).',2)],32),row([cell('KEGIATAN',3),cell('',3),cell('',3)],22),row(['Bulan','Agenda','Tanggal'].map(v=>cell(v,3)),36)];
 let cohort='',start=0,band=0;
 for(let i=0;i<members.length;i++){const a=members[i],g=clean(a.angkatan)||'Tidak tercatat';if(g!==cohort){if(start&&i+3>start)merge.push(col(start)+'4:'+col(i+3)+'4');start=i+4;cohort=g;band=(band%5)+1;}const c=[7,8,9,10,11][band-1];matrix[3].cells.push(cell(i+4===start?'Angkatan '+g:'',c));matrix[4].cells.push(cell(a.nama||'—',c))}
 if(start&&members.length+3>start)merge.push(col(start)+'4:'+col(members.length+3)+'4');
 let prev='',monthStart=first;const validations=[];
 records.forEach(({session:s,values},i)=>{const r=first+i,mo=month(s);if(mo!==prev&&i>0){if(r-1>monthStart)merge.push('A'+monthStart+':A'+(r-1));monthStart=r}const begin=mo!==prev||i===0;prev=mo;matrix.push(row([cell(begin?monthLabel(mo):'',4),cell(s.nama||'Agenda',5),cell(serial(s.tanggal),6),...values.map(v=>cell(v,v==='Belum dicatat'?14:v?13:15))],Math.max(24,Math.ceil(clean(s.nama).length/38)*15)));for(let j=0;j<values.length;j++){if(!values[j])continue;const a=j;while(j+1<values.length&&values[j+1])j++;validations.push(col(a+4)+r+':'+col(j+4)+r)}});
 if(records.length&&last>monthStart)merge.push('A'+monthStart+':A'+last);
 const matrixXML=sheet({rows:matrix,widths:[17,44,17,...members.map(a=>Math.min(33,Math.max(18,clean(a.nama).length+2)))],freezeX:3,freezeY:5,merges:merge,validations,conditionalRange:records.length&&members.length?'D6:'+lastCol+last:''});
 const simpleTitle=(t,n)=>[row([cell(t,1)],30),row([cell(n,2)],30)];
 const recap=simpleTitle('Rekap Kehadiran Awardee',note+' | Persentase atas status tercatat; kosong jika belum ada status tercatat.');
 recap.push(row(['ID Awardee','Nama Awardee','Angkatan','Hadir','Izin','Sakit','Alpa','Belum dicatat','Total tercatat','Kehadiran (%)'].map(v=>cell(v,3)),32));
 members.forEach((a,i)=>{const vals=records.map(r=>r.values[i]),t=tally(vals),k=col(i+4),r=recap.length+1,range="'Matriks Semester'!"+k+first+':'+k+Math.max(last,first);recap.push(row([cell(a.id||''),cell(a.nama),cell(a.angkatan),...labels.map((l,j)=>formula('COUNTIF('+range+',"'+l+'")',t.c[j],13)),formula('SUM(D'+r+':G'+r+')',t.total,13),formula('IF(I'+r+'=0,"",D'+r+'/I'+r+')',t.total?t.c[0]/t.total:'',12)],24))});
 const agendas=simpleTitle('Rekap Agenda',note+' | Total tercatat hanya Hadir, Izin, Sakit, Alpa.');
 agendas.push(row(['Bulan','Agenda','Tanggal','Target','Hadir','Izin','Sakit','Alpa','Belum dicatat','Total tercatat','Kehadiran (%)'].map(v=>cell(v,3)),32));
 records.forEach(({session:s,values},i)=>{const t=tally(values),r=agendas.length+1,range="'Matriks Semester'!D"+(first+i)+':'+lastCol+(first+i);agendas.push(row([cell(monthLabel(month(s))),cell(s.nama),cell(serial(s.tanggal),6),cell(s.target||'Umum'),...labels.map((l,j)=>formula('COUNTIF('+range+',"'+l+'")',t.c[j],13)),formula('SUM(E'+r+':H'+r+')',t.total,13),formula('IF(J'+r+'=0,"",E'+r+'/J'+r+')',t.total?t.c[0]/t.total:'',12)],Math.max(24,Math.ceil(clean(s.nama).length/38)*15)))});
 const detail=simpleTitle('Detail Absensi — data saat ekspor','Data sumber saat diunduh. Perubahan dropdown pada Matriks Semester memperbarui kedua rekap, bukan detail sumber.');
 detail.push(row(['Bulan','Agenda','Tanggal','ID Awardee','Nama','Angkatan','Status'].map(v=>cell(v,3)),28));
 records.forEach(({session:s,values})=>values.forEach((v,i)=>{if(v){const a=members[i];detail.push(row([cell(monthLabel(month(s))),cell(s.nama),cell(serial(s.tanggal),6),cell(a.id||''),cell(a.nama),cell(a.angkatan),cell(v,v==='Belum dicatat'?14:13)],24))}}));
 const tableSheet=(rows,widths)=>{const end=col(widths.length);return sheet({rows,widths,freezeY:3,merges:['A1:'+end+'1','A2:'+end+'2'],filter:'A3:'+end+Math.max(3,rows.length)})};
 const sheets=[['Matriks Semester',matrixXML],['Rekap Awardee',tableSheet(recap,[18,34,15,12,12,12,12,20,18,18])],['Rekap Agenda',tableSheet(agendas,[18,44,17,17,12,12,12,12,20,18,18])],['Detail Absensi',tableSheet(detail,[18,44,17,18,34,15,20])]];
 const files={'[Content_Types].xml':head+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+sheets.map((x,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>','_rels/.rels':head+'<Relationships xmlns="'+pk+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>','xl/workbook.xml':head+'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><bookViews><workbookView activeTab="0"/></bookViews><sheets>'+sheets.map(([name],i)=>'<sheet name="'+xml(name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>','xl/_rels/workbook.xml.rels':head+'<Relationships xmlns="'+pk+'">'+sheets.map((x,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'<Relationship Id="rId'+(sheets.length+1)+'" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>','xl/styles.xml':styleXml()};
 sheets.forEach((x,i)=>files['xl/worksheets/sheet'+(i+1)+'.xml']=x[1]);return zip(files)
}
function download(data,scope){const bytes=build(data,scope),url=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})),a=document.createElement('a');a.href=url;a.download='Absensi_ETOS_'+(scope==='all'?'Semua':'Non_Asrama')+'_'+clean(data.selectedPeriod?.nama||'Periode').replace(/[^\p{L}\p{N}]+/gu,'_')+(data.from||data.to?'_'+(data.from||'awal')+'_sd_'+(data.to||'akhir'):'')+'.xlsx';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000)}
root.ETOS_ATTENDANCE_XLSX={build,download,model,isAsrama,selectSessions};
if(typeof module!=='undefined')module.exports=root.ETOS_ATTENDANCE_XLSX;
})(typeof window!=='undefined'?window:globalThis);

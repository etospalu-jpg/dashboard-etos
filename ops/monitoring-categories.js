'use strict';
// Only fetch the selected category. No IDP or unrelated personal data in other tabs.
const sources={
 reading:[['reports','readmap_monthly_reports','awardee_id,month_start,submitted_at,no_reading'],['items','readmap_monthly_items','awardee_id,book_id,pages_read,insight,application,evidence_paths,from_page,to_page']],
 videos:[['videos','readmap_videos','awardee_id,title,status,insight,last_watched_at,duration_seconds,last_position_seconds']],
 academic:[['academic','academic_records','awardee_id,semester,semester_label,ipk,notes,record_type'],['achievements','achievements','awardee_id,achievement_name,organizer,year,level,category']],
 reflection:[['reflections','reflection_responses','awardee_id,agenda_name_snapshot,agenda_date,submitted_at,main_understanding,personal_reflection,action_commitment,event_facts,awareness_finding,action_plan'],['tahsin','tahsin_weekly_reflections','awardee_id,submitted_at,lesson,challenges,confidence,practice_frequency,improvement_goal,previous_goal_review']],
 coaching:[['coaching','coaching_sessions','awardee_id,session_date,facilitator_name_legacy,topic_problem,solution,follow_up_plan'],['cases','mentoring_cases','awardee_id,title,status,priority,deadline,action_plan,outcome'],['journal','facilitator_journal_entries','awardee_id,observed_at,entry_type,note,follow_up']]
};
const compact={
 reading:{reports:'awardee_id,submitted_at,no_reading',items:'awardee_id,pages_read'},
 videos:{videos:'awardee_id,status'},
 academic:{academic:'awardee_id,semester,semester_label,ipk,record_type',achievements:'awardee_id'},
 reflection:{reflections:'awardee_id',tahsin:'awardee_id'},
 coaching:{coaching:'awardee_id',cases:'awardee_id,status',journal:'awardee_id'}
};
function aggregate(tab,d){
 const count=k=>(d[k]||[]).length;
 if(tab==='reading'){const r=d.reports?.[0];return {hasData:!!r||count('items')>0,readingStatus:r?.submitted_at?(r.no_reading?'Nihil':'Terkirim'):r||count('items')?'Draf':'Belum mengisi',pages:(d.items||[]).reduce((s,x)=>s+(Number(x.pages_read)||0),0),books:count('items'),submitted:!!r?.submitted_at}}
 if(tab==='videos')return {hasData:count('videos')>0,total:count('videos'),done:d.videos.filter(x=>x.status==='Selesai').length,learning:d.videos.filter(x=>x.status==='Sedang Belajar').length};
 if(tab==='academic'){const actual=d.academic.filter(x=>x.ipk!=null&&x.ipk!==''&&x.record_type!=='rekap_1_8'&&Number(x.semester)>=1).sort((a,b)=>Number(b.semester)-Number(a.semester));return {hasData:count('academic')+count('achievements')>0,records:count('academic'),achievements:count('achievements'),ipk:actual[0]?.ipk??null,semester:actual[0]?.semester??null}}
 if(tab==='reflection')return {hasData:count('reflections')+count('tahsin')>0,reflections:count('reflections'),tahsin:count('tahsin')};
 if(tab==='coaching')return {hasData:count('coaching')+count('cases')+count('journal')>0,coaching:count('coaching'),cases:count('cases'),openCases:d.cases.filter(x=>!['selesai','closed','done'].includes(String(x.status||'').toLowerCase())).length,journal:count('journal')};
 throw Error('Kategori tidak valid');
}
async function collect(tab,members,month,query,detail=false){
 if(!sources[tab])throw Object.assign(Error('Kategori tidak valid'),{status:400});
 if(!members.length)return Object.fromEntries(sources[tab].map(([k])=>[k,[]]));
 const filter='&awardee_id=in.('+members.map(a=>a.id).join(',')+')';
 const result=await Promise.all(sources[tab].map(async ([key,table,fields])=>{
 const base='/rest/v1/'+table+'?select='+(detail?fields:compact[tab][key])+filter+(tab==='reading'?'&month_start=eq.'+encodeURIComponent(month):'');
 const rows=[];for(let offset=0;;offset+=500){const page=await query(base+'&order=awardee_id.asc'+(table==='readmap_monthly_reports'?'':',id.asc')+'&limit=500&offset='+offset);rows.push(...page);if(page.length<500)break;if(offset>=19500)throw Object.assign(Error('Data terlalu banyak; persempit cakupan.'),{status:503})}return [key,rows]
 }));return Object.fromEntries(result)
}
async function overview(tab,members,month,query){const all=await collect(tab,members,month,query);return members.map(a=>{const d=Object.fromEntries(Object.entries(all).map(([k,v])=>[k,v.filter(x=>x.awardee_id===a.id)]));return {id:a.id,name:a.name,cohort:a.angkatan,summary:aggregate(tab,d)}})}
async function detail(tab,a,month,query){const d=await collect(tab,[a],month,query,true);const result={awardee:{id:a.id,name:a.name,cohort:a.angkatan},summary:aggregate(tab,d),groups:d};if(tab==='reading'){const books=await query('/rest/v1/readmap_books?select=id,title&awardee_id=eq.'+a.id);const names=new Map(books.map(x=>[x.id,x.title]));result.reading={header:d.reports[0]||null,items:d.items.map(x=>({title:names.get(x.book_id)||'Buku',pages:x.pages_read,insight:x.insight,application:x.application,evidenceCount:x.evidence_paths?.length||0}))}}if(tab==='videos')result.videos=d.videos;return result}
module.exports={aggregate,overview,detail,sources};

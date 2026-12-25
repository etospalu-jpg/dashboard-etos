import { createClient } from 'npm:@supabase/supabase-js@2.115.0'

const TOKEN_HASH='f90b6b7407aaf3c9701e6a9e2439aad7f65c94acfbe9f166bf39a60255cc2614'
const BUCKET='etos-backups'
const RETENTION_DAYS=30
const PAGE=1000
// Excluded on purpose (secrets / ephemeral / large binary): integration_secrets, ski_private_owner,
// idp_workbook_store, idp_central*, tahsin_public_verification_limits, system_health_runs, backup_*,
// migration_*, source_sync_state, realtime_signals, email_webhook_events.
const TABLES=[
  'awardees','awardee_contacts','academic_records','organization_records','achievements',
  'spiritual_records','coaching_sessions','networking_records','portfolios',
  'competencies','mentoring_cases','rule_analyses','development_periods','pdp_records',
  'attendance_sessions','attendance_records','attendance_agendas','reflection_forms','reflection_responses','facilitators',
  'idp_external_sources','idp_snapshots','idp_plans','idp_versions','idp_mentor_notes','idp_orb_sessions','idp_orb_reviews','idp_orb_notes','idp_live_notes','idp_access_grants',
  'profiles','audit_logs',
  'mentoring_journal','facilitator_journal_entries','facilitator_monthly_summaries','awardee_development_reflections','awardee_service_requests',
  'readmap_memberships','readmap_books','readmap_reading_entries','readmap_weekly_status','readmap_videos','readmap_monthly_reports','readmap_monthly_items','readmap_nicknames',
  'tahsin_weekly_reflections','tahfidz_surahs','tahfidz_plans','tahfidz_baselines','tahfidz_submissions',
  'gagasan_articles',
  'email_settings','email_templates','email_campaigns','email_deliveries','email_automation_rules',
  'ski_report_items','ski_evidence','ski_weekly_checks',
  'asrama_identity_map','asrama_sync_settings'
]

function secretKey(){
  const legacy=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||''
  if(legacy)return legacy
  try{
    const keys=JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}')
    return String(keys.default||Object.values(keys)[0]||'')
  }catch{return ''}
}

const db=createClient(Deno.env.get('SUPABASE_URL')!,secretKey(),{auth:{persistSession:false,autoRefreshToken:false}})

async function sha256(text:string){
  const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))
  return [...new Uint8Array(buf)].map(x=>x.toString(16).padStart(2,'0')).join('')
}

function safeIsoName(d=new Date()){
  return d.toISOString().replace(/:/g,'-')
}

// PostgREST caps a single response (default 1000 rows); page through so large tables (e.g. audit_logs) are complete.
async function fetchAll(table:string){
  const rows:any[]=[]
  for(let from=0;;from+=PAGE){
    const {data,error}=await db.from(table).select('*').range(from,from+PAGE-1)
    if(error)throw new Error(`${table}: ${error.message}`)
    rows.push(...(data||[]))
    if(!data||data.length<PAGE)break
  }
  return rows
}

async function prune(){
  const cutoff=Date.now()-RETENTION_DAYS*24*60*60*1000
  const {data,error}=await db.storage.from(BUCKET).list('daily',{limit:100,sortBy:{column:'created_at',order:'desc'}})
  if(error)throw error
  const old=(data||[]).filter(x=>x.created_at&&new Date(x.created_at).getTime()<cutoff).map(x=>`daily/${x.name}`)
  if(old.length){const r=await db.storage.from(BUCKET).remove(old);if(r.error)throw r.error}
  return old.length
}

Deno.serve(async(req:Request)=>{
  if(req.method!=='POST')return Response.json({success:false,error:'Method not allowed'},{status:405})
  const token=(req.headers.get('authorization')||'').replace(/^Bearer\s+/i,'').trim()
  if(!token||await sha256(token)!==TOKEN_HASH)return Response.json({success:false,error:'Unauthorized'},{status:401})
  let runId:string|null=null
  try{
    const start=await db.from('backup_runs').insert({status:'running'}).select('id').single()
    if(start.error)throw start.error
    runId=start.data.id
    const payload:any={meta:{app:'ETOS ID Palu',format:'logical-backup-v3',generatedAt:new Date().toISOString(),retentionDays:RETENTION_DAYS,checksumAlgorithm:'SHA-256',authSecretsIncluded:false},tables:{}}
    const counts:Record<string,number>={}
    for(const table of TABLES){
      const rows=await fetchAll(table)
      payload.tables[table]=rows
      counts[table]=rows.length
    }
    const finalJson=JSON.stringify(payload)
    const checksum=await sha256(finalJson)
    const path=`daily/${safeIsoName()}.json`
    const upload=await db.storage.from(BUCKET).upload(path,new Blob([finalJson],{type:'application/json'}),{contentType:'application/json',upsert:false,cacheControl:'0'})
    if(upload.error)throw upload.error
    const pruned=await prune()
    const done=await db.from('backup_runs').update({status:'completed',completed_at:new Date().toISOString(),object_path:path,bytes:new TextEncoder().encode(finalJson).byteLength,checksum_sha256:checksum,row_counts:counts,error:null}).eq('id',runId)
    if(done.error)throw done.error
    return Response.json({success:true,data:{runId,path,checksum,rowCounts:counts,pruned,format:'logical-backup-v3'}})
  }catch(e){
    const message=e instanceof Error?e.message:String(e)
    if(runId)await db.from('backup_runs').update({status:'failed',completed_at:new Date().toISOString(),error:message}).eq('id',runId)
    return Response.json({success:false,error:message,runId},{status:500})
  }
})

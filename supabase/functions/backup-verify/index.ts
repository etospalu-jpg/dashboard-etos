import { createClient } from 'npm:@supabase/supabase-js@2.115.0'

const TOKEN_HASH='f90b6b7407aaf3c9701e6a9e2439aad7f65c94acfbe9f166bf39a60255cc2614'
const BUCKET='etos-backups'
// Core tables every backup must contain ('assessments' removed: table no longer exists).
const REQUIRED_TABLES=[
  'awardees','awardee_contacts','academic_records','organization_records','achievements',
  'spiritual_records','coaching_sessions','networking_records','portfolios',
  'competencies','mentoring_cases','rule_analyses','development_periods','pdp_records',
  'attendance_sessions','attendance_records','reflection_forms','reflection_responses','facilitators',
  'idp_external_sources','idp_snapshots','profiles','audit_logs'
]
const ACCEPTED_FORMATS=['logical-backup-v2','logical-backup-v3']

function secretKey(){
  const legacy=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||''
  if(legacy)return legacy
  try{
    const keys=JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}')
    return String(keys.default||Object.values(keys)[0]||'')
  }catch{return ''}
}

const db=createClient(Deno.env.get('SUPABASE_URL')!,secretKey(),{auth:{persistSession:false,autoRefreshToken:false}})

async function sha256Bytes(bytes:Uint8Array){
  const digest=await crypto.subtle.digest('SHA-256',bytes)
  return [...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,'0')).join('')
}
async function sha256Text(text:string){return sha256Bytes(new TextEncoder().encode(text))}

Deno.serve(async(req:Request)=>{
  if(req.method!=='POST')return Response.json({success:false,error:'Method not allowed'},{status:405})
  const token=(req.headers.get('authorization')||'').replace(/^Bearer\s+/i,'').trim()
  if(!token||await sha256Text(token)!==TOKEN_HASH)return Response.json({success:false,error:'Unauthorized'},{status:401})

  let verifyId:number|null=null
  try{
    const latest=await db.from('backup_runs')
      .select('id,status,completed_at,object_path,bytes,checksum_sha256,row_counts')
      .eq('status','completed')
      .not('object_path','is',null)
      .order('completed_at',{ascending:false})
      .limit(1)
      .maybeSingle()
    if(latest.error)throw latest.error
    if(!latest.data)throw new Error('No completed backup available for verification')
    const backup=latest.data

    const start=await db.from('backup_verification_runs').insert({
      backup_run_id:backup.id,object_path:backup.object_path,status:'running'
    }).select('id').single()
    if(start.error)throw start.error
    verifyId=start.data.id

    const dl=await db.storage.from(BUCKET).download(backup.object_path)
    if(dl.error)throw dl.error
    const bytes=new Uint8Array(await dl.data.arrayBuffer())
    const actualBytes=bytes.byteLength
    const checksum=await sha256Bytes(bytes)
    const checksumOk=checksum===String(backup.checksum_sha256||'')
    const sizeOk=actualBytes===Number(backup.bytes||0)

    let payload:any=null,jsonOk=false
    try{payload=JSON.parse(new TextDecoder().decode(bytes));jsonOk=!!payload&&typeof payload==='object'}catch{jsonOk=false}
    if(!jsonOk)throw new Error('Backup object is not valid JSON')

    const tables=payload?.tables||{}
    const missing=REQUIRED_TABLES.filter(t=>!Array.isArray(tables[t]))
    const expected=backup.row_counts||{}
    // Check required tables AND every table the backup run recorded (v3 includes many more tables).
    const checked=[...new Set([...REQUIRED_TABLES,...Object.keys(expected)])]
    const mismatches:any[]=[]
    for(const t of checked){
      const actual=Array.isArray(tables[t])?tables[t].length:null
      const exp=Number(expected[t]??0)
      if(actual!==exp)mismatches.push({table:t,expected:exp,actual})
    }
    const rowCountsOk=missing.length===0&&mismatches.length===0
    const tableCount=Object.keys(tables).length
    const formatOk=ACCEPTED_FORMATS.includes(payload?.meta?.format)&&payload?.meta?.authSecretsIncluded===false
    const success=checksumOk&&sizeOk&&jsonOk&&rowCountsOk&&formatOk
    const details={
      checksum_expected:backup.checksum_sha256,
      checksum_actual:checksum,
      bytes_expected:Number(backup.bytes||0),
      bytes_actual:actualBytes,
      format:payload?.meta?.format||null,
      auth_secrets_included:payload?.meta?.authSecretsIncluded,
      required_tables:REQUIRED_TABLES.length,
      table_count:tableCount,
      missing_tables:missing,
      row_count_mismatches:mismatches
    }

    const done=await db.from('backup_verification_runs').update({
      status:success?'completed':'failed',completed_at:new Date().toISOString(),
      checksum_ok:checksumOk,size_ok:sizeOk,json_ok:jsonOk,row_counts_ok:rowCountsOk,
      table_count:tableCount,details,error:success?null:'Backup verification checks failed'
    }).eq('id',verifyId)
    if(done.error)throw done.error

    await db.from('backup_verification_runs').delete().lt('started_at',new Date(Date.now()-90*24*60*60*1000).toISOString())
    if(!success)return Response.json({success:false,error:'Backup verification checks failed',data:{verifyId,backupRunId:backup.id,...details}},{status:500})
    return Response.json({success:true,data:{verifyId,backupRunId:backup.id,objectPath:backup.object_path,checksum,bytes:actualBytes,tableCount,verifiedAt:new Date().toISOString()}})
  }catch(e){
    const message=e instanceof Error?e.message:String(e)
    if(verifyId!==null)await db.from('backup_verification_runs').update({status:'failed',completed_at:new Date().toISOString(),error:message}).eq('id',verifyId)
    return Response.json({success:false,error:message,verifyId},{status:500})
  }
})

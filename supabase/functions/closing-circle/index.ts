import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const root=Deno.env.get('SUPABASE_URL')||'', key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
const verifyUrl='https://etosidpalu.vercel.app/api/pin-login';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const json=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
async function verifyPin(req:Request){try{let packed=req.headers.get('x-etos-session-cookie')||'';if(packed.length>8000)return false;packed=packed.replace(/-/g,'+').replace(/_/g,'/');while(packed.length%4)packed+='=';const cookie=new TextDecoder().decode(Uint8Array.from(atob(packed),x=>x.charCodeAt(0)));if(!/(?:^|;\s*)etos_session=/.test(cookie))return false;const r=await fetch(verifyUrl,{method:'GET',headers:{Cookie:cookie,'Cache-Control':'no-store'},redirect:'manual'});const b=await r.json();const s=b?.data?.session;return !!(r.ok&&b.success!==false&&s?.role==='superadmin'&&s.scope==='etos-operational'&&Number(s.expires_at||0)>Date.now()/1000)}catch{return false}}
Deno.serve(async(req:Request)=>{
 if(req.method!=='POST')return json(405,{message:'Method not allowed'});
 if(!root||!key)return json(503,{message:'Layanan tidak tersedia'});
 try{
 const p=await req.json();const action=String(p.p_action||'status');
 if(!['status','draw','skip','done','open','close','reset'].includes(action))return json(400,{message:'Aksi tidak valid'});
 const admin=p.p_admin===true&&await verifyPin(req);
 if((p.p_admin===true||['open','close','reset'].includes(action))&&!admin)return json(401,{message:'Akses fasilitator diperlukan'});
 const person=uuid.test(String(p.p_person||''))?p.p_person:null,round=uuid.test(String(p.p_round||''))?p.p_round:null,token=/^[a-f0-9]{64}$/.test(String(p.p_token||''))?p.p_token:null;
 if(['draw','skip','done'].includes(action)&&(!person||!round||!token))return json(400,{message:'Pilih nama peserta aktif'});
 const r=await fetch(root+'/rest/v1/rpc/closing_circle_action',{method:'POST',headers:{'Content-Type':'application/json',apikey:key,Authorization:'Bearer '+key},body:JSON.stringify({p_action:action,p_person:person,p_round:round,p_token:token,p_card:Number.isInteger(p.p_card)?p.p_card:null,p_admin:admin})});
 const b=await r.json();if(!r.ok){const msg=String(b.message||'');if(/^(Akses fasilitator|Sesi tidak aktif|Pilih nama peserta|Nama ini|Kamu sudah|Kartu sudah|Kesempatan ganti|Buka kartu|Aksi tidak valid)/.test(msg))return json(409,{message:msg});console.warn('[closing-circle]',r.status,b.code||'');return json(503,{message:'Layanan tidak tersedia'})}
 return json(200,b);
 }catch(e){console.error('[closing-circle]',String(e));return json(503,{message:'Layanan tidak tersedia'})}
});
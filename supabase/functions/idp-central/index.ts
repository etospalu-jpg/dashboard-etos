import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const url=Deno.env.get('SUPABASE_URL')||'',key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
const response=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
Deno.serve(async(req:Request)=>{
 if(req.method!=='POST')return response(405,{error:'Method not allowed'});
 if(!url||!key)return response(503,{error:'Koneksi ORB belum tersedia.'});
 try{
  const body=await req.text();if(body.length>24000)return response(413,{error:'Payload terlalu besar.'});
  const p=JSON.parse(body),action=String(p.action||'');
  if(!['login','session','state','overview','detail','review','logout'].includes(action))return response(400,{error:'Aksi tidak valid.'});
  const rpc=action==='login'?'idp_central_login':'idp_central_call',args=action==='login'?{p_pin:String(p.pin||'').slice(0,20)}:{p_token:String(p.token||'').slice(0,100),p_action:action,p_params:p.params||{}};
  const r=await fetch(url+'/rest/v1/rpc/'+rpc,{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(args)});
  const d=await r.json();if(!r.ok){const allowed=['Sesi ORB tidak aktif','Versi berubah. Muat ulang IDP terlebih dahulu','Review versi ini sudah selesai','Poin tidak ditemukan pada versi ini','Catatan wajib diisi','Nama reviewer diperlukan','IDP tidak tersedia'];return response(409,{error:allowed.includes(d.message)?d.message:'Permintaan ORB tidak dapat diproses.'})}
  const errors:Record<string,[number,string]>={rate_limit:[429,'Batas percobaan PIN tercapai. Coba lagi dalam 15 menit.'],invalid_pin:[401,'PIN tidak sesuai.'],not_configured:[503,'PIN belum dikonfigurasi.'],closed:[403,'Sesi ORB belum dibuka.'],unauthorized:[401,'Sesi ORB telah berakhir. Masuk kembali.'],wrong_semester:[403,'Akses hanya untuk semester ORB aktif.'],not_found:[404,'IDP terkirim tidak ditemukan.'],invalid_action:[400,'Aksi tidak valid.']};
  if(d?.error){const e=errors[d.error]||[400,'Akses gagal.'];return response(e[0],{error:e[1]})}
  return response(200,d);
 }catch{return response(503,{error:'Layanan ORB belum dapat dimuat.'})}
});
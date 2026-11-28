const session=require('../server-session');
const categories=require('./monitoring-categories');
const COOKIE='etos_idp_live_link',MAX=30*24*60*60;
function out(res,status,data){res.status(status);res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify(data))}
const err=(status,message)=>Object.assign(new Error(message),{status});
function cookie(res,value,max){res.setHeader('Set-Cookie',COOKIE+'='+value+'; Path=/api/idp-live; HttpOnly; Secure; SameSite=Strict; Max-Age='+max)}
function centralToken(req){const v=String(req.headers?.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(COOKIE+'='))?.slice(COOKIE.length+1)||'';return /^[a-f0-9]{64}$/.test(v)?v:''}
async function centralCall(req,res,fn,p){if(fn==='monitorLogout'){cookie(res,'',0);return out(res,200,{success:true})}const map={monitorLinkLogin:'session',monitorSession:'session',monitorOverview:'overview',monitorDetail:'detail',monitorLiveNote:'note'},action=map[fn];if(!action)throw err(403,'Akses hanya untuk IDP.');
 const token=fn==='monitorLinkLogin'?String(p.token||''):centralToken(req);
 if(!/^[a-f0-9]{64}$/.test(token))throw err(401,'Buka tautan privat dari pengelola Palu.');
 const params={...p};delete params.token;const r=await session.directFetch(session.PROJECT_URL+'/functions/v1/idp-live-access',{method:'POST',headers:{'Content-Type':'application/json',apikey:session.PUBLISHABLE_KEY},body:JSON.stringify({action,token,params})});
 const d=await r.json().catch(()=>({}));if(!r.ok){if(r.status===401)cookie(res,'',0);throw err(r.status,d.error||'Layanan IDP belum dapat dimuat.')}
 if(fn==='monitorLinkLogin')cookie(res,token,MAX);return out(res,200,{success:true,data:d.data});
}
async function query(req,path,admin,options={}){const c=session.credential(req);if(!c?.server)throw err(401,'PIN Superadmin diperlukan.');const r=await session.proxyFetch(session.PROJECT_URL+path,{...options,headers:{...session.dbHeaders(c),...(options.headers||{})}});if(!r.ok){const body=await r.json().catch(()=>({}));const safe=['Sesi ORB tidak aktif','Versi berubah. Muat ulang IDP terlebih dahulu','Review versi ini sudah selesai','Poin tidak ditemukan pada versi ini','Tutup sesi ORB semester lain dahulu','Catatan wajib diisi','Nama reviewer diperlukan','IDP tidak tersedia','PIN harus enam digit','IDP berubah. Muat ulang sebelum menyimpan masukan','Poin tidak ditemukan','Nama reviewer dan catatan wajib diisi','Awardee tidak ditemukan','Periode tidak valid'];if(safe.includes(body.message))throw err(409,body.message);console.warn('[IDP monitoring source]',path.split('?')[0],r.status,String(body.code||''));throw err(r.status===401?401:503,r.status===401?'Sesi Superadmin tidak valid.':'Sumber data monitoring belum dapat dimuat.')}return r.status===204?null:r.json()}
const esc=encodeURIComponent;
const semester=p=>{const v=String(p.semester||'');if(!/^20\d\d-(01|07)-01$/.test(v))throw err(400,'Periode tidak valid.');return v};
const month=p=>{const v=String(p.month||'');if(!/^20\d\d-(0[1-9]|1[0-2])-01$/.test(v))throw err(400,'Bulan tidak valid.');return v};
const id=p=>{const v=String(p.awardeeId||'');if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v))throw err(400,'Awardee tidak valid.');return v};
async function rpc(req,name,body){return query(req,'/rest/v1/rpc/'+name,true,{method:'POST',body:JSON.stringify(body)})}
async function roster(req){return query(req,'/rest/v1/awardees?select=id,name,angkatan,status&status=eq.Aktif&order=name.asc',true)}
async function overview(req,p){const members=await roster(req);return categories.overview(p.tab,members,p.tab==='reading'?month(p):null,path=>query(req,path,true))}
async function detail(req,p){const a=(await roster(req)).find(x=>x.id===id(p));if(!a)throw err(404,'Awardee tidak ditemukan.');return categories.detail(p.tab,a,p.tab==='reading'?month(p):null,path=>query(req,path,true))}
module.exports=async(req,res,fn,p)=>{try{
 if(req.method!=='POST'||!session.originAllowed(req))throw err(403,'Akses tidak diizinkan.');
 if(p.mode!=='admin')return await centralCall(req,res,fn,p);
 if(!session.verify(req))throw err(401,'Masuk terlebih dahulu dengan PIN Superadmin di Dashboard ETOS.');
 if(fn==='monitorSession')return out(res,200,{success:true,data:{role:'admin',orb:null}});
 if(fn==='monitorLinkStatus')return out(res,200,{success:true,data:await rpc(req,'idp_live_admin',{p_action:'links',p_params:{},p_role:'admin'})});
 if(fn==='monitorCreateLink')return out(res,200,{success:true,data:await rpc(req,'idp_live_admin',{p_action:'create_link',p_params:{},p_role:'admin'})});
 if(fn==='monitorRevokeLinks')return out(res,200,{success:true,data:await rpc(req,'idp_live_admin',{p_action:'revoke_links',p_params:{},p_role:'admin'})});
 if(fn==='monitorLiveNote')return out(res,200,{success:true,data:await rpc(req,'idp_live_admin',{p_action:'note',p_params:p,p_role:'admin'})});
 if(fn==='monitorOverview'&&(p.tab||'idp')==='idp')return out(res,200,{success:true,data:await rpc(req,'idp_live_admin',{p_action:'overview',p_params:p,p_role:'admin'})});
 if(fn==='monitorDetail'&&(p.tab||'idp')==='idp')return out(res,200,{success:true,data:await rpc(req,'idp_live_admin',{p_action:'detail',p_params:p,p_role:'admin'})});
 if(fn==='monitorOverview')return out(res,200,{success:true,data:await overview(req,p,true)});
 if(fn==='monitorDetail')return out(res,200,{success:true,data:await detail(req,p,true)});
 throw err(404,'Fungsi tidak tersedia.');
 }catch(e){return out(res,e.status||503,{success:false,error:e.status?e.message:'Monitoring belum tersedia.'})}};

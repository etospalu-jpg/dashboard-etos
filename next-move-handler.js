'use strict';
const session=require('./server-session');
module.exports=async(req,res)=>{
 function send(status,body){res.status(status).setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify(body))}
 try{
  if(!session.originAllowed(req))return send(403,{success:false,error:'Asal permintaan ditolak.'});
  const health=req.method==='GET'&&String(req.query?.next_move_health)==='1';
  if(!health&&req.method!=='POST')return send(405,{success:false,error:'Method not allowed'});
  const params=req.body?.params||{};
  if(JSON.stringify(params).length>16000)return send(413,{success:false,error:'Permintaan terlalu panjang.'});
  const adminActions=['admin','releaseName','attendance','phase','draw','reveal','twist','skip','done','speaker','speakerDone','note'];
  const headers={apikey:session.PUBLISHABLE_KEY,'Content-Type':'application/json'};
  if(adminActions.includes(String(params.action||''))){
   if(!session.verify(req))return send(401,{success:false,error:'Masuk dengan PIN Superadmin pada dashboard terlebih dahulu.'});
   const cookie=String(req.headers?.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('etos_session='));
   if(!cookie)return send(401,{success:false,error:'Sesi Superadmin tidak tersedia.'});
   headers['x-etos-session-cookie']=Buffer.from(cookie).toString('base64url');
  }
  const url=session.PROJECT_URL+'/functions/v1/next-move-event'+(health?'?next_move_health=1':'');
  const up=await session.directFetch(url,{method:health?'GET':'POST',headers,body:health?undefined:JSON.stringify({params})});
  const body=await up.json().catch(()=>({success:false,error:'Layanan kegiatan belum tersedia.'}));return send(up.status,body)
 }catch(e){return send(502,{success:false,error:'Koneksi kegiatan sedang bermasalah.'})}
};
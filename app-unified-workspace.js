(()=>{
'use strict';
if(window.ETOS_UNIFIED_WORKSPACE)return;window.ETOS_UNIFIED_WORKSPACE=true;
const $=id=>document.getElementById(id),host=$('unified-workspace-frame-host'),panel=$('view-workspace');
if(!host||!panel)return;
const routes={monitoring:{path:'/idp-monitor.html',title:'Monitoring Awardee',pin:true,params:{mode:'admin'}},readmapAdmin:{path:'/readmap-admin.html',title:'Manajemen Ruang Awardee',pin:true},awardee:{path:'/readmap.html',title:'Ruang Awardee · READMAP'},gagasan:{path:'/gagasan.html',title:'Ruang Gagasan'},idp:{path:'/idp.html',title:'My IDP'}};
const ready=()=>!!(state.auth&&state.session?.kind==='pin');
let active=null,frame=null,observer=null;
function routeFor(url){if(url.origin!==location.origin)return null;for(const [key,r] of Object.entries(routes)){if(url.pathname!==r.path)continue;if(key==='monitoring'&&url.searchParams.get('mode')!=='admin')return null;return key}return url.pathname.startsWith('/tulisan/')?'gagasan':null}
function urlFor(key,source){const r=routes[key],u=source?new URL(source,location.origin):new URL(r.path,location.origin);for(const [k,v] of Object.entries(r.params||{}))u.searchParams.set(k,v);if(routeFor(u)!==key)throw Error('Rute workspace tidak valid.');u.searchParams.set('embed','1');return u}
function mark(key){document.querySelectorAll('.nav-btn').forEach(b=>{const current=b.dataset.workspace===key;b.classList.toggle('active',current);if(current)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});const focused=document.activeElement;if(focused?.classList?.contains('nav-btn')&&focused.dataset.workspace!==key)focused.blur();$('page-title').textContent=routes[key].title;document.title=routes[key].title+' · ETOS ID Palu'}
function detach(){observer?.disconnect();observer=null;if(frame){frame.remove();frame=null}active=null;host.replaceChildren()}
function clearRoute(){if(new URL(location.href).searchParams.has('workspace')){const u=new URL(location.href);for(const k of ['workspace','awardee','semester'])u.searchParams.delete(k);history.replaceState(null,'',u.pathname+u.search+u.hash)}document.title='ETOS ID Palu — Awardee Intelligence'}
function close(){detach();clearRoute()}
function frameLoaded(){if(!frame)return;observer?.disconnect();try{const doc=frame.contentDocument,u=new URL(frame.contentWindow.location.href);if(u.pathname==='/'||u.pathname==='/index.html'){close();window.goView('dashboard');return}if(u.origin!==location.origin||!doc)return;
 const style=doc.createElement('style');style.textContent='html,body{overflow-x:hidden!important;background:#fff!important}.wrap.idp-wrap{max-width:none!important;padding:16px 18px 24px!important} .wrap.idp-wrap>.brand{display:none!important}body:has(#monitor-heading) .idp-hero{display:none!important}@media(max-width:640px){.wrap.idp-wrap{padding:10px!important}.idp-hero{padding:18px!important}}';doc.head.append(style);
 const resize=()=>{if(!frame||frame.contentDocument!==doc)return;const h=Math.max(580,doc.body?.scrollHeight||0,doc.body?.offsetHeight||0);const current=parseInt(frame.style.height||'0',10);if(Math.abs(h-current)>3)frame.style.height=Math.min(h,30000)+'px'};
 doc.addEventListener('click',e=>{const a=e.target.closest?.('a[href]');if(!a||a.target==='_blank'||e.metaKey||e.ctrlKey)return;const next=new URL(a.href,location.origin);if(next.origin!==location.origin)return;if(next.pathname==='/'||next.pathname==='/index.html'){e.preventDefault();window.goView('dashboard');return}const k=routeFor(next);if(k){e.preventDefault();open(k,next.href)}},true);if(window.ResizeObserver){observer=new ResizeObserver(resize);if(doc.body)observer.observe(doc.body)}resize();
 }catch(e){console.warn('[ETOS workspace]',e.message)}}
function open(key,source,force=false){const r=routes[key];if(!r)return;if(key==='gagasan'){const target=new URL(source||r.path,location.origin);if(target.origin!==location.origin||routeFor(target)!=='gagasan')return;target.searchParams.delete('embed');location.assign(target.href);return;}if(r.pin&&!ready()){state.afterAuth=()=>open(key,source,force);window.openPinAccess?.();return}
 const u=urlFor(key,source||undefined);if(active===key&&frame?.dataset.route===u.href&&!force){panel.classList.add('active');mark(key);return}
 detach();active=key;state.view='workspace';document.querySelectorAll('.view').forEach(v=>v.classList.toggle('active',v===panel));$('unified-workspace-title').textContent=r.title;mark(key);window.toggleSidebar?.(false);
 const f=document.createElement('iframe');f.className='unified-workspace-frame';f.title=r.title;f.dataset.route=u.href;f.referrerPolicy='same-origin';f.addEventListener('load',frameLoaded);f.src=u.href;frame=f;host.append(f);
 const outer=new URL(location.href);outer.searchParams.set('workspace',key);for(const k of ['awardee','semester']){if(u.searchParams.has(k))outer.searchParams.set(k,u.searchParams.get(k));else outer.searchParams.delete(k)}history.replaceState(null,'',outer.pathname+outer.search+outer.hash);window.scrollTo({top:0});
}
window.ETOSOpenWorkspace=open;
function linkSetup(){document.querySelectorAll('#sidebar a[href]').forEach(a=>{try{const key=routeFor(new URL(a.href,location.origin));if(key)a.dataset.workspace=key}catch(_){}})}
document.addEventListener('click',e=>{if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;const a=e.target.closest?.('a[href]');if(!a||a.target==='_blank'||a.hasAttribute('download'))return;const u=new URL(a.href,location.origin),key=routeFor(u);if(!key)return;e.preventDefault();e.stopImmediatePropagation();open(key,u.href)},true);
const baseGo=window.goView;window.goView=async function(view,...args){if(view!=='workspace'&&active)close();return baseGo.call(this,view,...args)};
const baseLoad=window.loadView;if(typeof baseLoad==='function')window.loadView=async function(v,force=false){if(v==='workspace'&&active){if(force&&frame)open(active,frame.dataset.route,true);return}return baseLoad.call(this,v,force)};
const baseRefresh=window.refreshCurrent;window.refreshCurrent=function(){if(active&&frame)return open(active,frame.dataset.route,true);return baseRefresh?.()};
const baseAuth=window.updateAuthUI;window.updateAuthUI=function(...args){const result=baseAuth?.apply(this,args);if(active&&routes[active]?.pin&&!ready()){close();window.goView('dashboard')}linkSetup();return result};
$('unified-workspace-back').addEventListener('click',()=>window.goView('dashboard'));linkSetup();
const start=new URL(location.href),key=start.searchParams.get('workspace');if(routes[key]){const u=new URL(routes[key].path,location.origin);for(const [k,v] of Object.entries(routes[key].params||{}))u.searchParams.set(k,v);for(const p of ['awardee','semester'])if(start.searchParams.has(p))u.searchParams.set(p,start.searchParams.get(p));open(key,u.href)}
})();

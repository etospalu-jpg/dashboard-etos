'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
for(const p of ['idp-schema.js','idp-workspace.js','readmap.js','readmap-admin.js','ops/readmap-admin-handler.js'])new vm.Script(fs.readFileSync(p,'utf8'),{filename:p});
const S=require('../idp-schema.js');
assert.equal(S.sections.length,12);
assert.equal(S.completeness({}),0);
assert.equal(S.completeness({goals:[{goal:'Target',indicator:'Indikator',deadline:'2027-01-01'}]}),1);
const sql=fs.readFileSync('supabase/migrations/20261128_idp_workspace.sql','utf8');
for(const t of ['idp_access_grants','idp_plans','idp_versions','idp_mentor_notes'])assert(sql.includes('alter table public.'+t+' enable row level security'));
assert(sql.includes("g.access_kind='facilitator'"));
assert(sql.includes('revoke all on function private.idp_capture_version() from public,anon,authenticated'));
const js=fs.readFileSync('idp-workspace.js','utf8');
assert(js.includes("from('idp_versions').select('plan_id,awardee_id,semester_start"));
assert(js.includes('serial!==editSerial'));
const monthly=fs.readFileSync('supabase/migrations/20261128_readmap_monthly.sql','utf8');
assert(monthly.includes('unique(awardee_id,month_start,book_id)'));
assert(monthly.includes('Asia/Makassar'));
console.log('IDP and monthly READMAP contract checks: PASS');

const X=require('../idp-export-xlsx.js');const zip=X.build({goals:[{goal:'=1+1',indicator:'A & B',deadline:'2027'}]},S.sections,'Contoh','2026-07-01');assert.equal(zip[0],80);assert.equal(zip[1],75);const rows=X.makeRows({goals:[{goal:'Target'}]},S.sections,'Contoh','2026-07-01');assert(rows.some(r=>r.cells.includes('Target')));console.log('IDP XLSX export contract: PASS');

for(const p of ['idp-monitor.js','ops/idp-monitor-handler.js','api/idp-live.js','api/awardee360.js','app-awardee360-enhance.js'])new vm.Script(fs.readFileSync(p,'utf8'),{filename:p});assert(fs.readFileSync('idp.html','utf8').includes('idp-hero'));assert(fs.readFileSync('shell.html','utf8').includes('awardee-monitor-link'));assert(fs.readFileSync('api/awardee360.js','utf8').includes('readmap_monthly_items'));console.log('IDP monitoring release contracts: PASS');

for(const p of ['idp-orb-document.js','ops/idp-monitor-handler.js','idp-monitor.js','idp-workspace.js'])new vm.Script(fs.readFileSync(p,'utf8'),{filename:p});
const orbSql=fs.readFileSync('supabase/migrations/20261128_idp_orb_review.sql','utf8');
for(const t of ['idp_orb_sessions','idp_orb_reviews','idp_orb_notes'])assert(orbSql.includes('alter table public.'+t+' enable row level security'));
assert(orbSql.includes('foreign key(plan_id,revision) references public.idp_versions(plan_id,revision)'));
assert(orbSql.includes("sess.generation is distinct from p_generation"));
assert(orbSql.includes("state in ('in_review','approved')"));
assert(fs.readFileSync('idp-monitor.html','utf8').includes('orb-final'));
assert(fs.readFileSync('idp.html','utf8').includes('orb-presentation'));
assert(!fs.readFileSync('shell.html','utf8').includes('Coaching & IDP'));
assert(!fs.readFileSync('app-restore-idp.js','utf8').includes('function activate(){ensurePanel();wrapCoaching()}'));
console.log('ORB review contracts: PASS');

assert(fs.readFileSync('idp-workspace.js','utf8').includes('loadHistory(),loadOrb(true)])}finally{busy=false;applyOrbLock()}'));assert(!fs.readFileSync('app-v369-backoffice.js','utf8').includes('>Upload & Ganti Workbook</button>'));console.log('ORB navigation and workspace lock regression: PASS');

const centralSql=fs.readFileSync('supabase/migrations/20261128_idp_central_secure_login.sql','utf8');assert(centralSql.includes('extensions.crypt(p_pin,c)'));assert(centralSql.includes('expires_at>now()'));assert(centralSql.includes('grant execute on function public.idp_central_login(text)'));assert(fs.readFileSync('ops/idp-monitor-handler.js','utf8').includes('session.proxyFetch'));assert(fs.readFileSync('app-pin-policy.js','utf8').includes("secureViews.add('coaching')"));assert(fs.readFileSync('app-pin-policy.js','utf8').includes("monitor.addEventListener('click'"));assert(fs.readFileSync('gagasan-editorial-v3.css','utf8').includes('object-fit:contain!important'));console.log('Access recovery, ORB PIN and landscape cover contracts: PASS');

assert(fs.readFileSync('app-auth-rbac.js','utf8').includes("if(state?.auth&&state?.session?.kind==='pin')return;if(!s)"));assert(fs.readFileSync('app-secure.js','utf8').includes("if(state.auth&&state.session?.kind==='pin')return;applySession"));console.log('PIN and account authentication isolation: PASS');

new vm.Script(fs.readFileSync('app-unified-workspace.js','utf8'),{filename:'app-unified-workspace.js'});assert(fs.readFileSync('index.html','utf8').includes('app-unified-workspace.js'));assert(fs.readFileSync('shell.html','utf8').includes('view-workspace'));assert(fs.readFileSync('app-unified-workspace.js','utf8').includes("r.pin&&!ready()"));assert(fs.readFileSync('ops/idp-monitor-handler.js','utf8').includes("idp_live_admin"));for(const p of ['idp-monitor.html','idp.html','readmap.html','readmap-admin.html','gagasan.html'])assert(fs.readFileSync(p,'utf8').includes('favicon.svg?v=39.6'));console.log('Unified workspace, shared favicon and live access contracts: PASS');

const liveSql=fs.readFileSync('supabase/migrations/20261128_idp_live_access.sql','utf8');assert(liveSql.includes('drop trigger if exists zz_idp_orb_plan_guard'));assert(liveSql.includes('alter table public.idp_live_notes enable row level security'));assert(liveSql.includes('revoked_at is null'));assert(liveSql.includes('p.updated_at is distinct from'));assert(fs.readFileSync('idp-monitor.html','utf8').includes('central-create-link'));assert(!fs.readFileSync('idp-monitor.html','utf8').includes('central-pin-form'));assert(!fs.readFileSync('idp-monitor.js','utf8').includes('monitorOrbSession'));assert(fs.readFileSync('idp-workspace.js','utf8').includes("from('idp_live_notes')"));console.log('Continuous IDP, private share links and non-locking review contracts: PASS');

const cats=require('../ops/monitoring-categories');
assert.deepEqual(cats.aggregate('videos',{videos:[{status:'Selesai'},{status:'Sedang Belajar'}]}),{hasData:true,total:2,done:1,learning:1});
assert.deepEqual(cats.aggregate('reflection',{reflections:[{}],tahsin:[{},{}]}),{hasData:true,reflections:1,tahsin:2});
assert.equal(cats.aggregate('academic',{academic:[{semester:1,ipk:3.2},{semester:2,ipk:3.7},{semester:8,ipk:4,record_type:'rekap_1_8'}],achievements:[]}).ipk,3.7);
assert.equal(cats.aggregate('reading',{reports:[{submitted_at:'2026-11-01'}],items:[{pages_read:20},{pages_read:30}]}).pages,50);
assert.equal(cats.aggregate('coaching',{coaching:[],cases:[{status:'selesai'},{status:'aktif'}],journal:[]}).openCases,1);
assert(fs.readFileSync('idp-monitor.js','utf8').includes('categoryInfo'));assert(fs.readFileSync('idp-monitor.html','utf8').includes('back-to-roster'));assert(fs.readFileSync('app-unified-workspace.js','utf8').includes("if(key==='gagasan')"));console.log('Distinct monitoring category metrics and full-page editorial navigation: PASS');

const smooth=fs.readFileSync('idp-orb-document.js','utf8'),mon=fs.readFileSync('idp-monitor.js','utf8');assert(smooth.includes('setTimeout(flush,1600)'));assert(smooth.includes('focusout'));assert(mon.includes('const reviewDrafts=new Map()'));assert(!mon.includes('await refreshRoster();await detail(a,section,true)'));assert(mon.includes("admin?'Pengelola Palu':'Tim Pusat'"));assert(fs.readFileSync('app-unified-workspace.js','utf8').includes("b.classList.remove('active')"));console.log('Non-disruptive IDP autosave and single active navigation: PASS');

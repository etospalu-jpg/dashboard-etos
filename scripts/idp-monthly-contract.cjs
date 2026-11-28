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

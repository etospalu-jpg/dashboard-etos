const secure=require('../secure-cookie');
const mentoringJournal=require('../mentoring-journal-handler');
const ruleAnalysis=require('../rule-analysis-handler');
const attendanceEntry=require('../attendance-entry-handler');
const session=require('../server-session');
const intelligence=require('../facilitator-intelligence-handler');
const emailCenter=require('../email-center-handler');
const readmapAdmin=require('../ops/readmap-admin-handler');
const JOURNAL=new Set(['getFacilitatorJournalHub','saveFacilitatorJournalEntry','deleteFacilitatorJournalEntry','generateFacilitatorMonthlySummary','getMentoringJournal','saveMentoringJournal']);
const ATTENDANCE=new Set(['getAbsensiList','getAttendanceDetail','getAbsensiEntryOptions','saveAbsensiEntry','getAttendanceSettings','saveAttendancePeriod','deleteAttendancePeriod','saveAttendanceAgenda','deleteAttendanceAgenda']);
const ATTENDANCE_PIN_REQUIRED=new Set(['getAbsensiEntryOptions','saveAbsensiEntry','getAttendanceSettings','saveAttendancePeriod','deleteAttendancePeriod','saveAttendanceAgenda','deleteAttendanceAgenda']);
const COACHING_PIN_REQUIRED=new Set(['getCoachingList','getCoachingFacilitators','saveCoaching']);
const INTELLIGENCE=new Set(['getFacilitatorInsights','getReflectionHub']);
function deny(res,message){res.status(401);res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify({success:false,error:message}))}
module.exports=async function handler(req,res){
 const fn=String(req.body?.function||'');
 if(!session.verify(req))return deny(res,'PIN fasilitator diperlukan untuk mengakses data pembinaan.');
 if(ATTENDANCE_PIN_REQUIRED.has(fn)&&!session.verify(req))return deny(res,'PIN Superadmin diperlukan untuk mengubah data absensi.');
 if(COACHING_PIN_REQUIRED.has(fn)&&!session.verify(req))return deny(res,'PIN Superadmin diperlukan untuk mencatat coaching.');
 if(fn==='readmapAdmin')return readmapAdmin(req,res);
 if(fn==='emailCenter')return emailCenter(req,res);
 if(fn==='skiPrivate'){res.status(410);res.setHeader('Cache-Control','no-store');return res.end(JSON.stringify({success:false,error:'SKI Privat dinonaktifkan.'}))}
 if(INTELLIGENCE.has(fn))return intelligence(req,res);
 if(JOURNAL.has(fn))return mentoringJournal(req,res);
 if(fn==='analyzeAwardeeWithRules')return ruleAnalysis(req,res);
 if(ATTENDANCE.has(fn))return attendanceEntry(req,res);
 return secure(req,res);
};

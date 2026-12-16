// Controllo della settimana (ogni aggiornamento, quindi almeno ogni ora):
// 1) in che settimana del ciclo siamo (LUN1…VEN4) secondo l'ancoraggio dell'orario;
// 2) confronto con le circolari che scrivono la settimana per una data ("MARTEDI' 6 OTTOBRE 2026 – TERZA SETTIMANA"):
//    se la circolare più recente dice altro, l'ancoraggio viene corretto e il sito lo segnala;
// 3) riepilogo di ore e aule della settimana corrente e della prossima, dall'orario ufficiale.
import {cycleFor,dayPlan,shiftDate} from './timetable-core.mjs';
const MONTHS={gennaio:1,febbraio:2,marzo:3,aprile:4,maggio:5,giugno:6,luglio:7,agosto:8,settembre:9,ottobre:10,novembre:11,dicembre:12};
const ORD={prima:1,primo:1,seconda:2,secondo:2,terza:3,terzo:3,quarta:4,quarto:4,'1':1,'2':2,'3':3,'4':4,'1a':1,'2a':2,'3a':3,'4a':4};
export function weekStatements(records){
 const out=[];
 for(const r of records){const text=(r.documents||[]).map(d=>d.text||'').join('\n')+'\n'+(r.title||'');
  const re=/(?:luned|marted|mercoled|gioved|venerd)[iì]['’]?\s*(\d{1,2})\s+(gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)\s+(\d{4})\s*[–\-:,(]\s*(prima|primo|seconda|secondo|terza|terzo|quarta|quarto|[1-4]a?)\s*[°ª]?\s*settimana/gi;
  for(const m of text.matchAll(re)){const date=`${m[3]}-${String(MONTHS[m[2].toLowerCase()]).padStart(2,'0')}-${m[1].padStart(2,'0')}`;out.push({date,week:ORD[m[4].toLowerCase()],number:r.number,url:r.url,text:m[0].replace(/\s+/g,' ')});}
  const re2=/settimana\s+([1-4])\b[^.\n]{0,40}?(?:dal|da)\s+(?:luned[iì]\s+)?(\d{1,2})\s+(gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)\s+(\d{4})/gi;
  // "avrà inizio lunedì 14 dicembre (settimana 1)": anno dall'anno scolastico della circolare
  const re3=/(?:luned|marted|mercoled|gioved|venerd)[iì]['’]?\s*(\d{1,2})\s+(gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)\s*\(\s*settimana\s+([1-4])\s*\)/gi;
  const py=+String(r.published||'').slice(0,4),pm=+String(r.published||'').slice(5,7);
  if(py)for(const m of text.matchAll(re3)){const mo=MONTHS[m[2].toLowerCase()];const start=pm>=9?py:py-1;const y=mo>=9?start:start+1;const date=`${y}-${String(mo).padStart(2,'0')}-${m[1].padStart(2,'0')}`;out.push({date,week:+m[3],number:r.number,url:r.url,text:m[0].replace(/\s+/g,' ')});}
  for(const m of text.matchAll(re2)){const date=`${m[4]}-${String(MONTHS[m[3].toLowerCase()]).padStart(2,'0')}-${m[2].padStart(2,'0')}`;out.push({date,week:+m[1],number:r.number,url:r.url,text:m[0].replace(/\s+/g,' ')});}
 }
 return [...new Map(out.map(s=>[s.date,s])).values()].sort((a,b)=>a.date.localeCompare(b.date));
}
export function checkWeeks(timetable,records,events,today){
 const statements=weekStatements(records).filter(s=>s.date>=timetable.validFrom);
 const mismatches=statements.filter(s=>cycleFor(timetable,s.date).week!==s.week).map(s=>({...s,computed:cycleFor(timetable,s.date).week}));
 let corrected=null,tt=timetable;
 const latest=statements.at(-1);
 if(latest&&cycleFor(timetable,latest.date).week!==latest.week){
  // sposta l'ancoraggio di quante settimane servono perché la data dichiarata cada nella settimana giusta
  const shift=((cycleFor(timetable,latest.date).week-latest.week)%timetable.cycleWeeks+timetable.cycleWeeks)%timetable.cycleWeeks;
  tt={...timetable,anchorDate:shiftDate(timetable.anchorDate,7*shift)};
  corrected={from:timetable.anchorDate,to:tt.anchorDate,because:latest};
 }
 const monday=d=>{const x=new Date(d+'T12:00:00Z');const wd=x.getUTCDay()||7;return shiftDate(d,1-wd);};
 const weekSummary=start=>{const days=[0,1,2,3,4].map(i=>shiftDate(start,i)).map(date=>{const p=dayPlan(tt,date,events);return {date,label:['','LUN','MAR','MER','GIO','VEN'][p.cycle.weekday]+p.cycle.week,reason:p.reason,lessons:p.lessons.map(l=>({start:l.start,end:l.end,subject:l.subject,rooms:l.rooms.map(r=>r.name),changed:l.kind==='room-change',note:l.activity||l.changeReason||null}))};});return {monday:start,week:cycleFor(tt,start).week,days};};
 const thisMonday=monday(today);
 return {timetable:tt,weekCheck:{checkedAt:new Date().toISOString(),today,week:cycleFor(tt,today).week,cycleWeeks:tt.cycleWeeks,anchorDate:tt.anchorDate,statements:statements.slice(-5),mismatches,corrected,current:weekSummary(thisMonday),next:weekSummary(shiftDate(thisMonday,7))}};
}

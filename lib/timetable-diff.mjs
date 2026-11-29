// Confronto tra l'orario ufficiale appena letto e quello precedente: aule, materie e docenti cambiati.
// Serve per accorgersi subito di spostamenti decisi dalla scuola (es. classe spostata in un'aula vicina all'ingresso).
const key=d=>d.week+'-'+d.weekday;
const rooms=l=>(l?.rooms||[]).map(r=>r.name).join(' / ');
export function diffTimetable(before,after){
 if(!before?.days?.length||!after?.days?.length)return [];
 const old=new Map(before.days.map(d=>[key(d),d]));const changes=[];
 for(const d of after.days){const o=old.get(key(d));if(!o)continue;
  const periods=new Set([...d.lessons.map(l=>l.period),...o.lessons.map(l=>l.period)]);
  for(const p of [...periods].sort((a,b)=>a-b)){const n=d.lessons.find(l=>l.period===p),b=o.lessons.find(l=>l.period===p);
   if(!n&&b){changes.push({label:d.label||o.label,week:d.week,weekday:d.weekday,period:p,start:b.start,end:b.end,type:'removed',subject:b.subject,before:rooms(b),after:null});continue;}
   if(n&&!b){changes.push({label:d.label,week:d.week,weekday:d.weekday,period:p,start:n.start,end:n.end,type:'added',subject:n.subject,before:null,after:rooms(n)});continue;}
   const what=[];if(rooms(n)!==rooms(b))what.push('room');if(n.subject!==b.subject)what.push('subject');if((n.teachers||[]).join()!==(b.teachers||[]).join())what.push('teacher');
   if(what.length)changes.push({label:d.label,week:d.week,weekday:d.weekday,period:p,start:n.start,end:n.end,type:what.join('+'),subject:n.subject,subjectBefore:b.subject,before:rooms(b),after:rooms(n),teachersBefore:b.teachers,teachers:n.teachers});
  }}
 return changes;
}
// Riassunto leggibile: se tante ore passano dalla stessa aula a un'altra, è un cambio di aula della classe.
export function summarizeChanges(changes){
 const moves=new Map();for(const c of changes.filter(c=>c.type.includes('room'))){const k=c.before+'→'+c.after;moves.set(k,(moves.get(k)||0)+1);}
 const big=[...moves].filter(([,n])=>n>=4).map(([k,n])=>{const [a,b]=k.split('→');return 'La classe passa da '+a+' a '+b+' ('+n+' ore)';});
 const rest=changes.filter(c=>!big.some(s=>c.type.includes('room')&&s.includes(c.before+' a '+c.after)));
 return [...big,...rest.slice(0,8).map(c=>c.label+' '+c.start+' '+c.subject+': '+(c.type==='removed'?'ora tolta':c.type==='added'?'ora aggiunta in '+c.after:c.type.includes('room')?c.before+' → '+c.after:c.type.includes('subject')?c.subjectBefore+' → '+c.subject:'cambio docente'))];
}

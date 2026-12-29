import {audienceFor,audiencesFor,isStudentEvent} from './audience.mjs';
import {locationChangesFor,mainDates} from './location-changes.mjs';
import {practicalFor,tidy} from './practical.mjs';
import {repairText,buildVocabulary,useVocabulary} from './text-repair.mjs';
// Il CORSO serale (non gli orari di sera: un consiglio di classe alle 18 resta).
export const SERALE_COURSE=/\b(?:corso|corsi|percorso|percorsi|classi|classe|studenti|alunni|indirizzo|orario|sezione)\s+(?:del\s+|dei\s+|di\s+)?serale\b|\bserale\s+(?:tecnologico|professionale)\b|\bSR1\b|secondo livello|second[oa] periodo didattico|\bdel serale\b|\bal serale\b/i;
import {schoolBreaksFor,closureEvents} from './school-breaks.mjs';
const C5J_TEXT=/(?:^|[^A-Za-z0-9])(?:5\s*J|V\s*J)(?![A-Za-z0-9])/;
const monthNames=['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'];
export const normalize=s=>String(s||'').normalize('NFKC').replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
// "5J", "5^J", "V J", "VJ". Con la V romana servono maiuscole vere ("va esercitato" non è la 5A)
// e "VT" è la sigla della scuola ("150 anni VT"), non una classe, se non è preceduta da "classe".
export function classesIn(text){const raw=normalize(text);const s=raw.toUpperCase();const found=new Set();
 // Cifra staccata dalla lettera ("5 A"): lettera maiuscola vera, non un'abbreviazione ("art. 5 L. 71/2017")
 // né parte di una frase ("da 5 a 15 giorni", "gradi 5 e 8"). "VI" è il numero romano 6 (la scuola scrive "5I").
 const before=i=>raw.slice(Math.max(0,i-14),i);
 for(const m of s.matchAll(/\b5\s*([°^ª]?)\s*([A-Z])\b/g)){const orig=raw.slice(m.index,m.index+m[0].length);const spaced=/^5\s+[A-Za-z]$/.test(orig);
  if(spaced&&(!/[A-Z]$/.test(orig)||raw[m.index+m[0].length]==='.'||/(?:art|artt|comma|lett|n|nn|punto|cap|par|pag)\.?\s*$/i.test(before(m.index))))continue;found.add('5'+m[2]);}
 for(const m of raw.matchAll(/\bV\s*[°^ª]?\s*([A-Z])\b/g)){if((m[1]==='T'||m[1]==='I')&&!/class[ei]\s*$/i.test(before(m.index)))continue;if(/(?:capo|titolo|art|parte|sezione|allegato|all)\.?\s*$/i.test(before(m.index)))continue;found.add('5'+m[1]);}
 return [...found].sort();}
export function category(text){const s=text.toLowerCase().replace(/test\s+d['’]\s?ingresso|prov[ae]\s+d['’]\s?ingresso/g,'test iniziale');if(/rettifica|annull|rinvi|posticip/.test(s))return 'Rettifiche';if(/anticipat|orario|ingresso|uscita.{0,30}ore|sospensione.{0,30}lezion/.test(s))return 'Orario';if(/\baul[ae]\b|interdizione.{0,30}(?:local|palestr)/.test(s))return 'Aule';if(/pcto|\bfsl\b|scuola.lavoro|formazione scuola/.test(s))return 'PCTO / FSL';if(/cinema|cinematograf|teatro|teatrale|spettacolo|film/.test(s))return 'Cinema e teatro';if(/visita|uscita didattica|viaggio|escursione/.test(s))return 'Uscite';if(/orientamento|universit|consapevolmente/.test(s))return 'Orientamento';if(/sciopero|assemblea/.test(s))return 'Assemblee e scioperi';return 'Scuola';}
export function datesIn(text,published){
 let s=normalize(text);for(const name of monthNames)s=s.replace(new RegExp('\\b'+name.split('').join('\\s*')+'\\b','gi'),name);s=s.replace(/\b2\s*0\s*(\d)\s*(\d)\b/g,'20$1$2').replace(/(\d)\.(?=[a-z])/gi,'$1 ').replace(new RegExp('('+monthNames.join('|')+')\\.','gi'),'$1 ').replace(new RegExp('\\b([0-3])\\s+([0-9])(?=\\s+(?:'+monthNames.join('|')+'))','gi'),'$1$2');const out=[]; const py=+published.slice(0,4),pm=+published.slice(5,7);const schoolStart=pm>=9?py:py-1;
 function add(m,d,mo,year,inferred){let y=year?+year:(mo>=9?schoolStart:schoolStart+1);if(y<100)y+=2000;const iso=`${y}-${String(mo).padStart(2,'0')}-${String(d).padStart(2,'0')}`;const date=new Date(iso+'T12:00:00Z');if(date.getUTCFullYear()!==y||date.getUTCMonth()+1!==mo||date.getUTCDate()!==+d||y<schoolStart||y>schoolStart+1||iso>(schoolStart+1)+'-08-31')return;const context=s.slice(Math.max(0,m.index-95),m.index+m[0].length+150);if(/Messina,?\s*$/i.test(s.slice(Math.max(0,m.index-15),m.index)))return;if(/(?:decreto|legge|D\.Lgs|DPR|prot\.)[^.]{0,45}$/i.test(s.slice(Math.max(0,m.index-55),m.index)))return;out.push({date:iso,context,inferred});}
 for(const m of s.matchAll(/\b(\d{1,2})[./-](\d{1,2})[./-](20\d{2}|\d{2})\b/g))add(m,+m[1],+m[2],m[3],false);
 // Elenchi di giorni con lo stesso mese, anche con le classi tra parentesi:
 // "I giorni 10 (classi Terze…) e 11 (classi Quinte) dicembre", "10, 11 e 12 dicembre", "il 10 e l'11 dicembre".
 // Le parentesi che contengono esse stesse l'elenco ("SETTIMANA DELLO STUDENTE (14, 15, 16, 21 Dicembre)") restano lette.
 {const monthRe=monthNames.join('|');const ownList=new RegExp('^\\s*\\d{1,2}(?:\\s*(?:,|e|ed)\\s*(?:l[\'’]\\s*)?\\d{1,2})+\\s+(?:'+monthRe+')','i');
  const flat=s.replace(/\(([^()]{0,140})\)/g,(m,inner)=>ownList.test(inner)?' '+inner+' ':' '.repeat(m.length));
  for(const m of flat.matchAll(new RegExp('\\b(\\d{1,2})((?:\\s*(?:,|e|ed)\\s*(?:l[\'’]\\s*)?\\d{1,2}){1,6})\\s+('+monthRe+')(?:\\s+(20\\d{2}))?','gi'))){
   const mo=monthNames.indexOf(m[3].toLowerCase())+1;if(mo<1)continue;const nums=[m[1],...m[2].match(/\d{1,2}/g)];for(const n of nums)add(m,+n,mo,m[4],false);}}
 const re=new RegExp('\\b(\\d{1,2})\\s+('+monthNames.join('|')+')\\s*(20\\d{2})?\\b','gi');
 for(const m of s.matchAll(re))add(m,+m[1],monthNames.indexOf(m[2].toLowerCase())+1,m[3],!m[3]);
 return [...new Map(out.map(x=>[x.date,x])).values()].sort((a,b)=>a.date.localeCompare(b.date));
}
function excerpt(text,title){let s=text.replace(/([^.:;!?])\n(?=(?:Si |Con la presente|Gli |Le |I |Il |In occasione))/g,'$1. ').replace(/\n/g,' ');const at=s.search(/(?:Oggetto|OGGETTO)\s*:/);if(at>=0)s=s.slice(at+8);else {const at2=s.search(/(?:Si comunica|Si informano|Si invitano|Con la presente|Gli studenti|Le classi)/i);if(at2>=0)s=s.slice(at2);else s=title;}return tidy(repairText(normalize(s)),460);}
const until=c=>c.openEnd?' fino al termine dell’evento':' alle '+c.end;
export function analyze(record,role=audienceFor(record)){
 const full=record.documents.map(d=>d.text).join('\n');const text=record.title+'\n'+full;const classes=classesIn(text);const fifth=/\bquint[aei]\b|classi\s+(?:5[°^ª]?|V)\s*(?:[,.;:]|$)/i.test(text);
 const header=full.split(/oggetto/i)[0];const audience=record.title+' '+[...header.matchAll(/\bclass[ei]\b[\s\S]{0,300}/gi)].map(m=>m[0]).join(' ');// Tabelle che elencano solo classi dalla prima alla quarta ('Gruppo 1 3N - 3J - 3O', '3DCOL - 4DCOL'): non sono per la 5J.
 const listedOthers=new Set([...full.matchAll(/\b([1-4][A-Z]{1,5})\b/g)].map(m=>m[1]));
 const explicitOther=listedOthers.size>=3&&!classes.length&&!fifth&&!/tutte\s+le\s+classi/i.test(text)||/\b[1-4]\s*[°^ª]?\s*[A-Z]\b/.test(audience)||/\bclass[ei]\s+(?:I{1,3}|IV)\s?[A-Z]\b/.test(audience)||(/class[ei].{0,30}(?:prim[ae]|second[ae]|terz[ae]|quart[ae])/i.test(audience)&&!/quint/i.test(audience));
 const general=/tutt[ei]\s+(?:gli\s+|le\s+|i\s+|dell[ae]\s+)?(?:student|alunn|classi)|inter[oa]\s+(?:istituto|scuola)|comunità scolastica|sciopero generale|sospensione.{0,40}(?:lezion|didattic)/i.test(text);
 const operational=/uscita anticipata|variazione.{0,40}orario|cambio.{0,20}aul|sciopero|assemblea|sospensione|evacuazione/i.test(text);
 const relevant=classes.length>0||fifth||general||operational||record.documents.some(d=>d.error);
 let scope=classes.includes('5J')?'5J':classes.length?'Altre quinte':fifth?'Quinte':general&&!explicitOther?'Generale':'Da verificare';
 const staffOnly=/neoassunt|personale docente|collegio dei docenti|bilancio.{0,30}competenze|nomina.{0,50}docent|commissione di valutazione|formazione.{0,30}docenti/i.test(record.title)&&!classes.length;
 if(staffOnly)scope='Personale';
 if(record.serale)scope='Serale';
 if(!classes.length&&explicitOther)scope='Altre classi';
 if(role.representative&&scope==='Da verificare'&&!classes.length)scope='Generale';
 if(role.studentRelevant&&scope==='Da verificare'&&!classes.length&&!/plesso|majorana|viale giostra/i.test(record.title)&&/agli\s+(?:alunni|studenti)|alle\s+famiglie/i.test(header))scope='Generale';
 const cat=category(record.title);const titleDates=datesIn(record.title,record.published);
 let dates=titleDates.length?titleDates:datesIn(full,record.published).filter(d=>/giorn|luned|marted|mercoled|gioved|venerd|sabato|domenica|ore\b|entro|scadenz|incontr|dal\b|al\b|data|svolger|terr[àa]|previst|calendar|partenza/i.test(d.context));
 const multiple=dates.length>8; if(multiple)dates=[];
 const issues=record.documents.filter(d=>d.error).map(d=>d.error);if(!record.documents.length)issues.push('Nessun allegato PDF trovato');if(multiple)issues.push('Calendario complesso: consulta le tabelle del PDF');
 const summary=excerpt(full,record.title);
 const snippets=full.split('\n').filter((line,i,lines)=>/\b(?:5\s*J|V\s*J)\b/i.test(line)).slice(0,8).map(normalize);
 // Righe intorno a ogni menzione della 5J (titoletto, orario, aula): servono a capire dove e quando va la classe.
 const allLines=full.split('\n').map(normalize).filter(Boolean);
 const around5J=allLines.flatMap((l,i)=>/\b(?:5\s*J|V\s*J)\b/i.test(l)?[allLines.slice(Math.max(0,i-8),i+3).join('\n')]:[]).slice(0,4);
 const id=record.url.split('/').filter(Boolean).at(-1);
 let events=dates.map((d,i)=>({id:id+'-'+d.date,title:record.title,date:d.date,category:cat,scope,classes,number:record.number,url:record.url,summary,context:d.context,confidence:'Da verificare',inferred:d.inferred,time:null}));
 if(cat==='Orario'&&classes.includes('5J')){
  let lastHeading=null;
  for(const line of full.split('\n')){const normalized=line.replace(/(\d)\s+(\d)(?=\s*[:.])/g,'$1$2');const tm=normalized.match(/\b([01]?\d|2[0-3])\s*[:.]\s*([0-5]\d)\b/);if(/(?:uscita|ingresso|entrata).{0,45}ore/i.test(normalized)&&tm)lastHeading={time:tm[1].padStart(2,'0')+':'+tm[2],line:normalized};else if(lastHeading&&classesIn(line).includes('5J')){events=events.map(e=>({...e,time:lastHeading.time,context:lastHeading.line+' · '+line,confidence:'Riga per la 5J',title:/uscita/i.test(lastHeading.line)?'Uscita anticipata · 5J':record.title,summary:'5J: '+lastHeading.line+'. '+summary}));lastHeading=null;}}
 }
 // Tables with date headings must assign each class to its own row, never to every date.
 if(/consigli(?:o)? di classe/i.test(record.title)){
  const tableEvents=[];
  for(const doc of record.documents){if(!/Calendario Consigli/i.test(doc.text)&&!/^\s*\d{1,2}[.:]\d{2}\s+(?:V\s?[A-Z]|5\s?[A-Z])/m.test(doc.text))continue;let current=null;
   for(const line of doc.text.split('\n')){const heading=datesIn(line,record.published);if(heading.length===1)current=heading[0];const rowClasses=classesIn(line);const tm=line.match(/\b([01]?\d|2[0-3])[.:]([0-5]\d)\b/);if(current&&rowClasses.length&&tm)for(const cl of rowClasses)tableEvents.push({id:id+'-'+cl+'-'+current.date,title:'Consiglio di classe · '+cl,date:current.date,category:cat,scope:cl==='5J'?'5J':'Altre quinte',classes:[cl],number:record.number,url:record.url,summary,context:line,confidence:'Riga del calendario',inferred:current.inferred,time:tm[1].padStart(2,'0')+':'+tm[2],series:'consiglio-'+cl});}
  }
  if(tableEvents.length)events=tableEvents;
  else if(classes.length>1){events=[];issues.push('La tabella dei consigli richiede un controllo: data della singola classe non attribuibile automaticamente');}
 }
 if(/calendario/i.test(record.title)&&!/consigli(?:o)? di classe/i.test(record.title)){
  const tableEvents=[];const family=/allineamento/i.test(record.title)?'allineamento':null;
  for(const doc of record.documents){let activeClasses=[];let inCalendar=false;
   for(const line of doc.text.split('\n')){
    if(/^CALENDARIO\b/i.test(line))inCalendar=true;
    if(inCalendar&&/^Classi\b/i.test(line)&&classesIn(line).length)activeClasses=classesIn(line);
    const rowDates=datesIn(line,record.published);const tm=line.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
    if(inCalendar&&activeClasses.length&&rowDates.length===1&&tm){for(const cl of activeClasses)tableEvents.push({id:id+'-'+cl+'-'+rowDates[0].date,title:(family?'Corso di allineamento E-mobility':record.title)+' · '+cl,date:rowDates[0].date,category:cat,scope:cl==='5J'?'5J':'Altre quinte',classes:[cl],number:record.number,url:record.url,summary,context:line,confidence:'Riga del calendario',inferred:rowDates[0].inferred,time:tm[1].padStart(2,'0')+':'+tm[2],series:family?family+'-'+cl:null});}
   }
  }
  if(tableEvents.length)events=tableEvents;
 }
 // Solo diurno: nelle circolari miste scarta le date che riguardano solo il corso serale
 // (l'intestazione "metf0275050 serale" non conta).
 const around=t=>{const c=String(t||'');const pos=Math.min(95,c.length);const st=Math.max(c.lastIndexOf('. ',pos),c.lastIndexOf(': ',pos))+1,en=c.indexOf('. ',pos);return c.slice(st,en<0?c.length:en);};
 const onlySerale=t=>{let c=around(t);c=c.replace(/metf\d+\s*serale|Corso Serale:\s*Tecnologico e Professionale/gi,'');return SERALE_COURSE.test(c)&&!/diurn/i.test(c);};
 events=events.filter(e=>e.series?.startsWith('consiglio-')||/\b5\s?J\b/.test(around(e.context))||!onlySerale(e.context));
 // Calendari a righe ("Giovedì 17 dicembre 2026: Test … per le classi TERZO PERIODO SERALE"): conta la riga di quel giorno.
 // Solo serale → la data si scarta; solo altre classi (prime…quarte) → non è per la 5J.
 {const dayLines=full.split('\n').map(normalize).filter(Boolean);
  events=events.flatMap(e=>{if(e.series)return [e];const d=+e.date.slice(8),mo=monthNames[+e.date.slice(5,7)-1];
   const hits=dayLines.filter(l=>new RegExp('(?:^|\\W)0?'+d+'\\s+'+mo+'\\b','i').test(l)&&/\bclass[ei]\b/i.test(l));if(hits.length!==1)return [e];
   const who=hits[0].slice(hits[0].search(new RegExp('0?'+d+'\\s+'+mo,'i')));const ours=/quint|\b5\s?J\b|\bV\s?J\b|tutt[ei]|diurn/i.test(who);if(ours)return [e];
   if(/serale|\bperiodo\b/i.test(who))return [];
   if(/\b(?:prim|second|terz|quart)[ae]\b/i.test(who))return [{...e,scope:'Altre classi',context:'Solo per: '+who+'. '+e.context}];
   return [e];});}
 events=role.studentRelevant?events.filter(isStudentEvent).map(e=>({...e,studentRelevant:true,representative:role.representative,representativeKind:role.representativeKind,representativeActions:role.representativeActions,...(role.representative&&!e.series?{time:e.time||(record.title.match(/ore\s+([01]?\d|2[0-3])[.:]([0-5]\d)/i)?.slice(1).map((v,i)=>i===0?v.padStart(2,'0'):v).join(':')||null)}:{})})):[];
 if(role.representative&&/comitato studentesco/i.test(record.title)){const line=role.representativeActions.find(s=>/classi\s+III.{0,20}IV.{0,15}V\b/i.test(s));const tm=line?.match(/Dalle\s+(\d{1,2})[.:](\d{2})/i);if(tm)events=events.map(e=>({...e,time:tm[1].padStart(2,'0')+':'+tm[2],context:line,confidence:'Fascia per le classi quinte'}));}
 // Circolari divise per plesso ("GIORNO 19/11/2026 – PLESSO VERONA-TRENTO"): ogni data vale solo per il suo plesso.
 // La 5J è nella sede centrale Verona Trento; "le restanti classi" e "tutte le classi" includono anche la 5J.
 const plessoNotes={};
 {const flat=normalize(full);const heads=[...flat.matchAll(/GIORNO\s+(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(20\d{2})\s*[–-]\s*PLESSO\s+([A-ZÀ-Ú][A-ZÀ-Ú\s-]{3,30}?)(?=\s+[a-z]\)|\s+[A-Z][a-z])/g)];
  heads.forEach((h,i)=>{const date=`${h[3]}-${h[2].padStart(2,'0')}-${h[1].padStart(2,'0')}`;const plesso=h[4].trim();const section=flat.slice(h.index+h[0].length,i+1<heads.length?heads[i+1].index:flat.length);const ours=/VERONA/i.test(plesso);
   const listed=classesIn(section.split(/\b[b-z]\)\s/)[0]).includes('5J')||/\b5\s?J\b/.test(section);
   const rest=/restanti classi|tutte le classi(?! del plesso Majorana)/i.test(section);const dismissed=/classi saranno sciolte|faranno rientro|uscita anticipata/i.test(section);
   const streaming=section.match(/restanti classi seguiranno[^;.]*(?:streaming|diretta)[^;.]*/i)?.[0];const startTime=section.match(/Alle ore\s+(\d{1,2})[.:](\d{2})/i);
   events=events.map(e=>{if(e.date!==date)return e;
    if(!ours){plessoNotes[date]='Solo per il plesso '+plesso.toLowerCase().replace(/(^|[\s-])\S/g,c=>c.toUpperCase())+': non riguarda la 5J (sede Verona Trento).';return {...e,scope:'Altre classi',title:'Assemblea di Istituto · solo plesso '+plesso.toLowerCase().replace(/(^|[\s-])\S/g,c=>c.toUpperCase()),context:'Solo per il plesso '+plesso+': non riguarda la sede Verona Trento.'};}
    if(!(listed||rest))return e;
    plessoNotes[date]=(listed?'La 5J va in palestra':'La 5J non è nell’elenco della palestra: segue l’assemblea in diretta streaming (YouTube) dall’aula del secondo modulo')+(startTime?', inizio alle '+startTime[1]+':'+startTime[2]:'')+'.'+(dismissed?' Al termine dell’assemblea tutte le classi sono sciolte: si esce prima. L’ora di fine non è indicata nella circolare.':'');
    return {...e,representative:false,representativeKind:null,representativeActions:[],scope:'5J',classes:[...new Set([...e.classes,'5J'])],time:startTime?startTime[1].padStart(2,'0')+':'+startTime[2]:e.time,title:'Assemblea di Istituto'+(dismissed?' · uscita al termine':''),context:plessoNotes[date],confidence:'Sezione del plesso Verona Trento'};});
  });
  if(heads.length&&events.some(e=>e.scope==='5J'))scope='5J';
 }
 // Classi per giorno scritte tra parentesi: "10 (classi Terze, Quarte e Quinta I) e 11 (classi Prime, Seconde e Quinte)".
 // La 5J è inclusa se la parentesi nomina la 5J, "Quinte"/"classi quinte" o "tutte le classi"; altrimenti quel giorno non è per noi.
 {const flat=normalize(full);const perDay={};
  for(const m of flat.matchAll(/\b(\d{1,2})\s*\(([^()]{3,140})\)/g))if(/class|prim|second|terz|quart|quint|\b[1-5]\s?[A-Z]\b/i.test(m[2]))perDay[+m[1]]=m[2];
  if(Object.keys(perDay).length)events=events.map(e=>{const txt=perDay[+e.date.slice(8)];if(!txt)return e;
   const ours=/\b5\s?J\b|\bquinte\b|tutte le classi/i.test(txt);
   return ours?{...e,scope:e.scope.startsWith('Altre')?'Quinte':e.scope,classes:[...new Set([...(e.classes||[]),'5J'])],context:'Per la 5J: '+txt+'. '+e.context}
              :{...e,scope:'Altre classi',context:'Solo per: '+txt+'. '+e.context};});}
 let restPlace=null;
 // "Le restanti classi …": se la 5J non è negli elenchi espliciti, è tra le restanti (es. assemblea seguita in diretta dall'aula).
 {const flat=normalize(full);const rest=flat.match(/(?:le\s+)?(?:restanti|altre)\s+classi\s+(?:seguiranno|resteranno|rimarranno|parteciperanno|assisteranno)[^.;]{0,200}/i);
  if(rest&&!/\b5\s?J\b|\bV\s?J\b/.test(flat)&&!Object.keys(plessoNotes).length){
   const start=flat.match(/\bAlle(?:\s+ore)?\s+(\d{1,2})[.:](\d{2})/i);const dismissed=/classi saranno sciolt|saranno sciolt[ei]|uscita anticipata/i.test(flat);
   const where=rest[0].replace(/^(?:le\s+)?(?:restanti|altre)\s+classi\s+/i,'').replace(/\b(?:1I|Il|lI|11)(?=\s+modulo\b)/g,'II').trim();
   restPlace=/II\s+modulo/i.test(where)?'aula del II modulo'+(/youtube|streaming|diretta/i.test(where)?' (diretta YouTube)':''):/propri[ea]\s+aul/i.test(where)?'la propria aula'+(/youtube|streaming|diretta/i.test(where)?' (diretta)':''):null;
   events=events.map(e=>{if(e.date<record.published)return e;plessoNotes[e.date]='La 5J non è negli elenchi: è tra le restanti classi, che '+where+(start?' (inizio alle '+start[1]+':'+start[2]+')':'')+'.'+(dismissed?' Al termine tutte le classi sono sciolte: si esce prima. L’ora di fine non è indicata.':'');
    return {...e,scope:'5J',classes:[...new Set([...(e.classes||[]),'5J'])],time:e.time||(start?start[1].padStart(2,'0')+':'+start[2]:null),context:plessoNotes[e.date]+' '+e.context};});
   if(events.some(e=>e.scope==='5J'))scope='5J';}}
 // Evento della scuola trasmesso in diretta: le classi elencate vanno in palestra/aula magna, le altre
 // (5J compresa, se non è negli elenchi) lo seguono dalla propria aula. Vale solo per il giorno dell'evento
 // ("giovedì 17 dicembre … si terrà"), non per prove o scadenze citate nella stessa circolare.
 {const flat=normalize(full);const head=full.split(/oggetto\s*:/i)[0];
  if(!restPlace&&!Object.keys(plessoNotes).length&&classes.length&&!classes.includes('5J')&&!C5J_TEXT.test(flat)&&/diretta|streaming|\blive\b/i.test(flat)&&/agli\s+alunni|agli\s+studenti/i.test(head)&&!classesIn(head).length){
   const main=mainDates(flat,record.published,datesIn);const mainDays=new Set(main.length?main:events.map(e=>e.date));
   const note='La 5J non è negli elenchi: segue l’evento in diretta dalla propria aula.';
   events=events.map(e=>{if(!mainDays.has(e.date)||e.date<record.published)return e;plessoNotes[e.date]=note;
    return {...e,scope:'5J',classes:[...new Set([...(e.classes||[]),'5J'])],context:note+' '+e.context};});
   if(events.some(e=>e.scope==='5J'))scope='5J';}}
 // Assemblee di Istituto e scioperi riguardano tutta la classe, anche se nella circolare compaiono
 // i rappresentanti: non vanno nascosti come "riunione solo per rappresentanti".
 if(/assemblea d[i']\s*istituto|sciopero|settimana dello studente|autogestion|cogestion/i.test(record.title))events=events.map(e=>({...e,representative:false,representativeKind:null,representativeActions:[]}));
 // Sciopero: titolo chiaro al posto di "SCIOPERO.GENERALE.VENERDÌ.20.NOVEMBRE. 2026 CIB.UNICOBAS".
 if(/sciopero/i.test(record.title)&&!/assemblea sindacale/i.test(record.title)){
  const kind=/generale/i.test(record.title)?'Sciopero generale':'Sciopero';
  const union=(record.title.match(/\b(?:CIB[.\s]*UNICOBAS|COBAS|USB|CUB|FLC\s*CGIL|CGIL|CISL|UIL|SNALS|GILDA|ANIEF|SAESE|USI[-\s]?CIT|USI|CSLE)\b[^,;]*/i)?.[0]||'').replace(/\./g,' ').replace(/\s+/g,' ').trim();
  events=events.map(e=>({...e,title:kind+(union?' ('+union+')':'')+' · lezioni non garantite',time:null}));
 }
 // Uscite anticipate: massima importanza, qualunque sia il motivo.
 const exitTimeIn=t=>String(t||'').match(/(?:usciranno|uscita anticipata|termineranno|sciolt[ei]|concluderanno|lasceranno)[^.;]{0,60}?(?:alle\s+ore|alle|ore)\s+(\d{1,2})[.:,](\d{2})/i);
 const EXIT=/uscit[ae]\s+anticipat|usciranno\s+(?:alle|dopo|al termine|anticipatamente)|(?:classi|alunni|studenti)\s+(?:saranno|verranno)\s+sciolt|(?:saranno|sono|verranno)\s+sciolt[ei]|si esce prima|scioglimento\s+delle\s+classi|termine\s+anticipato\s+delle\s+lezioni|lezioni\s+(?:termineranno|si concluderanno|si chiuderanno)\s+(?:alle|dopo)|fine\s+anticipata|faranno\s+rientro\s+(?:alle|presso le)\s+(?:proprie|loro)\s+(?:dimore|abitazioni|case)|rientreranno\s+(?:autonomamente\s+)?(?:presso\s+)?(?:le\s+)?(?:proprie|loro)\s+(?:abitazioni|case|dimore)|riduzione\s+(?:dell['’]\s?)?orario|orario\s+ridotto/i;
 // Per la 5J le uscite anticipate arrivano da assemblee e scioperi: il motivo va nell'etichetta.
 const reason=/sciopero/i.test(record.title)&&!/assemblea sindacale/i.test(record.title)?'Sciopero':/assemblea d[i'’]\s*istituto|assemblea di classe|assemblea studentesca/i.test(record.title)?'Assemblea':/assemblea sindacale/i.test(record.title)&&/uscit|alunni|studenti|classi/i.test(record.title)?'Assemblea sindacale':null;
 events=events.map(e=>{const mine=!/Altre/.test(e.scope);const txt=around(e.context)+' '+(plessoNotes[e.date]||'');
  if(reason&&mine){const t=exitTimeIn(txt)||(new Set(events.map(x=>x.date)).size===1?exitTimeIn(normalize(full)):null);
   return {...e,earlyExit:true,exitReason:reason,exitCertain:reason==='Assemblea'||EXIT.test(txt),exitTime:t?t[1].padStart(2,'0')+':'+t[2]:null};}
  if(!EXIT.test(txt)||!mine&&!plessoNotes[e.date])return e;
  // uscite che non riguardano tutta la 5J: altro plesso o permessi individuali (pendolari, singoli alunni)
  if(/plesso\s+majorana/i.test(record.title)&&!/verona/i.test(record.title)||/pendolar|singol[oi] alunn|su richiesta (?:della famiglia|dei genitori)/i.test(record.title+' '+txt))return e;
  const t=exitTimeIn(txt)||(new Set(events.map(x=>x.date)).size===1?exitTimeIn(normalize(full)):null);
  return {...e,earlyExit:true,exitReason:/assemblea/i.test(txt)?'Assemblea':/sciopero/i.test(txt)?'Sciopero':null,exitCertain:true,exitTime:t?t[1].padStart(2,'0')+':'+t[2]:null};});
 // "Al termine dello spettacolo/dell'evento le classi saranno sciolte" vale per i giorni dell'evento (non per le scadenze),
 // anche se la frase è lontana dalla data. Per chi partecipa: uscita anticipata.
 {const flat=normalize(full);const end=flat.match(/al\s+termine(?:\s+(?:dello\s+spettacolo|della\s+proiezione|del(?:l['’]\s*)?\s*(?:evento|film|incontro|manifestazione|assemblea|attivit[aà]|iniziativa|convegno|conferenza|visita|uscita|mattinata)))?[^.;]{0,40}?(?:classi|alunni|studenti)?\s*(?:saranno|verranno)\s+sciolt[ei]/i);
  if(end){const DEAD=/entro|non oltre|scadenza|versare|accreditat|pago\s*-?\s*pa|autorizzazion/i;const opt=/partecipant|aderent|adesione|iscritt|quota|biglietto/i.test(flat);const main=mainDates(flat,record.published,datesIn);
   events=events.map(e=>{if(e.earlyExit||/Altre/.test(e.scope)||main.length&&!main.includes(e.date))return e;const ctx=normalize(e.context||'');const near=ctx.match(new RegExp('[^.]{0,120}\\b0?'+(+e.date.slice(8))+'\\b[^.]{0,120}'))?.[0]||ctx;if(DEAD.test(near)&&!/avr[aà] luogo|si terr[aà]|si svolger[aà]/i.test(near))return e;
    return {...e,earlyExit:true,exitReason:reason||'Fine evento',exitCertain:!opt,exitTime:null,exitNote:opt?'Solo per chi partecipa: al termine dell’evento le classi sono sciolte.':'Al termine dell’evento le classi sono sciolte.'};});}}
 const roomChanges=locationChangesFor(record,{scope,classes,events},datesIn);
 if(roomChanges.length)events=events.map(e=>{const rc=roomChanges.filter(c=>c.date===e.date);if(!rc.length)return e;const first=[...rc].sort((a,b)=>a.start.localeCompare(b.start))[0];
  return {...e,roomChanges:rc,time:e.time||first.start,scope:rc.some(c=>c.how)?'5J':e.scope,classes:rc.some(c=>c.how)?[...new Set([...(e.classes||[]),'5J'])]:e.classes,place5J:rc.map(c=>c.newRoom+' ('+c.start+'–'+(c.openEnd?'fine evento':c.end)+')').join(' · ')};});
 return {id,around5J,url:record.url,title:record.title,number:record.number,published:record.published,checkedAt:record.checkedAt,classes,scope,category:cat,summary,practical:(()=>{const p=practicalFor(record,{title:record.title,events,...role},datesIn);if(restPlace)p.where='5J: '+restPlace+(p.where&&!/^Non/.test(p.where)?' · Evento: '+p.where:'');
  // Se la circolare dice dove e quando va la 5J, il riassunto lo mette in primo piano.
  const mine=roomChanges.filter(c=>c.how);if(mine.length){const label=d=>new Intl.DateTimeFormat('it-IT',{weekday:'long',day:'numeric',month:'long',timeZone:'Europe/Rome'}).format(new Date(d+'T12:00:00Z')).replace(/^./,x=>x.toUpperCase());
   const missing='Non specificato nella circolare.';const places=[...new Set(mine.map(c=>c.newRoom))];
   p.where='5J: '+places.join(' · ')+(p.where&&p.where!==missing&&!places.some(pl=>p.where.includes(pl.replace(/ \(.*\)$/,'')))?' · Evento: '+p.where:'');
   const byDay=new Map();for(const c of mine){byDay.set(c.date,[...(byDay.get(c.date)||[]),c]);}
   // Giorni con lo stesso programma raccolti insieme: "Lunedì 14, martedì 15 e mercoledì 16 dicembre: 5J dalle … in Palestra, dalle … in A29".
   const slot=cs=>'5J '+[...cs].sort((a,b)=>a.start.localeCompare(b.start)).map(c=>'dalle '+c.start+until(c)+(places.length>1?' in '+c.newRoom:'')).join(', ');const groups=new Map();for(const [d,cs] of byDay){const k=slot(cs);groups.set(k,[...(groups.get(k)||[]),d]);}
   const dayList=ds=>{const parts=ds.map((d,k)=>{const w=label(d).split(' ');const sameMonth=k<ds.length-1&&ds[k+1].slice(5,7)===d.slice(5,7);return (k?w[0].toLowerCase():w[0])+' '+w[1]+(sameMonth?'':' '+w.slice(2).join(' '));});return parts.length>1?parts.slice(0,-1).join(', ')+' e '+parts.at(-1):parts[0];};
   p.when=[...groups].map(([k,ds])=>ds.length>1?dayList(ds)+': '+k:label(ds[0])+', '+k).join(' · ')+(p.when&&p.when!==missing&&![...byDay.keys()].every(d=>p.when.includes(label(d).split(' ').slice(1).join(' ')))?' · '+p.when:'');
   if(mine.some(c=>c.how==='moduli-tabella')){const flat=normalize(full);const pick=re=>flat.split(/(?<=[.;])\s+|\s(?=\d\)\s)/).find(x=>re.test(x))?.replace(/^\d\)\s*/,'').trim();
    const perMod=[...new Map(mine.map(c=>[c.start+c.end+c.newRoom,c])).values()].sort((a,b)=>a.start.localeCompare(b.start)).map(c=>'dalle '+c.start+until(c)+' in '+c.newRoom).join(', ');
    const pause=flat.match(/\binterruzione\s+(?:durante|nei|il|per)[^.;]{3,220}/i)?.[0];
    p.action=['La 5J segue l’orario sostitutivo: '+perMod+'.',pick(/lezione\s+regolare/i),pause&&tidy(pause.replace(/\s*\([^()]*\)\s*$/,''),200)+(/\.$/.test(pause)?'':'.')].filter(Boolean).map(x=>x.replace(/[;,]\s*$/,'.')).join(' ');}
   for(const [d,cs] of byDay)p.byDate[d]='La 5J '+cs.map(c=>'dalle '+c.start+until(c)+' è in '+c.newRoom).join('; poi ')+'.'+(p.byDate[d]&&!/^\w+ \d/.test(p.byDate[d])?' '+p.byDate[d]:'');}for(const [d,t] of Object.entries(plessoNotes)){p.byDate[d]=t;const label=new Intl.DateTimeFormat('it-IT',{day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Rome'}).format(new Date(d+'T12:00:00Z'));p.when=p.when.split(' · ').map(x=>x.includes(label)?x+(/^Solo/.test(t)?' ('+t.slice(12,t.indexOf(':')).trim()+')':' (anche la 5J)'):x).join(' · ');}if(Object.keys(plessoNotes).length)p.action=Object.entries(plessoNotes).map(([d,t])=>new Intl.DateTimeFormat('it-IT',{weekday:'long',day:'numeric',month:'long',timeZone:'Europe/Rome'}).format(new Date(d+'T12:00:00Z'))+': '+t).join(' ');return p;})(),snippets,relevant:(relevant||role.studentRelevant)&&!record.serale&&role.studentRelevant,serale:record.serale,issues,documents:record.documents.map(d=>({url:d.url,error:d.error})),events,...role};
}
const longDay=(d,weekday=true)=>{const t=new Intl.DateTimeFormat('it-IT',{...(weekday?{weekday:'long'}:{}),day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Rome'}).format(new Date(d+'T12:00:00Z'));return weekday?t[0].toUpperCase()+t.slice(1):t;};
// Il sito della scuola a volte attacca al titolo l'inizio del testo ("… Buone Feste. Il Dirigente Scolastico Visto: il").
export const cleanTitle=t=>String(t||'').replace(/\s+(?:Il|IL)\s+(?:Dirigente\s+Scolastico|DIRIGENTE\s+SCOLASTICO)\b.*$/,'').replace(/\s+(?:Visto|Vista|Visti)\s*:.*$/,'').trim()||String(t||'');
export function publicData(snapshot){snapshot={...snapshot,records:snapshot.records.map(r=>({...r,title:cleanTitle(r.title)}))};useVocabulary(buildVocabulary(snapshot.records.flatMap(r=>[r.title,r.body,...r.documents.map(d=>d.text)])));const roles=audiencesFor(snapshot.records);const analyzed=snapshot.records.map(r=>analyze(r,roles.get(r.url)));const circolari=analyzed.filter(c=>c.studentRelevant&&!c.serale);
 // Circolari recenti scartate (per docenti, ATA, serale…): titolo e inizio del testo, per poterle controllare.
 const since=new Date(Date.now()-30*86400000).toISOString().slice(0,10);
 const otherCircolari=analyzed.filter(c=>!(c.studentRelevant&&!c.serale)&&c.published>=since).map(c=>({number:c.number,published:c.published,title:c.title,url:c.url,serale:!!c.serale,summary:String(c.summary||'').slice(0,700)})).sort((a,b)=>b.published.localeCompare(a.published));let events=circolari.filter(c=>c.relevant).flatMap(c=>c.events);const key=e=>e.series+(e.series?.startsWith('consiglio-')?'-'+e.date.slice(0,7):'');const latest=new Map();for(const e of events){if(e.series){const old=latest.get(key(e));if(!old||Number(e.number)>Number(old.number))latest.set(key(e),e);}}events=events.filter(e=>!e.series||latest.get(key(e)).number===e.number);const pauses=schoolBreaksFor(snapshot.records,circolari,datesIn);const closed=closureEvents(pauses.breaks,circolari);const closedUrls=new Set(closed.map(e=>e.url));events=events.filter(e=>!closedUrls.has(e.url)).concat(closed);for(const c of circolari){if(closedUrls.has(c.url)){c.events=closed.filter(e=>e.url===c.url);c.practical.when=pauses.breaks.filter(b=>b.url===c.url).map(b=>b.start===b.end?longDay(b.start):'Dal '+longDay(b.start,false)+(/^(?:1|8|11)\b/.test(longDay(b.end,false))?' all’':' al ')+longDay(b.end,false)+' inclusi').join('; ');}}return {updatedAt:snapshot.updatedAt,schoolYear:snapshot.schoolYear,complete:snapshot.complete,archiveCount:snapshot.archiveCount,studentCount:circolari.length,errors:snapshot.errors||[],schoolBreaks:pauses.breaks,schoolBreaksPending:pauses.pending,circolari,otherCircolari,events};}

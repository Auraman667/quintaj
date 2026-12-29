// Settimana dello studente 14–21 dicembre 2026 (circolari 323, 324, 326, 334): estratti reali dei PDF.
import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';
import {analyze,datesIn,classesIn,cleanTitle} from '../lib/events.mjs';import {audienceFor} from '../lib/audience.mjs';
import {hasDrawnText} from '../lib/source.mjs';import {dayPlan,cycleFor} from '../lib/timetable-core.mjs';import {weekStatements,checkWeeks} from '../lib/week-check.mjs';
const recs=JSON.parse(await fs.readFile('tests/fixtures/settimana-studente.json','utf8'));const rec=n=>recs.find(r=>r.number===n);
const payload=JSON.parse(await fs.readFile('data.json','utf8'));const tt={...payload.timetable,anchorDate:'2026-10-19',cycleWeeks:4};

test('date elencate tra parentesi nel titolo: "(14, 15, 16, 21 Dicembre)" dà tutti e quattro i giorni',()=>{
 assert.deepEqual(datesIn('SETTIMANA DELLO STUDENTE (14, 15, 16, 21 Dicembre)','2026-12-11').map(d=>d.date),['2026-12-14','2026-12-15','2026-12-16','2026-12-21']);
 // le parentesi con le classi continuano a essere ignorate
 assert.deepEqual(datesIn('I giorni 10 (classi Terze e Quinta I) e 11 (classi Prime) dicembre','2026-12-01').map(d=>d.date),['2026-12-10','2026-12-11']);
});

test('niente classi fantasma: "150 anni VT" non è la 5T, "va esercitato" non è la 5A',()=>{
 assert.deepEqual(classesIn('Edizione 150 anni VT. Il diritto di sciopero va esercitato.'),[]);
 assert.deepEqual(classesIn('classi VJ, V A, 5^B e classe VT'),['5A','5B','5J','5T']);
 const s=analyze(rec('324'),audienceFor(rec('324')));
 assert.equal(s.scope,'Generale');const e=s.events.find(x=>x.date==='2026-12-18');assert.equal(e.earlyExit,true);assert.equal(e.exitReason,'Sciopero');
});

test('settimana dello studente: riguarda tutta la classe e mette nell’orario Palestra (II modulo) e A29 (III–IV)',()=>{
 const role=audienceFor(rec('326'));assert.equal(role.representative,false);assert.equal(role.studentRelevant,true);
 const c=analyze(rec('326'),role);
 assert.deepEqual(c.events.map(e=>e.date),['2026-12-14','2026-12-15','2026-12-16','2026-12-21']);
 for(const e of c.events){assert.equal(e.representative,false);assert.deepEqual(e.roomChanges.map(r=>[r.start,r.end,r.newRoom]),[['09:15','10:30','Palestra'],['10:30','13:00','A29']]);}
 assert.equal(c.practical.where,'5J: Palestra · A29');
 assert.equal(c.practical.when,'Lunedì 14, martedì 15, mercoledì 16 e lunedì 21 dicembre: 5J dalle 09:15 alle 10:30 in Palestra, dalle 10:30 alle 13:00 in A29');
 assert.match(c.practical.action,/orario sostitutivo.*Palestra.*A29.*lezione regolare.*17 e 18 dicembre/);
 for(const date of ['2026-12-14','2026-12-21']){const plan=dayPlan(tt,date,c.events);const at=t=>plan.lessons.find(l=>l.start<=t&&t<l.end);
  assert.equal(at('08:30').kind,'lesson');assert.equal(at('09:30').rooms[0].name,'Palestra');assert.match(at('09:30').subject,/^Autogestione/);
  assert.equal(at('11:00').rooms[0].name,'A29');assert.equal(at('12:30').rooms[0].name,'A29');assert.equal(at('13:30').kind,'lesson');assert.deepEqual(plan.warnings,[]);}
 // il programma del plesso Majorana non sposta la 5J
 assert.ok(c.events.every(e=>e.roomChanges.every(r=>!/biblioteca|aula magna/i.test(r.newRoom))));
});

test('settimana del ciclo scritta senza anno: "lunedì 14 dicembre (settimana 1)"',()=>{
 const st=weekStatements([rec('326')]);assert.deepEqual(st.map(s=>[s.date,s.week]),[['2026-12-14',1],['2026-12-21',2]]);
 assert.equal(cycleFor(tt,'2026-12-14').week,1);assert.equal(checkWeeks(tt,[rec('326')],[],'2026-12-16').weekCheck.corrected,null);
});

test('Got Talent del 17: la 5J non è negli elenchi, segue la diretta e "al termine le classi verranno sciolte" è un’uscita anticipata',()=>{
 const c=analyze(rec('334'),audienceFor(rec('334')));
 const e17=c.events.find(e=>e.date==='2026-12-17');assert.equal(e17.scope,'5J');assert.equal(e17.earlyExit,true);assert.equal(e17.exitReason,'Fine evento');assert.equal(e17.exitCertain,true);
 assert.match(c.practical.byDate['2026-12-17'],/diretta dalla propria aula/);
 // le prove del 16 (dopo il Collegio) non sono un'uscita né un impegno della 5J
 const e16=c.events.find(e=>e.date==='2026-12-16');assert.ok(!e16||(!e16.earlyExit&&/Altre/.test(e16.scope)));
});

test('INVALSI: il giorno solo per il serale (17 dicembre) sparisce, restano i test delle quinte',()=>{
 const c=analyze(rec('323'),audienceFor(rec('323')));
 assert.deepEqual(c.events.map(e=>e.date),['2026-12-15','2026-12-16','2026-12-18']);
 // "test d’ingresso" non è un cambio dell'orario di ingresso: niente avviso "aula da verificare"
 assert.notEqual(c.category,'Orario');
});

test('Got Talent del 17 letto con l’OCR: la tabella mette la 5J in B15 dalle 8:00 fino al termine, e le prove del 16 non sono un’uscita',()=>{
 const c=analyze(rec('334-ocr'),audienceFor(rec('334-ocr')));const e17=c.events.find(e=>e.date==='2026-12-17');
 assert.deepEqual(e17.roomChanges.map(r=>[r.start,r.newRoom,r.openEnd]),[['08:00','B15',true]]);assert.equal(e17.earlyExit,true);
 assert.match(c.practical.byDate['2026-12-17'],/^La 5J dalle 08:00 fino al termine dell’evento è in B15\./);
 assert.ok(!c.events.find(e=>e.date==='2026-12-16')?.earlyExit);
 // niente Palestra alla prima ora né B24 alla quarta: tutta la mattina in B15
 const plan=dayPlan(tt,'2026-12-17',c.events);assert.deepEqual([...new Set(plan.lessons.flatMap(l=>l.rooms.map(r=>r.name)))],['B15']);
 // la 5J in mezzo alla riga: vale solo la sua cella
 const mid=structuredClone(rec('334-ocr'));mid.documents[0].text=mid.documents[0].text.replace('5J B15','5J | B15 | 5M B37');
 assert.equal(analyze(mid,audienceFor(mid)).events.find(e=>e.date==='2026-12-17').roomChanges[0].newRoom,'B15');
});

test('testo disegnato nel PDF: le lettere hanno curve, i bordi delle tabelle no',()=>{
 const page=(path,n)=>({fnArray:Array(n).fill(91),argsArray:Array(n).fill([28,[path]])});
 assert.equal(hasDrawnText(page([0,1,1,2,1,1,2,2,3,3],300),91),true);
 assert.equal(hasDrawnText(page([0,1,1,1,5,1,1,5,5,4],900),91),false);
 assert.equal(hasDrawnText(page([0,1,1,2,1,1,2,2,3,3],32),91),false);
});

test('una circolare indirizzata "Agli Alunni" non viene mai scartata (DevFest del 18 dicembre)',()=>{
 const role=audienceFor(rec('329'));assert.equal(role.studentRelevant,true);
 assert.deepEqual(analyze(rec('329'),role).events.map(e=>[e.date,e.scope]),[['2026-12-18','Generale']]);
});

test('classi fantasma negli allegati: "art. 5 L. 71/2017", "da 5 a 15 giorni", "Capo VI", "gradi 5 e 8"',()=>{
 for(const t of ['obbligo di informativa (art. 5 L. 71/2017)','Allontanamento da 5 a 15 giorni','TITOLO III SERVIZI CAPO VI - SERVIZI','la certificazione delle competenze per i gradi 5 e 8'])assert.deepEqual(classesIn(t),[],t);
 assert.deepEqual(classesIn('Le classi 5 A, 5^B, 5°C, VJ e 5I'),['5A','5B','5C','5I','5J']);
});

test('iscrizioni alle classi prime e corso sicurezza delle terze: non finiscono nel calendario della 5J',()=>{
 const iscr={url:'https://example.com/349',number:'349',published:'2026-12-28',title:'iscrizioni classi prime scuola secondario di II grado – a.s. 2027/2028',documents:[{text:'Circolare n. 349\nAgli Alunni\nAlle Famiglie\nOggetto: iscrizioni classi prime scuola secondario di II grado - a.s. 2027/2028\nLe domande di iscrizione alla prima classe possono essere effettuate dalle ore 8:00 del 12 gennaio 2027 alle ore 20:00 del 16 febbraio 2027.\nla certificazione delle competenze per i gradi 5 e 8.'}]};
 const a=analyze(iscr,audienceFor(iscr));assert.equal(a.scope,'Altre classi');assert.ok(a.events.every(e=>e.scope==='Altre classi'));
 const corso={url:'https://example.com/346',number:'346',published:'2026-12-19',title:'Corso di Formazione Specifica sulla Sicurezza (D.Lgs. 81/2008) – Calendario secondo gruppo di classi del triennio',documents:[{text:'Circolare n. 346\nAgli alunni\nOggetto: Corso di Formazione Specifica sulla Sicurezza – Calendario secondo gruppo di classi del triennio\nrivolto obbligatoriamente a tutti gli studenti del triennio. In questa seconda fase coinvolgerà i gruppi interi delle classi terze.\nDate degli incontri Orario Gruppo Classi coinvolte\n11 e 20 gennaio 2027 14:15 – 18:15 Gruppo 1 3N - 3J - 3O - 3Q\n13 e 18 gennaio 2027 14:15 – 18:15 Gruppo 2 3F - 3E - 3G'}]};
 const c=analyze(corso,audienceFor(corso));assert.equal(c.scope,'Altre classi');
});

test('titolo con il testo attaccato dal sito della scuola: "… Buone Feste. Il Dirigente Scolastico Visto: il"',()=>{
 assert.equal(cleanTitle('Sospensione delle attività didattiche dal 23.12.2026 fino al 08.01.2027 – Auguri di Natale e Buone Feste. Il Dirigente Scolastico Visto: il'),'Sospensione delle attività didattiche dal 23.12.2026 fino al 08.01.2027 – Auguri di Natale e Buone Feste.');
 assert.equal(cleanTitle('Convocazione del Comitato Studentesco'),'Convocazione del Comitato Studentesco');
});

test('nessuna data fuori dall’anno scolastico 2026/27 (es. "2 dicembre 2027" in un regolamento)',()=>{
 assert.deepEqual(datesIn('in vigore fino al 2 dicembre 2027','2026-09-20'),[]);
 assert.deepEqual(datesIn('esami entro il 30 giugno 2027','2026-09-20').map(d=>d.date),['2027-06-30']);
});

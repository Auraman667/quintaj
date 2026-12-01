// Controllo rapido (ogni 15 minuti): ci sono circolari nuove sul sito della scuola
// che il sito QuintaJ non ha ancora letto? Confronta con il segnalibro (ultima circolare letta:
// numero e data) e con l'elenco degli URL già letti. Stampa "new=N" per il timer.
import {listPage} from '../lib/source.mjs';
const site='https://auraman667.github.io/quintaj/data.json?'+Date.now();
let known=new Set(),last=null;
try{const d=await (await fetch(site)).json();for(const c of [...(d.circolari||[]),...(d.otherCircolari||[])])known.add(c.url);last=d.lastRead||null;}
catch(e){console.log('Dati del sito non leggibili: '+e.message);console.log('new=1');process.exit(0);}
if(last)console.log('Ultima letta: n.'+last.number+' del '+last.published+(last.readAt?' (letta '+last.readAt.slice(0,16).replace('T',' ')+' UTC)':''));
let items=[];
try{items=[...await listPage(1)];try{items.push(...await listPage(2));}catch{}}catch(e){console.log('Sito della scuola non raggiungibile: '+(e.cause?.code||e.message));console.log('new=0');process.exit(0);}
const n=x=>parseInt(String(x).replace(/\D/g,''))||0;
const after=i=>last&&(String(i.published||'')>String(last.published||'')||(String(i.published||'')===String(last.published||'')&&n(i.number)>n(last.number)));
const fresh=items.filter(i=>!known.has(i.url)||after(i));
for(const i of fresh)console.log('Nuova: '+i.number+' del '+(i.published||'?')+' '+i.title);
console.log('new='+fresh.length);

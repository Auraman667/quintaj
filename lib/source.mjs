import {load} from 'cheerio/slim';
import {getDocumentProxy,getResolvedPDFJS} from 'unpdf';
export const ORIGIN='https://nuovo.veronatrento.it';
// Se il certificato del sito della scuola vale solo per www.nuovo.veronatrento.it (successo il 18/11/2026),
// riprova lo stesso indirizzo con "www." davanti invece di fermare l'aggiornamento.
export async function fetchSchoolSite(url,opts={}){
 try{return await fetch(url,opts);}
 catch(e){const code=String(e?.cause?.code||e?.cause?.message||e?.message||'');const u=new URL(url);
  if(/CERT|ALTNAME|ENOTFOUND|ECONNREFUSED|ECONNRESET|UND_ERR/i.test(code)&&!u.hostname.startsWith('www.')){u.hostname='www.'+u.hostname;return await fetch(u.toString(),{...opts,signal:AbortSignal.timeout(20000)});}
  throw e;}
}
export const clean=s=>String(s||'').replace(/\s+/g,' ').trim();
export async function get(url,kind='text') {
 const u=new URL(url); if(u.origin!==ORIGIN) throw Error('Fonte esterna non consentita');
 const r=await fetchSchoolSite(url,{signal:AbortSignal.timeout(20000),headers:{'User-Agent':'QuintaJ/1.0 (calendario circolari scolastiche)'}});
 if(!r.ok) throw Error(`Fonte: HTTP ${r.status}`);
 if(Number(r.headers.get('content-length'))>12e6) throw Error('Documento oltre 12 MB');
 return kind==='pdf'?new Uint8Array(await r.arrayBuffer()):r.text();
}
// Unisce i pezzi di testo del PDF usando la loro posizione: Word spesso spezza le parole
// in più pezzi ("N"+"azionale"); lo spazio va messo solo dove c'è davvero uno stacco.
export function linesFromItems(items){
 const lines=[];let row='',prev=null;
 for(const t of items){
  if(!('str' in t))continue;
  const x=t.transform?.[4]??0,y=t.transform?.[5]??0,size=Math.hypot(t.transform?.[2]??0,t.transform?.[3]??0)||Math.abs(t.height)||10;
  if(prev){
   const sameLine=Math.abs(y-prev.y)<size*.4;
   if(!sameLine){if(row.trim())lines.push(clean(row));row='';}
   else{const gap=x-prev.end;if(gap>size*.18&&!/\s$/.test(row)&&!/^\s/.test(t.str))row+=' ';}
  }
  row+=t.str;
  prev={y,end:x+(t.width||0)};
  if(t.hasEOL){if(row.trim())lines.push(clean(row));row='';prev=null;}
 }
 if(row.trim())lines.push(clean(row));
 return lines;
}
export const PARSER_VERSION=5;
// Segnali di testo mancante: punti di un elenco vuoti ("c)" da solo), pochissimo testo per pagina.
export function needsOcr(text,pages){return /^\s*[a-z]\)\s*$/m.test(text)||/^\s*[a-z]\)\s*\n\s*[A-Z]{1,3}\s+modulo\.?\s*$/mi.test(text)||text.replace(/\s/g,'').length<300*Math.max(1,Math.min(pages,3));}
// Testo disegnato come tracciati (la tabella delle aule della n. 334): nel PDF si vede, ma non esiste come testo.
// Le lettere disegnate hanno curve, i bordi delle tabelle no: i PDF normali hanno 0–32 tracciati curvi per pagina (loghi), questi almeno 67.
export function hasDrawnText({fnArray,argsArray},constructPath){let curved=0;
 fnArray.forEach((fn,i)=>{const path=fn===constructPath&&argsArray[i][1]?.[0];if(!path)return;let j=0;while(path[j]===0||path[j]===1)j+=3;if(path[j]===2)curved++;});
 return curved>=50;}
export async function ocrPdf(bytes,pages){
 const {execFile}=await import('node:child_process');const {promisify}=await import('node:util');const run=promisify(execFile);
 const fsp=await import('node:fs/promises');const os=await import('node:os');const path=await import('node:path');
 try{await run('tesseract',['--version']);await run('pdftoppm',['-v']);}catch{return null;}
 const dir=await fsp.mkdtemp(path.join(os.tmpdir(),'ocr-'));
 try{const pdf=path.join(dir,'doc.pdf');await fsp.writeFile(pdf,bytes);
  await run('pdftoppm',['-r','220','-gray','-l',String(Math.min(pages||1,6)),'-png',pdf,path.join(dir,'p')],{timeout:60000});
  const imgs=(await fsp.readdir(dir)).filter(f=>f.endsWith('.png')).sort();let out='';
  for(const img of imgs){const base=path.join(dir,img.replace(/\.png$/,''));let lang='ita';
   try{await run('tesseract',[path.join(dir,img),base,'-l','ita','--psm','4'],{timeout:90000});}
   catch(e){console.log('OCR ita: '+String(e.stderr||e.message).slice(0,200));lang='eng';await run('tesseract',[path.join(dir,img),base,'--psm','4'],{timeout:90000});}
   out+=await fsp.readFile(base+'.txt','utf8')+'\n';}
  return out.split('\n').map(l=>l.replace(/\s+/g,' ').trim().replace(/\bIl\s+(?=modulo|MODULO|turno|TURNO)/g,'II ').replace(/\bIIl\b/g,'III').replace(/\bAI\b(?=\s+[a-zà-ù])/g,'Al').replace(/\b(?:1I|Il|lI|11)(?=\s+(?:modulo|MODULO|turno|TURNO)\b)/g,'II').replace(/\bSJ\b/g,'5J')).filter(Boolean).join('\n');}
 catch(e){console.log('OCR non riuscito: '+String(e.stderr||'').slice(0,200)+' '+e.message.slice(0,120));return null;}
 finally{await fsp.rm(dir,{recursive:true,force:true});}
}
const months=['gen','feb','mar','apr','mag','giu','lug','ago','set','ott','nov','dic'];
export function publication(s){const m=s.match(/(\d{1,2})\s+([A-Za-z]+)\s+(20\d{2})/);return m?`${m[3]}-${String(months.indexOf(m[2].toLowerCase().slice(0,3))+1).padStart(2,'0')}-${m[1].padStart(2,'0')}`:null;}
export function listFromHtml(html){const $=load(html);return $('a.text-link').toArray().map(a=>({url:$(a).attr('href'),title:clean($(a).find('h2').text()),number:$(a).find('small').text().match(/n\.\s*(\d+)/)?.[1]||'',published:publication($(a).find('small').text())})).filter(x=>x.url?.startsWith(ORIGIN+'/circolare/')&&x.title&&x.published);}
export async function listPage(page=1){return listFromHtml(await get(`${ORIGIN}/circolare/${page>1?'page/'+page+'/':''}`));}
export async function readCircular(item){
 const $=load(await get(item.url)); $('script,style,nav,footer').remove();
 const main=$('main');
 const pdfs=[...new Set(main.find('a[href]').toArray().map(a=>$(a).attr('href')).filter(u=>u?.startsWith(ORIGIN+'/wp-content/uploads/')&&/\.pdf(?:$|\?)/i.test(u)))];
 const body=clean(main.text().split('Documenti')[0].split('Circolare '+item.number).at(-1));
 const documents=[];
 for(const url of pdfs){
  try {
   const bytes=await get(url,'pdf');const copy=bytes.slice();const pdf=await getDocumentProxy(bytes); let lines=[],drawn=false;const pages=pdf.numPages,{OPS}=await getResolvedPDFJS();
   try {for(let n=1;n<=Math.min(pdf.numPages,35);n++){
    const page=await pdf.getPage(n); const content=await page.getTextContent(); lines.push(...linesFromItems(content.items));
    const ops=await page.getOperatorList().catch(()=>null);if(ops&&hasDrawnText(ops,OPS.constructPath))drawn=true;
   }} finally {await pdf.destroy?.();}
   let text=lines.filter(Boolean).join('\n'),ocr=false,unread=false;
   // Parti del PDF non leggibili come testo (immagini, font senza mappatura): si leggono con l'OCR.
   if(drawn||needsOcr(text,pages)){const o=await ocrPdf(copy,pages);unread=drawn&&!o;if(o&&o.replace(/\s/g,'').length>text.replace(/\s/g,'').length*1.05){text=o;ocr=true;}}
   documents.push({url,text,ocr,error:text.length<80?'PDF scansionato o non leggibile: verifica manuale':unread?'Una parte del PDF non è leggibile in automatico (per esempio una tabella): apri il PDF':null});
  }catch(e){documents.push({url,text:'',error:String(e.message).slice(0,150)});}
 }
 const type=clean(main.text()).match(/Tipologia\s*(Circolari.{0,70})/)?.[1]||'';
 return {...item,body:body.slice(0,1500),documents,serale:/serale/i.test(type)||/corso serale/i.test(item.title),checkedAt:new Date().toISOString(),parser:PARSER_VERSION};
}

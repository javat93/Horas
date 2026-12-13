document.addEventListener('DOMContentLoaded',()=>{
'use strict';
const host=document.getElementById('reports-admin-panel');if(!host)return;
const el=(tag,text,className)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(className)n.className=className;return n;};
const panel=el('section',undefined,'monthly-report');panel.id='monthly-report-panel';panel.setAttribute('aria-labelledby','monthly-report-title');
const title=el('h3','Previsión para facturación');title.id='monthly-report-title';
const intro=el('p','Prepara las horas del mes aunque todavía queden sesiones por realizar.','monthly-hint');
const filters=el('div',undefined,'monthly-filters'),month=el('input'),group=el('select');month.type='month';month.id='monthly-report-month';month.value=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit'}).format(new Date());group.id='monthly-report-group';
for(const [text,input]of [['Mes',month],['Grupo',group]]){const label=el('label',text);label.append(input);filters.append(label);}
const toggle=el('label',undefined,'monthly-toggle'),pending=el('input');pending.type='checkbox';pending.id='monthly-report-pending';pending.checked=true;toggle.append(pending,el('span','Incluir horas pendientes del mes'));
const notice=el('p','Las pendientes aparecerán como previstas. Las sesiones conservarán sus estados de realización y cobro. Incluye también las cobradas si están seleccionadas.','monthly-hint');
const summary=el('div',undefined,'monthly-summary');summary.id='monthly-report-summary';summary.setAttribute('aria-live','polite');
const review=el('details',undefined,'monthly-review'),reviewTitle=el('summary','Revisar sesiones incluidas'),list=el('div',undefined,'monthly-sessions');review.append(reviewTitle,list);
const actions=el('div',undefined,'monthly-actions'),prepare=el('button','Preparar previsión PDF'),csv=el('button','Descargar previsión CSV'),files=el('div',undefined,'monthly-actions');prepare.id='monthly-report-prepare';csv.id='monthly-report-csv';prepare.type=csv.type='button';actions.append(prepare,csv);
const status=el('p',undefined,'monthly-status');status.id='monthly-report-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
panel.append(title,intro,filters,toggle,notice,summary,review,actions,files,status);host.prepend(panel);
let excluded=new Set(),revision=0,url='',busy=false;
const events=()=>typeof eventos==='undefined'?[]:eventos;
const options=()=>({month:month.value,group:group.value,includePending:pending.checked,excluded:[...excluded]});
const num=n=>new Intl.NumberFormat('es-ES',{maximumFractionDigits:4}).format(n);
const say=(text,error=false)=>{status.textContent=text;status.setAttribute('role',error?'alert':'status');};
function invalidate(){revision++;if(url)URL.revokeObjectURL(url);url='';files.replaceChildren();say('');}
function current(){return MonthlyReport.build(events(),options());}
function draw(){
 invalidate();summary.replaceChildren();list.replaceChildren();
 try{
  const report=current(),candidates=MonthlyReport.build(events(),{month:month.value,group:group.value,includePending:true});
  for(const [label,s]of [['Realizadas',report.completed],['Previstas',report.planned],['Total seleccionado',report.total]]){const card=el('div');card.append(el('span',label),el('strong',num(s.hours)+' h'),el('span',LocaleData.currency(s.amount)));summary.append(card);}
  for(const s of candidates.sessions){const label=el('label',undefined,'monthly-session'),check=el('input');check.type='checkbox';check.checked=!excluded.has(s.id)&&(s.performed||pending.checked);check.disabled=!s.performed&&!pending.checked;check.setAttribute('aria-label','Incluir '+s.group+' '+LocaleData.display(s.date)+' '+s.start+' fila '+s.id);check.addEventListener('change',()=>{if(check.checked)excluded.delete(s.id);else excluded.add(s.id);draw();});const detail=el('span');detail.append(el('strong',s.group),el('span',LocaleData.display(s.date)+' · '+s.type+' · '+(s.performed?'Realizada':'Prevista')+(s.paid?' · Cobrado':'')),el('span',num(s.hours)+' h · '+LocaleData.currency(s.amount)));label.append(check,detail);list.append(label);}
  reviewTitle.textContent='Revisar sesiones ('+report.total.count+' incluidas)';if(!candidates.sessions.length)list.append(el('p','No hay sesiones en este mes y grupo.'));
  const blocked=report.errors.length>0||report.total.count===0;prepare.disabled=csv.disabled=busy||blocked;
  if(report.errors.length)say(report.errors.join(' '),true);else if(report.warnings.length)say(report.warnings.join(' '),true);else if(!events().length)say('Conecta Google y sincroniza las sesiones antes de generar el informe.');else if(blocked)say('No hay sesiones seleccionadas para este mes.');
 }catch(error){prepare.disabled=csv.disabled=true;say(error.message,true);}
}
function populate(){
 const selected=group.value;const names=new Map();for(const e of events()){const id=GroupIdentity.id(e.grupo);if(id)names.set(id,GroupIdentity.catalogLabel(e.grupo));}group.replaceChildren(new Option('Todos los grupos',''));for(const [id,name]of [...names].sort((a,b)=>a[1].localeCompare(b[1],'es')))group.append(new Option(name,id));group.value=names.has(selected)?selected:'';excluded.clear();draw();
}
month.addEventListener('change',()=>{excluded.clear();draw();});group.addEventListener('change',()=>{excluded.clear();draw();});pending.addEventListener('change',draw);
prepare.addEventListener('click',async()=>{
 if(busy)return;busy=true;prepare.disabled=csv.disabled=true;const version=revision;say('Preparando la previsión…');
 try{const report=current(),file=await MonthlyReportPDF.createFile(report);if(version!==revision)return;if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(file);const save=el('a','Descargar previsión PDF'),view=el('a','Ver previsión PDF');save.href=view.href=url;save.download=file.name;view.target='_blank';view.rel='noopener';files.replaceChildren(save,view);
  if(navigator.canShare?.({files:[file]})&&navigator.share){const share=el('button','Compartir previsión PDF');share.type='button';share.addEventListener('click',async()=>{try{await navigator.share({title:'Previsión para facturación · '+report.month,files:[file]});}catch(error){if(error.name!=='AbortError')say('Puedes descargar el PDF y compartirlo como archivo.',true);}});files.append(share);}
  say('Previsión preparada. Comprueba el desglose antes de pasar las horas.');
 }catch(error){say(error.message,true);}finally{busy=false;try{const r=current();prepare.disabled=csv.disabled=!!r.errors.length||!r.total.count;}catch{prepare.disabled=csv.disabled=true;}}
});
csv.addEventListener('click',()=>{try{const r=current();if(r.errors.length||!r.total.count)throw Error('Revisa las sesiones antes de exportar.');ReportTools.download('PercuManager-prevision-'+r.month+'.csv',['Grupo','Sitio','Fecha','Inicio','Fin','Tipo','Horas','Importe','Realización','Cobro'],MonthlyReport.csvRows(r));}catch(error){say(error.message,true);}});
document.addEventListener('horas:data-rendered',populate);populate();
});

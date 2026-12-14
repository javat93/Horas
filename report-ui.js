// Personal reports use only the already loaded sessions. Filters never read or write Google.
document.addEventListener('DOMContentLoaded',()=>{
 const byId=id=>document.getElementById(id),period=byId('report-period'),month=byId('report-month'),monthYear=byId('report-month-year'),year=byId('report-year');
 const course=byId('report-course'),group=byId('report-group'),search=byId('report-group-search'),options=byId('report-group-options');
 const picker=byId('report-group-picker'),selection=byId('report-group-selection'),summary=byId('report-scope-summary'),error=byId('report-error'),stats=byId('stats-info'),exportButton=byId('report-export');
 const current=ReportTools.currentPeriod();month.value=current.month.slice(5);byId('report-from').value=current.month+'-01';
 byId('report-to').value=ReportTools.periodRange({periodo:'month',mes:current.month}).to;
 let loaded=eventos.length>0;
 const selectedIds=()=>[...group.selectedOptions].map(o=>o.value);
 window.horasReportScope=()=>({periodo:period.value,mes:monthYear.value+'-'+month.value,anio:year.value,desde:byId('report-from').value,hasta:byId('report-to').value,curso:course.value||'all',grupos:selectedIds()});
 const rows=()=>ReportTools.filterSessions(eventos,window.horasReportScope(),LocaleData.parseSpanish,GroupIdentity.id);
 const node=(tag,text,className)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(className)el.className=className;return el;};
 function drawOptions(){
  const term=GroupIdentity.normalize(search.value),fragment=document.createDocumentFragment();let count=0;
  for(const option of group.options){
   if(term&&!GroupIdentity.matches(option.textContent,term))continue;count++;
   const label=node('label',undefined,'report-group-option'),checkbox=node('input');checkbox.type='checkbox';checkbox.value=option.value;checkbox.checked=option.selected;
   checkbox.addEventListener('change',()=>{option.selected=checkbox.checked;refresh();});
   label.append(checkbox,node('span',option.textContent));fragment.append(label);
  }
  if(!count)fragment.append(node('p','No hay grupos que coincidan con la búsqueda.','report-empty-search'));
  options.replaceChildren(fragment);
 }
 function drawSelection(){
  const selected=[...group.selectedOptions];byId('report-group-label').textContent=selected.length===0?'Todos los grupos':selected.length===1?selected[0].textContent:selected.length+' grupos seleccionados';
  const fragment=document.createDocumentFragment();
  for(const option of selected){const chip=node('button',option.textContent+' ×','report-group-chip');chip.type='button';chip.setAttribute('aria-label','Quitar '+option.textContent);chip.addEventListener('click',()=>{option.selected=false;drawOptions();refresh();});fragment.append(chip);}
  selection.replaceChildren(fragment);byId('report-groups-all').disabled=selected.length===0;
 }
 function refresh(){
  const scope=window.horasReportScope(),range=ReportTools.periodRange(scope);
  for(const mode of ['month','year','custom','course'])byId('report-'+mode+'-fields').hidden=scope.periodo!==mode;
  drawSelection();error.textContent=range.valid?'':range.error;error.hidden=range.valid;
  for(const id of ['report-from','report-to'])byId(id).setAttribute('aria-invalid',String(scope.periodo==='custom'&&!range.valid));
  exportButton.disabled=true;
  byId('report-data-note').textContent='';
  if(!range.valid){summary.textContent='Revisa el periodo para calcular tu informe.';stats.replaceChildren();return;}
  if(!loaded){summary.textContent='Todavía no hay datos cargados.';stats.replaceChildren(node('p','Conecta Google para cargar tus sesiones. Si la conexión ha caducado, renuévala desde la cabecera.','report-empty'));return;}
  const filtered=rows(),totals=ReportTools.financialSummary(filtered),selected=selectedIds();
  if(totals.error){error.textContent=totals.error;error.hidden=false;summary.textContent='No se puede calcular el informe con seguridad.';stats.replaceChildren();return;}
  summary.textContent=range.label+' · '+(selected.length?selected.length===1?'1 grupo':selected.length+' grupos':'Todos los grupos')+' · '+totals.count+(totals.count===1?' sesión':' sesiones');
  byId('report-data-note').textContent='Por fecha de sesión. Incluye '+totals.performed+' realizadas y '+(totals.count-totals.performed)+' sin realizar. Los importes son los registrados en la hoja; no se recalculan tarifas.';
  const overview=node('div',undefined,'financial-overview'),cards=node('div',undefined,'financial-cards');
  for(const [label,value,extra]of [['Total del periodo (bruto)',totals.total,'financial-card-main'],['Cobrado',totals.collected,''],['Pendiente de cobro (bruto)',totals.pending,''],['IRPF estimado del pendiente (35 %)',totals.retention,''],['Pendiente estimado tras IRPF',totals.net,'']]){
   const card=node('div',undefined,'financial-card '+extra);card.append(node('span',label),node('strong',LocaleData.currency(value)));cards.append(card);
  }
  if(!filtered.length)overview.append(node('p','No hay sesiones en este periodo para los grupos seleccionados.','report-empty'));
  overview.append(cards);
  if(totals.invalidAmounts)overview.append(node('p',totals.invalidAmounts+' sesiones con importe pendiente de revisar: no se incluyen en las sumas.','report-warning'));
  const invalidDates=eventos.filter(e=>(!selected.length||selected.includes(GroupIdentity.id(e.grupo)))&&!LocaleData.parseSpanish(e.fechaStr||'')).length;
  if(invalidDates&&range.from)overview.append(node('p',invalidDates+' sesiones sin fecha válida quedan fuera del periodo.','report-warning'));
  const detail=node('details',undefined,'financial-explanation');detail.append(node('summary','Cómo se calcula'),node('p','Origen: sesiones de Detalle ya cargadas en la app. Día (F) determina el periodo, Total (G) es el importe y Pagado (A) distingue cobrado de pendiente. No se usa la tarifa ni las horas para volver a calcularlo. La fecha es la de la sesión, no la fecha en que se cobró. El total incluye sesiones cobradas y pendientes, realizadas y sin realizar. Cobrado + pendiente = total. Ambas fechas del rango se incluyen. Los importes sin interpretar se excluyen con aviso. El 35 % es una estimación sobre el pendiente; no es una liquidación fiscal. Estos filtros son independientes de la lista de sesiones.'));
  overview.append(detail);stats.replaceChildren(overview);exportButton.disabled=filtered.length===0;
 }
 function populate(){
  const selected=new Set(selectedIds()),previous=new Map([...group.options].filter(o=>o.selected).map(o=>[o.value,o.textContent]));
  const names=new Map(previous);for(const name of [...grupos.map(g=>g.nombre),...eventos.map(e=>e.grupo)])if(GroupIdentity.id(name))names.set(GroupIdentity.id(name),GroupIdentity.catalogLabel(name));
  group.replaceChildren();for(const [id,name]of [...names].sort((a,b)=>a[1].localeCompare(b[1],'es',{sensitivity:'base',numeric:true})))group.append(new Option(name,id,false,selected.has(id)));
  const selectedYear=year.value||current.year,selectedMonthYear=monthYear.value||current.year,selectedCourse=course.value||GroupCourses.currentCourse();
  const years=new Set([current.year,selectedYear,selectedMonthYear]),courses=new Set([GroupCourses.currentCourse(),selectedCourse]);
  for(const e of eventos){const d=LocaleData.parseSpanish(e.fechaStr||'');if(d){years.add(d.slice(0,4));const y=Number(d.slice(0,4))-(Number(d.slice(5,7))<9?1:0);courses.add(y+'–'+(y+1));}}
  year.replaceChildren();for(const y of [...years].sort().reverse())year.append(new Option(y,y));year.value=selectedYear;
  monthYear.replaceChildren();for(const y of [...years].sort().reverse())monthYear.append(new Option(y,y));monthYear.value=selectedMonthYear;
  course.replaceChildren();for(const c of [...courses].filter(c=>c!=='all').sort().reverse())course.append(new Option(c,c));course.value=selectedCourse;
  drawOptions();refresh();
 }
 function exportSessions(){
  const range=ReportTools.periodRange(window.horasReportScope());if(!loaded||!range.valid||exportButton.disabled)return;
  ReportTools.download('sesiones-'+range.fileKey+'.csv',['Grupo','Fecha','Inicio','Fin','Importe','Cobro','Realizado'],rows().map(e=>{const amount=ReportTools.reportAmount(e);return [GroupIdentity.label(e.grupo,LocaleData.parseSpanish(e.fechaStr)),e.fechaStr,e.horaInicio,e.horaFin,typeof amount!=='number'||!Number.isFinite(amount)?'Importe pendiente de revisar':amount,e.pagado?'Cobrado':'Pendiente',e.realizado?'Sí':'No'];}));
 }
 for(const field of [period,month,monthYear,year,course,byId('report-from'),byId('report-to')])field.addEventListener('change',refresh);
 group.addEventListener('change',()=>{drawOptions();refresh();});search.addEventListener('input',drawOptions);
 byId('report-groups-all').addEventListener('click',()=>{for(const option of group.options)option.selected=false;drawOptions();refresh();});
 byId('report-groups-done').addEventListener('click',()=>{picker.open=false;picker.querySelector('summary').focus();});
 picker.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();picker.open=false;picker.querySelector('summary').focus();}});
 exportButton.addEventListener('click',exportSessions);
 document.addEventListener('horas:data-rendered',()=>{loaded=true;populate();});
 window.horasPersonalReport=Object.freeze({refresh});populate();
});

(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ReportTools=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
function csv(headers,rows){const field=v=>{let s=String(v??'');if(typeof v!=='number'&&/^(?:\s*[=+@\-]|[\t\r])/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};return '\uFEFF'+[headers,...rows].map(r=>r.map(field).join(';')).join('\r\n');}
function currentPeriod(now=new Date()){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit'}).formatToParts(now);
 const year=parts.find(p=>p.type==='year').value,month=parts.find(p=>p.type==='month').value;
 return {year,month:year+'-'+month};
}
function validDate(value){if(!/^\d{4}-\d{2}-\d{2}$/.test(value||''))return false;const d=new Date(value+'T00:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===value;}
function periodRange(scope={}){
 const mode=scope.periodo||(scope.curso&&scope.curso!=='all'?'course':'all');
 const invalid=message=>({valid:false,error:message});
 if(mode==='all')return {valid:true,from:'',to:'',label:'Todo el histórico',fileKey:'historico'};
 if(mode==='month'){
  if(!/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(scope.mes||''))return invalid('Selecciona un mes y un año válidos.');
  const [year,month]=scope.mes.split('-').map(Number),last=new Date(Date.UTC(year,month,0)).toISOString().slice(0,10);
  const label=new Intl.DateTimeFormat('es-ES',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(scope.mes+'-01T12:00:00Z'));
  return {valid:true,from:scope.mes+'-01',to:last,label,fileKey:scope.mes};
 }
 if(mode==='year'){
  if(!/^[1-9]\d{3}$/.test(String(scope.anio||'')))return invalid('Selecciona un año válido.');
  return {valid:true,from:scope.anio+'-01-01',to:scope.anio+'-12-31',label:'Año '+scope.anio,fileKey:String(scope.anio)};
 }
 if(mode==='custom'){
  if(!validDate(scope.desde)||!validDate(scope.hasta))return invalid('Indica una fecha inicial y una fecha final válidas.');
  if(scope.desde>scope.hasta)return invalid('La fecha inicial debe ser anterior o igual a la fecha final.');
  const display=d=>d.slice(8)+'/'+d.slice(5,7)+'/'+d.slice(0,4);
  return {valid:true,from:scope.desde,to:scope.hasta,label:display(scope.desde)+' – '+display(scope.hasta),fileKey:scope.desde+'_'+scope.hasta};
 }
 if(mode==='course'&&/^[1-9]\d{3}[–-][1-9]\d{3}$/.test(scope.curso||'')){
  const year=Number(scope.curso.slice(0,4));if(Number(scope.curso.slice(5))!==year+1)return invalid('Selecciona un curso válido.');
  return {valid:true,from:year+'-09-01',to:(year+1)+'-08-31',label:'Curso '+scope.curso,fileKey:scope.curso};
 }
 return invalid('Selecciona un periodo válido.');
}
function filterSessions(events,scope={},dateISO,groupId){
 const range=periodRange(scope);if(!range.valid)return [];
 const selected=new Set(Array.isArray(scope.grupos)?scope.grupos:scope.grupo?[scope.grupo]:[]);
 return events.filter(e=>{if(selected.size&&!selected.has(groupId(e.grupo)))return false;if(!range.from)return true;const date=dateISO(e.fechaStr||'');return validDate(date)&&date>=range.from&&date<=range.to;});
}
function reportAmount(event){return Object.prototype.hasOwnProperty.call(event,'reportTotal')?event.reportTotal:event.amountWarning?null:event.total;}
function financialSummary(events){
 // Decimal rounding avoids 1.005 * 100 becoming 100.49999999999999.
 const cents=value=>{const [mantissa,exponent='0']=String(Math.abs(value)).toLowerCase().split('e'),[whole,fraction='']=mantissa.split('.');const shift=2+Number(exponent)-fraction.length;let n=BigInt(whole+fraction);if(shift>=0)n*=10n**BigInt(shift);else{const divisor=10n**BigInt(-shift);n=(n+divisor/2n)/divisor;}return value<0?-n:n;};
 let total=0n,collected=0n,pending=0n,invalidAmounts=0,performed=0;
 for(const e of events){if(e.realizado)performed++;const value=reportAmount(e);if(typeof value!=='number'||!Number.isFinite(value)){invalidAmounts++;continue;}const amount=cents(value);total+=amount;if(e.pagado)collected+=amount;else pending+=amount;}
 const retention=(pending<0n?-1n:1n)*((pending<0n?-pending:pending)*35n+50n)/100n;
 const values={total,collected,pending,retention,net:pending-retention};
 if(Object.values(values).some(n=>n>BigInt(Number.MAX_SAFE_INTEGER)||n< -BigInt(Number.MAX_SAFE_INTEGER)))return {error:'Los importes exceden el límite de precisión del informe. Revisa las sesiones antes de exportar.'};
 return {...Object.fromEntries(Object.entries(values).map(([key,value])=>[key,Number(value)/100])),invalidAmounts,count:events.length,performed};
}
function repertoire(themes,assignments,grupo,same){return assignments.filter(a=>a.activo&&same(a.grupo,grupo)).flatMap(a=>{const t=themes.find(t=>t.id===a.temaId&&t.activo);return t?[[t.numeroOrden,t.nombre,[t.temaGaleta?'Galeta':'',t.temaSlap?'Slap':'',t.temaPropio?'Propio':''].filter(Boolean).join(' / '),a.realizado?'Ya lo saben':'Pendiente',a.repasando?'Repasando':'',a.notas||'']]:[];}).sort((a,b)=>a[0]-b[0]||a[1].localeCompare(b[1],'es'));}
function repertoireText(nombre,rows){return 'Repertorio actual · '+nombre+'\n'+rows.map(r=>r[0]+'. '+r[1]+' · '+r[3]+(r[4]?' · '+r[4]:'')).join('\n');}
function download(name,headers,rows){const blob=new Blob([csv(headers,rows)],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
async function share(text){if(navigator.share)await navigator.share({title:'Resumen de PercuManager',text});else await navigator.clipboard.writeText(text);}
return{csv,currentPeriod,periodRange,filterSessions,reportAmount,financialSummary,repertoire,repertoireText,download,share};});

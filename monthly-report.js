(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./locale-data.js'):root.LocaleData,typeof module==='object'&&module.exports?require('./group-identity.js'):root.GroupIdentity);if(typeof module==='object'&&module.exports)module.exports=api;else root.MonthlyReport=api;})(typeof globalThis!=='undefined'?globalThis:this,function(D,G){
'use strict';
const round=n=>Math.round((n+Number.EPSILON)*10000)/10000;
function build(events,options){
 const {month,group='',includePending=false,excluded=[]}=options;
 if(!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month))throw Error('Selecciona un mes válido.');
 const omitted=new Set(excluded.map(String)),sessions=[],warnings=[],errors=[];
 for(const event of events){
  if(event.archivado||event.cancelado||['cancelada','cancelado','archivada','archivado'].includes(event.estado))continue;
  if(group&&G.id(event.grupo)!==group)continue;
  const date=D.parseSpanish(event.fechaStr);
  if(!date){warnings.push('Fila '+event.rowIdx+': fecha sin interpretar; no se ha incluido.');continue;}
  if(!date.startsWith(month+'-')||(!includePending&&!event.realizado)||omitted.has(String(event.rowIdx)))continue;
  const hours=D.numeric(event.horas),amount=D.numeric(event.total);
  const name=G.label(event.grupo,date)||String(event.grupo||'').trim();
  if(!name||event.amountWarning||amount===null||hours===null||hours<0){errors.push('Revisa grupo, horas e importe de la fila '+event.rowIdx+' ('+D.display(date)+').');continue;}
  sessions.push({id:String(event.rowIdx),group:name,groupId:G.id(event.grupo),place:String(event.sitio||''),date,start:String(event.horaInicio||''),end:String(event.horaFin||''),hours,amount:Math.round(amount*100)/100,performed:!!event.realizado,paid:!!event.pagado,type:event.boloCole==='X'?'Bolo':'Clase'});
 }
 sessions.sort((a,b)=>a.date.localeCompare(b.date)||a.start.localeCompare(b.start)||a.group.localeCompare(b.group,'es')||Number(a.id)-Number(b.id));
 const sum=rows=>({count:rows.length,hours:round(rows.reduce((n,s)=>n+s.hours,0)),amount:rows.reduce((n,s)=>n+Math.round(s.amount*100),0)/100});
 const groups=new Map();for(const s of sessions){if(!groups.has(s.groupId))groups.set(s.groupId,{name:s.group,sessions:[]});groups.get(s.groupId).sessions.push(s);}
 return {month,includePending,group,sessions,completed:sum(sessions.filter(s=>s.performed)),planned:sum(sessions.filter(s=>!s.performed)),total:sum(sessions),groups:[...groups.values()].map(g=>({name:g.name,...sum(g.sessions),classes:g.sessions.filter(s=>s.type==='Clase').length,gigs:g.sessions.filter(s=>s.type==='Bolo').length})),warnings,errors};
}
function csvRows(report){return report.sessions.map(s=>[s.group,s.place,D.display(s.date),s.start,s.end,s.type,s.hours,s.amount,s.performed?'Realizada':'Prevista',s.paid?'Cobrado':'Pendiente de cobro']);}
return {build,csvRows};
});

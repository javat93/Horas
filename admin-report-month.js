(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./locale-data.js'):root.LocaleData,typeof module==='object'&&module.exports?require('./admin-report-model.js'):root.AdminReportModel);if(typeof module==='object'&&module.exports)module.exports=api;else root.AdminReportMonth=api;})(typeof globalThis!=='undefined'?globalThis:this,function(D,M){
'use strict';
// Match the existing pivot filters: unpaid rows, Clase=X for Coles, blank Clase for Maracuyá.
// Coles' Clases measure is SUM(Horas)-COUNTA(BoloCole), not a count of rows.
function build(data,{month,includePending=true}){
 if(!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month)||typeof includePending!=='boolean')throw Error('Selecciona un mes válido.');
 if(!Array.isArray(data.details))throw Error('No se pudieron leer las sesiones.');
 const coles=new Map(),gigs=new Map();let pendingCount=0;
 const add=(map,key,seed,total,hours,bolo)=>{const entry=map.get(key)||seed;entry.total+=total;entry.hours=(entry.hours||0)+hours;entry.bolos=(entry.bolos||0)+bolo;map.set(key,entry);};
 for(let i=0;i<data.details.length;i++){
  const row=data.details[i];if(!Array.isArray(row)||String(row[0]??'')!==''||(!includePending&&row[1]!=='X'))continue;
  const date=D.parseSpanish(row[5]);if(!date.startsWith(month+'-'))continue;
  if((data.warnings||[]).some(w=>w.rowIdx===i+2))throw Error('Revisa la fecha de la fila '+(i+2)+' antes de preparar el informe.');
  const kind=String(row[3]??'');if(!['','X'].includes(kind))continue;
  const group=String(row[8]??''),place=String(row[9]??''),total=D.numeric(row[6]),hours=kind==='X'?D.numeric(row[7]):0;
  if(!group.trim()||total===null||hours===null||(data.amountWarnings||[]).some(w=>w.rowIdx===i+2&&(w.column===6||(kind==='X'&&w.column===7))))throw Error('Revisa grupo, importe y horas de la fila '+(i+2)+' antes de preparar el informe.');
  if(row[1]!=='X')pendingCount++;
  if(kind==='X')add(coles,JSON.stringify([group,place]),{group,place,total:0},total,hours,String(row[2]??'')!==''?1:0);
  else add(gigs,JSON.stringify([group,place,date]),{group,place,date,total:0},total,0,0);
 }
 const cmp=(a,b)=>a.group.localeCompare(b.group,'es')||a.place.localeCompare(b.place,'es')||(a.date||'').localeCompare(b.date||'');
 const number=n=>new Intl.NumberFormat('es-ES',{maximumFractionDigits:8}).format(n),money=D.currency;
 const schools=[...coles.values()].sort(cmp),performances=[...gigs.values()].sort(cmp);
 let previousGroup='',previousPlace='';
 const schoolRows=schools.map(r=>{const shown=r.group===previousGroup?'':r.group;previousGroup=r.group;return[shown,r.place,money(r.total),number(r.hours-r.bolos),number(r.bolos)];});
 const schoolTotal=schools.reduce((a,r)=>({total:a.total+r.total,hours:a.hours+r.hours,bolos:a.bolos+r.bolos}),{total:0,hours:0,bolos:0});
 if(schoolRows.length)schoolRows.push(['Suma total','',money(schoolTotal.total),number(schoolTotal.hours-schoolTotal.bolos),number(schoolTotal.bolos)]);
 previousGroup='';const gigRows=performances.map(r=>{const sameGroup=r.group===previousGroup,shownGroup=sameGroup?'':r.group,shownPlace=sameGroup&&r.place===previousPlace?'':r.place;previousGroup=r.group;previousPlace=r.place;return[shownGroup,shownPlace,D.display(r.date),money(r.total)];});
 if(gigRows.length)gigRows.push(['Suma total','','',money(performances.reduce((a,r)=>a+r.total,0))]);
 return{reports:M.definitions.map((def,i)=>({...M.table(def,[def.headers,...(i===0?schoolRows:gigRows)]),month,includePending})),pendingCount};
}
return{build};
});

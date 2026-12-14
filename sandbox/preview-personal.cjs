// Read-only demonstration with synthetic sessions. No Google connection or real writes.
process.env.HORAS_PREVIEW_PORT=process.env.HORAS_PREVIEW_PORT||'3019';
const server=require('./preview-production.cjs'),Report=require('../report-tools.js');
const original=server.listeners('request')[0],{year,month}=Report.currentPeriod();
const row=(paid,date,amount,group,performed=true)=>[paid?'X':'',performed?'X':'','','X',24,date,amount,1,group,'Datos de demostración','','','17:00','18:00'];
let details=[row(true,(Number(year)-2)+'-12-31',1240.5,'Slap Lunes'),row(true,(Number(year)-1)+'-02-01',865,'La Maquinista'),row(true,month+'-03',120,'Slap Lunes'),row(false,month+'-10',96,'Slap Lunes'),row(false,month+'-18',72,'La Maquinista',false),row(true,month+'-05',60,'Taller puntual')];
const mode=process.env.HORAS_PERSONAL_DATA||'demo';
let nativeHandler=null,sourceLabel='Datos ficticios de demostración';
if(mode==='ledger'){
 const fixture=require('./fixtures/personal-reports.cjs').native();
 nativeHandler=require('../api/test.js').createHandler({profile:'production',writeEnabled:false,calendarWriteEnabled:false,request:fixture.request});
 sourceLabel='Casos de prueba de todos los meses de 2025 y 2026';
}
if(mode==='snapshot'){
 const snapshot=JSON.parse(require('node:fs').readFileSync(process.env.HORAS_PERSONAL_SNAPSHOT,'utf8'));
 if(snapshot.sourceId!==require('../protected-config.js').create('production').SPREADSHEET_ID)throw Error('Origen de la lectura incorrecto');
 details=[];for(const record of snapshot.records)if(record.values[5]!==undefined&&record.values[5]!==null)details[record.row-2]=record.values.map((v,i)=>i===5&&typeof v==='number'?require('../locale-data.js').display(require('../locale-data.js').fromSerial(v)):v??'');
 details=Array.from(details,r=>r||[]);
 sourceLabel='Copia de lectura de Detalle · 2025 y 2026 · Captura '+snapshot.modifiedTime.slice(0,10);
}
server.removeAllListeners('request');
server.on('request',async(req,res)=>{
 if(req.url==='/'||req.url.startsWith('/index.html')){
  const end=res.end;res.end=function(body,...args){if(typeof body==='string')body=body.replace('Vista local del modo protegido · Sin conexión a Google ni datos personales',sourceLabel+' · Solo lectura, sin conexión a Google').replace('<div class="reports-personal-intro">','<p class="report-data-note">'+sourceLabel+' · Solo lectura</p><div class="reports-personal-intro">');return end.call(this,body,...args);};
 }

 if(req.url.startsWith('/api/production?api=locale')&&req.method==='POST'){
  let body='';for await(const chunk of req)body+=chunk;
  if(JSON.parse(body||'{}').action==='data'){
   if(nativeHandler){req.body={action:'data',spreadsheetId:require('../protected-config.js').create('production').SPREADSHEET_ID};req.query=Object.fromEntries(new URL(req.url,'http://localhost').searchParams);req.headers.origin=undefined;res.status=n=>{res.statusCode=n;return res;};res.json=data=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(data));return res;};return nativeHandler(req,res);}

   res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({spreadsheetId:require('../protected-config.js').create('production').SPREADSHEET_ID,details,groups:[],rowVersions:details.map(()=>''),warnings:[],amountWarnings:[]}));
  }
 }
 if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405,{'Content-Type':'application/json'});return res.end(JSON.stringify({error:'Demostración de solo lectura: no se guardan cambios.'}));}
 return original(req,res);
});
server.listen(Number(process.env.HORAS_PREVIEW_PORT),'127.0.0.1',()=>console.log('Mi informe · demostración sin Google: http://localhost:'+process.env.HORAS_PREVIEW_PORT));

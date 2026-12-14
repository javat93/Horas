// Read-only demonstration with synthetic sessions. No Google connection or real writes.
process.env.HORAS_PREVIEW_PORT=process.env.HORAS_PREVIEW_PORT||'3019';
const server=require('./preview-production.cjs'),Report=require('../report-tools.js');
const original=server.listeners('request')[0],{year,month}=Report.currentPeriod();
const row=(paid,date,amount,group,performed=true)=>[paid?'X':'',performed?'X':'','','X',24,date,amount,1,group,'Datos de demostración','','','17:00','18:00'];
const details=[row(true,(Number(year)-2)+'-12-31',1240.5,'Slap Lunes'),row(true,(Number(year)-1)+'-02-01',865,'La Maquinista'),row(true,month+'-03',120,'Slap Lunes'),row(false,month+'-10',96,'Slap Lunes'),row(false,month+'-18',72,'La Maquinista',false),row(true,month+'-05',60,'Taller puntual')];
server.removeAllListeners('request');
server.on('request',async(req,res)=>{
 if(req.url.startsWith('/api/production?api=locale')&&req.method==='POST'){
  let body='';for await(const chunk of req)body+=chunk;
  if(JSON.parse(body||'{}').action==='data'){
   res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({spreadsheetId:require('../protected-config.js').create('production').SPREADSHEET_ID,details,groups:[],rowVersions:details.map(()=>''),warnings:[],amountWarnings:[]}));
  }
 }
 if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405,{'Content-Type':'application/json'});return res.end(JSON.stringify({error:'Demostración de solo lectura: no se guardan cambios.'}));}
 return original(req,res);
});
server.listen(Number(process.env.HORAS_PREVIEW_PORT),'127.0.0.1',()=>console.log('Mi informe · demostración sin Google: http://localhost:'+process.env.HORAS_PREVIEW_PORT));

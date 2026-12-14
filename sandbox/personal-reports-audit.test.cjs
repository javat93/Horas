const {test,before}=require('node:test'),assert=require('node:assert/strict');
const R=require('../report-tools.js'),D=require('../locale-data.js'),G=require('../group-identity.js'),F=require('./fixtures/personal-reports.cjs');
let events,fixture;
before(async()=>{
 fixture=F.native();let data,status=200;
 const handler=require('../api/test.js').createHandler({profile:'production',writeEnabled:false,calendarWriteEnabled:false,request:fixture.request});
 const res={status(n){status=n;return this;},json(value){data=value;return this;},setHeader(){}};
 await handler({method:'POST',query:{api:'locale'},headers:{authorization:'Bearer synthetic-token'},body:{action:'data',spreadsheetId:require('../protected-config.js').create('production').SPREADSHEET_ID}},res);
 assert.equal(status,200,JSON.stringify(data));
 events=data.details.filter(r=>r[5]).map(r=>({grupo:r[8],fechaStr:r[5],total:D.numeric(r[6])??0,reportTotal:D.numeric(r[6]),pagado:r[0]==='X',realizado:r[1]==='X'}));
 assert.equal(events.length,96);
 assert(fixture.calls.every(c=>c.method==='GET'&&!c.url.includes('calendar')));
});
const filtered=scope=>R.filterSessions(events,scope,D.parseSpanish,G.id);
for(const year of [2025,2026])for(let month=1;month<=12;month++)test(year+'-'+String(month).padStart(2,'0')+': origen nativo → informe; los dos grupos y los dos estados de cobro',()=>{
 const key=year+'-'+String(month).padStart(2,'0');
 for(const group of ['all','Slap Lunes','La Maquinista']){
  const expected=F.expected(year,month,group),actual=R.financialSummary(filtered({periodo:'month',mes:key,grupos:group==='all'?[]:[G.id(group)]}));
  assert.equal(actual.count,expected.count);for(const field of ['total','collected','pending'])assert.equal(Math.round(actual[field]*100),expected[field],key+' / '+group+' / '+field);
  assert.equal(Math.round((actual.collected+actual.pending)*100),expected.total);
 }
});
for(const year of [2025,2026])test(year+': el año completo coincide con sus doce meses y no incluye otro año',()=>{
 const actual=R.financialSummary(filtered({periodo:'year',anio:String(year)}));
 const expected=Array.from({length:12},(_,i)=>F.expected(year,i+1)).reduce((a,r)=>({total:a.total+r.total,collected:a.collected+r.collected,pending:a.pending+r.pending}),{total:0,collected:0,pending:0});
 assert.equal(actual.count,48);for(const f of ['total','collected','pending'])assert.equal(Math.round(actual[f]*100),expected[f]);
});
test('fechas personalizadas cruzan diciembre/enero, incluyen extremos y mantienen partidas compartidas',()=>{
 const rows=filtered({periodo:'custom',desde:'2025-12-31',hasta:'2026-01-01'});
 assert.equal(rows.length,3);assert.equal(rows.filter(r=>r.grupo==='La Maquinista').length,2);assert.equal(rows.filter(r=>r.grupo==='Slap Lunes').length,1);
});
test('curso escolar y año natural son alcances distintos; todos los grupos es la suma de selecciones',()=>{
 const school=filtered({periodo:'course',curso:'2025–2026'});assert.equal(school.length,48);
 const total=R.financialSummary(school),a=R.financialSummary(school.filter(r=>r.grupo==='Slap Lunes')),b=R.financialSummary(school.filter(r=>r.grupo==='La Maquinista'));
 assert.equal(Math.round(total.total*100),Math.round((a.total+b.total)*100));
 assert.notEqual(total.total,R.financialSummary(filtered({periodo:'year',anio:'2025'})).total);
});
test('importe del informe procede de Total, incluso con una tarifa vacía o ambigua',()=>{
 const actual=R.financialSummary([{total:0,reportTotal:135.25,precioHora:999,horas:100,amountWarning:true,pagado:true},{total:999,reportTotal:null,amountWarning:true}]);
 assert.equal(actual.total,135.25);assert.equal(actual.collected,135.25);assert.equal(actual.invalidAmounts,1);
});
test('redondeo decimal simétrico, abonos y 35 % no acumulan errores binarios',()=>{
 assert.equal(R.financialSummary([{total:1.005,pagado:true}]).total,1.01);
 assert.equal(R.financialSummary([{total:-1.005,pagado:true}]).total,-1.01);
 assert.equal(R.financialSummary([{total:1.255,pagado:true}]).total,1.26);
 const refund=R.financialSummary([{total:-.1,pagado:false}]);assert.equal(refund.retention,-.04);assert.equal(refund.net,-.06);
 const many=R.financialSummary(Array.from({length:10000},()=>({total:.1,pagado:false})));assert.equal(many.total,1000);assert.equal(many.retention,350);assert.equal(many.net,650);
 assert(R.financialSummary([{total:Number.MAX_VALUE}]).error);
});
test('fechas sin interpretar no pasan a un mes; importes vacíos y errores no pasan a cero válido',()=>{
 const rows=[{fechaStr:'31/02/2025',total:999},{fechaStr:'',total:999},{fechaStr:'01/02/2025',reportTotal:null,total:0},{fechaStr:'28/02/2025',reportTotal:0,total:0}];
 const actual=R.financialSummary(R.filterSessions(rows,{periodo:'month',mes:'2025-02'},D.parseSpanish,G.id));assert.equal(actual.count,2);assert.equal(actual.invalidAmounts,1);assert.equal(actual.total,0);
});

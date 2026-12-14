const {test}=require('node:test'),assert=require('node:assert/strict'),R=require('../report-tools.js');
test('curso escolar y grupo filtran solo la presentación sin cambiar importes',()=>{const events=[{grupo:'A',fechaStr:'2026-08-31',total:10},{grupo:'A',fechaStr:'2026-09-01',total:20},{grupo:'B',fechaStr:'2027-08-31',total:30},{grupo:'A',fechaStr:'2027-09-01',total:40}];assert.deepEqual(R.filterSessions(events,{curso:'2026–2027',grupo:'A'},v=>v,v=>v).map(e=>e.total),[20]);assert.equal(events.length,4);});
test('CSV protege fórmulas, comillas y saltos de línea; el resumen no cambia estados',()=>{assert(R.csv(['G'],[['=IMPORTXML(x)']]).includes("'=IMPORTXML(x)"));assert(R.csv(['G'],[['a"b']]).includes('a""b'));const a=[{temaId:'t',grupo:'A',activo:true,realizado:true,repasando:true}],rows=R.repertoire([{id:'t',activo:true,nombre:'Samba',numeroOrden:1,temaSlap:true}],a,'A',(a,b)=>a===b);assert.equal(rows[0][3],'Ya lo saben');assert.equal(rows[0][4],'Repasando');assert.equal(a[0].realizado,true);});

const D=require('../locale-data.js'),G=require('../group-identity.js');
const filter=(rows,scope)=>R.filterSessions(rows,scope,D.parseSpanish,G.id);
test('regresión: un año cobrado conserva sus ingresos aunque su pendiente sea cero',()=>{
 const events=Object.freeze([Object.freeze({grupo:'Slap Lunes',fechaStr:'31/12/2024',total:100.25,pagado:true,realizado:true}),Object.freeze({grupo:'La Maquinista',fechaStr:'01/01/2025',total:200,pagado:false})]);
 const old=R.financialSummary(filter(events,{periodo:'year',anio:'2024'}));assert.equal(old.total,100.25);assert.equal(old.collected,100.25);assert.equal(old.pending,0);
 const next=R.financialSummary(filter(events,{periodo:'year',anio:'2025'}));assert.equal(next.total,200);assert.equal(next.collected,0);assert.equal(next.pending,200);assert.equal(next.retention,70);assert.equal(next.net,130);
});
test('meses, años y fechas personalizadas incluyen sus extremos y respetan febrero bisiesto',()=>{
 const rows=['31/01/2024','01/02/2024','29/02/2024','01/03/2024','31/12/2024','01/01/2025'].map(fechaStr=>({fechaStr}));
 assert.deepEqual(filter(rows,{periodo:'month',mes:'2024-02'}).map(e=>e.fechaStr),['01/02/2024','29/02/2024']);
 assert.equal(filter(rows,{periodo:'custom',desde:'2024-02-29',hasta:'2024-02-29'}).length,1);
 assert.equal(filter(rows,{periodo:'year',anio:'2024'}).length,5);
 assert.equal(R.periodRange({periodo:'month',mes:'2025-02'}).to,'2025-02-28');
});
test('rangos inválidos no devuelven silenciosamente todo el histórico',()=>{
 for(const scope of [{periodo:'month',mes:'2026-13'},{periodo:'custom',desde:'2026-02-30',hasta:'2026-03-01'},{periodo:'custom',desde:'2026-12-10',hasta:'2026-12-09'},{periodo:'custom',desde:'',hasta:''},{periodo:'year',anio:'no'},{periodo:'course',curso:'2026–2028'}]){
  assert.equal(R.periodRange(scope).valid,false);assert.deepEqual(filter([{fechaStr:'01/01/2026'}],scope),[]);
 }
});
test('multiselección agrupa identidades, incluye históricos y no depende del curso activo',()=>{
 const rows=['Molí de finestrelles','Tramuntana','Slap Lunes','La Maquinista'].map(grupo=>({grupo,fechaStr:'01/05/2025'}));
 assert.equal(filter(rows,{periodo:'year',anio:'2025',grupos:[G.id('Tramuntana'),G.id('Slap Lunes')]}).length,3);
 assert.equal(filter(rows,{periodo:'all',grupos:[]}).length,4);
 assert.equal(filter(rows,{periodo:'all',grupos:[G.id('Desconocido')]}).length,0);
});
test('totales en céntimos, cobros, futuros e importes ambiguos se muestran sin inventar ceros',()=>{
 const totals=R.financialSummary([{total:.1,pagado:true},{total:.2,pagado:false},{total:10.15,pagado:false,realizado:false},{total:999,amountWarning:true},{total:NaN},{total:null}]);
 assert.equal(totals.total,10.45);assert.equal(totals.collected,.1);assert.equal(totals.pending,10.35);assert.equal(totals.retention,3.62);assert.equal(totals.net,6.73);assert.equal(totals.invalidAmounts,3);
});
test('periodo actual usa Madrid aunque el reloj UTC siga en el año anterior',()=>{assert.deepEqual(R.currentPeriod(new Date('2025-12-31T23:30:00Z')),{year:'2026',month:'2026-01'});});

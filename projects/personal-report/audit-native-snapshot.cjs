// Read-only local contrast. Never connects to Google or writes the input.
// Usage: node projects/personal-report/audit-native-snapshot.cjs <private snapshot> <private output>
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const R=require('../../report-tools.js'),D=require('../../locale-data.js'),G=require('../../group-identity.js');
const [input,output]=process.argv.slice(2);if(!input||!output)throw Error('Indica captura y salida privadas.');
const data=JSON.parse(fs.readFileSync(input,'utf8'));assert.equal(data.sourceId,require('../../protected-config.js').create('production').SPREADSHEET_ID);
const records=data.records.filter(r=>typeof r.values[5]==='number'&&Number.isInteger(r.values[5]));
const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLowerCase();
const identity=s=>['moli de finestrelles','tramuntana'].includes(normalize(s))?'cole:moli-finestrelles':normalize(s)?'nombre:'+normalize(s):'';
// Independent reference uses the raw serial day and raw stored Total, not ReportTools/LocaleData.
const raw=records.map(r=>{const v=r.values,iso=new Date(Date.UTC(1899,11,30)+v[5]*86400000).toISOString().slice(0,10),s=String(v[6]),m=s.match(/^(-?)(\d+)(?:\.(\d{1,2}))?$/);assert(m,'Revisar precisión del importe nativo en fila '+r.row);const cents=(Number(m[2])*100+Number((m[3]||'').padEnd(2,'0')))*(m[1]?-1:1);return {row:r.row,iso,id:identity(v[8]),cents,paid:v[0]==='X'||v[0]===true};});
const events=records.map(r=>({rowIdx:r.row,grupo:r.values[8],fechaStr:D.display(D.fromSerial(r.values[5])),total:D.numeric(r.values[6]),reportTotal:D.numeric(r.values[6]),pagado:r.values[0]==='X'||r.values[0]===true,realizado:r.values[1]==='X'||r.values[1]===true}));
const groups=[...new Set(raw.map(r=>r.id))],cases=[],mismatches=[];
for(const year of [2025,2026])for(const month of [null,...Array.from({length:12},(_,i)=>i+1)])for(const group of [null,...groups]){
 const key=month?year+'-'+String(month).padStart(2,'0'):String(year),expectedRows=raw.filter(r=>r.iso.startsWith(key)&&(!group||r.id===group));
 const expected=expectedRows.reduce((a,r)=>{a.count++;a.total+=r.cents;a[r.paid?'collected':'pending']+=r.cents;return a;},{count:0,total:0,collected:0,pending:0});
 const scope={periodo:month?'month':'year',...(month?{mes:key}:{anio:key}),grupos:group?[group]:[]};
 const result=R.financialSummary(R.filterSessions(events,scope,D.parseSpanish,G.id));
 const actual={count:result.count,...Object.fromEntries(['total','collected','pending'].map(f=>[f,Math.round(result[f]*100)]))};
 const match=JSON.stringify(expected)===JSON.stringify(actual);const entry={period:key,group,expectedCents:expected,actualCents:actual,match};cases.push(entry);if(!match)mismatches.push(entry);
}
const report={sourceId:data.sourceId,sourceModifiedTime:data.modifiedTime,rows:records.length,years:[2025,2026],groups:groups.length,cases:cases.length,mismatches,cellsEdited:0,calendarRequests:0,results:cases};
fs.writeFileSync(path.resolve(output),JSON.stringify(report,null,2)+'\n');console.log({rows:report.rows,groups:report.groups,cases:report.cases,mismatches:mismatches.length});assert.equal(mismatches.length,0,'Hay discrepancias: revisar antes de entregar.');

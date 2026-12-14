// Independent ledger: all months in 2025/2026, two groups, both payment states.
const headers=['Pagado','Realizado','BoloCole','Clase','Precio/hora','Dia','Total','Horas','Grupo'];
const names=['Slap Lunes','La Maquinista','Taller puntual','Grupo sin sesiones'];
const serial=(y,m,d)=>(Date.UTC(y,m-1,d)-Date.UTC(1899,11,30))/86400000;
const spanish=(y,m,d)=>String(d).padStart(2,'0')+'/'+String(m).padStart(2,'0')+'/'+y;
function details(){
 const rows=[];
 for(const y of [2025,2026])for(let m=1;m<=12;m++){
  const shift=(y-2025)*1000,last=new Date(Date.UTC(y,m,0)).getUTCDate();
  for(const [i,base,paid,group,day]of [[0,10010,true,names[0],1],[1,2020,false,names[0],15],[2,3030,true,names[1],last],[3,4040,false,names[1],last]]){
   const cents=base+m*100+shift;
   const date=i===0?serial(y,m,day):i===1?spanish(y,m,day):y+'-'+String(m).padStart(2,'0')+'-'+String(day).padStart(2,'0');
   rows.push([i===0?true:paid?'X':'',i===3?false:'X',i===2?'X':'',i===2?'':'X',i===1?(m===5?'Tarifa especial':'24,00 €'):24,date,i%2?String(cents/100).replace('.',',')+' €':cents/100,1,group]);
  }
 }
 return rows;
}
// Constants from the ledger above; deliberately no production parsing/filtering/summary calls.
function expected(y,m,group='all'){
 const add=m*100+(y-2025)*1000;
 if(group==='Slap Lunes')return {count:2,total:12030+2*add,collected:10010+add,pending:2020+add};
 if(group==='La Maquinista')return {count:2,total:7070+2*add,collected:3030+add,pending:4040+add};
 return {count:4,total:19100+4*add,collected:13040+2*add,pending:6060+2*add};
}
function native(){
 const fake=require('./daily.cjs').fake(),cell=v=>v===''?{}:{userEnteredValue:typeof v==='boolean'?{boolValue:v}:typeof v==='number'?{numberValue:v}:{stringValue:v}};
 fake.grids.set(0,[headers,...details()].map(r=>r.map(cell)));
 fake.grids.set(758405382,[['Grupo','Dirección','Precio','Bolo','Barrio'],...names.map(n=>[n,'Simulación',24,50,'Simulación'])].map(r=>r.map(cell)));
 return fake;
}
module.exports={details,expected,native,names};

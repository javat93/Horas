const {test,expect}=require('@playwright/test'),F=require('../sandbox/fixtures/personal-reports.cjs');
const money=cents=>new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR'}).format(cents/100);
const card=(page,label)=>page.locator('.financial-card').filter({has:page.getByText(label,{exact:true})}).locator('strong');
async function open(page){await page.goto('/index.html');await expect(page.locator('#lista-eventos .session-card-main')).toHaveCount(48);await page.getByRole('button',{name:'Informes y administración',exact:true}).click();await page.getByRole('tab',{name:'Mi informe',exact:true}).click();}
async function month(page,y,m){await page.getByLabel('Año del mes del informe',{exact:true}).selectOption(String(y));await page.locator('#reports-personal-panel').getByLabel('Mes del informe',{exact:true}).selectOption(String(m).padStart(2,'0'));}
async function check(page,e){for(const [label,key]of [['Total del periodo (bruto)','total'],['Cobrado','collected'],['Pendiente de cobro (bruto)','pending']])await expect(card(page,label)).toHaveText(money(e[key]));await expect(page.locator('#report-scope-summary')).toContainText(e.count+' sesiones');}
test.beforeEach(async({page})=>{await page.route('**/*',r=>new URL(r.request().url()).hostname==='localhost'?r.continue():r.abort());});
test('24 meses del libro de control: selector → API nativa → fecha/importe/cobro → tarjetas',async({page},info)=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await open(page);const calls=[];page.on('request',r=>{if(r.url().includes('/api/'))calls.push(r.url());});
 // Reverse order forces past/current/future changes, including 2026→2025.
 for(const y of [2026,2025])for(let m=12;m>=1;m--){await month(page,y,m);await check(page,F.expected(y,m));}
 await month(page,2026,3);await page.locator('#reports-personal-panel').getByLabel('Mes del informe',{exact:true}).press('ArrowUp');await expect(page.locator('#reports-personal-panel').getByLabel('Mes del informe',{exact:true})).toHaveValue('02');await check(page,F.expected(2026,2));
 await page.screenshot({path:info.outputPath('febrero-2026.jpg')});expect(errors).toEqual([]);expect(calls).toEqual([]);await expect(page.locator('#lista-eventos .session-card-main')).toHaveCount(48);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBeTruthy();
});
test('cada grupo y selección múltiple sobreviven a todos los meses y a repintados de la app',async({page})=>{
 await open(page);await page.locator('#report-group-picker > summary').click();await page.getByRole('checkbox',{name:'Slap Lunes',exact:true}).check();await page.getByRole('button',{name:'Listo',exact:true}).click();
 for(const y of [2025,2026])for(let m=1;m<=12;m++){await month(page,y,m);await check(page,F.expected(y,m,'Slap Lunes'));}
 await page.evaluate(()=>renderAll());await expect(page.getByLabel('Año del mes del informe',{exact:true})).toHaveValue('2026');await expect(page.locator('#reports-personal-panel').getByLabel('Mes del informe',{exact:true})).toHaveValue('12');await check(page,F.expected(2026,12,'Slap Lunes'));
 await page.locator('#report-group-picker > summary').click();await page.getByRole('searchbox',{name:'Buscar grupos del informe',exact:true}).fill('maquinista');await page.getByRole('checkbox',{name:'La Maquinista',exact:true}).check();await page.getByRole('button',{name:'Listo',exact:true}).click();await check(page,F.expected(2026,12));
 await page.getByRole('button',{name:'Quitar Slap Lunes',exact:true}).click();await check(page,F.expected(2026,12,'La Maquinista'));
});
test('años 2025 y 2026: CSV coincide con las tarjetas y con el libro de control independiente',async({page})=>{
 await open(page);await page.getByLabel('Periodo del informe',{exact:true}).selectOption('year');
 for(const y of [2025,2026]){
  const e=Array.from({length:12},(_,i)=>F.expected(y,i+1)).reduce((a,r)=>({count:a.count+r.count,total:a.total+r.total,collected:a.collected+r.collected,pending:a.pending+r.pending}),{count:0,total:0,collected:0,pending:0});
  await page.getByLabel('Año del informe',{exact:true}).selectOption(String(y));await check(page,e);
  const pending=page.waitForEvent('download');await page.locator('#report-export').click();const download=await pending,text=await require('node:fs/promises').readFile(await download.path(),'utf8');const rows=text.trim().split('\r\n').slice(1).map(l=>l.split(';').map(v=>v.slice(1,-1).replaceAll('""','"')));
  expect(rows).toHaveLength(48);expect(rows.every(r=>r[1].endsWith('/'+y))).toBeTruthy();expect(rows.reduce((n,r)=>n+Math.round(Number(r[4])*100),0)).toBe(e.total);expect(rows.filter(r=>r[5]==='Cobrado').reduce((n,r)=>n+Math.round(Number(r[4])*100),0)).toBe(e.collected);
 }
});

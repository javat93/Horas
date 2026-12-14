const {test,expect}=require('@playwright/test'),fs=require('node:fs');
const privateFile=process.env.PERCU_PRIVATE_CONTRAST;
test.skip(!privateFile,'Solo se ejecuta con una captura privada local expresamente indicada.');
const audit=privateFile?JSON.parse(fs.readFileSync(privateFile,'utf8')):null;
const expected=key=>audit.results.find(r=>r.period===key&&r.group===null).expectedCents;
const money=c=>new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR'}).format(c/100);
async function check(page,key){const e=expected(key);for(const [label,k]of [['Total del periodo (bruto)','total'],['Cobrado','collected'],['Pendiente de cobro (bruto)','pending']])await expect(page.locator('.financial-card').filter({has:page.getByText(label,{exact:true})}).locator('strong')).toHaveText(money(e[k]));await expect(page.locator('#report-scope-summary')).toContainText(e.count+' sesiones');}
test('captura privada: 24 meses y ambos años completos coinciden con la suma independiente de Sheets',async({page})=>{
 const errors=[],calls=[];page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',r=>new URL(r.request().url()).hostname==='localhost'?r.continue():r.abort());await page.goto('/index.html');
 await page.getByRole('button',{name:'Informes y administración',exact:true}).click();await page.getByRole('tab',{name:'Mi informe',exact:true}).click();await expect(page.locator('#reports-personal-panel')).toContainText('Copia de lectura de Detalle');
 page.on('request',r=>{if(r.url().includes('/api/'))calls.push(r.url());});
 for(const y of [2026,2025])for(let m=12;m>=1;m--){await page.getByLabel('Año del mes del informe',{exact:true}).selectOption(String(y));await page.locator('#reports-personal-panel').getByLabel('Mes del informe',{exact:true}).selectOption(String(m).padStart(2,'0'));await check(page,y+'-'+String(m).padStart(2,'0'));}
 await page.getByLabel('Periodo del informe',{exact:true}).selectOption('year');
 for(const y of [2025,2026]){await page.getByLabel('Año del informe',{exact:true}).selectOption(String(y));await check(page,String(y));const wait=page.waitForEvent('download');await page.locator('#report-export').click();const file=await wait,rows=(await fs.promises.readFile(await file.path(),'utf8')).trim().split('\r\n').slice(1).map(l=>l.split(';').map(c=>c.slice(1,-1)));expect(rows).toHaveLength(expected(String(y)).count);expect(rows.reduce((n,r)=>n+Math.round(Number(r[4])*100),0)).toBe(expected(String(y)).total);}
 await page.getByLabel('Periodo del informe',{exact:true}).selectOption('month');await page.getByLabel('Año del mes del informe',{exact:true}).selectOption('2025');await page.locator('#reports-personal-panel').getByLabel('Mes del informe',{exact:true}).selectOption('10');await check(page,'2025-10');
 if(process.env.PERCU_PRIVATE_SCREENSHOT)await page.screenshot({path:process.env.PERCU_PRIVATE_SCREENSHOT});
 expect(errors).toEqual([]);expect(calls).toEqual([]);
});

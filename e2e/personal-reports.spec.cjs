const {test,expect}=require('@playwright/test');
const details=[['X','X','','X',24,'31/12/2024',100.25,1,'Slap Lunes',''],['X','X','','X',24,'01/01/2025',80,1,'La Maquinista',''],['','','','X',24,'28/02/2025',20.5,1,'Slap Lunes',''],['','X','','X',24,'01/03/2025',40,1,'La Maquinista',''],['','X','','X',24,'01/03/2025',60,1,'Taller puntual','']];
async function open(page){await page.goto('/index.html');await expect(page.locator('#lista-eventos .session-card-main')).toHaveCount(3);await page.getByRole('button',{name:'Informes y administración',exact:true}).click();await page.getByRole('tab',{name:'Mi informe',exact:true}).click();}
const amount=(page,label)=>page.locator('.financial-card').filter({has:page.getByText(label,{exact:true})}).locator('strong');
test.beforeEach(async({page})=>{
 await page.route('**/*',route=>new URL(route.request().url()).hostname==='localhost'?route.continue():route.abort());
 await page.route('**/api/production?api=locale*',route=>route.request().postDataJSON()?.action==='data'?route.fulfill({json:{spreadsheetId:'1sjXj8LYRWHNCp9X43nl-Cn5LSFLcFy42j2QB24Zxh60',details,groups:[],rowVersions:details.map(()=>''),warnings:[],amountWarnings:[]}}):route.continue());
});
test('años cobrados y meses se calculan sin lecturas, escrituras ni cambios de sesiones',async({page},info)=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await open(page);
 const requests=[];page.on('request',r=>{if(r.url().includes('/api/'))requests.push(r.url());});
 await page.getByLabel('Periodo del informe',{exact:true}).selectOption('year');await page.getByLabel('Año del informe',{exact:true}).selectOption('2024');
 await expect(amount(page,'Total del periodo (bruto)')).toContainText('100,25');await expect(amount(page,'Cobrado')).toContainText('100,25');await expect(amount(page,'Pendiente de cobro (bruto)')).toContainText('0,00');
 await page.screenshot({path:info.outputPath('mi-informe.jpg')});
 await page.getByLabel('Año del informe',{exact:true}).selectOption('2025');await expect(amount(page,'Total del periodo (bruto)')).toContainText('200,50');
 await page.getByLabel('Periodo del informe',{exact:true}).selectOption('month');await page.getByLabel('Año del mes del informe',{exact:true}).selectOption('2025');await page.locator('#reports-personal-panel').getByLabel('Mes del informe',{exact:true}).selectOption('02');await expect(amount(page,'Total del periodo (bruto)')).toContainText('20,50');
 await expect(page.locator('#lista-eventos .session-card-main')).toHaveCount(3);expect(requests).toEqual([]);expect(errors).toEqual([]);
});
test('buscar y seleccionar varios grupos conserva selección y filtra también el CSV',async({page})=>{
 await open(page);await page.getByLabel('Periodo del informe',{exact:true}).selectOption('year');await page.getByLabel('Año del informe',{exact:true}).selectOption('2025');
 await page.locator('#report-group-picker > summary').click();await page.getByRole('searchbox',{name:'Buscar grupos del informe',exact:true}).fill('slap');await page.getByRole('checkbox',{name:'Slap Lunes',exact:true}).check();
 await page.getByRole('searchbox',{name:'Buscar grupos del informe',exact:true}).fill('maquinista');await page.getByRole('checkbox',{name:'La Maquinista',exact:true}).check();await page.getByRole('button',{name:'Listo',exact:true}).click();
 await expect(page.locator('#report-group-selection button')).toHaveCount(2);await expect(amount(page,'Total del periodo (bruto)')).toContainText('140,50');
 const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Descargar sesiones CSV',exact:true}).click();const download=await pending;
 const text=await require('node:fs/promises').readFile(await download.path(),'utf8');expect(download.suggestedFilename()).toBe('sesiones-2025.csv');expect(text).toContain('Slap Lunes');expect(text).toContain('La Maquinista');expect(text).not.toContain('Taller puntual');expect(text).not.toContain('2024');
 await page.getByRole('button',{name:'Cerrar informes',exact:true}).click();await page.getByRole('button',{name:'Informes y administración',exact:true}).click();await expect(page.locator('#report-group-selection button')).toHaveCount(2);
 await page.locator('#report-group-picker > summary').click();await page.getByRole('searchbox',{name:'Buscar grupos del informe',exact:true}).fill('');await expect(page.getByRole('checkbox',{name:'Slap Lunes',exact:true})).toBeChecked();
 await page.getByRole('button',{name:'Todos los grupos',exact:true}).click();await expect(amount(page,'Total del periodo (bruto)')).toContainText('200,50');
});
test('una carga fallida pide conectar y no presenta ceros como si fueran un informe',async({page})=>{
 await page.route('**/api/production?api=locale*',route=>route.fulfill({status:503,json:{error:'Carga no disponible (simulada)'}}));
 await page.goto('/index.html');await page.getByRole('button',{name:'Informes y administración',exact:true}).click();await page.getByRole('tab',{name:'Mi informe',exact:true}).click();
 await expect(page.locator('#stats-info')).toContainText('Conecta Google para cargar tus sesiones');await expect(page.locator('#stats-info .financial-card')).toHaveCount(0);await expect(page.locator('#report-export')).toBeDisabled();
});
test('fechas inválidas y búsquedas sin resultados no muestran un histórico engañoso',async({page})=>{
 await open(page);await page.getByLabel('Periodo del informe',{exact:true}).selectOption('custom');await page.getByLabel('Fecha inicial del informe',{exact:true}).fill('2025-03-01');await page.getByLabel('Fecha final del informe',{exact:true}).fill('2025-03-01');
 await expect(amount(page,'Total del periodo (bruto)')).toContainText('100,00');await page.getByLabel('Fecha final del informe',{exact:true}).fill('2025-02-28');await expect(page.locator('#report-error')).toContainText('anterior o igual');await expect(page.locator('#stats-info .financial-card')).toHaveCount(0);await expect(page.locator('#report-export')).toBeDisabled();
 await page.getByLabel('Fecha final del informe',{exact:true}).fill('2025-03-01');await expect(page.locator('#report-error')).toBeHidden();
 await page.locator('#report-group-picker > summary').click();await page.getByRole('searchbox',{name:'Buscar grupos del informe',exact:true}).fill('no-existe');await expect(page.getByText('No hay grupos que coincidan con la búsqueda.',{exact:true})).toBeVisible();await page.getByRole('searchbox',{name:'Buscar grupos del informe',exact:true}).press('Escape');await expect(page.locator('#report-group-picker')).not.toHaveAttribute('open');await expect(page.locator('#reports-dialog')).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBeTruthy();
});

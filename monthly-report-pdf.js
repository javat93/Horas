(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.MonthlyReportPDF=api;})(typeof globalThis!=='undefined'?globalThis:this,function(root){
'use strict';let loading;
function library(){if(root.PDFLib)return Promise.resolve(root.PDFLib);if(!loading)loading=new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='vendor/pdf-lib.min.js?v=1.17.1';script.onload=()=>root.PDFLib?resolve(root.PDFLib):reject(Error('No se pudo preparar el PDF.'));script.onerror=()=>reject(Error('No se pudo cargar el PDF. Revisa la conexión.'));document.head.append(script);}).catch(error=>{loading=null;throw error;});return loading;}
async function createFile(report,createdAt=new Date().toISOString(),lib){
 if(report.errors.length)throw Error(report.errors.join(' '));if(!report.sessions.length)throw Error('No hay sesiones seleccionadas para este mes.');
 lib=lib||await library();const pdf=await lib.PDFDocument.create(),font=await pdf.embedFont(lib.StandardFonts.Helvetica),bold=await pdf.embedFont(lib.StandardFonts.HelveticaBold);
 pdf.setTitle('Previsión para facturación - '+report.month);pdf.setAuthor('PercuManager');pdf.setSubject('Horas realizadas y previstas; estados originales conservados.');
 const clean=value=>Array.from(String(value)).map(c=>{try{font.encodeText(c);return c;}catch{return '?';}}).join('');
 const num=n=>new Intl.NumberFormat('es-ES',{maximumFractionDigits:4}).format(n),money=n=>new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR'}).format(n);
 const wrap=(value,width,size=9)=>{const lines=[];let line='';for(const char of clean(value)){if(char==='\n'||(line&&font.widthOfTextAtSize(line+char,size)>width)){lines.push(line);line='';}if(char!=='\n')line+=char;}lines.push(line);return lines;};
 let page,y;const ink=lib.rgb(.12,.17,.25),muted=lib.rgb(.33,.39,.45);
 function text(value,x,at,size=10,strong=false){page.drawText(clean(value),{x,y:at,size,font:strong?bold:font,color:ink});}
 function newPage(){page=pdf.addPage(lib.PageSizes.A4);y=801;text('Previsión para facturación · '+report.month,32,y,16,true);y-=23;text('PercuManager · '+new Intl.DateTimeFormat('es-ES',{timeZone:'Europe/Madrid',dateStyle:'short',timeStyle:'short'}).format(new Date(createdAt)),32,y,9);y-=24;}
 function space(height){if(y-height<44)newPage();}
 function paragraph(value){const lines=wrap(value,530,10);space(lines.length*14+8);for(const line of lines){text(line,32,y);y-=14;}y-=8;}
 function table(headers,rows,widths){
  const header=()=>{space(34);page.drawRectangle({x:32,y:y-10,width:531,height:25,color:lib.rgb(.9,.94,.99)});let x=32;headers.forEach((v,i)=>{text(v,x+5,y,9,true);x+=widths[i];});y-=29;};header();
  for(const row of rows){const cells=row.map((v,i)=>wrap(v,widths[i]-10)),height=Math.max(...cells.map(c=>c.length))*12+12;if(y-height<44){newPage();header();}let x=32;cells.forEach((lines,i)=>{lines.forEach((line,j)=>text(line,x+5,y-j*12,9));x+=widths[i];});y-=height;page.drawLine({start:{x:32,y:y+8},end:{x:563,y:y+8},thickness:.4,color:muted});}y-=12;
 }
 newPage();paragraph('Incluye '+(report.includePending?'sesiones realizadas y pendientes seleccionadas del mes.':'solo sesiones realizadas seleccionadas del mes.')+' Las pendientes se identifican como previstas.');
 paragraph('Realizadas: '+num(report.completed.hours)+' h · '+money(report.completed.amount)+' | Previstas: '+num(report.planned.hours)+' h · '+money(report.planned.amount));
 paragraph('TOTAL: '+num(report.total.hours)+' h · '+money(report.total.amount)+' · '+report.total.count+' sesiones. Importes de las sesiones, sin aplicar retenciones adicionales.');
 paragraph('Este informe no modifica sesiones, cobros, Google Sheets ni Calendar. Incluye también sesiones cobradas si están seleccionadas. No acredita que las horas previstas se hayan realizado.');
 for(const warning of report.warnings)paragraph(warning);
 table(['Grupo','Clases','Bolos','Horas','Importe'],report.groups.map(g=>[g.name,g.classes,g.gigs,num(g.hours),money(g.amount)]),[247,50,45,65,124]);
 paragraph('Detalle de sesiones seleccionadas');
 table(['Fecha / horario','Grupo / tipo','Estado','Horas','Importe'],report.sessions.map(s=>[s.date.split('-').reverse().join('/')+(s.start&&s.end?'\n'+s.start+'–'+s.end:''),s.group+'\n'+s.type+(s.paid?' · Cobrado':''),s.performed?'Realizada':'Prevista',num(s.hours),money(s.amount)]),[118,166,77,55,115]);
 const pages=pdf.getPages();pages.forEach((p,i)=>p.drawText('PercuManager · '+(i+1)+' / '+pages.length,{x:32,y:20,size:8,font,color:muted}));
 return new File([await pdf.save()],'PercuManager-prevision-'+report.month+'.pdf',{type:'application/pdf'});
}
return {createFile};
});

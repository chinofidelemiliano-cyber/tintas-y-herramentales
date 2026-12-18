import {criticalPath, oneWayAnova, factorialDesign, crossedGage} from './engineering-methods.js';
import {openEngineeringStorage} from './engineering-storage.js';
import {calculateEngineering} from './engineering-formulas.js';
const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hours=ms=>Math.round(ms/600)/100;
const intl=new Intl.NumberFormat('es-MX',{maximumFractionDigits:2});
const stamp=ms=>new Date(ms).toLocaleString('es-MX',{dateStyle:'short',timeStyle:'short'});
const activities=['Preparación','Montaje','Ajuste','Igualación','Producción','Cambio de bobina','Limpieza','Necesidades personales','Espera de material','Espera de herramientas','Falla mecánica','Inspección','Rebobinado','Entrega de producto','Otros paros'];
const methods={
 'Lean Manufacturing':['Flujo actual','Desperdicios observados','Flujo futuro','Acciones'],
 'Six Sigma':['CTQ','Defecto y oportunidad','Línea base','Meta'],
 DMAIC:['Definir','Medir','Analizar','Mejorar','Controlar'],
 PDCA:['Planear','Hacer','Verificar','Actuar'],
 Kaizen:['Situación actual','Propuesta','Prueba','Resultado'],
 '5S':['Clasificar','Ordenar','Limpiar','Estandarizar','Sostener'],
 SMED:['Tareas internas','Tareas externas','Conversión de tareas','Tiempo antes y después'],
 TPM:['Equipo','Pérdida','Mantenimiento autónomo','Mantenimiento planificado'],
 TQM:['Requisito del cliente','Indicador de calidad','Responsable','Control'],
 'Just in Time':['Demanda','Frecuencia','Reposición','Restricciones'],
 Kanban:['Insumo o tarea','Señal de reposición','Límite de trabajo en proceso','Responsable'],
 'Poka-Yoke':['Error','Causa','Prevención o detección','Prueba'],
 VSM:['Proceso','Flujo de material','Flujo de información','Tiempo de valor y espera'],
 SIPOC:['Proveedores','Entradas','Proceso','Salidas','Clientes'],
 'AMEF/FMEA':['Función','Modo y efecto de falla','Causa','Controles','Severidad, ocurrencia y detección','Acción'],
 '8D':['D1 Equipo','D2 Problema','D3 Contención','D4 Causa','D5 Corrección','D6 Validación','D7 Prevención','D8 Cierre'],
 '5 porqués':['Problema','Porqué 1','Porqué 2','Porqué 3','Porqué 4','Porqué 5','Acción'],
 Ishikawa:['Efecto','Método','Máquina','Material','Personal','Medición','Entorno'],
 Pareto:['Período','Causas y frecuencias','Causas prioritarias','Acciones'],
 A3:['Contexto','Situación actual','Objetivo','Causa','Contramedida','Seguimiento'],
 Gemba:['Lugar','Observación','Evidencia','Seguimiento'],
 'Trabajo estandarizado':['Secuencia','Tiempo estándar','Inventario estándar','Puntos de calidad'],
 'Estudio de tiempos y movimientos':['Operación','Elementos','Observaciones','Suplementos justificados','Tiempo estándar'],
 'Balanceo de cargas':['Tareas','Estaciones','Ciclo objetivo','Carga por estación'],
 'Teoría de restricciones':['Restricción','Explotar','Subordinar','Elevar','Revisar'],
 'Matriz RACI':['Actividades','Responsables','Aprobadores','Consultados','Informados'],
 'Matriz de habilidades':['Puesto','Competencias','Nivel actual','Nivel requerido','Capacitación'],
 'Matriz de prioridades':['Criterios','Opciones','Puntuaciones','Decisión'],
 'Objetivos SMART':['Específico','Medible','Alcanzable','Relevante','Tiempo'],
 'Análisis costo-beneficio':['Alternativas','Costos','Beneficios','Horizonte','Decisión'],
 'Ruta crítica CPM':['Tareas','Precedencias','Duraciones','Ruta crítica','Holguras'],
 PERT:['Tareas','Estimaciones optimista, probable y pesimista','Dependencias','Riesgos'],
 DOE:['Respuesta','Factores','Niveles','Bloques y réplicas','Plan de ensayos'],
 ANOVA:['Hipótesis','Grupos','Supuestos','Resultados y decisión'],
 'Gage R&R':['Instrumento','Piezas, operadores y réplicas','Procedimiento','Repetibilidad','Reproducibilidad']
};
const input=(name,label,type='text',value='',attrs='')=>'<label class="field">'+escapeHtml(label)+'<input name="'+name+'" type="'+type+'" value="'+escapeHtml(value)+'" '+attrs+'></label>';
const textarea=(name,label,value='')=>'<label class="field">'+escapeHtml(label)+'<textarea name="'+name+'" rows="2" maxlength="3000">'+escapeHtml(value)+'</textarea></label>';
const select=(name,label,options)=>'<label class="field">'+escapeHtml(label)+'<select name="'+name+'">'+options.map(option=>'<option>'+escapeHtml(option)+'</option>').join('')+'</select></label>';
const num=(name,label,min=0)=>input(name,label,'number','', 'min="'+min+'" step="any"');
const shiftFields=[['prep','Preparación'],['mount','Montaje'],['adjust','Ajuste'],['mix','Igualación'],['inspect','Inspección'],['wash','Limpieza'],['rewind','Rebobinado'],['handoff','Entrega'],['breaks','Descansos'],['supplements','Suplementos aún no incluidos']];

export function planProduction(data){
 const n=name=>Number(data[name]||0);
 const start=Date.parse(data.start),due=Date.parse(data.due),meters=n('meters'),speed=n('speed'),roll=n('roll');
 const inputs=[meters,speed,roll,n('changes'),n('changeMinutes'),n('contingency'),n('qty'),...shiftFields.map(([name])=>n(name))];
 if(!Number.isFinite(start)||!Number.isFinite(due)||due<=start||!meters||!speed||inputs.some(value=>!Number.isFinite(value)||value<0)||n('contingency')>100)throw Error('Captura fechas válidas, metros y velocidad. Los tiempos son no negativos y la reserva debe estar entre 0 y 100 %.');
 const changes=data.changes!==''&&data.changes!=null?n('changes'):roll>0?Math.max(0,Math.ceil(meters/roll)-1):0;
 if(!Number.isInteger(changes))throw Error('El número de cambios debe ser entero.');
 const overhead=shiftFields.reduce((sum,[name])=>sum+n(name),0)+changes*n('changeMinutes');
 const factor=1+n('contingency')/100,duration=(overhead+meters/speed)*factor;
 const available=(due-start)/60000,runCapacity=Math.max(0,available/factor-overhead);
 const end=start+duration*60000;
 if(!Number.isFinite(end)||Math.abs(end)>8.64e15)throw Error('La programación excede el rango de fechas.');
 return {start,due,end,latest:due-duration*60000,minutes:duration,changes,metersPerHour:speed*60,labelsPerHour:n('qty')/meters*speed*60,
  requiredSpeed:runCapacity>0?meters/runCapacity:null,remaining:available-duration,capacity:Math.max(0,runCapacity*speed-meters)};
}
const formData=form=>Object.fromEntries(new FormData(form));
const nextId=()=>globalThis.crypto?.randomUUID?.()||String(Date.now())+Math.random();
const duration=entry=>entry.segments.reduce((sum,[start,end])=>sum+(Math.max(start,end??Date.now())-start),0);
export function unionDuration(segments){
 const sorted=[...segments].filter(([a,b])=>b>a).sort((a,b)=>a[0]-b[0]);
 let start=0,end=0,total=0;
 for(const [a,b] of sorted){if(a>end){total+=end-start;start=a;end=b;}else end=Math.max(end,b);}
 return total+end-start;
}

export async function mountEngineeringWorkspace(root,{request,toast,orders=[],views=[]}){
 root.textContent='Cargando planeación…';
 let storage;
 try{storage=await openEngineeringStorage({area:'operations',request,defaults:{plans:[],timers:[],standards:[],forms:[],people:[],calibrations:[]}});}
 catch(error){root.textContent=error.message;return;}
 if(!root.isConnected)return;
 let state=storage.document;
 let pane='Inicio';
 const save=async(field,value)=>{await storage.save({[field]:value});state=storage.document;};
 let orderBy='FIFO';
 const current=()=>Number(root.querySelector('[data-edit-id]')?.dataset.editId??-1);
 const saveRow=async(field,row,index=-1)=>{
  const rows=[...state[field]];
  if(index<0)rows.push({...row,id:nextId()});else rows[index]={...rows[index],...row};
  await save(field,rows);
 };
 const entryForm=(title,fields,action='Guardar')=>'<h3>'+escapeHtml(title)+'</h3><form><div class="form-grid">'+fields+'</div><div class="actions"><button class="btn primary">'+action+'</button></div><p class="notice" data-operation-result aria-live="polite"></p></form>';
 const dataTable=(headers,rows)=>'<div class="table-wrap"><table><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>';
 const cell=value=>'<td>'+escapeHtml(value)+'</td>';
 const editButton=(index,label='Editar')=>'<td><button type="button" class="btn" data-edit="'+index+'">'+label+'</button></td>';
 const planFields=()=>'<label class="field">Cargar orden pendiente<select name="existing"><option value="">Captura manual</option>'+
  orders.filter(order=>order.status==='draft').map(order=>'<option value="'+escapeHtml(order.id)+'">'+escapeHtml([order.folio,order.np,order.product].filter(Boolean).join(' · '))+'</option>').join('')+
  '</select></label>'+input('folio','Orden','text','','required')+input('part','Número de parte','text','','required')+input('product','Producto')+
  input('machine','Máquina','text','','required')+input('operator','Operador','text','','required')+input('material','Material')+input('ink','Tinta / color')+input('tooling','Herramental')+input('start','Inicio','datetime-local','','required')+
  input('due','Compromiso de entrega','datetime-local','','required')+num('qty','Cantidad solicitada (etiquetas)')+
  num('meters','Metros requeridos',.001)+num('speed','Velocidad prevista (m/min)',.001)+num('roll','Metros útiles por bobina')+
  num('changes','Cambios de bobina (opcional)')+num('changeMinutes','Tiempo por cambio (min)')+
  num('contingency','Contingencia sobre tiempo base (%)')+num('actual','Tiempo real de la orden (min)')+num('operating','Tiempo operativo real (min)')+num('actualMeters','Metros producidos reales')+num('goodMeters','Metros buenos reales')+num('cost','Costo real (MXN)')+
  shiftFields.map(([name,label])=>num(name,label+' (min)')).join('');
 function displayPlan(p,data){
  return 'Termina '+stamp(p.end)+' · Último inicio '+stamp(p.latest)+' · '+intl.format(p.minutes)+' min · '+intl.format(p.metersPerHour)+' m/h · '+intl.format(p.labelsPerHour)+' etiquetas/h · '+p.changes+' cambios · '+
   (p.remaining<0?'Atraso estimado de '+intl.format(-p.remaining)+' min':'Disponibles '+intl.format(p.remaining)+' min y '+intl.format(p.capacity)+' m')+
   ' · Velocidad necesaria '+(p.requiredSpeed==null?'fuera del tiempo disponible':intl.format(p.requiredSpeed)+' m/min')+
   (data.actual!==''&&data.actual!=null?' · Desviación real '+intl.format(Number(data.actual)-p.minutes)+' min':'');
 }
 function schedule(){
  const rows=state.plans.map((plan,index)=>({plan,index,...planProduction(plan)}));
  const priority={'Material y herramental':(a,b)=>[a.plan.material,a.plan.ink,a.plan.tooling].join('|').localeCompare([b.plan.material,b.plan.ink,b.plan.tooling].join('|')),FIFO:(a,b)=>a.index-b.index,EDD:(a,b)=>a.due-b.due,SPT:(a,b)=>a.minutes-b.minutes,'Razón crítica':(a,b)=>(a.due-Date.now())/a.minutes-(b.due-Date.now())/b.minutes};
  rows.sort(priority[orderBy]);
  const conflict=entry=>rows.some(other=>other!==entry&&entry.start<other.end&&other.start<entry.end&&
   ['machine','operator'].some(field=>entry.plan[field].trim().toLowerCase()===other.plan[field].trim().toLowerCase()));
  const min=Math.min(...rows.map(row=>row.start)),max=Math.max(...rows.map(row=>row.end));
  return '<label class="field">Ordenar calendario<select data-priority>'+Object.keys(priority).map(label=>'<option '+(label===orderBy?'selected':'')+'>'+label+'</option>').join('')+'</select></label>'+
   (rows.length?dataTable(['Orden / NP','Máquina y operador','Inicio y fin','Saturación y conflictos','Calendario','Acción'],rows.map(entry=>{
    const {plan,start,end,index,remaining}=entry;
    return '<tr>'+cell(plan.folio+' · '+plan.part)+cell(plan.machine+' · '+plan.operator)+cell(stamp(start)+' – '+stamp(end))+
     cell([conflict(entry)?'Conflicto de máquina u operador':'',remaining<0?'Riesgo de atraso':''].filter(Boolean).join(' · ')||'Sin conflicto detectado')+
     '<td><div class="engineering-gantt"><span style="left:'+100*(start-min)/(max-min)+'%;width:'+100*(end-start)/(max-min)+'%"></span></div></td>'+editButton(index,'Reprogramar')+'</tr>';
   })):'<p class="notice">Las órdenes programadas aparecerán en el calendario.</p>');
 }
 function timers(){
  return entryForm('Registrar actividad',input('part','NP','text','','required')+input('machine','Máquina','text','','required')+
   input('operator','Operador','text','','required')+select('activity','Actividad',activities)+select('stops','¿Detiene la máquina?',['No','Sí']),'Iniciar')+
   dataTable(['Actividad','NP / máquina','Tiempo (min)','Acciones'],state.timers.map((entry,index)=>{
    const running=entry.segments.at(-1)[1]==null;
    return '<tr>'+cell(entry.activity)+cell(entry.part+' · '+entry.machine)+'<td data-elapsed="'+index+'">'+intl.format(hours(duration(entry)))+'</td>'+
     '<td class="actions">'+(!entry.finished?'<button type="button" class="btn" data-timer="'+index+'" data-mode="'+(running?'pause':'resume')+'">'+(running?'Pausar':'Continuar')+'</button><button type="button" class="btn" data-timer="'+index+'" data-mode="finish">Finalizar</button>':'<button type="button" class="btn" data-timer="'+index+'" data-mode="correct">Corregir</button>')+'</td></tr>';
   }));
 }
 function standards(){
  return entryForm('Guardar versión de estándar por NP',input('part','Número de parte','text','','required')+input('product','Producto','text','','required')+
   input('client','Cliente')+input('machine','Máquina')+input('kind','Tipo de producción')+input('operator','Operador')+
   input('material','Material')+num('width','Ancho (mm)')+num('inks','Colores')+input('cylinders','Cilindros y dientes')+input('die','Suaje')+
   num('cavities','Cavidades')+num('qty','Millares solicitados')+num('meters','Metros requeridos')+
   num('speed','Velocidad estándar (m/min)')+num('actualSpeed','Velocidad real (m/min)')+
   num('run','Tiempo de producción (min)')+num('changes','Tiempo de cambios de bobina (min)')+num('stops','Tiempo de paros (min)')+
   num('scrap','Scrap (m)')+num('contingency','Contingencias (min)')+num('standard','Tiempo estándar (min)')+num('actual','Tiempo real (min)')+
   shiftFields.map(([name,label])=>num(name,label+' (min)')).join('')+textarea('evidence','Datos históricos revisados y motivo de la nueva versión'))+
   dataTable(['NP','Producto','Máquina','Versión','Vigente desde','Acción'],state.standards.map((value,index)=>'<tr>'+cell(value.part)+cell(value.product)+cell(value.machine)+cell(value.version)+cell(stamp(value.date))+editButton(index,'Usar como base')+'</tr>'));
 }
 function dashboard(){
  return '<label class="field">Período<select data-kpi-period><option>Diario</option><option>Semanal</option><option selected>Mensual</option><option>Anual</option></select></label>'+
   '<label class="field">Fecha de referencia<input type="date" data-kpi-date value="'+new Date().toLocaleDateString('sv-SE')+'"></label><div data-kpi-results></div>';
 }
 function drawDashboard(body){
  const period=body.querySelector('[data-kpi-period]').value,day=body.querySelector('[data-kpi-date]').value;
  if(!day)return;
  const start=new Date(day+'T00:00:00'),end=new Date(start);
  if(period==='Semanal'){start.setDate(start.getDate()-(start.getDay()+6)%7);end.setTime(+start);end.setDate(end.getDate()+7);}
  else if(period==='Mensual'){start.setDate(1);end.setTime(+start);end.setMonth(end.getMonth()+1);}
  else if(period==='Anual'){start.setMonth(0,1);end.setTime(+start);end.setFullYear(end.getFullYear()+1);}
  else end.setDate(end.getDate()+1);
  const orders=state.plans.map(row=>({row,...planProduction(row)})).filter(order=>order.start>=+start&&order.start<+end);
  const completed=orders.filter(({row})=>row.actual!==''&&row.actual!=null);
  const measured=completed.filter(({row})=>['operating','actualMeters','goodMeters'].every(name=>row[name]!==''&&row[name]!=null)&&
   Number(row.operating)<=Number(row.actual)&&Number(row.goodMeters)<=Number(row.actualMeters));
  const total=(rows,fn)=>rows.reduce((sum,row)=>sum+fn(row),0);
  const scheduled=total(measured,e=>e.minutes),operating=total(measured,e=>Number(e.row.operating));
  const ideal=total(measured,e=>Number(e.row.operating)*Number(e.row.speed));
  const gross=total(measured,e=>Number(e.row.actualMeters)),good=total(measured,e=>Number(e.row.goodMeters));
  const pct=(a,b)=>b>0?intl.format(a/b*100)+' %':'Sin datos';
  const punctual=completed.filter(e=>e.start+60000*Number(e.row.actual)<=e.due);
  const completeMeasured=completed.filter(({row})=>row.goodMeters!==''&&row.goodMeters!=null);
  const otif=completeMeasured.filter(e=>punctual.includes(e)&&Number(e.row.goodMeters)>=Number(e.row.meters));
  const kpis=[
   ['Órdenes programadas',orders.length],['Órdenes con tiempo real',completed.length],['Órdenes con datos para OEE',measured.length],
   ['Disponibilidad',pct(operating,scheduled)],['Rendimiento',pct(gross,ideal)],['Calidad',pct(good,gross)],
   ['OEE',operating&&ideal&&gross&&scheduled?pct(operating/scheduled*gross/ideal*good/gross,1):'Sin datos'],
   ['Scrap',pct(gross-good,gross)],['OTD',pct(punctual.length,completed.length)],['OTIF',pct(otif.length,completeMeasured.length)],
   ['Costo capturado',intl.format(total(completed,e=>Number(e.row.cost||0)))+' MXN']
  ];
  const machines=new Map();
  for(const row of state.timers.filter(entry=>entry.finished)){
   const spans=row.segments.map(([a,b])=>[Math.max(+start,a),Math.min(+end,b)]).filter(([a,b])=>b>a);
   if(!spans.length)continue;
   if(!machines.has(row.machine))machines.set(row.machine,{all:[],stops:[]});
   const item=machines.get(row.machine);item.all.push(...spans);if(row.stops==='Sí')item.stops.push(...spans);
  }
  body.querySelector('[data-kpi-results]').innerHTML='<dl class="form-grid">'+kpis.map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+value+'</dd></div>').join('')+'</dl>'+
   '<p>El OEE usa las órdenes con metraje, tiempo operativo y producción buena capturados. Los tiempos coincidentes se cuentan una vez por máquina.</p>'+
   dataTable(['Máquina','Minutos registrados','Minutos de paro'],[...machines].map(([machine,entries])=>
    '<tr>'+cell(machine)+cell(intl.format(hours(unionDuration(entries.all))))+cell(intl.format(hours(unionDuration(entries.stops))))+'</tr>'))+
   dataTable(['NP','Orden','Desviación (min)'],completed.map(order=>'<tr>'+cell(order.row.part)+cell(order.row.folio)+cell(intl.format(Number(order.row.actual)-order.minutes))+'</tr>'));
 }
 function calibrationFields(){
  return input('machine','Máquina','text','','required')+input('station','Estación')+input('part','Número de parte')+
   input('cylinder','Cilindro')+input('gear','Engranaje')+input('die','Suaje')+input('washer','Rondana')+
   input('anvil','Yunque')+input('sticky','Sticky Back')+num('plate','Espesor de placa (mm)')+
   num('tape','Espesor de Sticky Back (mm)')+input('compensation','Compensación medida (mm)','number','','step="any"')+
   textarea('evidence','Fingerprint, referencia del fabricante y notas');
 }
 function qualityPanel(){
  return entryForm('Análisis de datos de la planta',
   select('chart','Gráfica',['Tendencia','Control de individuales','Histograma','Pareto','Dispersión'])+
   textarea('values','Serie X o valores. Separa con punto y coma o saltos de línea')+
   textarea('second','Serie Y para dispersión o nombres de causas para Pareto')+
   input('lower','Límite de especificación inferior','number','','step="any"')+
   input('upper','Límite de especificación superior','number','','step="any"'),
   'Graficar')+'<canvas data-quality-chart width="960" height="400" role="img" aria-label="Gráfica de control de calidad"></canvas>';
 }
 function drawQuality(body,values){
  const input=values.values.trim().split(/[;\\s]+/).filter(Boolean);
  const series=input.map(value=>Number(value.replace(',','.')));
  if(series.length<2||series.some(value=>!Number.isFinite(value)))throw Error('Captura al menos dos observaciones numéricas.');
  const chart=body.querySelector('[data-quality-chart]'),ctx=chart.getContext('2d');
  const left=85,right=930,top=25,bottom=350,theme=getComputedStyle(body);
  ctx.fillStyle=theme.backgroundColor==='rgba(0, 0, 0, 0)'?'#fff':theme.backgroundColor;ctx.fillRect(0,0,960,400);
  ctx.fillStyle='#364653';ctx.strokeStyle='#657482';ctx.font='14px sans-serif';
  ctx.beginPath();ctx.moveTo(left,top);ctx.lineTo(left,bottom);ctx.lineTo(right,bottom);ctx.stroke();
  const max=Math.max(...series),min=Math.min(...series),avg=series.reduce((a,b)=>a+b,0)/series.length;
  const message=body.querySelector('[data-operation-result]');
  const parts=values.second.trim().split(/[;\\n]+/).filter(Boolean);
  if(['Histograma','Pareto'].includes(values.chart)){
   const bins=values.chart==='Pareto'?series.map((value,i)=>({label:parts[i]||String(i+1),value})).sort((a,b)=>b.value-a.value):[];
   if(values.chart==='Pareto'&&series.some(value=>value<0))throw Error('Las frecuencias de Pareto deben ser no negativas.');
   if(values.chart==='Histograma'){
    const count=Math.min(15,Math.ceil(Math.sqrt(series.length))),step=(max-min||1)/count;
    for(let i=0;i<count;i++)bins.push({label:intl.format(min+i*step),value:0});
    for(const value of series)bins[Math.min(count-1,Math.floor((value-min)/step))].value++;
   }
   const group=(right-left)/bins.length,peak=Math.max(1,...bins.map(x=>x.value));
   const total=bins.reduce((a,b)=>a+b.value,0);let accumulated=0;
   const points=[];
   bins.forEach(({label,value},index)=>{
    const x=left+index*group,h=value/peak*(bottom-top);
    ctx.fillStyle='#187b76';ctx.fillRect(x+3,bottom-h,Math.max(1,group-6),h);
    ctx.fillStyle='#364653';ctx.fillText(label.slice(0,18),x+2,bottom+19,group-4);
    accumulated+=value;points.push([x+group/2,bottom-accumulated/(total||1)*(bottom-top)]);
   });
   if(values.chart==='Pareto'){
    ctx.strokeStyle='#b45309';ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();
    ctx.fillText('100 %',right-43,top+11);
   }
   message.textContent=(values.chart==='Pareto'?'Frecuencia total ':'Observaciones ')+total;return;
  }
  const yValues=values.chart==='Dispersión'?values.second.trim().split(/[;\\s]+/).filter(Boolean).map(item=>Number(item.replace(',','.'))):series;
  if(yValues.length!==series.length||yValues.some(value=>!Number.isFinite(value)))throw Error('En dispersión, X e Y deben tener la misma cantidad de valores.');
  const specs=[['LIE',values.lower],['LSE',values.upper]].filter(([,v])=>v!=='').map(([label,v])=>[label,Number(v),'#b45309']);
  if(specs.length===2&&specs[0][1]>=specs[1][1])throw Error('El límite superior debe exceder al inferior.');
  const lines=[...specs];
  if(values.chart==='Control de individuales'){
   const mr=series.slice(1).reduce((total,x,i)=>total+Math.abs(x-series[i]),0)/(series.length-1),sigma=mr/1.128;
   lines.push(['LIC',avg-3*sigma,'#b91c1c'],['Media',avg,'#187b76'],['LSC',avg+3*sigma,'#b91c1c']);
  }
  const yMin=Math.min(...yValues,...lines.map(([,value])=>value)),yMax=Math.max(...yValues,...lines.map(([,value])=>value));
  const y=value=>bottom-(value-yMin)/(yMax-yMin||1)*(bottom-top-10);
  const x=(value,index)=>left+(values.chart==='Dispersión'?(value-min)/(max-min||1):index/(series.length-1))*(right-left);
  for(const [label,value,color] of lines){
   ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(left,y(value));ctx.lineTo(right,y(value));ctx.stroke();ctx.fillText(label+' '+intl.format(value),3,y(value)-3,80);
  }
  ctx.strokeStyle='#187b76';ctx.fillStyle='#187b76';ctx.beginPath();
  series.forEach((value,index)=>{const px=x(value,index),py=y(yValues[index]);if(values.chart==='Dispersión'){ctx.moveTo(px+3,py);ctx.arc(px,py,3,0,2*Math.PI);}else if(index)ctx.lineTo(px,py);else ctx.moveTo(px,py);});
  if(values.chart==='Dispersión')ctx.fill();else ctx.stroke();
  ctx.fillText(intl.format(yMax),3,top+11);ctx.fillText(intl.format(yMin),3,bottom);
  const percentiles=[50,80,90,95].map(p=>'P'+p+' '+intl.format(calculateEngineering(329,[{value:series.join(';'),unit:''},{value:String(p),unit:'%'}])));
  message.textContent=series.length>=10?'Percentiles empíricos · '+percentiles.join(' · '):'Para mostrar percentiles en este panel, captura al menos diez observaciones.';
 }
 function diagnosis(){
  return entryForm('Diagnóstico de Comco Cadet Model 700',
   select('signal','Síntoma',['Tableteo','Vibración','Rodamiento','Clutch','Engranaje','Presión','Registro'])+
   input('machine','Equipo o número de serie')+input('part','NP')+num('speed','Velocidad de banda (m/min)')+
   num('distance','Distancia entre marcas (mm)')+num('rpm','Velocidad del cilindro (rpm)')+num('teeth','Dientes')+
   textarea('measurement','Mediciones, condición observada y acción tomada'),'Calcular frecuencias');
 }
 function structuredMethod(){
  return entryForm('Análisis de metodología',select('kind','Método',['Ruta crítica CPM','ANOVA de un factor','DOE factorial 2 niveles','Gage R&R cruzado'])+
   textarea('data','Datos separados por punto y coma. Usa una fila por tarea, grupo, factor o medición.'),'Analizar')+
   '<p class="form-hint" data-method-guide></p><div data-method-output></div>';
 }
 function showMethod(body,values){
  const output=body.querySelector('[data-method-output]');
  if(values.kind==='Ruta crítica CPM'){
   const model=criticalPath(values.data);
   output.innerHTML='<p>Duración total · '+intl.format(model.duration)+' min</p>'+dataTable(['Tarea','Inicio','Fin','Inicio tardío','Holgura','Ruta crítica'],
    model.tasks.map(row=>'<tr>'+[row.name,row.start,row.finish,row.latestStart,row.slack,Math.abs(row.slack)<1e-9?'Sí':''].map(cell).join('')+'</tr>'));
  }
  if(values.kind==='ANOVA de un factor'){
   const r=oneWayAnova(values.data);
   output.innerHTML=dataTable(['Fuente','Suma de cuadrados','Grados de libertad','F'],[
    '<tr>'+['Entre grupos',intl.format(r.between),r.dfBetween,intl.format(r.f)].map(cell).join('')+'</tr>',
    '<tr>'+['Dentro de grupos',intl.format(r.within),r.dfWithin,''].map(cell).join('')+'</tr>'
   ])+'<p>Compara F con el valor crítico para tu nivel de significancia y comprueba independencia y varianzas comparables.</p>';
  }
  if(values.kind==='DOE factorial 2 niveles'){
   const r=factorialDesign(values.data);
   output.innerHTML=dataTable(['Corrida estándar',...r.factors.map(escapeHtml)],r.runs.map((row,i)=>'<tr>'+[i+1,...row].map(cell).join('')+'</tr>'))+
    '<p>Define el orden aleatorio, réplicas y bloques antes de ejecutar el ensayo.</p>';
  }
  if(values.kind==='Gage R&R cruzado'){
   const r=crossedGage(values.data);
   output.innerHTML='<p>Repetibilidad σ · '+intl.format(r.repeatability)+' · Reproducibilidad σ · '+intl.format(r.reproducibility)+
    ' · Gage R&R σ · '+intl.format(r.gage)+' · Variación del estudio atribuible al sistema de medición · '+intl.format(r.percent)+' %.</p>';
  }
 }
 function worksheet(method=Object.keys(methods)[0]){
  return entryForm('Formato de mejora',select('method','Metodología',Object.keys(methods))+
   input('title','Proyecto o proceso','text','','required')+input('owner','Responsable')+
   textarea('inputs','Entradas')+textarea('outputs','Salidas')+textarea('metrics','Tiempos e indicadores')+
   textarea('risks','Riesgos y oportunidades')+methods[method].map((label,i)=>textarea('item'+i,label)).join(''));
 }
 const peopleFields=()=>input('employee','Empleado','text','','required')+input('role','Puesto')+input('shift','Turno')+
  ['Responsabilidades','Actividades diarias','Actividades semanales','Metas','Estándares de tiempo','Indicadores','Competencias','Capacitación','Expectativas','Compromisos','Incidencias','Acciones de mejora','Evaluación periódica','Problemas del proceso, recursos o capacitación','Observaciones de desempeño individual'].map((label,index)=>textarea('field'+index,label)).join('');
 function render(){
  const tab=name=>'<button type="button" class="tab '+(name===pane?'active':'')+'" data-pane="'+name+'" aria-pressed="'+(name===pane)+'">'+name+'</button>';
  const advanced=['Estándares por NP','Calibraciones','Diagnóstico Comco','Gráficas de calidad','Metodologías','Análisis de mejora','Planes de personal'];
  root.innerHTML='<div class="page-heading"><h1>Jefe de piso</h1></div><div class="actions">'+
   ['Inicio','Planeación','Cronómetros','Indicadores'].map(tab).join('')+
   '</div><details '+(advanced.includes(pane)?'open':'')+'><summary>Herramientas avanzadas</summary><div class="actions">'+advanced.map(tab).join('')+
   '</div></details><section class="panel engineering-editor" data-work-pane></section>';
  const body=root.querySelector('[data-work-pane]');
  if(pane==='Inicio'){
   const actions=[
    ['preparacion','Preprensa','Revisa qué órdenes están pendientes de preparar.','Abrir preparación'],
    ['hojas','Producción','Consulta las órdenes listas para prensa y el avance de cada bobina.','Abrir órdenes para prensistas'],
    ['hojas','Rebobinado','Revisa las bobinas terminadas y listas para rebobinar.','Abrir rebobinado']
   ].filter(([view])=>views.includes(view));
   body.innerHTML='<h2>Trabajo del día</h2><div class="floor-actions">'+actions.map(([view,title,description,label])=>
    '<section><h3>'+title+'</h3><p>'+description+'</p><a class="btn" href="#'+view+'" '+(title==='Rebobinado'?'data-rewind-shortcut':'')+'>'+label+'</a></section>').join('')+
    '<section><h3>Programar una orden</h3><p>Calcula a qué hora termina y si llegas a la entrega.</p><button class="btn primary" data-pane="Planeación">Programar orden</button></section></div>';
   body.querySelector('[data-rewind-shortcut]')?.addEventListener('click',()=>sessionStorage.setItem('press-sheet-stage','rewind'));
  }
  if(pane==='Planeación')body.innerHTML=entryForm('Programar orden',planFields(),'Guardar en calendario')+schedule();
  if(pane==='Cronómetros')body.innerHTML=timers();
  if(pane==='Estándares por NP')body.innerHTML=standards();
  if(pane==='Indicadores'){body.innerHTML=dashboard();drawDashboard(body);}
  if(pane==='Diagnóstico Comco')body.innerHTML=diagnosis();
  if(pane==='Gráficas de calidad')body.innerHTML=qualityPanel();
  if(pane==='Calibraciones')body.innerHTML=entryForm('Nueva versión de calibración',calibrationFields())+
   dataTable(['Máquina','Estación','NP','Fecha','Acción'],state.calibrations.map((v,i)=>'<tr>'+cell(v.machine)+cell(v.station)+cell(v.part)+cell(stamp(v.date))+editButton(i,'Usar como base')+'</tr>'));
  if(pane==='Análisis de mejora')body.innerHTML=structuredMethod();
  if(pane==='Metodologías')body.innerHTML=worksheet()+dataTable(['Metodología','Proyecto','Responsable','Acción'],state.forms.map((v,i)=>'<tr>'+cell(v.method)+cell(v.title)+cell(v.owner)+editButton(i)+'</tr>'));
  if(pane==='Planes de personal')body.innerHTML=entryForm('Plan individual',peopleFields())+dataTable(['Empleado','Puesto','Turno','Acción'],state.people.map((v,i)=>'<tr>'+cell(v.employee)+cell(v.role)+cell(v.shift)+editButton(i)+'</tr>'));
  bind(body);
 }
 function bind(body){
  const form=body.querySelector('form');
  if(!form)return;
  function preview(){
   if(pane!=='Planeación')return;
   const values=formData(form);
   try{form.querySelector('[data-operation-result]').textContent=displayPlan(planProduction(values),values);}
   catch(error){form.querySelector('[data-operation-result]').textContent=error.message;}
  }
  form.oninput=preview;
  if(pane==='Análisis de mejora'){
   const guide=()=>{
    const format={'Ruta crítica CPM':'Tarea; minutos; dependencias separadas por coma',
     'ANOVA de un factor':'Grupo; observación 1; observación 2; ...',
     'DOE factorial 2 niveles':'Factor; nivel bajo; nivel alto',
     'Gage R&R cruzado':'Pieza; operador; medida. Usa una fila por réplica.'};
    body.querySelector('[data-method-guide]').textContent=format[form.elements.kind.value];
    body.querySelector('[data-method-output]').replaceChildren();
   };
   form.elements.kind.onchange=guide;guide();
  }
  if(pane==='Planeación')form.elements.existing.onchange=()=>{
   const order=orders.find(row=>String(row.id)===form.elements.existing.value);
   if(!order)return;
   const specs=order.specifications||{},plan=specs.production_plan||{};
   const defaults={folio:order.folio,part:order.np,product:order.product,machine:order.machine,operator:order.pressman,
    material:plan.material_code||plan.material_surface,ink:specs.colores,tooling:specs.suaje,meters:order.planned_meters||plan.planned_meters,
    qty:plan.requested_thousands?1000*Number(plan.requested_thousands):null,
    start:order.scheduled_date&&order.scheduled_start?order.scheduled_date.slice(0,10)+'T'+order.scheduled_start.slice(0,5):null};
   for(const [name,value] of Object.entries(defaults))form.elements[name].value=value??'';
   preview();
  };
  if(pane==='Metodologías')form.elements.method.onchange=()=>{
   const values=formData(form),inner=document.createElement('div');
   inner.innerHTML=worksheet(values.method);
   form.replaceWith(inner.querySelector('form'));
   bind(body);
   for(const name of ['method','title','owner','inputs','outputs','metrics','risks'])body.querySelector('form').elements[name].value=values[name];
  };
  form.onsubmit=async event=>{
   event.preventDefault();
   const values=formData(form);
   try{
    if(pane==='Planeación'){planProduction(values);await saveRow('plans',values,current());}
    if(pane==='Cronómetros')await saveRow('timers',{...values,segments:[[Date.now(),null]],finished:false,corrections:[]});
    if(pane==='Estándares por NP')await saveRow('standards',{...values,date:Date.now(),version:1+state.standards.filter(v=>v.part.toLowerCase()===values.part.toLowerCase()&&v.machine.toLowerCase()===values.machine.toLowerCase()).length});
    if(pane==='Análisis de mejora'){showMethod(body,values);return;}
    if(pane==='Gráficas de calidad'){drawQuality(body,values);return;}
    if(pane==='Diagnóstico Comco'){
     const {speed,distance,rpm,teeth}=values;
     const clues=[];
     if(Number(speed)>0&&Number(distance)>0)clues.push('Marca '+intl.format(1000*Number(speed)/(60*Number(distance)))+' Hz');
     if(Number(rpm)>0)clues.push('Rotación '+intl.format(Number(rpm)/60)+' Hz');
     if(Number(rpm)>0&&Number(teeth)>0)clues.push('Engrane '+intl.format(Number(rpm)*Number(teeth)/60)+' Hz');
     form.querySelector('[data-operation-result]').textContent=clues.length?clues.join(' · ')+' · Compara las frecuencias medidas y revisa la condición del equipo antes de atribuir una causa.':'Captura velocidad y distancia entre marcas o RPM para calcular frecuencias.';
     return;
    }
    if(pane==='Calibraciones')await saveRow('calibrations',{...values,date:Date.now()});
    if(pane==='Metodologías')await saveRow('forms',values,current());
    if(pane==='Planes de personal')await saveRow('people',values,current());
    toast('Registro guardado.');render();
   }catch(error){form.querySelector('[data-operation-result]').textContent=error.message;}
  };
 }
 root.onclick=async event=>{
  const button=event.target.closest('button');
  if(!button)return;
  if(button.dataset.pane){pane=button.dataset.pane;render();return;}
  const body=root.querySelector('[data-work-pane]');
  if(button.dataset.edit!=null){
   const collection={'Planeación':'plans','Estándares por NP':'standards',Metodologías:'forms','Planes de personal':'people',Calibraciones:'calibrations'}[pane];
   const row=state[collection][Number(button.dataset.edit)];
   const index=Number(button.dataset.edit);
   if(pane==='Metodologías'){
    const replacement=document.createElement('div');replacement.innerHTML=worksheet(row.method);body.querySelector('form').replaceWith(replacement.querySelector('form'));bind(body);
   }
   const form=body.querySelector('form');
   form.dataset.editId=index;
   for(const [name,value] of Object.entries(row)){if(form.elements[name])form.elements[name].value=value;}
   form.dispatchEvent(new Event('input'));form.scrollIntoView({block:'start'});return;
  }
  if(button.dataset.timer==null)return;
  const index=Number(button.dataset.timer),entry=state.timers[index],mode=button.dataset.mode,now=Date.now();
  const segments=entry.segments.map(pair=>[...pair]);
  try{
   if(mode==='correct'){
    const correction=document.createElement('form');
    correction.innerHTML='<div class="form-grid">'+input('started','Inicio corregido','datetime-local','','required')+input('ended','Fin corregido','datetime-local','','required')+input('reason','Motivo','text','','required maxlength="250"')+'</div><button class="btn primary">Guardar corrección</button>';
    body.prepend(correction);
    correction.onsubmit=async e=>{
     e.preventDefault();
     const values=formData(correction),from=Date.parse(values.started),to=Date.parse(values.ended);
     if(!Number.isFinite(from)||!Number.isFinite(to)||to<=from||to>Date.now()){toast('Revisa el intervalo corregido.');return;}
     try{await saveRow('timers',{segments:[[from,to]],corrections:[...entry.corrections,{segments,reason:values.reason,date:Date.now()}]},index);render();}
     catch(error){toast(error.message);}
    };
    correction.elements.started.focus();return;
   }
   if(mode==='resume'&&segments.at(-1)[1]!=null)segments.push([now,null]);
   if((mode==='pause'||mode==='finish')&&segments.at(-1)[1]==null)segments.at(-1)[1]=now;
   await saveRow('timers',{segments,finished:mode==='finish'},index);render();
  }catch(error){toast(error.message);}
 };
 root.onchange=event=>{if(event.target.matches('[data-priority]')){orderBy=event.target.value;render();}if(event.target.matches('[data-kpi-period],[data-kpi-date]'))drawDashboard(root.querySelector('[data-work-pane]'));};
 const clockUpdate=setInterval(()=>{
  if(!root.isConnected){clearInterval(clockUpdate);return;}
  for(const output of root.querySelectorAll('[data-elapsed]')){
   const entry=state.timers[Number(output.dataset.elapsed)];
   if(entry&&!entry.finished)output.textContent=intl.format(hours(duration(entry)));
  }
 },1000);
 render();
}

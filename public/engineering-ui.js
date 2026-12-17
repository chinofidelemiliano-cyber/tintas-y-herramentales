import {openEngineeringStorage} from './engineering-storage.js';
import {parseEngineeringCsv,parseEngineeringExcel} from './engineering-import.js';
import {engineeringCategories,engineeringFormulas,engineeringFormula,engineeringUnits,calculateEngineering} from './engineering-formulas.js';
import {createExcelReport} from './excel-report.js';
import {createTablePDF} from './pdf-report.js';

const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const normalized=value=>String(value).normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
const uses=[
 'Dimensionar cilindros y verificar el paso y la transmisión.',
 'Preparar el montaje y cuantificar correcciones de registro.',
 'Estimar material disponible, área útil, consumo y costo.',
 'Preparar el herramental y estimar cavidades y producción de etiquetas.',
 'Comparar mediciones de anilox y estimar transferencia de tinta.',
 'Determinar proporciones, concentraciones y propiedades de tinta.',
 'Medir diferencias de color y verificar parámetros de preprensa.',
 'Relacionar tensión, velocidad y frecuencias observadas en máquina.',
 'Calcular exposición, energía y condiciones físicas del proceso.',
 'Planificar y comparar la duración de actividades de producción.',
 'Evaluar carga, capacidad y cumplimiento de órdenes.',
 'Analizar productividad, calidad y pérdidas del proceso.',
 'Cuantificar desperdicio y su impacto en los materiales.',
 'Analizar observaciones, tiempos y pronósticos.',
 'Estimar desempeño y límites de control con datos de proceso.',
 'Verificar existencias, reposición y valoración de materiales.',
 'Estimar el costo de fabricación y sus variaciones.',
 'Medir mantenimiento, fallas y vida útil estimada.',
 'Evaluar probabilidades y relaciones numéricas.',
 'Convertir magnitudes entre unidades de trabajo.'
];
const references={
 38:'Consulta la ficha de la placa y el procedimiento de compensación de FTA FIRST.',
 94:'Referencia de proceso: FTA FIRST. Valida la combinación con el fingerprint.',
 138:'Referencia: CIE 15 e ISO/CIE 11664-4 para CIELAB.',
 144:'Referencia: ISO/CIE 11664-4.',
 145:'Referencia: CIE 116. Usa kL = 1, K1 = 0,045 y K2 = 0,015 para artes gráficas.',
 146:'Referencia: ISO/CIE 11664-6. Factores paramétricos unitarios.',
 147:'Referencia: ISO 105-J03. Captura la relación l:c del procedimiento de calidad.',
 164:'Referencia: ISO 20654. Captura Vx, Vy y Vz de mediciones hechas en la misma condición.',
 208:'Consulta la geometría y velocidad de ensayo aplicables, por ejemplo ASTM D3330 para cintas adhesivas.',
 339:'Referencia de interpretación estadística: familia ISO 7870 para gráficas de control.'
};
const approximations=new Set([7,8,9,12,32,37,38,39,40,41,42,43,44,51,53,54,55,60,65,66,73,86,87,93,95,96,97,104,114,116,117,122,127,135,136,150,151,155,160,166,179,180,181,188,190,191,192,193,194,195,196,201,205,206,207,210,223,224,225,230,240,241,245,255,263,270,278,280,322,323,324,325,326,327,328,330,331,336,338,344,345,346,347,349,354,355,356,357,365,366,370,379,386,387,403,405,410,413,417,419,420]);
const format=new Intl.NumberFormat('es-MX',{maximumSignificantDigits:10});
const resultText=(value,unit)=>{
 if(unit==='fecha')return new Date(value).toLocaleString('es-MX');
 if(Array.isArray(value))return value.map(item=>resultText(item,'')).join(' · ');
 return typeof value==='string'?value:format.format(value);
};
const quoteCsv=value=>'"'+String(value).replaceAll('"','""')+'"';

export function engineeringView(){
 return '<div id="engineering-screen"></div>';
}

export async function mountEngineering(root,{request,toast,settings={}}){
 root.textContent='Cargando calculadoras…';
 let storage;
 try{storage=await openEngineeringStorage({area:'calculations',request,defaults:{favorites:[],recent:[],history:[]}});}
 catch(error){root.textContent=error.message;return;}
 if(!root.isConnected)return;
 let state=storage.document;
 async function save(patch){await storage.save(patch);state=storage.document;}
 root.innerHTML='<div class="page-heading"><div><h1>Ingeniería Industrial y Flexografía</h1></div></div>'+
  '<div class="engineering-layout"><section class="panel"><div class="panel-heading"><h2>Calculadoras</h2></div>'+
  '<div class="engineering-filters"><label class="field">Buscar<input type="search" placeholder="Nombre, categoría o utilidad" data-engineering-search></label>'+
  '<label class="field">Categoría<select data-engineering-category><option value="">Todas</option>'+engineeringCategories.map((title,index)=>'<option value="'+index+'" '+(index===9?'selected':'')+'>'+esc(title)+'</option>').join('')+'</select></label>'+
  '<label class="field">Mostrar<select data-engineering-filter><option value="all">Todas</option><option value="favorites">Favoritas</option><option value="recent">Recientes</option></select></label></div>'+
  '<div class="engineering-list" data-engineering-list></div></section><section class="panel" data-engineering-editor></section></div>'+
  '<section class="panel engineering-history" data-engineering-history></section>';
 const list=root.querySelector('[data-engineering-list]'),editor=root.querySelector('[data-engineering-editor]'),history=root.querySelector('[data-engineering-history]');
 const category=root.querySelector('[data-engineering-category]'),search=root.querySelector('[data-engineering-search]'),filter=root.querySelector('[data-engineering-filter]');
 let selected=null;
 function showList(){
  const query=normalized(search.value.trim());
  const rows=engineeringFormulas.filter(formula=>{
   const categoryMatch=category.value===''||Number(category.value)===formula.category;
   const filterMatch=filter.value==='all'||state[filter.value].includes(formula.id);
   const searchable=normalized([formula.id,formula.title,formula.expression,engineeringCategories[formula.category],uses[formula.category],...formula.fields.map(field=>field.label)].join(' '));
   return filterMatch&&(query||filter.value!=='all'||categoryMatch)&&searchable.includes(query);
  });
  if(filter.value==='recent')rows.sort((a,b)=>state.recent.indexOf(a.id)-state.recent.indexOf(b.id));
  list.innerHTML=rows.map(formula=>'<button type="button" class="btn engineering-item" aria-pressed="'+(selected===formula.id)+'" data-formula="'+formula.id+'">'+
   esc(formula.title)+(state.favorites.includes(formula.id)?' <span aria-label="Favorita">★</span>':'')+'</button>').join('')||'<p class="notice">Sin coincidencias.</p>';
 }
 function open(formula,record){
  if(!formula)return;
  selected=formula.id;
  if(state.recent[0]!==formula.id)save({recent:[formula.id,...state.recent.filter(id=>id!==formula.id)].slice(0,20)}).catch(error=>toast(error.message));
  showList();
  const favorite=state.favorites.includes(formula.id);
  editor.innerHTML='<div class="panel-heading"><div><h2>'+esc(formula.title)+'</h2><p>'+esc(engineeringCategories[formula.category])+'</p></div>'+
   '<button class="btn" type="button" data-favorite aria-pressed="'+favorite+'">'+(favorite?'Quitar de favoritas':'Guardar favorita')+'</button></div>'+
   '<div class="engineering-editor"><code class="engineering-expression">'+esc(formula.expression)+'</code>'+
   '<p>'+esc(uses[formula.category])+' '+(approximations.has(formula.id)?'Estimación, modelo o cálculo sujeto a calibración.':'Cálculo sobre los valores capturados.')+'</p>'+
   (references[formula.id]?'<p class="form-hint">'+esc(references[formula.id])+'</p>':'')+
   (formula.note?'<p class="form-hint">'+esc(formula.note)+'</p>':'')+
   '<form><div class="form-grid">'+formula.fields.map((field,index)=>{
    const entry=record?.entries?.[index];
    const units=engineeringUnits(field.unit,field.mode);
    const input=field.list?'<textarea name="value'+index+'" rows="2" placeholder="Ejemplo: 10; 12,5; 11">'+esc(entry?.value)+'</textarea>':
     '<input type="'+(field.unit==='fecha'?'datetime-local':'text')+'" inputmode="decimal" name="value'+index+'" value="'+esc(entry?.value)+'">';
    return '<div class="engineering-variable"><label class="field">'+esc(field.label)+input+'</label>'+
     (field.unit&&field.unit!=='fecha'?'<label class="field">Unidad<select name="unit'+index+'">'+units.map(unit=>'<option '+(unit===(entry?.unit??(field.mode==='%'?'%':field.unit))?'selected':'')+'>'+esc(unit)+'</option>').join('')+'</select></label>':'')+'</div>';
   }).join('')+'</div><p class="engineering-result" aria-live="polite" data-result></p>'+
   '<div class="form-grid"><label class="field">Máquina<input name="machine" maxlength="100" value="'+esc(record?.machine)+'"></label>'+
   '<label class="field">Número de parte<input name="part" maxlength="80" value="'+esc(record?.part)+'"></label></div>'+
   (formula.category===6?'<div class="form-grid"><label class="field">Iluminante<input name="illuminant" placeholder="D50, D65 u otro" value="'+esc(record?.illuminant)+'"></label>'+
    '<label class="field">Observador<select name="observer">'+['','2°','10°'].map(value=>'<option '+(value===record?.observer?'selected':'')+'>'+value+'</option>').join('')+'</select></label>'+
    '<label class="field">Condición<select name="condition">'+['','M0','M1','M2','M3'].map(value=>'<option '+(value===record?.condition?'selected':'')+'>'+value+'</option>').join('')+'</select></label>'+
    '<label class="field">Tolerancia de comparación<input name="tolerance" type="number" min="0" step="any" value="'+esc(record?.tolerance)+'"></label></div>':'')+
   (formula.id===4?'<p class="form-hint">Ejemplo · 60 dientes × 3.175 mm = 190.5 mm.</p>':'')+
   (formula.id===216?'<p class="form-hint">Ejemplo · 1,200 m a 20 m/min requieren 60 min de corrida.</p>':'')+
   '<button class="btn primary" data-save-result>Guardar resultado</button></form></div>';
  const form=editor.querySelector('form'),result=editor.querySelector('[data-result]'),saveButton=form.querySelector('[data-save-result]');
  function update(){
   const entries=formula.fields.map((field,index)=>({value:form.elements['value'+index].value,unit:form.elements['unit'+index]?.value??field.unit}));
   try{
    if(entries.some(entry=>!entry.value.trim()))throw Error('Completa las variables para calcular.');
    const value=calculateEngineering(formula.id,entries);
    result.textContent='Resultado · '+resultText(value,formula.unit)+(formula.unit&&formula.unit!=='fecha'?' '+formula.unit:'');
    const tolerance=form.elements.tolerance?.value;
    if(tolerance&&typeof value==='number'&&[144,145,146,147].includes(formula.id))result.textContent+=value<=Number(tolerance)?' · Dentro de tolerancia':' · Fuera de tolerancia';
    saveButton.disabled=false;
    return {entries,value};
   }catch(error){result.textContent=error.message;saveButton.disabled=true;return null;}
  }
  form.addEventListener('input',update);
  form.addEventListener('submit',async event=>{
   event.preventDefault();
   const calculation=update();
   if(!calculation)return;
   try{
    await save({history:[{...calculation,...Object.fromEntries(['illuminant','observer','condition','tolerance'].map(name=>[name,form.elements[name]?.value||''])),id:formula.id,machine:form.elements.machine.value.trim(),part:form.elements.part.value.trim(),date:new Date().toISOString()},...state.history].slice(0,500)});
    showHistory();
    toast('Resultado guardado.');
   }catch(error){toast(error.message);}
  });
  editor.querySelector('[data-favorite]').onclick=async event=>{
   try{
    await save({favorites:favorite?state.favorites.filter(id=>id!==formula.id):[...state.favorites,formula.id]});
    const wasFocused=document.activeElement===event.currentTarget;
    const entries=formula.fields.map((field,index)=>({value:form.elements['value'+index].value,unit:form.elements['unit'+index]?.value??field.unit}));
    open(formula,{entries,machine:form.elements.machine.value,part:form.elements.part.value});
    if(wasFocused)editor.querySelector('[data-favorite]').focus();
   }catch(error){toast(error.message);}
  };
  update();
 }
 function exportHistory(kind){
  const labels=['Fecha','Calculadora','Máquina','Número de parte','Variables','Resultado','Unidad'];
  const rows=state.history.map(record=>{
   const formula=engineeringFormula(record.id);
   return [new Date(record.date).toLocaleString('es-MX'),formula.title,record.machine,record.part,record.entries.map((entry,index)=>formula.fields[index].label+' = '+entry.value+' '+entry.unit).join(' · '),resultText(record.value,formula.unit),formula.unit];
  });
  const report={title:'Historial de ingeniería',columns:labels.map((label,index)=>({label,width:[116,155,80,78,200,84,65][index]})),rows,logo:settings.reportLogo,pdfStyle:settings.pdfStyle};
  const records=rows.map((row,index)=>[...row,JSON.stringify(state.history[index])]);
  const data=kind==='pdf'?createTablePDF(report):kind==='xlsx'?createExcelReport({...report,sections:[{
   title:'Datos de importación',columns:[{label:'Registro de ingeniería'}],rows:state.history.map(record=>[JSON.stringify(record)])
  }]}):'\uFEFF'+[[...labels,'Registro de ingeniería'],...records].map(row=>row.map(quoteCsv).join(',')).join('\r\n');
  const type={pdf:'application/pdf',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',csv:'text/csv;charset=utf-8'}[kind];
  const url=URL.createObjectURL(new Blob([data],{type}));
  const link=document.createElement('a');link.href=url;link.download='historial-ingenieria.'+kind;link.click();setTimeout(()=>URL.revokeObjectURL(url),10000);
 }
 function showHistory(){
  history.innerHTML='<div class="panel-heading"><div><h2>Historial de cálculos</h2><p>'+(request?'Guardado en tu cuenta.':'Guardado en este navegador.')+'</p></div>'+
   '<label class="field">Importar historial Excel o CSV<input type="file" data-import-engineering accept=".xlsx,.csv"></label>'+
   (state.history.length?'<div class="actions">'+['csv','xlsx','pdf'].map(kind=>'<button class="btn" data-download="'+kind+'">'+(kind==='xlsx'?'Excel':kind.toUpperCase())+'</button>').join('')+'</div>':'')+'</div>'+
   (state.history.length?'<div class="table-wrap"><table><thead><tr><th>Fecha</th><th>Calculadora</th><th>Máquina</th><th>NP</th><th>Resultado</th><th>Acción</th></tr></thead><tbody>'+
    state.history.map((record,index)=>{
     const formula=engineeringFormula(record.id);
     return '<tr><td>'+esc(new Date(record.date).toLocaleString('es-MX'))+'</td><td>'+esc(formula.title)+'</td><td>'+esc(record.machine)+'</td><td>'+esc(record.part)+'</td><td>'+esc(resultText(record.value,formula.unit)+' '+formula.unit)+'</td><td><button type="button" class="btn" data-reopen="'+index+'">Reabrir</button></td></tr>';
    }).join('')+'</tbody></table></div>':'<p class="notice">Tus resultados guardados aparecerán aquí.</p>');
 }
 history.onchange=async event=>{
  if(!event.target.matches('[data-import-engineering]')||!event.target.files.length)return;
  const file=event.target.files[0];
  try{
   if(file.size>8e6)throw Error('El archivo excede 8 MB.');
   const rows=file.name.toLowerCase().endsWith('.xlsx')?await parseEngineeringExcel(await file.arrayBuffer()):parseEngineeringCsv((await file.text()).replace(/^\uFEFF/,''));
   const index=rows[0]?.indexOf('Registro de ingeniería')??-1;
   if(index<0)throw Error('Usa un archivo exportado desde Historial de cálculos.');
   const imported=rows.slice(1).filter(row=>row[index]).map(row=>{
    const parsed=JSON.parse(row[index]),id=Number(parsed.id);
    const entries=parsed.entries.map(({value,unit})=>({value:String(value).slice(0,20000),unit:String(unit).slice(0,40)}));
    const value=calculateEngineering(id,entries);
    const date=new Date(parsed.date).toISOString();
    return {id,entries,value,date,...Object.fromEntries(['illuminant','observer','condition','tolerance'].map(name=>[name,String(parsed[name]??'').slice(0,40)])),machine:String(parsed.machine??'').slice(0,100),part:String(parsed.part??'').slice(0,80)};
   });
   const unique=new Map([...state.history,...imported].map(record=>[JSON.stringify([record.id,record.date,record.part,record.machine,record.entries]),record]));
   await save({history:[...unique.values()].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,500)});
   showHistory();toast(imported.length+' resultados leídos.');
  }catch(error){toast(error.message);}
 };
 list.onclick=event=>{const button=event.target.closest('[data-formula]');if(button)open(engineeringFormula(button.dataset.formula));};
 history.onclick=event=>{
  const button=event.target.closest('button');if(!button)return;
  if(button.dataset.download){try{exportHistory(button.dataset.download);}catch(error){toast(error.message);}}
  if(button.dataset.reopen!=null){const record=state.history[Number(button.dataset.reopen)];open(engineeringFormula(record.id),record);editor.scrollIntoView({block:'start'});}
 };
 category.onchange=filter.onchange=search.oninput=showList;
 showHistory();
 open(engineeringFormula(213));
}

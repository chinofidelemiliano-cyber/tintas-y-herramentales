import {mountEngineeringWorkspace} from './engineering-workspace.js';
import {engineeringView,mountEngineering} from './engineering-ui.js';
import {reportPeriods,reportBounds} from './report-period.js';
import {createExcelReport} from './excel-report.js';
import {mountPlantControls,mountQuickCapture,mountProductionSemester,mountRecipeSupplies} from './plant-controls.js';
import {mountInkPicker} from './ink-picker.js';
import {productionTypes} from './production-type.js';
import {createPreparationIndicator, preparationTiming, preparationState, preparationMinutesLabel, preparationWallTime, preparationCorrectionValues} from './preparation-workflow.js';
import {effectivePriority,priorities} from './capture-planning.js';
import {workHistoryView,bindWorkHistory} from './work-history.js';
import {productionAuditView,bindProductionAudit} from './production-audit.js';
import {pressSheetsView,bindPressSheetsProfile,pressSheetsRequest} from './press-sheets-profile.js';
import {groupProductionOrders} from './production-groups.js';
import {readIncidentDraft,writeIncidentDraft,clearIncidentDraft,queueIncidentUpload} from './incident-drafts.js';
import {createIncidentReminder} from './incident-reminder.js';
import {setTimeSettings,effectiveTimeZone,detectedTimeZone,todayInZone,formatTimestamp,timeZoneChoices,formatWallTime} from './time.js';
import {orderCommentsPanel,bindOrderComments} from './order-comments.js';
import {inkOptionsProfile,bindInkOptionsProfile} from './ink-options-profile.js';
import {dieUsage,creaseUsage} from './die-usage.js';
import {renderAuthScreen,renderPendingAccount} from './auth-screen.js';
import {allowedView,hasOwnerQuickCapture} from './account-permissions.js';
import {administrationView,bindAdministration} from './administration.js';
import {devicesView,bindDevices} from './devices-view.js';
import {stopDeviceOnLogout,syncDeviceAccount} from './device-notifications.js';
import {formatQuantity,decimalSum,decimalDifference} from './quantity.js';
import {mixtureRecipe} from './pantone-model.js';
import {setupMobileMenu} from './mobile-menu.js';
import {defaultPDFStyle,normalizePDFStyle} from './pdf-style.js';
import {prepareIncidentPhoto,incidentSeconds,incidentClock} from './incident-photos.js';
import { incidentMachines,incidentOwners,incidentImpacts,incidentStatuses,incidentFolio,incidentNPs } from './incident-model.js';
import { createIncidentPDF } from './incident-report.js';
import { defaults, readPreferences, readLoginPreferences, rememberLoginAppearance, savePreferences, loadProfilePreferences, cacheProfilePreferences, normalizePreferences, formatDisplayDate } from './preferences.js';
import { translate, translateDOM } from './translations.js';
import { preparationMinutes } from './preparation-model.js';
import { getCloud } from './cloud-client.js';
import { createTablePDF } from './pdf-report.js';
import { canonicalCode, splitContainers, groupLots, groupByProvider, jarPurchase, receiptJarPurchase, monthlyJarPurchases, monthlyInkLots, inkStockValue } from './inventory-model.js';
let settings=readLoginPreferences();setTimeSettings(settings);
const t=value=>translate(value,settings.language);
const locale=()=>settings.language==='en'?'en-US':'es-MX';
const paths={box:'M3 7l9-4 9 4-9 4-9-4zm0 0v10l9 4 9-4V7M12 11v10',arrows:'M4 7h14m-4-4 4 4-4 4M20 17H6m4-4-4 4 4 4',grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',file:'M14 2H6a2 2 0 0 0-2 2v16h16V8zm0 0v6h6M8 12h8M8 16h6',calendar:'M4 5h16v16H4zM8 2v6M16 2v6M4 10h16M8 14h2M14 14h2',search:'m21 21-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',plus:'M12 5v14M5 12h14',download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',chevron:'m9 5 7 7-7 7',warning:'M12 3 2 21h20L12 3zm0 6v5m0 3v1',clock:'M12 8v5l3 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',money:'M3 5h18v14H3zM16 12h2M6 12h2M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0',check:'m5 12 4 4L19 6',info:'M12 11v6m0-10v1M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',x:'m6 6 12 12M6 18 18 6',filter:'M4 6h16M7 12h10M10 18h4',tool:'m14 6 4-4 4 4-4 4-4-4-8 8-4 4 4 4 4-4 4-8'};
const icon=(name)=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${(paths[name]||paths.box).split('~').map(p=>`<path d="${p}"/>`).join('')}</svg>`;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>formatQuantity(v,locale());
const money=v=>Number(v).toLocaleString(locale(),{style:'currency',currency:'MXN'});
const displayDate=v=>formatDisplayDate(v,settings);
const monthLabel=v=>new Date(v+'-02T12:00:00').toLocaleDateString(locale(),{month:'long',year:'numeric'});
let readOnly=false,cloud=null,profileLoaded=false,profileError='',notificationUser='',accountAccess=null;
let data,view='inventario',tab='tinta',query='',typeFilter='',providerFilter='',statusFilter='',page=1,month='',catalogTab='tinta',movementTab='all';
const perPage=10,modal=document.querySelector('#modal'),main=document.querySelector('#main');
let toastTimer,activeIncidentEditor=null;const incidentReminder=createIncidentReminder(id=>incidentForm(id));
modal.addEventListener('close',()=>{const editor=activeIncidentEditor;activeIncidentEditor=null;editor?.leave();});document.addEventListener('visibilitychange',()=>{if(document.hidden)activeIncidentEditor?.flush();});window.addEventListener('pagehide',()=>activeIncidentEditor?.stage());window.addEventListener('beforeunload',event=>{if(activeIncidentEditor?.isUnsafe()){activeIncidentEditor.stage();event.preventDefault();event.returnValue='';}});
let preparationClocks=[];
let hasPreparationWorkflow=false;
const can=permission=>accountAccess?.is_admin||accountAccess?.permissions.includes(permission);
let preparationReminders={};
let preparationLoadSequence=0;
const preparationIndicator=createPreparationIndicator({
 changeClock:changeOrderClock,
 openOrder:id=>openPreparationOrder(id),
 timeZone:()=>effectiveTimeZone(settings)
});
function openPreparationOrder(id){
 if(data?.orders.some(item=>item.id===id))orderDetail(id);
 else load().then(()=>{if(data?.orders.some(item=>item.id===id))orderDetail(id);}).catch(error=>toast(error.message));
}
async function loadPreparationClocks(){
 const userId=cloud.userId(),sequence=++preparationLoadSequence;
 if(accountAccess.is_admin||accountAccess.permissions.includes('preparation')){
  try{
   const result=await cloud.preparationWorkflow({operation:'list'});
   if(sequence!==preparationLoadSequence||userId!==cloud.userId()||!data)return;
   preparationClocks=result.clocks;
   preparationReminders=result.reminders;
   hasPreparationWorkflow=true;
   preparationEvents=null;
   preparationIndicator.update(preparationClocks,cloud.userId(),preparationReminders);
   return;
  }catch(error){if(error.code!=='PREPARATION_WORKFLOW_REQUIRED')toast(error.message);}
 }
 if(sequence!==preparationLoadSequence||userId!==cloud.userId())return;
 preparationClocks=[];
 hasPreparationWorkflow=false;
 preparationIndicator.clear();
}
function toast(t){const el=document.querySelector('#toast');el.textContent=translate(t,settings.language);el.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('visible'),3500)}
async function load(){
  cloud=await getCloud();
  if(cloud){
   if(!cloud.hasSession()){renderLogin();return;}
   try{try{accountAccess=await cloud.accountAccess();}catch(accessError){if(accessError.code!=='ACCOUNT_MIGRATION_REQUIRED')throw accessError;await cloud.state();accountAccess={approved:true,is_admin:false,permissions:['inventory','movements','catalog','production','preparation','incidents','cuts','devices','settings'],legacy:true};}
   if(!accountAccess.legacy)await cloud.recordLogin();
   if(accountAccess.session_closed){try{await stopDeviceOnLogout(cloud);}catch{}await cloud.signOut();renderLogin('Esta sesión fue cerrada. Inicia sesión nuevamente.');return;}
   if(notificationUser!==cloud.userId()){try{await syncDeviceAccount(cloud);notificationUser=cloud.userId();}catch{}}
   if(!accountAccess.approved||(!accountAccess.is_admin&&!accountAccess.permissions.length)){renderWaitingAccount();return;}
   data=await cloud.state();if(notificationUser!==cloud.userId()){try{await syncDeviceAccount(cloud);notificationUser=cloud.userId();}catch{}}if(!profileLoaded){try{settings=await loadProfilePreferences(cloud);profileLoaded=true;profileError='';}catch(error){settings=readPreferences(cloud.userId());profileError=error.message;toast(error.message);}}setTimeSettings(settings);if(data.today!==todayInZone(settings))data=await cloud.state();readOnly=false;await loadPreparationClocks();if(location.hash==='#captura-rapida'&&hasOwnerQuickCapture(accountAccess))view='captura-rapida';month ||= data.today.slice(0,7);document.querySelector('#today-label').textContent=displayDate(data.today);document.querySelector('.live').innerHTML='<i></i> Base de datos conectada';render();installLogout();return;}
   catch(error){renderLogin(error.message);return;}
  }
  const r=await fetch('/api/state',{headers:{'X-Client-Info':'inventory-web; time-zone='+effectiveTimeZone(settings)}});
  if(r.ok && (r.headers.get('content-type')||'').includes('application/json')) {
    data=await r.json();readOnly=false;
  } else {
    const preview=await fetch('/preview-data.json');
    if(!preview.ok)throw Error('No se pudo cargar el inventario.');
    const seed=await preview.json();
    const today=todayInZone(settings);
    const catalogResponse=await fetch('/catalog.json');
    if(!catalogResponse.ok)throw Error('No se pudo cargar el catálogo.');
    const catalog=await catalogResponse.json();
    const products=catalog.map((p,index)=>({...p,id:index+1})),lots=[];
    seed.forEach((row,index)=>{
      let p=products.find(p=>p.code===canonicalCode(row.code));
      if(!p){p={id:products.length+1,code:row.code,name:row.name,kind:row.kind,provider:row.provider,category:'tinta',minimum:1000};products.push(p)}
      lots.push({...row,...p,id:index+1,product_id:p.id,grams:row.grams,cost_kg:row.cost_kg,shelf_days:row.shelf_days});
    });
    data={today,baseline:today,products,lots,orders:[],cuts:[],movements:lots.map(l=>({id:l.id,lot_id:l.id,name:l.name,code:l.code,lot:l.lot,type:'initial',grams:l.grams,cost_kg:l.cost_kg,date:today,reason:'Vista previa · inventario PDF',order_id:null}))};
    readOnly=true;
  }
  month ||= data.today.slice(0,7);
  document.querySelector('#today-label').textContent=new Date(data.today+'T12:00:00').toLocaleDateString('es-MX',{day:'numeric',month:'long',year:'numeric'});
  document.querySelector('.live').innerHTML='<i></i> '+(readOnly?'Vista previa':'Sistema activo');
  render();
}
async function post(route,body){if(cloud){const result=await cloud.action(route,body);await load();return result;}if(readOnly)throw Error('Esta es una vista previa. Falta conectar la base de datos para guardar cambios.');const r=await fetch('/api/'+route,{method:'POST',headers:{'Content-Type':'application/json','X-Client-Info':'inventory-web; time-zone='+effectiveTimeZone(settings)},body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Error(d.error||'No se pudo guardar.');await load();return d;}
function installLogout(){
 let button=document.querySelector('#logout');
 if(!button){button=document.createElement('button');button.id='logout';button.className='btn';button.textContent='Cerrar sesión';document.querySelector('.topbar-right').append(button);}
 button.onclick=async()=>{try{await stopDeviceOnLogout(cloud);}catch{toast('No se pudo confirmar la desactivación local de los avisos. Revisa los permisos del navegador.');}await cloud.signOut();data=null;profileLoaded=false;profileError='';notificationUser='';settings=readLoginPreferences();button.remove();renderLogin();};translateDOM(button,settings.language);
}
function setAuthAppearance(change){settings={...settings,...change};rememberLoginAppearance(settings);applyPreferences();}
function renderLogin(message=''){inventoryOpenGroups.clear();preparationEvents=null;preparationIndicator.clear();preparationClocks=[];hasPreparationWorkflow=false;incidentReminder.update([],settings.siteName);
 if(modal.open)modal.close();modal.innerHTML='';
 profileLoaded=false;data=null;accountAccess=null;document.querySelector('#navigation').innerHTML='';document.querySelector('#breadcrumb').textContent='Acceso al inventario';document.querySelector('.live').innerHTML='<i></i> Acceso protegido';
 renderAuthScreen({main,cloud,getSettings:()=>settings,onAppearance:setAuthAppearance,onReady:load,message});if(cloud.hasSession())installLogout();
}
function renderWaitingAccount(){preparationEvents=null;preparationIndicator.clear();preparationClocks=[];hasPreparationWorkflow=false;incidentReminder.update([],settings.siteName);
 if(modal.open)modal.close();modal.innerHTML='';
 data=null;profileLoaded=false;document.querySelector('#navigation').innerHTML='';document.querySelector('#breadcrumb').textContent='Autorización de cuenta';document.querySelector('.live').innerHTML='<i></i> Acceso pendiente';
 installLogout();renderPendingAccount({main,access:accountAccess,getSettings:()=>settings,onAppearance:setAuthAppearance,onRefresh:load,onSignOut:()=>document.querySelector('#logout').click(),onVerify:()=>renderAuthScreen({main,cloud,getSettings:()=>settings,onAppearance:setAuthAppearance,onReady:load,phase:'verify',email:accountAccess.email})});
}

const navs=[['inventario','box','Inventario'],['movimientos','arrows','Ingresos y egresos'],['catalogo','grid','Catálogo'],['ingenieria','tool','Ingeniería Industrial y Flexografía'],['planeacion-industrial','clock','Jefe de piso'],['stock','box','Clasificación de tintas'],['herramental','tool','Suajes y reafiles'],['anilox','tool','Anilox'],['insumos-receta','box','Insumos de receta'],['recetas','file','Recetas por NP'],['ordenes','file','Órdenes de producción'],['hojas','file','Órdenes para prensistas'],['historial','file','Historial por responsable'],['bitacora','clock','Bitácora privada de producción'],['preparacion','clock','Tiempos de preparación'],['captura-rapida','plus','Captura rápida privada'],['corte-semestral','calendar','Cortes de producción'],['incidencias','warning','Incidencias'],['cortes','calendar','Cortes mensuales'],['suajes','tool','Metros por suaje'],['plecas','tool','Metros por pleca'],['dispositivos','grid','Administrar dispositivos'],['configuracion','tool','Configuración'],['administracion','tool','Cuentas y seguridad']];
function visibleNavs(){return navs.filter(n=>(cloud||!plantViews.includes(n[0]))&&allowedView(n[0],cloud?accountAccess:null));}
function go(v){reportPeriod='1';reportAnchor='';const available=visibleNavs();view=available.some(n=>n[0]===v)?v:(available[0]?.[0]||'inventario');query='';typeFilter='';providerFilter='';statusFilter='';page=1;closeMobileMenu();render();window.scrollTo({top:0,left:0,behavior:'auto'});}
window.addEventListener('hashchange',()=>go(location.hash.slice(1)));
const closeMobileMenu=setupMobileMenu();
function days(l){return Math.ceil((Date.parse(l.entry_date)+l.shelf_days*86400000-Date.parse(data.today))/86400000)}
function status(l){if(l.archived_at)return ['neutral','Archivado'];if(l.grams<0)return ['warning','Revisar saldo'];if(l.category==='herramental')return l.grams>0?['','Disponible']:['neutral','Sin existencia'];const d=days(l);return d<0?['expired','Vencida']:d<=30?['warning','Por vencer']:['','Vigente']}
function badge(l){const [c,t]=status(l);return `<span class="status ${c}">${t}</span>`}
function swatch(name){const n=name.toLowerCase();if(/amarillo/.test(n))return '#efcc3e';if(/magenta|rodamina/.test(n))return '#d24989';if(/naranja/.test(n))return '#e99844';if(/cian|cyan|azul/.test(n))return /reflex/.test(n)?'#4b609a':'#4da7c4';if(/green|verde/.test(n))return '#67a887';if(/violeta|purpura/.test(n))return '#9672ad';if(/rojo|red|rubi/.test(n))return '#d67a76';if(/negro/.test(n))return '#444b51';if(/beige/.test(n))return '#d4bd95';if(/blanco/.test(n))return '#f0eee6';return '#bac7bb'}
let internalInkCodes=new Map();
const internalInkCode=item=>internalInkCodes.get(item.code)||'';
function ink(l){return `<div class="ink-cell"><span class="swatch" style="background:${swatch(l.name)}"></span><span><span class="ink-name">${esc(l.name)}</span><span class="ink-code">${esc(l.code)}${internalInkCode(l)?' · '+esc(internalInkCode(l)):''}</span></span></div>`}
function button(text,action,ic='plus',primary=false,extra=''){const required={income:'movements',expense:'movements',product:'catalog'}[action];if(cloud&&required&&!accountAccess?.is_admin&&!accountAccess?.permissions?.includes(required))return '';if(action==='export')return button(text,'export-pdf',ic,primary,extra)+button('Exportar Excel','export-excel','download');return `<button class="btn ${primary?'primary':''}" data-action="${action}" ${extra}>${icon(ic)}${text}</button>`}
function header(eyebrow,title,sub,actions=''){return `<div class="page-heading"><div><div class="eyebrow">${eyebrow}</div><h1>${title}</h1><p class="subtitle">${sub}</p></div><div class="actions">${actions}</div></div>`}
function stat(label,value,unit,note,ic='box',color=''){return `<div class="stat ${color}"><div class="stat-top">${label}<span class="stat-icon">${icon(ic)}</span></div><div class="stat-number">${value}${unit?` <small>${unit}</small>`:''}</div><div class="stat-bottom">${note}</div></div>`}
function tabs(items,active,attr='tab'){return `<div class="tabs">${items.map(([id,label,count])=>`<button class="tab ${id===active?'active':''}" data-${attr}="${id}">${label}${count!==undefined?`<span class="tab-count">${count}</span>`:''}</button>`).join('')}</div>`}
function search(placeholder='Buscar por nombre, código o lote…'){return `<label class="search">${icon('search')}<input id="search" type="search" aria-label="Buscar" placeholder="${placeholder}" value="${esc(query)}"></label>`}
function options(values,selected,blank){return `<option value="">${blank}</option>`+values.map(v=>`<option ${v===selected?'selected':''} value="${esc(v)}">${esc(v)}</option>`).join('')}
function empty(title,sub,action=''){return `<div class="empty">${icon(view==='ordenes'?'file':'box')}<h3>${title}</h3><p>${sub}</p>${action}</div>`}
function table(headers,rows){return `<div class="table-wrap"><table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`}
function pager(total,label='lotes'){const pages=Math.max(1,Math.ceil(total/perPage));page=Math.min(page,pages);let visible=Array.from({length:pages},(_,i)=>i+1).filter(n=>n===1||n===pages||Math.abs(n-page)<=1);return `<div class="table-footer"><span>Mostrando <b>${total?((page-1)*perPage+1):0}–${Math.min(total,page*perPage)}</b> de <b>${total}</b> ${label}</span><div class="pagination"><button class="page-btn" data-page="${page-1}" ${page===1?'disabled':''} aria-label="Página anterior">‹</button>${visible.map((n,i)=>`${i&&n-visible[i-1]>1?'<span>…</span>':''}<button class="page-btn ${n===page?'selected':''}" data-page="${n}">${n}</button>`).join('')}<button class="page-btn" data-page="${page+1}" ${page===pages?'disabled':''} aria-label="Página siguiente">›</button></div></div>`}
function slice(rows){page=Math.min(page,Math.max(1,Math.ceil(rows.length/perPage)));return rows.slice((page-1)*perPage,page*perPage)}
let reportPeriod='1',reportAnchor='';
function reportRange(){return reportBounds(reportPeriod==='1'?month+'-01':reportAnchor,reportPeriod);}
function inReport(date){if(!date)return false;const {start,end}=reportRange();return date>=start&&date<end;}
function reportLabel(){
 if(reportPeriod==='1')return monthLabel(month);
 const {start,end}=reportRange();
 const last=new Date(Date.parse(end)-86400000).toISOString().slice(0,10);
 return displayDate(start)+' a '+displayDate(last);
}
function periodControl(){
 const date=reportAnchor||data.today;
 return '<label>Período <select id="report-period">'+reportPeriods.map(([key,label])=>'<option value="'+key+'" '+(key===reportPeriod?'selected':'')+'>'+label+'</option>').join('')+'</select></label>'+
  (reportPeriod==='1'?'':' <label>Fecha de referencia <input type="date" id="report-anchor" value="'+date+'" max="'+data.today+'"></label>');
}
function monthInput(){
 return periodControl()+(reportPeriod==='1'?'<input type="month" id="month" aria-label="Mes" value="'+month+'">':' · '+reportLabel());
}

const plantViews=['stock','herramental','anilox','recetas','captura-rapida','corte-semestral','insumos-receta'];
const plantView=()=>'<section id="plant-controls" class="panel"></section>';
function bindPlant(view,order=null){
 mountPlantControls(order?modal:main.querySelector('#plant-controls'),{
  request:payload=>payload.operation==='recipe'?cloud.recipeReference(payload):payload.operation==='forecast_parts'?cloud.forecastParts():cloud.plantControls(payload),aniloxCleaning:payload=>cloud.aniloxCleaning(payload),recordResharpen:payload=>cloud.recordResharpen(payload),recipeSupplies:payload=>cloud.recipeSupplies(payload),show,toast,view,
  recipeSource:key=>cloud.recipeSource(key),
  supplierPlanning:payload=>cloud.supplierPlanning(payload),
  mayEdit:can(view==='stock'?'catalog':'preparation_edit'),inkLots:data.lots,products:data.products,creases:creaseUsage(data.orders,data.products).groups,order
 });
}
const inventoryOpenGroups=new Map();
const inventoryGroupKey=(type,...parts)=>JSON.stringify([tab,type,...parts]);
function rememberInventoryGroups(){
 for(const node of main.querySelectorAll('[data-inventory-group]'))inventoryOpenGroups.set(node.dataset.inventoryGroup,node.open);
}
function inventoryGroupAttributes(key){
 return `data-inventory-group="${esc(key)}" ${(inventoryOpenGroups.get(key)??settings.expandInventory)?'open':''}`;
}
function render(){if(!data)return;internalInkCodes=new Map(data.products.filter(p=>p.internal_code).map(p=>[p.code,p.internal_code]));rememberInventoryGroups();if(!allowedView(view,cloud?accountAccess:null))view=visibleNavs()[0]?.[0]||'inventario';document.querySelector('#navigation').innerHTML=visibleNavs().map(([id,ic,label])=>`<a class="nav-item ${view===id?'active':''}" href="#${id}">${icon(ic)}${label}${id==='inventario'?`<span class="nav-badge">${data.lots.length}</span>`:''}</a>`).join('');document.querySelector('#breadcrumb').textContent=navs.find(n=>n[0]===view)[2];main.innerHTML=(readOnly?'<div class="notice"><strong>Vista previa del piloto.</strong> Puedes explorar las pantallas y exportar el inventario del PDF. Guardar movimientos, productos y órdenes requiere conectar la base de datos; aquí no se guardan cambios.</div>':'')+({'insumos-receta':plantView,'captura-rapida':plantView,'corte-semestral':plantView,stock:plantView,ingenieria:engineeringView,'planeacion-industrial':()=>'<div id="engineering-workspace"></div>',herramental:plantView,anilox:plantView,recetas:plantView,inventario:inventory,movimientos:movements,catalogo:catalog,ordenes:orders,hojas:pressSheetsView,bitacora:productionAuditView,historial:workHistoryView,preparacion:preparations,incidencias:incidents,cortes:cuts,suajes:dieUsageView,plecas:dieUsageView,configuracion:settingsView,dispositivos:devicesView,administracion:administrationView}[view])();bind();applyPreferences()}
function pdfStyleControls(opts){
 const p=settings.pdfStyle;
 const bool=(key,label)=>`<label class="field full"><span><input class="inline-checkbox" name="pdf_${key}" type="checkbox" ${p[key]?'checked':''}> ${label}</span></label>`;
 return `<div class="settings-section"><h3>Diseño de PDF</h3><p class="form-hint">Personaliza los archivos exportados. El nombre del sitio no se imprime en los PDF.</p><div class="form-grid">${field('Ancho máximo del logo (mm)','pdf_logoWidth','number',p.logoWidth,'min="40" max="180" step="5" required')}${selectField('Posición del logo','pdf_logoAlign',opts([['left','Izquierda'],['center','Centro'],['right','Derecha']],p.logoAlign))}${field('Separación bajo el logo (mm)','pdf_logoGap','number',p.logoGap,'min="0" max="10" step="1" required')}${field('Márgenes (mm)','pdf_margin','number',p.margin,'min="8" max="18" step="1" required')}${selectField('Fuente del PDF','pdf_fontFamily',opts([['sans','Sans serif (Helvetica)'],['serif','Serif (Times)'],['mono','Monoespaciada (Courier)']],p.fontFamily))}${field('Tamaño de texto (pt)','pdf_fontSize','number',p.fontSize,'min="7" max="11" step="0.5" required')}${field('Tamaño del título (pt)','pdf_titleSize','number',p.titleSize,'min="14" max="24" step="1" required')}${selectField('Espacio entre filas','pdf_rowSpacing',opts([['compact','Compacto'],['normal','Normal'],['relaxed','Amplio']],p.rowSpacing))}${field('Color de títulos','pdf_titleColor','color',p.titleColor)}${field('Color de texto','pdf_textColor','color',p.textColor)}${field('Fondo del encabezado','pdf_headerColor','color',p.headerColor)}${field('Texto del encabezado','pdf_headerTextColor','color',p.headerTextColor)}${field('Color de filas alternadas','pdf_stripeColor','color',p.stripeColor)}${field('Color de bordes','pdf_lineColor','color',p.lineColor)}${bool('striped','Alternar color de filas')}${bool('showTitle','Mostrar título del reporte')}${bool('showNotes','Mostrar notas explicativas')}${bool('showIssuedDate','Mostrar fecha de emisión')}${bool('showSummary','Mostrar totales')}${bool('showPageNumbers','Mostrar número de página')}</div><p class="form-hint">El logo conserva su proporción y se ajusta al espacio disponible. Los colores sin contraste se ajustan al exportar para que los datos sean legibles sobre papel blanco. Un logo grande reduce el espacio para las fotos de incidencias.</p><div class="pdf-preset-actions"><button type="button" class="btn" id="pdf-only-data">Solo logo, título y datos</button><button type="button" class="btn" id="pdf-blue-preset">Azul corporativo</button><button type="button" class="btn" id="pdf-gray-preset">Blanco y negro</button><button type="button" class="btn" id="pdf-reset-design">Restablecer diseño PDF</button></div><div id="pdf-design-preview" class="pdf-design-preview"></div><button type="button" class="btn" id="pdf-style-sample">${icon('download')}Descargar PDF de prueba</button></div>`;
}
function pdfStyleFromForm(form){
 const value={};for(const key of Object.keys(defaultPDFStyle)){const input=form.elements.namedItem('pdf_'+key);if(input)value[key]=input.type==='checkbox'?input.checked:input.value;}
 return normalizePDFStyle(value);
}
function bindPDFStyle(form,getLogo){
 const preview=document.querySelector('#pdf-design-preview');
 const refresh=()=>{
  const p=pdfStyleFromForm(form),logo=getLogo(),font={sans:'Arial, sans-serif',serif:'Georgia, serif',mono:'monospace'}[p.fontFamily];
  preview.style.padding=p.margin+'px';preview.style.fontFamily=font;preview.style.color=p.textColor;preview.style.fontSize=(p.fontSize+1)+'px';
  preview.innerHTML=`${logo?`<div style="text-align:${p.logoAlign};margin-bottom:${p.logoGap*2}px"><img alt="Logo" src="${logo}" style="width:${p.logoWidth*72/25.4/778*100}%;max-height:90px;object-fit:contain"></div>`:''}${p.showTitle?`<h3 style="font-size:${p.titleSize}px;color:${p.titleColor};margin:8px 0 14px">${esc(t('Vista previa de diseño'))}</h3>`:''}${p.showIssuedDate?`<p>${esc(t('Emitido el'))} ${displayDate(data.today)}</p>`:''}${p.showNotes?`<p>${esc(t('Notas explicativas de ejemplo.'))}</p>`:''}<table><thead><tr>${['Tinta','Lote','Existencia'].map(v=>`<th style="background:${p.headerColor};color:${p.headerTextColor};border-color:${p.lineColor}">${esc(t(v))}</th>`).join('')}</tr></thead><tbody>${[1,2,3].map((n)=>`<tr style="background:${p.striped&&n%2?p.stripeColor:'white'}"><td style="color:${p.textColor};border-color:${p.lineColor}">${esc(t('Ejemplo'))} ${n}</td><td style="color:${p.textColor};border-color:${p.lineColor}">LOT-00${n}</td><td style="color:${p.textColor};border-color:${p.lineColor}">4,000 g</td></tr>`).join('')}</tbody></table>${p.showSummary?'<p>12,000 g</p>':''}${p.showPageNumbers?`<small>${esc(t('Página'))} 1</small>`:''}`;
 };
 form.addEventListener('input',refresh);
 document.querySelector('#pdf-only-data').onclick=()=>{for(const [key,value] of Object.entries({showNotes:false,showIssuedDate:false,showTitle:true,showSummary:true,showPageNumbers:true}))form.elements.namedItem('pdf_'+key).checked=value;refresh();};
 document.querySelector('#pdf-reset-design').onclick=()=>{for(const [key,value] of Object.entries(defaultPDFStyle)){const input=form.elements.namedItem('pdf_'+key);if(input.type==='checkbox')input.checked=value;else input.value=value;}refresh();};
 const palette=colors=>{for(const [key,value] of Object.entries(colors))form.elements.namedItem('pdf_'+key).value=value;refresh();};
 document.querySelector('#pdf-blue-preset').onclick=()=>palette({titleColor:'#24344f',textColor:'#26322d',headerColor:'#24344f',headerTextColor:'#ffffff',stripeColor:'#f0f4f9',lineColor:'#cbd5dc'});
 document.querySelector('#pdf-gray-preset').onclick=()=>palette({titleColor:'#111111',textColor:'#111111',headerColor:'#eeeeee',headerTextColor:'#111111',stripeColor:'#f7f7f7',lineColor:'#aaaaaa'});
 document.querySelector('#pdf-style-sample').onclick=()=>{
  try{const bytes=createTablePDF({title:t('Vista previa de diseño'),subtitle:t('Emitido el')+' '+formatTimestamp(new Date(),settings)+' · '+effectiveTimeZone(settings),notes:[t('Notas explicativas de ejemplo.')],columns:[{label:t('Tinta'),width:300},{label:t('Lote'),width:200},{label:t('Existencia'),width:278}],rows:[['Ejemplo 1','LOT-001','4,000 g'],['Ejemplo 2','LOT-002','4,000 g'],['Ejemplo 3','LOT-003','4,000 g']],summary:'12,000 g',logo:getLogo(),language:settings.language,pdfStyle:pdfStyleFromForm(form)});const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'})),a=document.createElement('a');a.href=url;a.download='vista-previa-diseno.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}catch(error){toast(error.message);}
 };
 refresh();return refresh;
}
function productionSettings(){
 const canManage=!cloud||accountAccess?.is_admin;
 const controls=canManage?`<div class="actions">${button('Administrar enlace de captura','order-portal','file')}${button('Enlace de consulta mensual','order-status','calendar')}<a class="btn" href="#hojas">Mis órdenes para prensistas</a><a class="btn" href="#preparacion">Ver preparación de órdenes</a><a class="btn" href="#ordenes">Ver consumos y cierres</a></div><p class="form-hint">Configura abajo las tintas Base Agua, UV, Film y las opciones personalizadas que verá tu equipo al capturar órdenes.</p>`:`<p class="notice">${accountAccess?.legacy?'Falta activar la administración de cuentas en Supabase. Tu sesión usa el acceso anterior y todavía no informa si eres administrador.':'Esta cuenta no tiene el rol de administrador. Las opciones compartidas de captura requieren ese rol.'}</p><div class="actions"><button class="btn" id="check-production-access">Comprobar acceso</button><a class="btn" href="/configurar-ordenes-ayuda.html" target="_blank" rel="noopener">Cómo activar la administración</a></div>`;
 return `<section class="panel production-settings" id="production-settings"><div class="panel-heading"><div><h2>Configuración de órdenes de producción</h2><p>Enlace de captura, tipo de tinta y colores personalizados para tus órdenes.</p></div></div><div class="device-settings">${controls}</div></section>`+(canManage?inkOptionsProfile():'');
}
function settingsView(){
 const opts=(values,current)=>values.map(([value,label])=>`<option value="${value}" ${value===current?'selected':''}>${label}</option>`).join('');
 return header('CONFIGURACIÓN','Personaliza tu espacio','Administra la captura de órdenes y personaliza tu espacio.')+productionSettings()+`<section class="panel"><div class="panel-heading"><h2>Activación de órdenes y acceso del propietario</h2></div><p>Si Supabase muestra un error al ejecutar un fragmento, descarga el archivo SQL completo desde esta guía. La cuenta propietaria verificada recibe acceso a todos los apartados y perfiles.</p><a class="btn" href="/activar-produccion.html" target="_blank" rel="noopener">Abrir guía y descargar SQL completo</a></section><section class="panel settings-panel"><div class="panel-heading"><div><h2>${cloud?'Preferencias de mi perfil':'Preferencias de este navegador'}</h2><p>${cloud?'Tus ajustes, logo y diseño PDF se guardan en tu cuenta para usarlos en otros dispositivos.':'Estos ajustes se guardan en este navegador y no cambian los datos del inventario.'}</p>${profileError?`<p class="form-error">${esc(profileError)}</p>`:''}</div></div><form id="settings-form"><div class="settings-section"><h3>General</h3><div class="form-grid">${field('Tu nombre para reportes','reportName','text',settings.reportName||cloud?.displayName?.()||'','maxlength="100"')}${field('Nombre del sitio','siteName','text',settings.siteName,'required maxlength="40"')}${selectField('Idioma','language',opts([['es','Español'],['en','Inglés']],settings.language))}${selectField('Formato de fecha','dateFormat',opts([['short','Fecha abreviada'],['dmy','Día / mes / año'],['mdy','Mes / día / año'],['iso','Año-mes-día']],settings.dateFormat))}</div></div><div class="settings-section"><h3>Hora y zona horaria</h3><div class="form-grid">${selectField('Usar hora de','timezoneMode',opts([['automatic','Ubicación actual del dispositivo'],['custom','Zona horaria personalizada']],settings.timezoneMode))}${selectField('Zona horaria','timeZone',timeZoneChoices().map(zone=>`<option value="${zone}" ${settings.timeZone===zone?'selected':''}>${zone}</option>`).join(''))}${selectField('Formato de hora','timeFormat',opts([['24','24 horas'],['12','12 horas · a. m. / p. m.']],settings.timeFormat))}</div><p class="form-hint">La ubicación actual usa la zona horaria configurada en tu dispositivo. No solicita GPS. Las horas reales y los PDF usan esta zona; los cronómetros mantienen su duración.</p><p id="time-settings-preview" class="notice" role="status"></p></div><div class="settings-section"><h3>Apariencia</h3><div class="form-grid">${selectField('Tema','theme',opts([['light','Claro'],['dark','Oscuro'],['system','Automático (según sistema)']],settings.theme))}${selectField('Color principal','accent',opts([['green','Verde'],['blue','Azul'],['purple','Violeta']],settings.accent))}${selectField('Densidad','density',opts([['comfortable','Cómoda'],['compact','Compacta']],settings.density))}<label class="field full"><span><input name="expandInventory" type="checkbox" class="inline-checkbox" ${settings.expandInventory?'checked':''}> Abrir proveedores y tintas al entrar al inventario</span></label></div></div><div class="settings-section"><h3>Logo de reportes</h3><p class="form-hint">Carga el logo que aparecerá arriba de todas las páginas de tus PDF. ${cloud?'Se guarda en tu perfil.':'Se guarda en este navegador.'}</p><div class="report-logo-preview"><img id="settings-logo-preview" alt="Logo de reportes" ${settings.reportLogo?`src="${settings.reportLogo}"`:'hidden'}></div><div class="actions"><label class="btn" for="settings-logo-file">Seleccionar logo PNG o JPG</label><input id="settings-logo-file" type="file" accept="image/png,image/jpeg" hidden><button class="btn" type="button" id="remove-report-logo" ${settings.reportLogo?'':'disabled'}>Quitar logo</button></div></div>${pdfStyleControls(opts)}<div class="settings-notes"><p>Los PDF usan el logo, idioma de encabezados y formato de fecha seleccionados, sin imprimir el nombre del sitio.</p><p>Moneda de operación: MXN · Cantidades de tinta: gramos · Garrafones: 4,000 g.</p></div><p class="form-error" id="settings-error" role="alert" hidden></p><div class="settings-actions"><button type="button" class="btn" id="reset-settings">Restablecer valores</button><button type="submit" class="btn primary">${icon('check')}Guardar configuración</button></div></form></section>`;
}
function bindSettings(){
 const form=document.querySelector('#settings-form');if(!form)return;document.querySelector('#check-production-access')?.addEventListener('click',load);bindInkOptionsProfile(cloud,data.products);let pendingLogo=settings.reportLogo;
 const save=async value=>{const buttons=form.querySelectorAll('button');buttons.forEach(button=>button.disabled=true);try{const normalized=normalizePreferences({...value,timeZone:value.timezoneMode==='automatic'?detectedTimeZone():value.timeZone});if(cloud){const saved=await cloud.savePreferences(normalized);settings=cacheProfilePreferences(saved,cloud.userId());profileLoaded=true;profileError='';}else{settings=savePreferences(normalized);if(!readOnly){const response=await fetch('/api/site-time',{method:'POST',headers:{'Content-Type':'application/json','X-Client-Info':'inventory-web; time-zone='+effectiveTimeZone(settings)},body:JSON.stringify({operation:'save',...normalized})});if(!response.ok)throw Error('No se pudo guardar la zona horaria compartida.');}}setTimeSettings(settings);if(data)data.today=todayInZone(settings);render();toast(t(cloud?'Configuración guardada en tu perfil.':'Configuración guardada.'));}catch(error){const target=document.querySelector('#settings-error');target.textContent=error.message;target.hidden=false;buttons.forEach(button=>button.disabled=false);}};
 form.onsubmit=e=>{e.preventDefault();const values=Object.fromEntries(new FormData(form));values.expandInventory=form.querySelector('[name=expandInventory]').checked;save({...settings,...values,reportLogo:pendingLogo,pdfStyle:pdfStyleFromForm(form)});};
 const updateTimePreview=()=>{const values=Object.fromEntries(new FormData(form)),zone=effectiveTimeZone(values);if(values.timezoneMode==='automatic')form.querySelector('[name=timeZone]').value=zone;form.querySelector('[name=timeZone]').disabled=values.timezoneMode==='automatic';form.querySelector('#time-settings-preview').textContent=formatTimestamp(new Date(),values)+' · '+zone;};form.querySelectorAll('[name=timezoneMode],[name=timeZone],[name=timeFormat]').forEach(el=>el.addEventListener('change',updateTimePreview));updateTimePreview();
 const refreshPDFPreview=bindPDFStyle(form,()=>pendingLogo);
 const logoFile=document.querySelector('#settings-logo-file'),preview=document.querySelector('#settings-logo-preview'),remove=document.querySelector('#remove-report-logo'),submit=form.querySelector('[type=submit]');
 logoFile.onchange=async()=>{if(!logoFile.files[0])return;submit.disabled=true;try{pendingLogo=await prepareIncidentPhoto(logoFile.files[0]);preview.src=pendingLogo;preview.hidden=false;remove.disabled=false;refreshPDFPreview();document.querySelector('#settings-error').hidden=true;}catch(error){const target=document.querySelector('#settings-error');target.textContent=error.message;target.hidden=false;}finally{submit.disabled=false;}};
 remove.onclick=()=>{pendingLogo=null;preview.removeAttribute('src');preview.hidden=true;remove.disabled=true;refreshPDFPreview();};
 document.querySelector('#reset-settings').onclick=()=>{save({...defaults});};
}
function applyPreferences(){
 setTimeSettings(settings);
 const dark=settings.theme==='dark'||(settings.theme==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);
 document.body.dataset.theme=dark?'dark':'light';document.body.dataset.density=settings.density;
 const colors={green:'#234e42',blue:'#315f91',purple:'#72528e'};
 document.documentElement.style.setProperty('--accent',dark?'#f5f5f5':colors[settings.accent]);document.documentElement.style.setProperty('--green',dark?'#f5f5f5':colors[settings.accent]);document.documentElement.dataset.theme=dark?'dark':'light';
 const profileName=document.querySelector('#profile-display-name'),profileRole=document.querySelector('#profile-role');if(profileName)profileName.textContent=cloud?(settings.reportName||cloud.displayName?.()||cloud.email()):settings.reportName||'Mi perfil';if(profileRole)profileRole.textContent=cloud?(accountAccess?.is_admin?'Administrador':accountAccess?.legacy?'Acceso anterior · revisar permisos':accountAccess?.approved?'Usuario autorizado':'Acceso pendiente'):'Modo local';document.documentElement.lang=settings.language;document.querySelector('meta[name="theme-color"]')?.setAttribute('content',dark?'#0b0b0b':'#f7f8fa');
 const brand=document.querySelector('#site-brand');if(brand)brand.textContent=settings.siteName;
 const workspace=document.querySelector('#workspace-name');if(workspace)workspace.textContent=settings.siteName;
 incidentReminder.update(data?.incidents||[],settings.siteName+' · '+t('Tintas y herramentales flexográficos'));
 if(data)document.querySelector('#today-label').textContent=formatTimestamp(new Date(),settings)+' · '+effectiveTimeZone(settings);
 translateDOM(document.body,settings.language);
}
function containerMarkup(l){
  if(l.category!=='tinta')return `<span class="form-hint">${num(l.grams)} piezas</span>`;
  if(l.grams<0)return '<span class="negative-note">Saldo negativo pendiente de revisión. No se generan garrafones.</span>';
  const containers=splitContainers(l.grams);
  if(!containers.length)return '<span class="form-hint">Sin garrafones con existencia.</span>';
  return `<div class="containers">${containers.map(c=>`<div class="container-chip ${c.grams<4000?'partial':''}"><span class="jug-icon">${icon('box')}</span><div><strong>Garrafón ${c.number}</strong><span>${num(c.grams)} / 4,000 g</span></div><span class="container-level"><i style="height:${c.grams/4000*100}%"></i></span></div>`).join('')}</div>`;
}
function groupMarkup(group){
  return `<details class="product-group" ${inventoryGroupAttributes(inventoryGroupKey('product',group.provider,group.code))}><summary><span class="group-title">${ink(group)}</span><span class="type-badge ${group.kind==='UV'?'uv':''}">${esc(group.kind)}</span><span class="group-provider">${esc(group.provider)}</span><span class="chip">${group.lots.length} ${group.lots.length===1?'lote':'lotes'}</span><span class="group-stock stock ${group.grams<0?'negative':''}">${num(group.grams)} <span class="unit">${group.category==='tinta'?'g':'pzas'}</span></span><span class="expand-chevron">⌄</span></summary><div class="group-lots">${group.lots.map(l=>`<article class="lot-block"><div class="lot-heading"><div><span class="lot-label">LOTE</span> <strong>${esc(l.lot)}</strong><span class="lot-entry">Entrada: ${displayDate(l.entry_date)}</span></div><div class="lot-heading-right">${badge(l)}<span class="stock ${l.grams<0?'negative':''}">${num(l.grams)} <span class="unit">${l.category==='tinta'?'g':'pzas'}</span></span><button class="btn lot-details" data-detail="${l.id}">Ver lote</button></div></div>${containerMarkup(l)}</article>`).join('')}</div></details>`;
}
function visibleInventoryLots(){
 return data.lots.filter(l=>(statusFilter==='archived'?Boolean(l.archived_at):!l.archived_at)&&l.category===tab&&`${l.name} ${l.code} ${internalInkCode(l)} ${l.lot}`.toLowerCase().includes(query.toLowerCase())&&(!typeFilter||l.kind===typeFilter)&&(!providerFilter||l.provider===providerFilter)&&(!statusFilter||statusFilter==='archived'||(statusFilter==='negative'?l.grams<0:status(l)[1]===statusFilter)));
}
function providerMarkup(provider){
 return `<details class="provider-group" ${inventoryGroupAttributes(inventoryGroupKey('provider',provider.name))}><summary><span class="provider-icon">${icon('box')}</span><div class="provider-title"><strong>${esc(provider.name)}</strong><small>${provider.groups.length} códigos · ${provider.lots.length} lotes</small></div><span class="provider-total">${num(provider.grams)} <span class="unit">${tab==='tinta'?'g':'pzas'}</span></span><span class="expand-chevron">⌄</span></summary><div class="provider-content">${provider.groups.map(groupMarkup).join('')}</div></details>`;
}
function inventory(){
 const lots=data.lots.filter(l=>l.category===tab&&!l.archived_at),expired=lots.filter(l=>days(l)<0&&l.category==='tinta'),negative=lots.filter(l=>l.grams<0);
 const filtered=visibleInventoryLots();
 const groups=groupLots(filtered);
 return header('CONTROL DE EXISTENCIAS','Tu inventario, al día.','Por proveedor, código, lote y garrafón. Todo tu inventario en una sola lista.',button('Exportar PDF','export','download')+button('Registrar ingreso','income','plus',true)+(cloud&&can('movements')?button(statusFilter==='archived'?'Ver lotes activos':'Ver lotes archivados','archived-lots','box'):''))+
 `<section class="stats">${stat('Tintas en existencia',num(groupLots(lots).length),'',`${lots.length} lotes registrados`)}${stat('Existencia total',num(decimalSum(lots.map(l=>l.grams))),tab==='tinta'?'g':'pzas','Saldo neto de los lotes registrados','grid')}${stat('Valor del inventario',money(lots.reduce((s,l)=>s+l.grams*l.cost_kg/(tab==='tinta'?1000:1),0)),'','Valorado al costo de cada lote','money')}${stat(tab==='tinta'?'Lotes vencidos':'Sin existencia',num(tab==='tinta'?expired.length:lots.filter(l=>l.grams<=0).length),'',tab==='tinta'?'Revisa su uso antes de producir':'Revisa las existencias disponibles','clock','amber')}</section>`+
 (negative.length?`<div class="warning-banner">${icon('warning')}<span><strong>${negative.length} lotes necesitan revisión.</strong> Se conservan los saldos negativos del inventario inicial.</span><button data-action="negative">Ver lotes →</button></div>`:'')+
 `<section class="panel"><div class="panel-heading"><div><h2>Inventario por proveedor</h2><p>Despliega un proveedor para consultar todos sus códigos, lotes y garrafones.</p></div><span class="chip">${groupLots(lots).length} códigos</span></div>${tabs([['tinta','Tintas',data.lots.filter(l=>l.category==='tinta').length],['herramental','Herramentales',data.lots.filter(l=>l.category==='herramental').length]],tab)}<div class="toolbar">${search()}<select id="type-filter" class="filter" aria-label="Tipo">${options([...new Set(lots.map(l=>l.kind))],typeFilter,'Todos los tipos')}</select><select id="provider-filter" class="filter" aria-label="Proveedor">${options([...new Set(lots.map(l=>l.provider))],providerFilter,'Todos los proveedores')}</select><span class="spacer"></span><select id="status-filter" class="filter" aria-label="Estado">${options(['Vigente','Por vencer','Vencida','Disponible','Sin existencia','negative'],statusFilter,'Todos los estados').replace('>negative<','>Saldo negativo<')}</select></div>${tab==='herramental'&&lots.some(toolingCostMissing)?`<div class="distribution-notice">${lots.filter(toolingCostMissing).length} herramentales no tienen costo MXN válido en el PDF. El valor total incluye únicamente costos registrados.</div>`:''}${tab==='tinta'?'<div class="distribution-notice">Garrafones de 4,000 g · Distribución inicial estimada: 4,000 g por garrafón y un último con el sobrante. Pendiente de verificación física; se recalcula a partir del saldo del lote.</div>':''}${groups.length?`<div class="inventory-groups">${groupByProvider(filtered).map(providerMarkup).join('')}</div>`:empty(tab==='herramental'?'Agrega tus primeros herramentales':'No encontramos lotes','Registra un ingreso o cambia los filtros para ver tus materiales.',button('Registrar ingreso','income','plus',true))}<div class="table-footer"><span><b>${filtered.length}</b> de ${lots.length} lotes · <b>${groups.length}</b> códigos · <b>${groupByProvider(filtered).length}</b> proveedores · Sin límite de visualización</span><div class="list-controls"><button class="btn" data-action="expand-all">Expandir todo</button><button class="btn" data-action="collapse-all">Contraer todo</button></div></div></section><div class="helper-line"><span>${icon('info')} Las salidas y órdenes descuentan del lote. Los garrafones muestran un reparto estimado del saldo.</span><span>Unidad: ${tab==='tinta'?'gramos (g)':'piezas'} · Moneda: MXN</span></div>`;
}
function movementPurchase(movement,lot){
 return receiptJarPurchase({...movement,category:lot?.category,code:movement.code??lot?.code});
}
const jarPresentation=purchase=>`${purchase.count} × ${purchase.capacity} kg${purchase.estimated?' (estimado)':''}`;
function movements(){const rows=data.movements.filter(m=>(movementTab==='all'||m.type===movementTab)&&`${m.name} ${m.lot} ${m.reason}`.toLowerCase().includes(query.toLowerCase())&&inReport(m.date));const current=data.movements.filter(m=>inReport(m.date));return header('TRAZABILIDAD DE MATERIALES','Ingresos y egresos','El historial de cada entrada, salida y consumo de producción.',button('Registrar egreso','expense','arrows')+button('Registrar ingreso','income','plus',true))+`<section class="stats">${stat('Ingresos del mes',num(current.filter(m=>m.type==='in').length),'','Entradas registradas','arrows')}${stat('Egresos del mes',num(current.filter(m=>m.type==='out').length),'','Incluye consumo de producción','arrows')}${stat('Movimientos',num(current.length),'',reportLabel(),'clock')}${stat('Carga inicial',num(current.filter(m=>m.type==='initial').length),'','Lotes importados del PDF','file')}</section><section class="panel"><div class="panel-heading"><div><h2>Historial de movimientos</h2><p>Cada movimiento conserva su fecha, lote y motivo.</p></div>${monthInput()}</div>${tabs([['all','Todos'],['in','Ingresos'],['out','Egresos'],['initial','Carga inicial']],movementTab,'movement-tab')}<div class="toolbar">${search('Buscar tinta, lote o motivo…')}<span class="spacer"></span>${button('Exportar PDF','export','download')}</div>${rows.length?table(['FECHA','TINTA / MATERIAL','LOTE','MOVIMIENTO','CANTIDAD','PRESENTACIÓN','PRECIO / KG','COSTO / GARRAFÓN','IMPORTE COMPRA','MOTIVO'],slice(rows).map(m=>{const lot=data.lots.find(l=>l.id===m.lot_id),purchase=movementPurchase(m,lot);return `<tr><td>${displayDate(m.date)}</td><td>${ink(m)}</td><td>${esc(m.lot)}</td><td><span class="status ${m.type==='out'?'expired':m.type==='initial'?'neutral':''}">${{in:'Ingreso',out:'Egreso',initial:'Carga inicial'}[m.type]}</span></td><td class="stock ${m.type==='out'?'negative':''}">${m.type==='out'?'−':m.type==='in'?'+':''}${num(m.grams)} <span class="unit">${lot?.category==='herramental'?'pzas':'g'}</span></td><td>${purchase?jarPresentation(purchase):'—'}</td><td>${purchase?money(purchase.price):'—'}</td><td>${purchase?money(purchase.unitCost):'—'}</td><td>${purchase?money(purchase.total):'—'}</td><td>${esc(m.reason)}${!readOnly&&m.type==='in'&&lot?.category==='tinta'? ` <button class="btn" type="button" data-photo-lot="${m.lot_id}" data-receipt-photo="${m.id}">Ver foto</button>`:''}</td></tr>`;}).join('')):empty('Sin movimientos en este período','Los movimientos que registres aparecerán aquí con todo su detalle.')}${pager(rows.length,'movimientos')}</section>`}
function toolingDetails(item){const raw=item.tooling_details??data.products.find(p=>p.id===(item.product_id||item.id))?.tooling_details;try{return typeof raw==='string'?JSON.parse(raw):raw||{};}catch{return {};}}
function toolingCostMissing(item){const d=toolingDetails(item);return item.category==='herramental'&&d.source_file&&d.cost_mxn_value==null;}
function toolingDetailsMarkup(item){
 const d=toolingDetails(item);if(!d.source_file)return '';
 const fields=[['ID de herramental',d.code],['No. Smartier',d.smartier],['No. de serie',d.serial],['Proveedor del PDF',d.provider],['Material',d.material],['Liner',d.liner],['Tipo indicado en PDF',d.type],['Medida al eje',d.axis_measure],['Medida desarrollo',d.development_measure],['Medida en pulgadas',d.inches],['Cavidades al eje',d.axis_cavities],['Cavidades desarrollo',d.development_cavities],['Separación al eje',d.axis_separation],['Separación desarrollo',d.development_separation],['Radio de esquinas',d.corner_radius],['TH',d.th],['Costo USD indicado',d.cost_usd],['Fecha de compra',d.purchase_date],['Figura',d.shape],['Metros para reafilar',d.meters_to_regrind],['Reafilados máximos',d.max_regrinds],['Costo por reafilado MXN',d.regrind_cost_mxn],['Costo MXN del PDF',d.cost_mxn_value==null?'No registrado / error en PDF':d.cost_mxn],['Tipo de cambio',d.exchange_rate],['Notas',d.notes]];
 return `<details class="tooling-sheet"><summary>Ficha técnica del herramental</summary>${table(['DATO','VALOR DEL PDF'],fields.map(([label,value])=>`<tr><td>${esc(label)}</td><td>${esc(value||'No indicado')}</td></tr>`).join(''))}<p class="form-hint">Una pieza por ID, según confirmación. Fuente: ${esc(d.source_file)}</p></details>`;
}
function editCatalogInkPrice(product){
 show('Precio por kilo',esc(product.name),'<div class="form-grid">'+
  selectField('Moneda','currency','<option value="MXN">Pesos mexicanos (MXN)</option><option value="USD" '+(product.price_usd_kg!=null?'selected':'')+'>Dólares (USD)</option>')+
  field('Precio por kg','price','number',product.price_usd_kg??product.cost_kg??'','required min="0.000001" step="any"')+'</div>',
  'Guardar',async form=>{await cloud.saveInkPrice({id:product.id,...Object.fromEntries(form)});await load();toast('Precio guardado.');});
}
function catalog(){const products=data.products.filter(p=>p.category===catalogTab&&`${p.name} ${p.code} ${internalInkCode(p)} ${p.provider}`.toLowerCase().includes(query.toLowerCase()));return header('BIBLIOTECA DE MATERIALES','Catálogo de productos','Una ficha para cada tinta y herramental de tu operación.',button('Exportar PDF','export','download')+button('Nuevo producto','product','plus',true))+`<section class="panel"><div class="panel-heading"><div><h2>Tu catálogo</h2><p>Los ingresos de productos nuevos los dan de alta automáticamente.</p></div><span class="chip">${data.products.length} productos</span></div>${tabs([['tinta','Tintas',data.products.filter(p=>p.category==='tinta').length],['herramental','Herramentales',data.products.filter(p=>p.category==='herramental').length]],catalogTab,'catalog-tab')}<div class="toolbar">${search('Buscar producto, código o proveedor…')}</div>${products.length?`<div class="catalog-grid">${products.map(p=>{const ls=data.lots.filter(l=>l.product_id===p.id);return `<article class="catalog-card">${ink(p)}<div class="catalog-meta"><span>${esc(p.provider)}</span><span class="type-badge ${p.kind==='UV'?'uv':''}">${esc(p.kind)}</span></div><div class="catalog-meta"><span>${ls.length} lotes</span><strong class="stock">${num(decimalSum(ls.map(l=>l.grams)))} ${p.category==='tinta'?'g':'pzas'}</strong></div><div class="catalog-meta"><span>Punto de recompra</span><span>${num(p.minimum)} ${p.category==='tinta'?'g':'pzas'}</span></div><div class="catalog-meta"><span>Máximo</span><span>${num(p.maximum||0)} ${p.category==='tinta'?'g':'pzas'}</span></div><div class="catalog-meta"><span>Caducidad</span><span>${num(p.shelf_days||365)} días</span></div><div class="catalog-meta"><span>Costo de catálogo / ${p.category==='tinta'?'kg':'pieza'}</span><strong>${toolingCostMissing(p)?'No registrado':p.price_usd_kg!=null?'USD '+num(p.price_usd_kg):money(p.cost_kg||0)}</strong></div>${p.category==='tinta'&&cloud&&can('catalog')?'<button type="button" class="btn" data-catalog-ink-price="'+p.id+'">Editar precio MXN / USD</button>':''}${toolingDetailsMarkup(p)}</article>`}).join('')}</div>`:empty('Tu catálogo está por crecer','Agrega un producto o registra su primer ingreso.',button('Nuevo producto','product','plus',true))}</section>`}
function productionRows(orders){return orders.flatMap(o=>o.lines.map(line=>({order:o,line})));}
function filteredProductionOrders(){return data.orders.filter(o=>inReport(o.date));}

function orderStatus(o){return `<span class="status ${o.status==='cancelled'?'neutral':o.status==='draft'?'warning':''}">${o.status==='cancelled'?'Cancelada':o.status==='draft'?'Pendiente':'Confirmada'}</span>`;}
function weight(v){return v===null||v===undefined?'—':num(v);}
function productionTable(rows){return table(['ORDEN','NP','FECHA','PRENSISTA','TINTA','LOTE','INGRESO (g)','EGRESO (g)','GRAMOS TOTALES','METROS','NOTAS','PRODUCTO','ESTADO',''],rows.map(({order:o,line:l})=>`<tr><td><strong>${esc(o.folio)}</strong></td><td>${esc(l.np||'—')}</td><td>${displayDate(o.date)}</td><td>${esc(o.pressman||'—')}</td><td>${ink(l)}</td><td>${esc(l.lot)}</td><td class="mono">${weight(l.initial_grams)}</td><td class="mono">${weight(l.final_grams)}</td><td class="stock">${l.initial_grams!=null&&l.final_grams==null?'Pendiente':num(l.grams)}${o.status==='draft'?' *':''}</td><td>${weight(l.meters)}</td><td class="production-note">${esc(l.notes||o.notes||'—')}</td><td>${esc(o.product||o.client)}</td><td>${orderStatus(o)}</td><td><button class="btn" data-order-detail="${o.id}">${o.status==='draft'?'Completar':'Ver registro'}</button></td></tr>`).join(''));}
function productionTime(value){return formatTimestamp(value,settings,{dateStyle:'short',timeStyle:'short'});}
function trackedOrders(){return filteredProductionOrders().filter(o=>`${o.folio} ${o.np||''} ${o.product} ${o.client} ${o.pressman} ${o.machine||''} ${o.lines.map(l=>l.np+' '+l.name+' '+l.lot).join(' ')}`.toLowerCase().includes(query.toLowerCase())).sort((a,b)=>a.id-b.id);}
function orderClockMarkup(o){
 const clock=preparationClocks.find(item=>item.order_id===o.id);
 return `<strong class="mono" data-preparation-clock="${o.id}">${preparationMinutesLabel(preparationTiming(o,clock).effective)}</strong>`;
}
function productionTrackingTable(items=trackedOrders()){return '<div class="production-tracking">'+table(['ORDEN / ORIGEN','NP / PRODUCTO','PROGRAMADA','INICIO REAL','FIN REAL','TIEMPO','INVENTARIO','ACCIONES'],items.map(o=>`<tr><td data-label="${esc(t('Orden / origen'))}"><strong>${esc(o.folio)}</strong><small class="order-source">${o.source==='portal'?'Secuencia #'+String(o.queue_number).padStart(3,'0')+' · Página de captura':o.source==='teams'?'Teams · '+productionTime(o.received_at):'Captura manual'}</small></td><td data-label="${esc(t('NP / producto'))}">${esc(o.np||[...new Set(o.lines.map(l=>l.np).filter(Boolean))].join(', ')||'—')}<small class="order-source">${esc(o.product||o.client)}</small><small class="order-source">${esc([o.pressman,o.machine,o.specifications?.colores].filter(Boolean).join(' · '))}</small></td><td data-label="${esc(t('Programada'))}">${o.scheduled_date?displayDate(o.scheduled_date):'—'}<small class="order-source">${esc(o.scheduled_start?formatWallTime(o.scheduled_start,settings):'')} ${o.scheduled_end?'→ '+esc(formatWallTime(o.scheduled_end,settings)):''}</small><small class="order-source">Entrega: ${esc(o.specifications?.production_plan?.required_date||'Pendiente')} · ${esc(effectivePriority(o.specifications?.production_plan||{},settings))}</small></td><td data-label="${esc(t('Inicio real'))}">${productionTime(o.started_at)}</td><td data-label="${esc(t('Fin real'))}">${productionTime(o.ended_at)}</td><td data-label="${esc(t('Tiempo'))}">${orderClockMarkup(o)}<small class="order-source">${preparationState(o,preparationClocks.find(clock=>clock.order_id===o.id))}</small></td><td data-label="${esc(t('Inventario'))}">${orderStatus(o)}</td><td data-label="${esc(t('Acciones'))}"><div class="actions">${o.status!=='cancelled'&&!o.ended_at?`<button class="btn ${o.started_at?'':'primary'}" data-order-clock="${o.id}" data-clock-operation="${o.started_at?'finish':'start'}">${icon(o.started_at?'check':'clock')}${o.started_at?'Finalizar':'Iniciar'}</button>`:''}<button class="btn" data-order-detail="${o.id}">Ver orden</button>${cloud&&can('production')&&o.np?`<button type="button" class="btn" data-plant-recipe="${o.id}">Receta por NP</button>`:''}${hasPreparationWorkflow&&can('preparation_correct')&&o.ended_at&&o.status!=='cancelled'?`<button class="btn" data-prepare-correction="${o.id}">Corregir tiempos</button>`:''}</div></td></tr>`).join(''))+'</div>';}
async function changeOrderClock(id,operation,button,feedback){
 if(feedback)feedback.textContent='';
 const target=operation==='finish'?window.open('about:blank','_blank'):null;if(target){target.opener=null;target.document.title='Preparando orden para prensista…';}button.disabled=true;try{const result=await post('orders/clock',{id,operation,version:preparationClocks.find(clock=>clock.order_id===id)?.version,profile:{reportName:settings.reportName,reportLogo:settings.reportLogo,timeZone:effectiveTimeZone(settings),timeFormat:settings.timeFormat}});if(operation==='finish'){const sheet=result.press_sheet||await pressSheetsRequest(cloud,{operation:'generate',order_id:id});const link='/hoja-prensista.html#key='+sheet.access_key;if(target)target.location.replace(location.origin+link);toast('Preparación finalizada. Hoja guardada en Órdenes para prensistas.');if(!target){location.hash='hojas';}}else toast({pause:'Preparación en pausa.',resume:'Preparación reanudada.'}[operation]||'Orden iniciada. El tiempo continúa aunque cierres la página.');}catch(error){target?.close();toast(error.message);if(feedback)feedback.textContent=error.message;button.disabled=false;}
}

async function orderStatusLinkForm(){
 show('Enlace de estado mensual','Consulta de solo lectura, separada del enlace de captura.','<p>Cargando…</p>');
 const request=async operation=>{if(cloud)return cloud.manageOrderStatus({operation});const response=await fetch('/api/order-status/manage',{method:'POST',headers:{'Content-Type':'application/json','X-Client-Info':'inventory-web; time-zone='+effectiveTimeZone(settings)},body:JSON.stringify({operation})}),result=await response.json();if(!response.ok)throw Error(result.error);return result;};
 try{const status=await request('status');show('Enlace de estado mensual','Comparte este enlace solo con quienes deban consultar las órdenes.',`<p class="notice">${status.enabled?'El enlace de consulta está activo.':'Crea un enlace para consultar los estados por mes.'} Solicita usuario y contraseña de consulta. Permite ver órdenes y metrajes programados. No permite capturar, comentar ni modificar datos.</p><div class="actions"><button type="button" class="btn primary" id="create-status-link">${status.enabled?'Renovar enlace':'Crear enlace de consulta'}</button><button type="button" class="btn danger" id="disable-status-link" ${status.enabled?'':'disabled'}>Desactivar</button></div><div id="status-link-result" hidden>${field('Enlace de consulta','status_link','text','','readonly')}<div class="actions"><button type="button" class="btn" id="copy-status-link">Copiar enlace</button><a class="btn" id="open-status-link" target="_blank" rel="noopener noreferrer">Abrir consulta</a></div></div><p class="form-hint">Renovar desactiva el enlace de consulta anterior. No cambia el enlace de captura. Los registros mensuales se conservan.</p><p id="status-link-error" class="form-error" hidden></p>`);
 const create=modal.querySelector('#create-status-link'),disable=modal.querySelector('#disable-status-link'),error=modal.querySelector('#status-link-error');const act=async operation=>{create.disabled=disable.disabled=true;error.hidden=true;try{const result=await request(operation);modal.querySelector('#status-link-result').hidden=operation!=='configure';if(operation==='configure'){const link=location.origin+'/estado-ordenes.html#key='+result.access_key;modal.querySelector('[name=status_link]').value=link;modal.querySelector('#open-status-link').href=link;create.textContent='Renovar enlace';disable.disabled=false;}else{modal.querySelector('[name=status_link]').value='';modal.querySelector('#open-status-link').removeAttribute('href');create.textContent='Crear enlace de consulta';}}catch(e){error.textContent=e.message;error.hidden=false;disable.disabled=!status.enabled;}finally{create.disabled=false;}};create.onclick=()=>act('configure');disable.onclick=()=>act('disable');modal.querySelector('#copy-status-link').onclick=async()=>{const input=modal.querySelector('[name=status_link]');try{await navigator.clipboard.writeText(input.value);toast('Enlace copiado.');}catch{input.focus();input.select();}};
 }catch(e){show('Enlace de estado mensual','No se pudo cargar.',`<p class="form-error">${esc(e.message)}</p>`);}
}
async function orderPortalForm(){
 show('Página de captura compartida','Comparte el enlace con quienes programan las órdenes.','<p class="form-hint">Cargando…</p>');
 try{
  const status=cloud?await cloud.action('order-portal/manage',{operation:'status'}):await (await fetch('/api/order-portal/manage',{method:'POST',headers:{'Content-Type':'application/json','X-Client-Info':'inventory-web; time-zone='+effectiveTimeZone(settings)},body:JSON.stringify({operation:'status'})})).json();
  if(status.error)throw Error(status.error);
  show('Página de captura compartida','No requiere Teams ni crear usuarios.',`<p class="notice">${status.enabled?'La página compartida está habilitada.':'Todavía no hay un enlace activo.'} Quienes tengan el enlace podrán capturar órdenes y consultar su secuencia. No podrán ver ni modificar existencias.</p><div class="actions"><button type="button" class="btn primary" id="create-order-link">${status.enabled?'Renovar enlace':'Crear enlace para compartir'}</button><button type="button" class="btn danger" id="disable-order-link" ${status.enabled?'':'disabled'}>Desactivar enlace</button></div><p class="form-hint">Crear un enlace nuevo desactiva el anterior. Los registros y sus números de secuencia se conservan.</p><div id="order-link-result" hidden>${field('Enlace para compartir','order_link','text','','readonly')}<div class="actions" style="margin-top:12px"><button type="button" class="btn" id="copy-order-link">Copiar enlace</button><a class="btn" id="open-order-link" target="_blank" rel="noopener noreferrer">Abrir página de captura ↗</a></div><p class="form-hint">Copia el enlace ahora y compártelo solo con tu equipo. Solo se muestra al crearlo.</p></div>`);
  const create=modal.querySelector('#create-order-link'),disable=modal.querySelector('#disable-order-link'),result=modal.querySelector('#order-link-result');
  const act=async operation=>{create.disabled=true;disable.disabled=true;const error=modal.querySelector('#form-error');error.hidden=true;try{const response=await post('order-portal/manage',{operation});if(operation==='configure'){const link=location.origin+'/solicitar-orden.html#key='+response.access_key;modal.querySelector('[name=order_link]').value=link;modal.querySelector('#open-order-link').href=link;result.hidden=false;disable.disabled=false;create.textContent='Renovar enlace';}else{result.hidden=true;modal.querySelector('[name=order_link]').value='';modal.querySelector('#open-order-link').removeAttribute('href');create.textContent='Crear enlace para compartir';toast('Enlace de captura desactivado.');}}catch(e){error.textContent=e.message;error.hidden=false;}finally{create.disabled=false;}};
  create.onclick=()=>act('configure');disable.onclick=()=>act('disable');modal.querySelector('#copy-order-link').onclick=async()=>{const input=modal.querySelector('[name=order_link]');try{await navigator.clipboard.writeText(input.value);toast('Enlace copiado.');}catch{input.focus();input.select();toast('Selecciona y copia el enlace.');}};
 }catch(error){show('Página de captura compartida','No se pudo cargar.',`<p class="form-error">${esc(error.message)}</p>`);}
}
async function teamsConnectionForm(){
 show('Conectar Teams','Recibe tablas de órdenes automáticamente mediante Power Automate.','<p class="form-hint">Cargando conexión…</p>');
 try{
  const status=cloud?await cloud.action('teams/connection',{operation:'status'}):await (await fetch('/api/teams/connection',{method:'POST',headers:{'Content-Type':'application/json','X-Client-Info':'inventory-web; time-zone='+effectiveTimeZone(settings)},body:JSON.stringify({operation:'status'})})).json();
  if(status.error)throw Error(status.error);
  show('Conectar Teams','Solo el chat autorizado puede enviar órdenes. No se crean usuarios adicionales.',`<p class="notice">${status.enabled?'Conexión habilitada':'Sin conexión activa'}. Las órdenes recibidas quedan pendientes y sin consumos.</p>${field('ID del chat de Teams autorizado','conversation_id','text',status.conversation_id||'','maxlength="500"')}<p class="form-hint">Se obtiene del disparador de Power Automate (Chat ID / Conversation ID). Crear una clave nueva invalida la anterior.</p><div class="actions" style="margin-top:16px"><button type="button" class="btn primary" id="configure-teams">Crear / renovar clave</button><button type="button" class="btn danger" id="disable-teams" ${status.enabled?'':'disabled'}>Desconectar</button></div><div id="teams-credentials" hidden><p class="notice">Copia esta clave ahora. Solo se muestra una vez y debe guardarse en el flujo de Power Automate.</p>${field('URL de recepción','endpoint','text',location.origin+'/api/teams-orders','readonly')}${field('Clave para X-Integration-Key','integration_token','text','','readonly autocomplete="off"')}</div><p class="form-hint"><a href="/teams-setup.html" target="_blank" rel="noopener">Abrir instrucciones de Power Automate ↗</a></p>`);
  const configure=modal.querySelector('#configure-teams'),disable=modal.querySelector('#disable-teams');
  const act=async operation=>{configure.disabled=true;disable.disabled=true;const error=modal.querySelector('#form-error');error.hidden=true;try{const conversation_id=modal.querySelector('[name=conversation_id]').value.trim();if(operation==='configure'&&!conversation_id)throw Error('Captura el ID del chat autorizado.');const result=await post('teams/connection',{operation,conversation_id});if(operation==='configure'){modal.querySelector('[name=integration_token]').value=result.token;modal.querySelector('#teams-credentials').hidden=false;disable.disabled=false;}else{modal.querySelector('#teams-credentials').hidden=true;modal.querySelector('[name=integration_token]').value='';toast('Conexión de Teams desactivada.');}}catch(e){error.textContent=e.message;error.hidden=false;}finally{configure.disabled=false;}};
  configure.onclick=()=>act('configure');disable.onclick=()=>act('disable');
 }catch(error){show('Conectar Teams','No se pudo cargar la conexión.',`<p class="form-error">${esc(error.message)}</p>`);}
}
function closedProductionGroups(){return groupProductionOrders(filteredProductionOrders().filter(o=>o.status!=='draft'),query);}
function productionGroupStatus(group){return group.confirmed?'Cerrada'+(group.cancelled?' · '+group.cancelled+' cancelado(s)':''):'Cancelada';}
function productionGroupsTable(groups){return table(['ORDEN','NP / PRODUCTO','FECHA','TINTAS','CONSUMO (g)','METROS REALES','ESTADO',''],groups.map(g=>`<tr><td><strong>${esc(g.folio)}</strong>${g.orders.length>1?`<small class="order-source">${g.orders.length} registros</small>`:''}</td><td>${esc(g.nps.join(', ')||'—')}<small class="order-source">${esc(g.products.join(' · '))}</small></td><td>${g.dates.map(displayDate).join('<br>')}</td><td>${g.inkCount}</td><td class="stock">${num(g.grams)}</td><td>${g.meters===null?'Revisar metraje':num(g.meters)}</td><td>${esc(productionGroupStatus(g))}</td><td><button class="btn" data-production-group="${g.orders[0].id}">Ver tintas y consumos</button></td></tr>`).join(''));}
function productionGroupDetail(id){const group=closedProductionGroups().find(g=>g.orders.some(o=>o.id===id));if(!group)return;if(group.orders.length===1){orderDetail(group.orders[0].id);return;}show(esc(group.folio),'Consumos agrupados de todos los registros de esta orden en '+reportLabel(),`<div class="detail-grid"><div><small>Tintas</small><strong>${group.inkCount}</strong></div><div><small>Consumo confirmado</small><strong>${num(group.grams)} g</strong></div><div><small>Metros reales</small><strong>${group.meters===null?'Revisar metraje':num(group.meters)+' m'}</strong></div><div><small>Estado</small><strong>${esc(productionGroupStatus(group))}</strong></div></div>${productionTable(group.lines)}<div class="section-label">REGISTROS Y COMENTARIOS</div>${group.orders.map(o=>`<div class="account-review"><strong>${displayDate(o.date)} · ${esc(o.np||[...new Set(o.lines.map(l=>l.np))].join(', ')||'—')}</strong><p>${esc(o.product||o.client)} · ${esc(o.pressman||'—')} · ${o.status==='cancelled'?'Cancelado':'Confirmado'}</p><button type="button" class="btn" data-open-group-record="${o.id}">Ver registro y comentarios</button></div>`).join('')}`);modal.classList.add('wide-modal');modal.querySelectorAll('[data-order-detail]').forEach(el=>el.remove());modal.querySelectorAll('[data-open-group-record]').forEach(el=>el.onclick=()=>orderDetail(Number(el.dataset.openGroupRecord)));}
function orders(){
 const all=trackedOrders(),pending=all.filter(o=>o.status==='draft'&&(o.ended_at||o.lines.length)),groups=closedProductionGroups(),active=groups.flatMap(g=>g.lines).filter(r=>r.order.status==='confirmed');
 return header('CONSUMOS Y CIERRE','Órdenes de producción','Captura los consumos de las órdenes preparadas y conserva los cierres.',button('Exportar PDF','export','download'))+`<section class="stats">${stat('Por registrar consumo',num(pending.length),'','Órdenes preparadas','box')}${stat('Órdenes cerradas',num(groups.length),'',reportLabel(),'check')}${stat('Tinta consumida',num(decimalSum(active.map(r=>r.line.grams))),'g','Consumos confirmados','box')}${stat('Costo de tintas',money(active.reduce((sum,r)=>sum+r.line.grams*r.line.cost_kg/1000,0)),'','Consumos de producción','money')}</section><section class="panel"><div class="panel-heading"><div><h2>Consumos pendientes</h2><p>La recepción y los cronómetros están en Tiempos de preparación.</p></div>${monthInput()}</div><div class="toolbar">${search('Buscar orden, NP, prensista, tinta o producto…')}</div>${table(['ORDEN','NP / PRODUCTO','PREPARADA',''],pending.map(o=>`<tr><td><strong>${esc(o.folio)}</strong></td><td>${esc(o.np||'')} · ${esc(o.product)}</td><td>${productionTime(o.ended_at)}</td><td><button class="btn primary" data-order-consume="${o.id}">Capturar consumos y cerrar</button></td></tr>`).join(''))}${pending.length?'':'<p class="notice">No hay consumos pendientes. Primero finaliza la preparación de una orden.</p>'}</section><section class="panel" style="margin-top:24px"><div class="panel-heading"><div><h2>Órdenes cerradas</h2><p>Una fila por orden. Abre la orden para consultar tintas, lotes, consumos y comentarios.</p></div></div>${productionGroupsTable(slice(groups))}${pager(groups.length,'órdenes')}</section>`;
}

let incidentMachineFilter='',incidentOwnerFilter='',incidentStatusFilter='';
function incidentRows(){return (data.incidents||[]).filter(i=>inReport(i.date)&&(!incidentMachineFilter||i.machine===incidentMachineFilter)&&(!incidentOwnerFilter||i.responsible===incidentOwnerFilter)&&(!incidentStatusFilter||i.status===incidentStatusFilter)&&`${i.folio} ${i.order_ref} ${i.np} ${i.machine} ${i.description} ${i.responsible} ${i.action} ${i.impact}`.toLowerCase().includes(query.toLowerCase()));}
function incidents(){const rows=incidentRows();return header('SEGUIMIENTO Y MEJORA','Registro de incidencias','Documenta lo ocurrido, las acciones realizadas y su validación.',button('Exportar registro PDF','export','download')+button('Nueva incidencia','incident','plus',true))+`<section class="stats">${stat('Incidencias del mes',num(rows.length),'',reportLabel(),'warning')}${stat('Abiertas',num(rows.filter(i=>i.status==='Abierta').length),'','Pendientes de atender','clock','amber')}${stat('En seguimiento',num(rows.filter(i=>i.status==='En seguimiento').length),'','Acciones en curso','arrows')}${stat('Cerradas',num(rows.filter(i=>i.status==='Cerrada').length),'','Incidencias atendidas','check')}</section><section class="panel"><div class="panel-heading"><div><h2>Bitácora de incidencias</h2><p>Folios automáticos a partir de INC-0011, sin modificar inventario.</p></div>${monthInput()}</div><div class="toolbar">${search('Buscar folio, orden, NP o incidencia…')}<select id="incident-machine" class="filter" aria-label="Máquina">${options(incidentMachines,incidentMachineFilter,'Todas las máquinas')}</select><select id="incident-owner" class="filter" aria-label="Responsable">${options(incidentOwners,incidentOwnerFilter,'Todos los responsables')}</select><select id="incident-status" class="filter" aria-label="Estatus">${options(incidentStatuses,incidentStatusFilter,'Todos los estatus')}</select></div>${table(['FOLIO','FECHA','ODP / NP','MÁQUINA','INCIDENCIA','RESPONSABLE','ACCIÓN REALIZADA','IMPACTO','ESTATUS','TIEMPO','REPORTE'],rows.map(i=>`<tr><td><strong>${esc(i.folio)}</strong></td><td>${displayDate(i.date)}</td><td><strong>${esc(i.order_ref)}</strong><span class="ink-code">${esc(i.np||'Todos / sin NP')}</span></td><td>${esc(i.machine||'Por clasificar')}</td><td class="production-note">${esc(i.description)}</td><td>${esc(i.responsible||'Por clasificar')}</td><td class="production-note">${esc(i.action||'Pendiente')}</td><td>${esc(i.impact)}</td><td><span class="status ${i.status==='Cerrada'?'':i.status==='Abierta'?'expired':'warning'}">${esc(i.status)}</span></td><td>${i.started_at?`<strong data-incident-start="${esc(i.started_at)}" data-incident-end="${esc(i.ended_at||'')}">${incidentClock(incidentSeconds(i))}</strong>`:'—'}<span class="ink-code">${i.has_before?'Antes ✓ ':''}${i.has_after?'Después ✓':''}</span></td><td><div class="actions">${button('PDF','incident-report','download',false,`data-incident-pdf="${i.id}"`)}<button class="btn" data-incident-edit="${i.id}">${i.timer_mode&&!i.ended_at?'Continuar':'Editar'}</button></div></td></tr>`).join(''))}${rows.length?'':empty('Sin incidencias en este período','Selecciona una orden registrada y captura los datos de la incidencia.',button('Nueva incidencia','incident','plus',true))}<div class="table-footer">${rows.length} incidencias · El PDF individual incluye evidencia antes/después, comparación y firmas.</div></section>`;}
async function incidentEvidence(id){
 if(cloud)return cloud.evidence(id);
 const response=await fetch('/api/incidents/'+id+'/evidence',{cache:'no-store'});const value=await response.json();if(!response.ok)throw Error(value.error||'No se pudieron cargar las fotos.');return value;
}
function reportAuthor(saved=''){return saved&&!saved.includes('@')?saved:settings.reportName||cloud?.displayName?.()||'';}
function incidentForm(id=null){const row=(data.incidents||[]).find(i=>i.id===id);if(row&&!row.timer_mode)return manualIncidentForm(id);timedIncidentForm(id).catch(error=>toast(error.message));}
async function timedIncidentForm(id=null){
 const previousEditor=activeIncidentEditor;activeIncidentEditor=null;await previousEditor?.leave();
 const draftOwner=cloud?'cloud:'+cloud.userId():'local';let draft=null,draftWarning='';if(id){try{draft=await readIncidentDraft(draftOwner,id);}catch(e){draftWarning=e.message;}}
 let active=(data.incidents||[]).find(i=>i.id===id)||null;const orders=data.orders||[],requestKey=crypto.randomUUID();
 if(!orders.length){show('Primero registra una orden','Selecciona una orden ya registrada para iniciar el tiempo.','<p class="form-hint">Da de alta la orden en Órdenes de producción y vuelve a Incidencias.</p>');return;}
 let photos={before_photo:null,after_photo:null};if(active){try{photos=await incidentEvidence(active.id);}catch(e){draftWarning='No se pudieron leer las fotos en línea. Se conservará el respaldo local.';}}if(draft){active={...active,...draft.fields};photos={...photos,...draft.photos};}
 let revision=draft?.revision||crypto.randomUUID(),localRevision=draft?.revision||'',remoteRevision=draft?'':revision,processing=false,finished=false,inputTimer;const pendingSaves=new Map();
 const optionList=(values,value)=>options(values,value||'','Por clasificar');
 show(active?active.folio:'Incidencia con cronómetro','Selecciona la orden y pulsa Iniciar incidencia cuando estés listo.',`<div class="incident-clock-panel"><small>Tiempo transcurrido</small><strong id="timed-clock" ${active?`data-incident-start="${esc(active.started_at)}" data-incident-end="${esc(active.ended_at||'')}"`:''}>${active?incidentClock(incidentSeconds(active)):'00:00:00'}</strong><span id="timed-state">${active?.ended_at?'Finalizada':active?'Cronómetro en curso':'Selecciona una orden para comenzar'}</span></div><div class="form-grid">${selectField('Orden de producción registrada','order_id','<option value="">Selecciona una orden</option>'+orders.map(o=>`<option value="${o.id}" ${o.id===active?.order_id?'selected':''}>${esc(o.folio)} · ${displayDate(o.date)} · ${esc(o.product||o.client)}</option>`).join(''),active?'disabled':'required')}${selectField('NP','np','<option value="">Todos / sin NP</option>')}</div><div class="incident-start-actions"><button type="button" class="btn primary" id="start-incident" ${active?'hidden':'disabled'}>${icon('clock')}Iniciar incidencia</button></div><div class="incident-photos"><div class="photo-card"><h3>1. Foto del defecto</h3><img id="before-preview" alt="Foto del defecto" ${photos.before_photo?`src="${photos.before_photo}"`:'hidden'}><input type="file" name="before-file" accept="image/*" capture="environment" hidden><button type="button" class="btn" id="take-before" ${active?'':'disabled'}>${icon('plus')}Tomar foto del defecto</button></div><div class="photo-card"><h3>2. Foto final / corrección</h3><img id="after-preview" alt="Foto final de la corrección" ${photos.after_photo?`src="${photos.after_photo}"`:'hidden'}><input type="file" name="after-file" accept="image/*" capture="environment" hidden><button type="button" class="btn" id="take-after" ${photos.before_photo?'':'disabled'}>${icon('check')}Finalizar con foto</button></div></div><p id="incident-save-status" class="incident-save-status" role="status"></p><details class="incident-validation" ${reportAuthor(active?.prepared_by)?'':'open'}><summary>Clasificación y datos del reporte</summary><div class="form-grid">${selectField('Máquina','machine',optionList(incidentMachines,active?.machine))}${selectField('Responsable','responsible',optionList(incidentOwners,active?.responsible))}${selectField('Impacto','impact',optionList(incidentImpacts,active?.impact))}${field('Elaborado por (nombre)','prepared_by','text',reportAuthor(active?.prepared_by),'required maxlength="100"')}<label class="field full">Incidencia<textarea name="description" maxlength="3000">${esc(active?.description&&active.description!=='Registro en curso'?active.description:'')}</textarea></label><label class="field full">Acción realizada<textarea name="action" maxlength="3000">${esc(active?.action||'')}</textarea></label>${field('Color observado','color_observed','text',active?.color_observed||'','maxlength="1000"')}${field('Resultado de la prueba','test_result','text',active?.test_result||'','maxlength="1000"')}<label class="field full">Observaciones de validación<textarea name="validation_notes" maxlength="2000">${esc(active?.validation_notes||'')}</textarea></label></div></details><p class="form-hint">Al clasificar la máquina y el impacto «Paro», se pausa la producción vinculada hasta cerrar esta incidencia. Las fotos se guardan de forma privada con la incidencia. El tiempo continúa aunque cierres esta ventana; termina al guardar la foto final. El reporte incluye ambas fotos y se descarga automáticamente. El avance se respalda en este dispositivo y se sincroniza automáticamente. Completa la clasificación que falte antes de finalizar.</p>`,active?.ended_at?'Guardar cambios y formato':'Finalizar con foto',()=>{});
 modal.classList.add('wide-modal');const root=modal.querySelector('form'),orderSelect=root.querySelector('[name=order_id]'),beforeInput=root.querySelector('[name=before-file]'),afterInput=root.querySelector('[name=after-file]'),startButton=root.querySelector('#start-incident'),error=root.querySelector('#form-error');
 const busy=value=>{root.querySelectorAll('button,input[type=file]').forEach(el=>el.disabled=value);if(!value){startButton.hidden=!!active;startButton.disabled=!!active||!orderSelect.value;root.querySelector('#take-before').disabled=!active;beforeInput.disabled=!active;root.querySelector('#take-after').disabled=!active||!photos.before_photo;afterInput.disabled=!active||!photos.before_photo;root.querySelector('#submit-button').disabled=!active;const progress=root.querySelector('#save-incident-progress');if(progress)progress.disabled=!active;}};
 const fail=message=>{error.textContent=message;error.hidden=false;if(active)saveStatus((localRevision===revision?'Avance guardado en este dispositivo; falta sincronizar: ':'No se pudo confirmar el guardado: ')+message,'error');};
 const clock=()=>{if(!active)return;const el=root.querySelector('#timed-clock');el.dataset.incidentStart=active.started_at;el.dataset.incidentEnd=active.ended_at||'';el.textContent=incidentClock(incidentSeconds(active));root.querySelector('#timed-state').textContent=active.ended_at?'Finalizada':'Cronómetro en curso';};
 const fillNP=()=>{const order=orders.find(o=>o.id===Number(orderSelect.value)),nps=incidentNPs(order),select=root.querySelector('[name=np]');select.innerHTML='<option value="">Todos / sin NP</option>'+nps.map(np=>`<option value="${esc(np)}">${esc(np)}</option>`).join('');select.value=active?.np||(nps.length===1?nps[0]:'');};fillNP();
 const saveStatus=(message,state='')=>{if(!root.isConnected)return;const el=root.querySelector('#incident-save-status');el.textContent=message;el.dataset.state=state;};
 const capture=()=>{const fields=Object.fromEntries(new FormData(root));delete fields['before-file'];delete fields['after-file'];delete fields.order_id;const savedPhotos={};for(const key of ['before_photo','after_photo'])if(photos[key])savedPhotos[key]=photos[key];return {revision,fields,photos:savedPhotos,updatedAt:new Date().toISOString()};};
 const stage=async(snapshot=capture())=>{if(!active||finished||remoteRevision===snapshot.revision)return;try{await writeIncidentDraft(draftOwner,active.id,snapshot);localRevision=snapshot.revision;if(revision===snapshot.revision)saveStatus('Respaldo guardado en este dispositivo. Sincronizando…','pending');}catch(e){saveStatus(e.message,'error');}};
 function persist(finish){
  if(!active)return Promise.reject(Error('Primero inicia la incidencia.'));const snapshot=capture(),recordId=active.id,orderId=active.order_id,key=snapshot.revision+':'+finish;if(pendingSaves.has(key))return pendingSaves.get(key);if(!finish&&remoteRevision===snapshot.revision)return Promise.resolve();
  const task=(async()=>{await stage(snapshot);const b={...snapshot.fields,...snapshot.photos,id:recordId,order_id:orderId,finish};if(finish&&(!String(b.prepared_by||'').trim()||String(b.prepared_by).includes('@')))throw Error('Escribe tu nombre en Elaborado por, o guárdalo en Configuración.');b.description=String(b.description||'').trim()||(photos.before_photo?'Defecto documentado en fotografía inicial.':'Registro en curso');if(finish&&!String(b.action||'').trim())b.action='Corrección documentada en fotografía final.';
   return queueIncidentUpload(draftOwner,recordId,async()=>{if((cloud?'cloud:'+cloud.userId():'local')!==draftOwner)throw Error('Vuelve a iniciar sesión con la cuenta que guardó este avance.');await post('incidents',b);remoteRevision=snapshot.revision;await clearIncidentDraft(draftOwner,recordId,snapshot.revision).catch(()=>{});active=(data?.incidents||[]).find(i=>i.id===recordId)||active;if(root.isConnected)clock();if(revision===snapshot.revision)saveStatus('Guardado en línea. Puedes salir y continuar después.','saved');if(finish){finished=true;clearTimeout(inputTimer);await downloadIncident(recordId);if(root.isConnected)modal.close();toast('Incidencia finalizada. Formato listo para imprimir.');}});
  })();pendingSaves.set(key,task);task.finally(()=>pendingSaves.delete(key)).catch(()=>{});return task;
 }
 const autosave=()=>persist(false).catch(e=>{saveStatus('Avance pendiente de sincronizar: '+e.message,'error');if(root.isConnected)fail(e.message);});
 const changed=()=>{if(!active||finished)return;revision=crypto.randomUUID();stage();clearTimeout(inputTimer);inputTimer=setTimeout(autosave,800);};
 root.addEventListener('input',event=>{if(event.target.type!=='file')changed();});root.addEventListener('change',event=>{if(event.target.type!=='file')changed();});
 const editor={stage:()=>stage(),flush:()=>{clearTimeout(inputTimer);stage();return autosave();},leave:()=>{clearTimeout(inputTimer);const local=stage();if(!finished)autosave();return local;},isUnsafe:()=>processing||!!active&&(revision!==localRevision&&revision!==remoteRevision)};activeIncidentEditor=editor;
 saveStatus(draftWarning||(draft?'Avance recuperado de este dispositivo. Se intentará sincronizar.':'Los cambios y fotos se guardan automáticamente.'),draftWarning?'error':'');

 orderSelect.onchange=()=>{if(active)return;fillNP();const machine=root.querySelector('[name=machine]'),order=orders.find(o=>o.id===Number(orderSelect.value));if(order?.machine&&incidentMachines.includes(order.machine))machine.value=order.machine;startButton.disabled=!orderSelect.value;root.querySelector('#timed-state').textContent=orderSelect.value?'Orden lista. Pulsa Iniciar incidencia.':'Selecciona una orden para comenzar';};
 startButton.onclick=async()=>{if(!orderSelect.value||active)return;orderSelect.disabled=true;busy(true);error.hidden=true;try{const result=await post('incidents/start',{order_id:Number(orderSelect.value),np:root.querySelector('[name=np]').value,request_key:requestKey});active=(data.incidents||[]).find(i=>i.id===Number(result.id));if(!active)throw Error('No se pudo cargar el cronómetro.');root.querySelector('.modal-header h2').textContent=active.folio;revision=crypto.randomUUID();await stage();autosave();clock();busy(false);root.querySelector('#take-after').disabled=!photos.before_photo;root.querySelector('.modal-actions [data-dismiss]').textContent='Cerrar · el tiempo continúa';try{beforeInput.showPicker?beforeInput.showPicker():beforeInput.click();}catch{}}catch(e){orderSelect.disabled=false;busy(false);fail(e.message);}};
 root.querySelector('#take-before').onclick=()=>beforeInput.click();root.querySelector('#take-after').onclick=()=>afterInput.click();
 beforeInput.onchange=async()=>{if(!beforeInput.files[0])return;processing=true;busy(true);error.hidden=true;try{photos.before_photo=await prepareIncidentPhoto(beforeInput.files[0]);const img=root.querySelector('#before-preview');img.src=photos.before_photo;img.hidden=false;revision=crypto.randomUUID();await stage();await persist(false);}catch(e){fail(e.message);}finally{processing=false;busy(false);root.querySelector('#take-after').disabled=!photos.before_photo;}};
 afterInput.onchange=async()=>{if(!afterInput.files[0])return;processing=true;busy(true);error.hidden=true;try{photos.after_photo=await prepareIncidentPhoto(afterInput.files[0]);const img=root.querySelector('#after-preview');img.src=photos.after_photo;img.hidden=false;revision=crypto.randomUUID();await stage();await persist(true);}catch(e){fail(e.message);}finally{processing=false;busy(false);}};
 const finishButton=root.querySelector('#submit-button');finishButton.type='button';finishButton.onclick=async()=>{error.hidden=true;if(!active){fail('Selecciona primero la orden.');return;}if(!photos.before_photo){fail('Primero toma la foto del defecto.');beforeInput.click();return;}if(photos.after_photo){busy(true);try{await persist(true);}catch(e){fail(e.message);}finally{busy(false);}return;}afterInput.click();};root.onsubmit=e=>{e.preventDefault();finishButton.click();};
 const save=document.createElement('button');save.type='button';save.id='save-incident-progress';save.className='btn';save.textContent='Guardar y continuar';save.onclick=async()=>{busy(true);error.hidden=true;try{await persist(false);}catch(e){fail(e.message);}finally{busy(false);}};if(active?.ended_at)save.hidden=true;root.querySelector('.modal-actions').prepend(save);if(active&&!active.ended_at)root.querySelector('.modal-actions [data-dismiss]').textContent='Cerrar · el tiempo continúa';busy(false);if(draft&&active&&!active.ended_at)setTimeout(autosave,0);
}
setInterval(()=>{
 const labels=document.querySelectorAll('[data-preparation-clock]');
 if(!labels.length||!data)return;
 const orders=new Map(data.orders.map(order=>[order.id,order]));
 const clocks=new Map(preparationClocks.map(clock=>[clock.order_id,clock]));
 for(const label of labels){
  const id=Number(label.dataset.preparationClock);
  const order=orders.get(id);
  if(order)label.textContent=preparationMinutesLabel(preparationTiming(order,clocks.get(id)).effective);
 }
},1000);
setInterval(()=>document.querySelectorAll('[data-incident-start]').forEach(el=>{const value=incidentClock(incidentSeconds({started_at:el.dataset.incidentStart,ended_at:el.dataset.incidentEnd}));if(el.textContent!==value)el.textContent=value;}),1000);
function manualIncidentForm(id=null){
 const existing=(data.incidents||[]).find(i=>i.id===id),orders=data.orders||[];
 if(!orders.length){show('Primero registra una orden','Las incidencias se vinculan a órdenes de producción existentes.','<p class="form-hint">Ve a Órdenes de producción, da de alta la orden y después registra la incidencia.</p>');return;}
 const folio=existing?.folio||incidentFolio(Math.max(10,...(data.incidents||[]).map(i=>i.incident_number))+1),requestKey=crypto.randomUUID();
 show(existing?'Editar incidencia':'Nueva incidencia',existing?folio:'Siguiente folio estimado: '+folio+' · Se asigna al guardar.',`<div class="form-grid">${field('Fecha','date','date',existing?.date||data.today,`required max="${data.today}"`)}${selectField('Orden de producción registrada','order_id','<option value="">Selecciona una orden</option>'+orders.map(o=>`<option value="${o.id}" ${o.id===existing?.order_id?'selected':''}>${esc(o.folio)} · ${displayDate(o.date)} · ${esc(o.product||o.client)}${o.status==='cancelled'?' · Cancelada':''}</option>`).join(''),'required')}${selectField('NP','np','<option value="">Todos / sin NP</option>')}${selectField('Máquina','machine',options(incidentMachines,existing?.machine||'','Selecciona una máquina'),'required')}${selectField('Responsable','responsible',options(incidentOwners,existing?.responsible||'','Selecciona responsable'),'required')}${selectField('Impacto','impact',options(incidentImpacts,existing?.impact||'','Selecciona impacto'),'required')}${selectField('Estatus','status',incidentStatuses.map(v=>`<option value="${v}" ${v===(existing?.status||'Abierta')?'selected':''}>${v}</option>`).join(''),'required')}${field('Elaborado por (nombre)','prepared_by','text',reportAuthor(existing?.prepared_by),'required maxlength="100"')}<label class="field full">Incidencia<textarea name="description" required maxlength="3000" placeholder="Describe lo ocurrido y dónde se presentó…">${esc(existing?.description||'')}</textarea></label><label class="field full">Acción realizada<textarea name="action" maxlength="3000" placeholder="Acción tomada o pendiente. Obligatoria para cerrar la incidencia.">${esc(existing?.action||'')}</textarea></label></div><details class="incident-validation"><summary>Comparación y validación del reporte (opcional)</summary><div class="form-grid">${field('Color observado','color_observed','text',existing?.color_observed||'','maxlength="1000"')}${field('Resultado de la prueba','test_result','text',existing?.test_result||'','maxlength="1000"')}<label class="field full">Observaciones de validación<textarea name="validation_notes" maxlength="2000">${esc(existing?.validation_notes||'')}</textarea></label></div></details><p class="form-hint">Al dar de alta la incidencia se descarga su reporte PDF. Incluye espacios para pegar muestras físicas antes y después y para las firmas de Preprensa, Calidad y Encargado de producción. No se descuentan materiales.</p>`,'Guardar incidencia',async f=>{
  const body={...Object.fromEntries(f)};if(existing)body.id=existing.id;else body.request_key=requestKey;
  const result=await post('incidents',body);month=body.date.slice(0,7);render();
  const saved=(data.incidents||[]).find(i=>i.id===Number(result?.id));
  if(saved&&!existing)downloadIncident(saved.id);
  toast('Incidencia guardada'+(saved?' · '+saved.folio:'.'));
 });
 const fillNP=()=>{const o=orders.find(o=>o.id===Number(modal.querySelector('[name=order_id]').value));const nps=incidentNPs(o),select=modal.querySelector('[name=np]');select.innerHTML='<option value="">Todos / sin NP</option>'+nps.map(np=>`<option value="${esc(np)}">${esc(np)}</option>`).join('');select.value=existing&&o?.id===existing.order_id?existing.np:nps.length===1?nps[0]:'';};
 modal.querySelector('[name=order_id]').addEventListener('change',fillNP);fillNP();
 const requireAction=()=>{modal.querySelector('[name=action]').required=modal.querySelector('[name=status]').value==='Cerrada';};modal.querySelector('[name=status]').addEventListener('change',requireAction);requireAction();
}
async function downloadIncident(id){
 const record=(data.incidents||[]).find(i=>i.id===Number(id));if(!record){toast('Incidencia no encontrada.');return;}
 try{const evidence=record.timer_mode||record.has_before||record.has_after?await incidentEvidence(id):{};const bytes=createIncidentPDF({...record,...evidence,prepared_by:reportAuthor(record.prepared_by)},{dateLabel:displayDate(record.date),language:settings.language,logo:settings.reportLogo,pdfStyle:settings.pdfStyle,timeSettings:settings}),url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'})),a=document.createElement('a');a.href=url;a.download=record.folio+'-reporte.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);}catch(error){toast('No se pudo generar el reporte: '+error.message);}
}
function preparationRows(){return (data.preparations||[]).filter(p=>inReport(p.date)&&`${p.folio} ${p.np} ${p.supplies} ${p.product} ${p.notes}`.toLowerCase().includes(query.toLowerCase())).sort((a,b)=>a.date.localeCompare(b.date)||a.start_time.localeCompare(b.start_time));}
let preparationTab='queue';
let preparationMachine='',preparationResponsible='',preparationProductionType='';
let preparationEvents=null;
function pantoneRequestsMarkup(){
 const requests=(data.pantone_requests||[]).filter(r=>{const order=data.orders.find(o=>o.id===r.order_id);return order&&inReport(order.date)&&`${order.folio} ${r.pantone}`.toLowerCase().includes(query.toLowerCase());});
 return `<section class="panel"><div class="panel-heading"><div><h2>Solicitudes de Pantone</h2><p>Registra los gramos obtenidos y la receta. Se descuentan ingredientes y se ingresa la mezcla.</p></div></div>${table(['ORDEN','POSICIÓN','PANTONE','ESTADO','GRAMOS OBTENIDOS',''],requests.map(r=>{const o=data.orders.find(o=>o.id===r.order_id);return `<tr><td>${esc(o.folio)}</td><td>${r.slot}</td><td>${esc(r.pantone)}</td><td>${o.status==='cancelled'?'Orden cancelada':r.status==='completed'?'Preparado':'Pendiente'}</td><td>${r.output_grams==null?'—':num(r.output_grams)}</td><td><button class="btn ${r.status==='completed'?'':'primary'}" data-pantone="${r.id}" ${o.status==='cancelled'&&r.status!=='completed'?'disabled':''}>${r.status==='completed'?'Ver receta':'Preparar color'}</button></td></tr>`;}).join(''))}${requests.length?'':'<p class="notice">Las solicitudes aparecerán cuando seleccionen Pantone en la página de captura.</p>'}</section>`;
}
function preparationIndicators(orders){
 const finished=orders.filter(order=>order.ended_at&&order.status!=='cancelled');
 const byId=new Map(preparationClocks.map(clock=>[clock.order_id,clock]));
 const rows=finished.filter(order=>byId.has(order.id)).map(order=>({order,clock:byId.get(order.id)}));
 const machines=[...new Set(rows.map(row=>row.order.machine).filter(Boolean))].sort();
 const people=new Map(rows.filter(row=>row.clock.responsible).map(({clock})=>[clock.responsible,clock.responsible_name||clock.responsible]));
 const peopleOptions='<option value="">Todos</option>'+[...people.entries()].sort((a,b)=>a[1].localeCompare(b[1],'es')).map(([id,name])=>
  `<option value="${esc(id)}" ${id===preparationResponsible?'selected':''}>${esc(name)}</option>`).join('');
 const orderType=order=>order.specifications?.production_plan?.production_type||'legacy';
 const selected=rows.filter(({order,clock})=>(!preparationProductionType||orderType(order)===preparationProductionType)&&(!preparationMachine||order.machine===preparationMachine)&&
  (!preparationResponsible||clock.responsible===preparationResponsible));
 const totals={elapsed:0,effective:0,paused:0,idle:0,estimated:0,onTime:0,corrected:0,modified:0};
 for(const {order,clock} of selected){
  const timing=preparationTiming(order,clock);
  for(const key of ['elapsed','effective','paused','idle'])totals[key]+=timing[key];
  if(clock.correction)totals.corrected++;
  if(clock.changed_at)totals.modified++;
  if(clock.estimated_minutes){
   totals.estimated++;
   if(timing.effective<=Number(clock.estimated_minutes)*60)totals.onTime++;
  }
 }
 const averages=Object.entries({...productionTypes,legacy:'Sin clasificar'}).flatMap(([kind,label])=>{
  const group=selected.filter(({order})=>orderType(order)===kind);
  return group.length?[[`Promedio efectivo · ${label}`,num(group.reduce((sum,{order,clock})=>sum+preparationTiming(order,clock).effective,0)/group.length/60)+' min']]:[];
 });
 const metrics=[['Preparaciones',selected.length],...averages,
  ['Total transcurrido',num(totals.elapsed/60)+' min'],['Tiempo efectivo',num(totals.effective/60)+' min'],
  ['Pausas',num(totals.paused/60)+' min'],['Tiempo improductivo corregido',num(totals.idle/60)+' min'],
  ['Órdenes modificadas durante la preparación',totals.modified],['Órdenes con corrección de tiempo',totals.corrected],
  ['Dentro del tiempo estimado',totals.estimated?`${totals.onTime} de ${totals.estimated}`:'—']];
 const merged=preparationEvents?.month===month?preparationEvents.orders:[];
 const scope=orders.filter(order=>(!preparationMachine||order.machine===preparationMachine)&&
  (!preparationProductionType||orderType(order)===preparationProductionType)&&
  (!preparationResponsible||byId.get(order.id)?.responsible===preparationResponsible));
 const scopeIds=new Set(scope.map(order=>order.id));
 const signals=merged.filter(row=>scopeIds.has(row.id));
 if(preparationEvents?.month===month&&!preparationEvents.pending&&!preparationEvents.error)metrics.push(
  ['Tiempo con faltantes registrados',num(signals.reduce((sum,row)=>sum+Number(row.wait_seconds),0)/60)+' min'],
  ['Órdenes con faltantes',signals.filter(row=>row.material_shortage).length],
  ['Errores de captura registrados',signals.filter(row=>row.input_error).length],
  ['Órdenes con incompatibilidad de suaje',signals.filter(row=>row.incompatible).length]
 );
 const split=field=>[...selected.reduce((groups,row)=>{
  const key=field(row);
  return groups.set(key,(groups.get(key)||0)+1);
 },new Map())].map(([label,count])=>`<tr><td>${esc(label)}</td><td>${count}</td></tr>`).join('');
 return `<section class="panel"><div class="panel-heading"><div><h2>Indicadores de preparación</h2><p>Registros del cronómetro con tiempos detallados · ${esc(reportLabel())}</p></div></div>
  <div class="toolbar">${selectField('Máquina','prep_machine',options(machines,preparationMachine,'Todas'))}
   ${selectField('Responsable','prep_responsible',peopleOptions)}
   ${selectField('Tipo de producción','prep_production_type','<option value="">Todos</option>'+Object.entries({...productionTypes,legacy:'Sin clasificar'}).map(([kind,label])=>`<option value="${kind}" ${kind===preparationProductionType?'selected':''}>${label}</option>`).join(''))}</div>
  ${table(['INDICADOR','RESULTADO'],metrics.map(([key,value])=>`<tr><td>${esc(key)}</td><td>${esc(value)}</td></tr>`).join(''))}
  ${table(['MÁQUINA','PREPARACIONES'],split(({order})=>order.machine||'Sin máquina'))}
  ${table(['RESPONSABLE','PREPARACIONES'],split(({clock})=>clock.responsible_name||'Sin responsable verificado'))}
  <p class="form-hint" id="prep-event-status">${preparationEvents?.month===month&&!preparationEvents.pending?(preparationEvents.error?'Los indicadores de faltantes y compatibilidad no están disponibles.':'Los tiempos con faltantes pueden coincidir con una pausa registrada.'):'Cargando indicadores de faltantes y compatibilidad…'}</p></section>`;
}
function preparations(){
 const all=trackedOrders(),prepared=all.filter(o=>o.ended_at&&o.status!=='cancelled'),queue=all.filter(o=>!o.ended_at&&o.status!=='cancelled'),seconds=prepared.reduce((sum,o)=>{const clock=preparationClocks.find(item=>item.order_id===o.id);return sum+(!hasPreparationWorkflow||clock?preparationTiming(o,clock).effective:0);},0),pending=(data.pantone_requests||[]).filter(r=>r.status==='pending'&&all.some(o=>o.id===r.order_id&&o.status!=='cancelled'));
 return header('TIEMPOS Y ORGANIZACIÓN','Preparación de órdenes','Recibe, inicia y finaliza cada preparación. Conserva el historial y sus tiempos.',(cloud&&!accountAccess?.is_admin?'':button('Página de captura','order-portal','arrows'))+button('Exportar PDF','export','download')+button('Registro manual','preparation','plus')+(hasPreparationWorkflow?button('Recordatorios','preparation-reminders','clock'):''))+`<section class="stats">${stat('Por preparar',num(queue.length),'','En secuencia de alta','clock')}${stat('Órdenes preparadas',num(prepared.length),'',reportLabel(),'check')}${stat(hasPreparationWorkflow?'Tiempo efectivo':'Tiempo de preparación',num(seconds/60),'min',hasPreparationWorkflow?'Registros de tiempo detallados':'Preparaciones finalizadas','clock')}${stat('Pantones pendientes',num(pending.length),'','Solicitudes de color','box','amber')}</section><section class="panel"><div class="panel-heading"><div><h2>Seguimiento de preparación</h2><p>Al finalizar se conserva la orden aquí y queda lista para registrar consumos.</p></div>${monthInput()}</div>${tabs([['queue','Por preparar',queue.length],['prepared','Órdenes preparadas',prepared.length],['pantones','Solicitudes de Pantone',pending.length],['manual','Registros manuales'],...(hasPreparationWorkflow?[['indicators','Indicadores']]:[])],preparationTab,'preparation-tab')}<div class="toolbar">${search('Buscar orden, NP, producto o Pantone…')}</div></section><div style="margin-top:18px">${preparationTab==='pantones'?pantoneRequestsMarkup():preparationTab==='manual'?manualPreparations():preparationTab==='indicators'?preparationIndicators(all):`<section class="panel">${productionTrackingTable(preparationTab==='prepared'?prepared:queue)}${(preparationTab==='prepared'?prepared:queue).length?'':'<p class="notice">No hay órdenes en esta lista para el período seleccionado.</p>'}</section>`}</div>`;
}
function preparationReminderForm(){
 show('Recordatorios de preparación','Configuración de tu cuenta',`<p class="form-hint">Deja vacío un campo para desactivar ese aviso. Los avisos se muestran en el cronómetro y no detienen el registro.</p><div class="form-grid">
  ${field('Primer aviso (min)','first_minutes','number',preparationReminders.first_minutes??'','min="1" max="1440" step="1"')}
  ${field('Segundo aviso (min)','second_minutes','number',preparationReminders.second_minutes??'','min="1" max="1440" step="1"')}
  ${field('Fin de jornada · '+effectiveTimeZone(settings),'shift_end','time',preparationReminders.shift_end?.slice(0,5)||'')}
 </div>`,'Guardar recordatorios',async form=>{
  const values=Object.fromEntries(form);
  if(values.first_minutes&&values.second_minutes&&Number(values.first_minutes)>=Number(values.second_minutes)){
   throw Error('El segundo aviso debe ser posterior al primero.');
  }
  await cloud.preparationWorkflow({operation:'reminders',...values});
  await loadPreparationClocks();
  toast('Recordatorios guardados.');
 });
}
function pantoneForm(id){
 const r=data.pantone_requests.find(r=>r.id===id),o=data.orders.find(o=>o.id===r.order_id);
 if(r.status==='completed'){show('Pantone '+esc(r.pantone),esc(o.folio),`<p class="notice">${num(r.output_grams)} g preparados · ${productionTime(r.prepared_at)}</p>${table(['TINTA','LOTE','GRAMOS UTILIZADOS'],r.ingredients.map(i=>`<tr><td>${esc(i.name)} · ${esc(i.code)}</td><td>${esc(i.lot)}</td><td>${num(i.grams)}</td></tr>`).join(''))}`);return;}
 const eligible=data.lots.filter(l=>l.category==='tinta'&&l.grams>0);if(!eligible.length){toast('No hay tintas con existencia para preparar la mezcla.');return;}
 show('Preparar Pantone '+esc(r.pantone),esc(o.folio),`${field('Gramos preparados / obtenidos','grams','number','','required min="0" step="any"')}<div class="section-label">RECETA · TINTAS CONSUMIDAS</div><div id="mixture-lines"></div><button type="button" class="btn" id="add-mixture-ingredient">Agregar ingrediente</button><p class="form-hint">Las cantidades están en gramos. Se crearán los egresos de ingredientes y el ingreso de la mezcla en una sola operación. Si hubo merma, la suma utilizada puede superar los gramos obtenidos.</p>`,'Guardar mezcla y movimientos',async form=>{const ingredients=[...modal.querySelectorAll('[data-mixture-line]')].map(row=>({lot_id:Number(row.querySelector('select').value),grams:row.querySelector('input').value})),body={id:r.id,grams:form.get('grams'),ingredients};mixtureRecipe(body);await post('pantones/complete',body);toast('Pantone preparado: ingredientes descontados y mezcla ingresada.');});
 const add=()=>{const row=document.createElement('div');row.dataset.mixtureLine='';row.className='form-grid';row.style.marginBottom='12px';row.innerHTML=selectField('Tinta y lote','ingredient_lot',eligible.map(l=>`<option value="${l.id}">${esc(l.name)} · ${esc(l.lot)} · ${num(l.grams)} g disponibles</option>`).join(''))+field('Gramos utilizados','ingredient_grams','number','','required min="0" step="any"')+'<button type="button" class="btn danger">Quitar ingrediente</button>';row.querySelector('button').onclick=()=>row.remove();modal.querySelector('#mixture-lines').append(row);};add();modal.querySelector('#add-mixture-ingredient').onclick=add;
}
function manualPreparations(){const rows=preparationRows();return `<section class="panel"><div class="panel-heading"><h2>Bitácora manual conservada</h2></div>${table(['FECHA','ORDEN','NP','HORA DE INICIO','HORA DE FIN','PREPARACIÓN (min)','FECHA SOLICITADA','HORA SOLICITADA','INSUMOS / HERRAMENTAL PREPARADO','PRODUCTO','OBSERVACIONES',''],rows.map(p=>`<tr><td>${displayDate(p.date)}</td><td><strong>${esc(p.folio)}</strong></td><td>${esc(p.np)}</td><td>${esc(formatWallTime(p.start_time,settings))}</td><td>${esc(formatWallTime(p.end_time,settings))}${p.end_next_day?'<span class="ink-code">Día siguiente</span>':''}</td><td class="stock">${num(p.minutes)} <span class="unit">min</span></td><td>${p.requested_date?displayDate(p.requested_date):'—'}</td><td>${esc(formatWallTime(p.requested_time,settings))}</td><td class="production-note">${esc(p.supplies)}</td><td>${esc(p.product)}</td><td class="production-note">${esc(p.notes||'—')}</td><td><button class="btn" data-preparation="${p.id}">Editar</button></td></tr>`).join(''))}<div class="table-footer">${rows.length} registros manuales</div></section>`;}
function preparationForm(id=null){
 const existing=(data.preparations||[]).find(p=>p.id===id);
 show(existing?'Editar preparación':'Registrar preparación','El tiempo se calcula con las horas de inicio y fin.',`<div class="form-grid">${field('Fecha de preparación','date','date',existing?.date||data.today,`required max="${data.today}"`)}${field('Orden','folio','text',existing?.folio||'','required maxlength="100"')}${field('NP','np','text',existing?.np||'','required maxlength="100"')}${field('Producto','product','text',existing?.product||'','required maxlength="150"')}${field('Hora de inicio','start_time','time',existing?.start_time||'','required step="1"')}${field('Hora de fin','end_time','time',existing?.end_time||'','required step="1"')}<label class="field full"><span><input class="inline-checkbox" name="end_next_day" type="checkbox" ${existing?.end_next_day?'checked':''}> Termina al día siguiente</span></label>${field('Fecha solicitada (opcional)','requested_date','date',existing?.requested_date||'')}${field('Hora solicitada (opcional)','requested_time','time',existing?.requested_time||'','step="1"')}<label class="field full">Insumos / herramental preparado<textarea name="supplies" required maxlength="2000" placeholder="Ejemplo: 4 placas, 4 tintas, 4 charolas, 1 suaje…">${esc(existing?.supplies||'')}</textarea></label><label class="field full">Observaciones<textarea name="notes" maxlength="2000" placeholder="Detalles, retrasos o comentarios de la preparación…">${esc(existing?.notes||'')}</textarea></label></div><div class="cost-preview">Tiempo de preparación<strong id="preparation-total">Captura las horas</strong></div><p class="form-hint">El tiempo se guarda en minutos. Este registro documenta la preparación; no genera consumos de inventario.</p>`,'Guardar preparación',async f=>{
  const body={...Object.fromEntries(f),prepared_by:reportAuthor(),end_next_day:modal.querySelector('[name=end_next_day]').checked};if(existing)body.id=existing.id;
  await post('preparations',body);month=body.date.slice(0,7);render();toast('Tiempo de preparación guardado.');
 });
 const update=()=>{const form=modal.querySelector('form'),end=form.querySelector('[name=end_time]');end.setCustomValidity('');try{const minutes=preparationMinutes(form.querySelector('[name=start_time]').value,end.value,form.querySelector('[name=end_next_day]').checked);modal.querySelector('#preparation-total').textContent=num(minutes)+' min';}catch(error){modal.querySelector('#preparation-total').textContent='Revisa las horas';if(form.querySelector('[name=start_time]').value&&end.value)end.setCustomValidity(error.message);}};
 modal.querySelector('form').addEventListener('input',update);update();
}
function monthlyRows(){
 const {start,end}=reportRange(),balances=new Map();
 for(const movement of data.movements){
  if(movement.date>=end)continue;
  const totals=balances.get(movement.lot_id)||{opening:0,incoming:0,outgoing:0};
  const key=movement.date<start||movement.type==='initial'?'opening':movement.type==='in'?'incoming':'outgoing';
  totals[key]=decimalSum([totals[key],key==='opening'&&movement.type==='out'?-movement.grams:movement.grams]);
  balances.set(movement.lot_id,totals);
 }
 return data.lots.map(l=>{
  const {opening,incoming,outgoing}=balances.get(l.id)||{opening:0,incoming:0,outgoing:0};
  return {...l,opening,incoming,outgoing,closing:decimalSum([opening,incoming,-outgoing])};
 });
}
function toolingOrderNP(order){
 return order.np||[...new Set(order.lines.map(line=>line.np).filter(Boolean))].join(', ')||'—';
}
function dieUsageRows(){const result=(view==='plecas'?creaseUsage:dieUsage)(data.orders,data.products);const match=o=>inReport(o.date);return {groups:result.groups.map(g=>({...g,runs:g.runs.filter(r=>match(r.order))})).map(g=>({...g,monthMeters:decimalSum(g.runs.map(r=>r.meters))})).filter(g=>`${g.code} ${g.name} ${g.runs.map(r=>r.order.folio+' '+toolingOrderNP(r.order)).join(' ')}`.toLowerCase().includes(query.toLowerCase())),pending:result.pending.filter(r=>match(r.order)&&`${r.order.folio} ${toolingOrderNP(r.order)} ${r.order.product}`.toLowerCase().includes(query.toLowerCase()))};}
function dieUsageView(){const pleca=view==='plecas',label=pleca?'pleca':'suaje',upper=pleca?'PLECA':'SUAJE',prefix=pleca?'PD':'SJ';const {groups,pending}=dieUsageRows();const editable=cloud&&can('preparation_edit');const editCell=order=>editable?`<td><button type="button" class="btn" data-correct-tool="${order.id}">Corregir ${label}</button></td>`:'';return header('USO DE HERRAMENTALES','Metros corridos por '+label,'Se registra al confirmar el consumo y cerrar la orden. Cada orden cuenta una sola vez.',button('Exportar PDF','export','download'))+`<section class="stats">${stat('Metros del mes',num(decimalSum(groups.map(g=>g.monthMeters))),'m',reportLabel(),'tool')}${stat(pleca?'Plecas registradas':'Suajes registrados',num(groups.length),'','Con historial de órdenes cerradas','tool')}${stat('Órdenes del mes',num(groups.reduce((n,g)=>n+g.runs.length,0)),'','Sin duplicar por tinta','file')}${stat('Pendientes de revisar',num(pending.length),'','Sin '+label+' o metros consistentes','warning')}</section><section class="panel"><div class="panel-heading"><div><h2>Acumulado por ${label}</h2><p>El acumulado histórico incluye todas las órdenes cerradas disponibles.</p></div>${monthInput()}</div><div class="toolbar">${search('Buscar código '+prefix+' u orden…')}</div>${table([upper,'METROS DEL MES','METROS ACUMULADOS','ÓRDENES DEL MES'],groups.map(g=>`<tr><td><strong>${esc(g.code)}</strong></td><td>${num(g.monthMeters)} m</td><td>${num(g.meters)} m</td><td>${g.runs.length}</td></tr>`).join(''))}</section><section class="panel" style="margin-top:20px"><div class="panel-heading"><h2>Registro de órdenes cerradas · ${reportLabel()}</h2></div>${table([upper,'ORDEN / NP','FECHA DEL REGISTRO','MÁQUINA','PRODUCTO','METROS CORRIDOS',...(editable?['CORRECCIÓN']:[])],groups.flatMap(g=>g.runs.map(r=>`<tr><td>${esc(g.code)}</td><td>${esc(r.order.folio)} / ${esc(toolingOrderNP(r.order))}</td><td>${displayDate(r.order.date)}</td><td>${esc(r.order.machine||'—')}</td><td>${esc(r.order.product||'—')}</td><td>${num(r.meters)} m</td>${editCell(r.order)}</tr>`)).join(''))}</section>${pending.length?`<section class="panel" style="margin-top:20px"><div class="panel-heading"><h2>Órdenes sin acumulación de metros</h2></div>${table(['ORDEN / NP','MOTIVO',...(editable?['CORRECCIÓN']:[])],pending.map(r=>`<tr><td>${esc(r.order.folio)} / ${esc(toolingOrderNP(r.order))}</td><td>${esc(r.reason)}</td>${editCell(r.order)}</tr>`).join(''))}</section>`:''}`;}
async function correctClosedTool(order,kind){
 try{
  const current=await cloud.closedOrderTooling({operation:'get',id:order.id,kind});
  const prefix=kind==='suaje'?'SJ':'PD';
  const tools=data.products.filter(product=>product.category==='herramental'&&product.code.startsWith(prefix))
   .sort((a,b)=>a.code.localeCompare(b.code,'es',{numeric:true}));
  const history=current.history.map(entry=>`<tr><td>${esc(formatTimestamp(entry.at,settings))}</td><td>${esc(entry.actor)}</td><td>${esc(entry.before.label||'Por identificar')}</td><td>${esc(entry.after.label||'Por identificar')}</td><td>${esc(entry.reason)}</td></tr>`).join('');
  show('Corregir '+kind,esc(order.folio+' / '+toolingOrderNP(order)), `<p class="notice">Registro actual: <strong>${esc(current.label||'Por identificar')}</strong></p>
   ${selectField('Herramental correcto','tool','<option value="">Selecciona</option><option value="unknown">Por identificar</option>'+tools.map(tool=>`<option value="${tool.id}">${esc(tool.code)} · ${esc(tool.name)}</option>`).join(''),'required')}
   ${field('Motivo del cambio','reason','text','','required maxlength="1000"')}
   ${history?`<details><summary>Historial de correcciones</summary>${table(['FECHA','USUARIO','ANTERIOR','NUEVO','MOTIVO'],history)}</details>`:''}`,
   'Guardar corrección',async form=>{
    const selection=form.get('tool');
    await cloud.closedOrderTooling({operation:'save',id:order.id,kind,revision:current.revision,
     product_id:selection==='unknown'?null:Number(selection),unidentified:selection==='unknown',reason:form.get('reason')});
    await load();
    toast(selection==='unknown'?'Registro marcado por identificar.':'Herramental corregido. Los acumulados se actualizaron.');
   });
 }catch(error){toast(error.message);}
}
function purchaseCutPanel(report){
 const eligible=report.details.in.filter(m=>m.category==='tinta'&&!m.order_id&&!m.code?.startsWith('MIX-PANTONE-')&&(jarPurchase(m)||!/^(?:Devolución|Corrección de inventario)/i.test(m.reason||'')));
 const editable=cloud&&can('movements');
 return `<section class="panel"><div class="panel-heading"><div><h2>Compras por garrafón</h2>
  <p>Precio por kg × presentación nominal × cantidad de garrafones. Los importes estimados usan garrafones de 4 kg. Los gramos entregados se registran por separado.</p></div><span class="chip">${money(report.total)}</span></div>
  ${eligible.some(m=>!receiptJarPurchase(m))?`<p class="notice">${eligible.filter(m=>!receiptJarPurchase(m)).length} ingresos pendientes de registrar costo por garrafón.</p>`:''}
  ${table(['FECHA','TINTA / LOTE','ENTREGADO (g)','PRESENTACIÓN','PRECIO / KG','COSTO / GARRAFÓN','TOTAL MXN',...(editable?['ACCIONES']:[])],
   eligible.map(m=>{const purchase=receiptJarPurchase(m);return `<tr><td>${displayDate(m.date)}</td><td>${esc(m.code)} · ${esc(m.lot)}</td><td>${num(m.grams)}</td>
    <td>${purchase?jarPresentation(purchase):'Sin registrar'}</td><td>${purchase?money(purchase.price):'—'}</td>
    <td>${purchase?money(purchase.unitCost):'—'}</td><td>${purchase?money(purchase.total):'—'}</td>
    ${editable?`<td><button type="button" class="btn" data-purchase-edit="${m.id}">${purchase&&!purchase.estimated?'Editar costo':'Registrar costo'}</button></td>`:''}</tr>`;}).join(''))}</section>`;
}
function purchaseFields(current={}){
 return selectField('Presentación de compra','purchase_kg','<option value="">Sin compra registrada</option>'+[4,5].map(kg=>
  `<option value="${kg}" ${Number(current.purchase_kg)===kg?'selected':''}>${kg} kg por garrafón</option>`).join(''))+
  field('Garrafones comprados','purchase_count','number',current.purchase_count??1,'min="1" max="999999" step="1" required')+
  field('Precio de compra por kg (MXN)','purchase_price_kg','number',current.purchase_price_kg??'','min="0" step="0.0001" placeholder="Usar costo registrado"');
}
function editJarPurchase(movement){
 const estimate=movementPurchase(movement,data.lots.find(l=>l.id===movement.lot_id));
 const expected={purchase_kg:movement.purchase_kg??null,purchase_count:movement.purchase_count??null,purchase_price_kg:movement.purchase_price_kg??null};
 show('Costo de compra por garrafón',esc(movement.code+' · Lote '+movement.lot),`
  <p class="notice">Entregado: ${num(movement.grams)} g. Precio registrado: ${money(movement.cost_kg)} por kg.</p>
  <div class="form-grid">${purchaseFields(estimate?.estimated?{purchase_kg:estimate.capacity,purchase_count:estimate.count,purchase_price_kg:estimate.price}:expected)}${field('Motivo','reason','text','','required maxlength="250"')}</div>
  <div id="purchase-preview" class="cost-preview"></div>`,'Guardar',async form=>{
   const values=Object.fromEntries(form);
   await cloud.setJarPurchase({id:movement.id,expected,operation:values.purchase_kg?'save':'clear',...values});
   await load();toast('Costo de compra guardado.');
  });
 const form=modal.querySelector('form'),preview=()=>{
  const values=Object.fromEntries(new FormData(form));
  const purchase=jarPurchase({...values,purchase_price_kg:values.purchase_price_kg||movement.cost_kg});
  form.querySelector('#purchase-preview').textContent=purchase?`${money(purchase.unitCost)} por garrafón · ${money(purchase.total)} total`:'Sin costo de compra registrado.';
 };
 form.addEventListener('input',preview);preview();
}
function cutMonthControl(){
 if(reportPeriod!=='1')return periodControl()+' · '+reportLabel();
 const current=data.today.slice(0,7),first=data.baseline.slice(0,7);
 const [year,number]=current.split('-').map(Number);
 const previous=number===1?(year-1)+'-12':year+'-'+String(number-1).padStart(2,'0');
 return `<div class="toolbar">${periodControl()}
  <button type="button" class="btn ${month===current?'chosen':''}" data-cut-month="${current}">Mes actual</button>
  <button type="button" class="btn ${month===previous?'chosen':''}" data-cut-month="${previous}" ${previous<first?'disabled':''}>Mes anterior</button>
  <div class="month-control"><label for="month">Elegir mes</label><input type="month" id="month" min="${first}" max="${current}" value="${month}"></div>
 </div>`;
}
function cuts(){const saved=reportPeriod==='1'?data.cuts.find(c=>c.month===month):null,rows=monthlyInkLots(saved?.snapshot||monthlyRows()),closed=!!saved,noHistory=reportRange().end<=data.baseline.slice(0,7)+'-01';const filtered=rows.filter(l=>`${l.name} ${l.code} ${internalInkCode(l)} ${l.lot}`.toLowerCase().includes(query.toLowerCase()));const purchases=monthlyJarPurchases(data.movements,filtered,reportRange());return header('CIERRE Y CONTROL MENSUAL','Inventario de tintas del mes','Saldos, precios y movimientos de tintas del mes.',button('Exportar corte PDF','export','download')+(reportPeriod==='1'?button(closed?'Mes cerrado':'Cerrar mes','close-month','calendar',true,closed||month>=data.today.slice(0,7)||noHistory?'disabled':''):''))+`<section class="stats">${stat('Existencia inicial',num(decimalSum(rows.map(l=>l.opening))),'g','Saldo inicial de tintas','box')}${stat('Ingresos del mes',num(decimalSum(rows.map(l=>l.incoming))),'g','Entradas y devoluciones de tintas','arrows')}${stat('Egresos del mes',num(decimalSum(rows.map(l=>l.outgoing))),'g','Salidas y consumo de tintas','arrows')}${stat('Existencia final',num(decimalSum(rows.map(l=>l.closing))),'g','Saldo final de tintas','check')}${stat('Valor de existencia',money(decimalSum(rows.map(l=>inkStockValue(l.closing,l.cost_kg)??0))),'','Saldo final × precio por kg','box')}</section><section class="panel"><div class="panel-heading"><div><h2>${closed?'Corte definitivo':'Resumen del mes'}</h2><p>${reportLabel()}</p></div>${cutMonthControl()}</div><div class="cut-info">${noHistory?'No hay historia anterior a la carga inicial del '+displayDate(data.baseline)+'.':closed?`<strong>Mes cerrado.</strong> Este corte conserva los saldos al cierre y bloquea movimientos en el período.`:`<strong>Resumen en curso.</strong> ${month<data.today.slice(0,7)?'Saldos calculados con los movimientos registrados hasta el fin de este mes.':'El corte definitivo está disponible al terminar el mes.'} La carga inicial se considera saldo de apertura; no reconstruye movimientos anteriores al ${displayDate(data.baseline)}.`}</div><div class="toolbar">${search()}<span class="spacer"></span><span class="status ${closed?'':'neutral'}">${closed?'Cerrado':'Sin cierre definitivo'}</span></div>${noHistory?empty('No hay movimientos históricos','El piloto inicia con las existencias del PDF.'):table(['TINTA','LOTE','INICIAL','INGRESOS','EGRESOS','FINAL','PRECIO / KG (MXN)','VALOR FINAL (MXN)','COMPRAS DEL MES (MXN)'],slice(filtered).map(l=>`<tr><td>${ink(l)}</td><td>${esc(l.lot)}</td><td>${num(l.opening)}</td><td>${num(l.incoming)}</td><td>${num(l.outgoing)}</td><td class="stock ${l.closing<0?'negative':''}">${num(l.closing)} <span class="unit">g</span></td><td>${l.cost_kg==null?'—':money(l.cost_kg)}</td><td>${l.cost_kg==null?'—':money(inkStockValue(l.closing,l.cost_kg))}</td><td>${purchases.byLot.has(l.lot_id??l.id)?money(purchases.byLot.get(l.lot_id??l.id)):'—'}</td></tr>`).join(''))}${noHistory?'':pager(filtered.length)}</section>${noHistory?'':purchaseCutPanel(purchases)}`}
function bind(){
 main.querySelectorAll('[data-catalog-ink-price]').forEach(el=>el.onclick=()=>{
  const product=data.products.find(item=>item.id===Number(el.dataset.catalogInkPrice));
  if(product)editCatalogInkPrice(product);
 });
 if(view==='planeacion-industrial')mountEngineeringWorkspace(main.querySelector('#engineering-workspace'),{request:cloud?payload=>cloud.engineeringWorkspace(payload):null,toast,orders:data.orders,views:visibleNavs().map(([id])=>id)});
 if(view==='ingenieria')mountEngineering(main.querySelector('#engineering-screen'),{request:cloud?payload=>cloud.engineeringWorkspace(payload):null,toast,settings});
 main.querySelector('#report-period')?.addEventListener('change',e=>{
  if(reportPeriod==='1')reportAnchor=month===data.today.slice(0,7)?data.today:month+'-01';
  reportPeriod=e.target.value;page=1;render();
 });
 main.querySelector('#report-anchor')?.addEventListener('change',e=>{
  if(e.target.value&&e.target.validity.valid){reportAnchor=e.target.value;page=1;render();}
 });
 main.querySelectorAll('[data-receipt-photo]').forEach(el=>el.onclick=()=>viewReceiptPhoto(Number(el.dataset.photoLot),Number(el.dataset.receiptPhoto)));
 main.querySelectorAll('[data-cut-month]').forEach(button=>button.onclick=()=>{
  month=button.dataset.cutMonth;
  page=1;
  render();
 });
 main.querySelectorAll('[data-purchase-edit]').forEach(button=>button.onclick=()=>{
  const movement=data.movements.find(item=>item.id===Number(button.dataset.purchaseEdit));
  if(movement)editJarPurchase(movement);
 });
 if(cloud&&view==='captura-rapida')mountQuickCapture(main.querySelector('#plant-controls'),{
  request:payload=>cloud.ownerQuickCapture(payload),forecastInk:payload=>cloud.plantControls({operation:'forecast',...payload}),toast,onSaved:async saved=>{
   month=saved.today.slice(0,7);
   preparationTab='queue';
   await load();
   if(location.hash!=='#preparacion')location.hash='preparacion';
  }
 });
 else if(cloud&&view==='corte-semestral')mountProductionSemester(main.querySelector('#plant-controls'),{
  request:payload=>cloud.productionSemester(payload),show,toast,today:data.today,admin:accountAccess.is_admin
 });
 else if(cloud&&view==='insumos-receta')mountRecipeSupplies(main.querySelector('#plant-controls'),{
  request:payload=>cloud.recipeSupplies(payload),show,toast,mayEdit:can('catalog')
 });
 else if(plantViews.includes(view)&&cloud)bindPlant(view);
 main.querySelectorAll('[data-plant-recipe]').forEach(button=>button.onclick=()=>{
  const order=data.orders.find(item=>item.id===Number(button.dataset.plantRecipe));
  if(order)bindPlant('recetas',order);
 });
 main.querySelectorAll('[data-correct-tool]').forEach(button=>button.onclick=()=>{
  const order=data.orders.find(item=>item.id===Number(button.dataset.correctTool));
  if(order)correctClosedTool(order,view==='plecas'?'pleca':'suaje');
 });
 main.querySelectorAll('[data-prepare-correction]').forEach(button=>button.onclick=()=>{
  const order=data.orders.find(item=>item.id===Number(button.dataset.prepareCorrection));
  if(order)preparationCorrection(order);
 });
 if(view==='preparacion'){
  if(preparationTab==='indicators'&&hasPreparationWorkflow&&preparationEvents?.month!==month){
   const request={month,orders:[],pending:true};
   preparationEvents=request;
   cloud.preparationIndicatorEvents({month:request.month}).then(result=>{
    Object.assign(request,{orders:result.orders,pending:false});
   }).catch(()=>{
    Object.assign(request,{error:true,pending:false});
   }).finally(()=>{
    if(preparationEvents===request&&view==='preparacion'&&preparationTab==='indicators'&&month===request.month&&data)render();
   });
  }
  const machine=main.querySelector('[name="prep_machine"]');
  const responsible=main.querySelector('[name="prep_responsible"]');
  const type=main.querySelector('[name=prep_production_type]');
  if(type)type.onchange=()=>{preparationProductionType=type.value;render();};
  if(machine)machine.onchange=()=>{preparationMachine=machine.value;render();};
  if(responsible)responsible.onchange=()=>{preparationResponsible=responsible.value;render();};
 }
 if(view==='historial')bindWorkHistory(cloud,settings);if(view==='bitacora')bindProductionAudit(cloud,settings);if(view==='hojas')bindPressSheetsProfile(cloud,accountAccess,data.orders,data.products);main.querySelectorAll('[data-production-group]').forEach(el=>el.onclick=()=>productionGroupDetail(Number(el.dataset.productionGroup)));bindSettings();if(view==='administracion')bindAdministration(cloud);if(view==='dispositivos')bindDevices(cloud,accountAccess);main.querySelectorAll('[data-preparation-tab]').forEach(el=>el.onclick=()=>{preparationTab=el.dataset.preparationTab;render();});main.querySelectorAll('[data-pantone]').forEach(el=>el.onclick=()=>pantoneForm(Number(el.dataset.pantone)));main.querySelectorAll('[data-order-consume]').forEach(el=>el.onclick=()=>orderForm(Number(el.dataset.orderConsume)));main.querySelectorAll('[data-order-clock]').forEach(el=>el.onclick=()=>changeOrderClock(Number(el.dataset.orderClock),el.dataset.clockOperation,el));main.querySelectorAll('[data-incident-edit]').forEach(el=>el.onclick=()=>incidentForm(Number(el.dataset.incidentEdit)));main.querySelectorAll('[data-incident-pdf]').forEach(el=>el.addEventListener('click',()=>downloadIncident(Number(el.dataset.incidentPdf))));for(const [id,key] of [['incident-machine','machine'],['incident-owner','owner'],['incident-status','status']])document.getElementById(id)?.addEventListener('change',e=>{if(key==='machine')incidentMachineFilter=e.target.value;if(key==='owner')incidentOwnerFilter=e.target.value;if(key==='status')incidentStatusFilter=e.target.value;render();});main.querySelectorAll('[data-preparation]').forEach(el=>el.onclick=()=>preparationForm(Number(el.dataset.preparation)));document.querySelector('#search')?.addEventListener('input',e=>{const pos=e.target.selectionStart;query=e.target.value;page=1;render();const el=document.querySelector('#search');el.focus();if(el.type!=='search')el.setSelectionRange(pos,pos)});for(const [id,key] of [['type-filter','type'],['provider-filter','provider'],['status-filter','status']])document.getElementById(id)?.addEventListener('change',e=>{if(key==='type')typeFilter=e.target.value;if(key==='provider')providerFilter=e.target.value;if(key==='status')statusFilter=e.target.value;page=1;render()});document.querySelector('#month')?.addEventListener('change',e=>{if(e.target.value&&e.target.validity.valid){month=e.target.value;page=1;render()}});main.querySelectorAll('[data-tab]').forEach(el=>el.onclick=()=>{tab=el.dataset.tab;page=1;query='';typeFilter='';providerFilter='';statusFilter='';render()});main.querySelectorAll('[data-catalog-tab]').forEach(el=>el.onclick=()=>{catalogTab=el.dataset.catalogTab;query='';render()});main.querySelectorAll('[data-movement-tab]').forEach(el=>el.onclick=()=>{movementTab=el.dataset.movementTab;page=1;render()});main.querySelectorAll('[data-page]').forEach(el=>el.onclick=()=>{page=Number(el.dataset.page);render()});main.querySelectorAll('[data-detail]').forEach(el=>el.onclick=()=>lotDetail(Number(el.dataset.detail)));main.querySelectorAll('[data-order-detail]').forEach(el=>el.onclick=()=>orderDetail(Number(el.dataset.orderDetail)));main.querySelectorAll('[data-action]').forEach(el=>el.onclick=()=>action(el.dataset.action))}
function action(a){if(a==='export-excel')exportPDF('excel');if(a==='archived-lots'){statusFilter=statusFilter==='archived'?'':'archived';render();}if(a==='preparation-reminders')preparationReminderForm();if(a==='order-status')orderStatusLinkForm();if(a==='order-portal')orderPortalForm();if(a==='teams-connect')teamsConnectionForm();if(a==='incident')incidentForm();if(a==='preparation')preparationForm();if(a==='income')movementForm('in');if(a==='expense')movementForm('out');if(a==='product')productForm();if(a==='order')orderForm();if(a==='negative'){statusFilter='negative';page=1;render()}if(a==='export'||a==='export-pdf')exportPDF();if(a==='expand-all'||a==='collapse-all')main.querySelectorAll('.provider-group,.product-group').forEach(el=>el.open=a==='expand-all');if(a==='close-month')closeForm()}
function show(title,sub,body,submit='',callback){const previousEditor=activeIncidentEditor;activeIncidentEditor=null;previousEditor?.leave();modal.classList.remove('wide-modal');modal.innerHTML=`<form id="modal-form"><div class="modal-header"><div><h2>${title}</h2><p>${sub}</p></div><button type="button" class="icon-button" data-dismiss aria-label="Cerrar">${icon('x')}</button></div><div class="modal-body">${body}<p class="form-error" id="form-error" role="alert" hidden></p></div><div class="modal-actions"><button type="button" class="btn" data-dismiss>${submit?'Cancelar':'Cerrar'}</button>${submit?`<button type="submit" class="btn primary" id="submit-button">${submit}</button>`:''}</div></form>`;modal.querySelectorAll('[data-dismiss]').forEach(el=>el.onclick=()=>modal.close());modal.querySelector('form').onsubmit=async e=>{e.preventDefault();const btn=modal.querySelector('#submit-button'),err=modal.querySelector('#form-error');if(!callback)return;btn.disabled=true;err.hidden=true;try{await callback(new FormData(e.target));if(e.target.isConnected)modal.close()}catch(error){err.textContent=error.message;err.hidden=false;btn.disabled=false}};if(!modal.open)modal.showModal();translateDOM(modal,settings.language)}
modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}});
function field(label,name,type='text',value='',extra=''){return `<label class="field">${label}<input name="${name}" type="${type}" value="${esc(value)}" ${extra}></label>`}
function selectField(label,name,opts,extra=''){return `<label class="field">${label}<select name="${name}" ${extra}>${opts}</select></label>`}
function productFields(category){return `<div class="form-grid">${field('Nombre / color','name','text','','required maxlength="100"')}${field('Código único','code','text','','required maxlength="60"')}${category?`<input type="hidden" name="category" value="${category}">`:selectField('Categoría','category','<option value="tinta">Tinta</option><option value="herramental">Herramental</option>')}${field(category==='herramental'?'Tipo de herramental':'Tipo (Base Agua, UV, Film, anilox…)','kind','text',category==='herramental'?'Herramental':'Base Agua','required maxlength="50"')}${field('Proveedor','provider','text','','required maxlength="100"')}${field(category==='herramental'?'Existencia mínima (piezas)':category==='tinta'?'Existencia mínima (g)':'Existencia mínima (g o piezas)','minimum','number',category==='herramental'?'1':'1000','required min="0" step="any"')}</div>`}
function productForm(){show('Nuevo producto','Crea una ficha de tinta o herramental para tu catálogo.',productFields(),'Guardar producto',async f=>{const b=Object.fromEntries(f);if(data.products.some(p=>canonicalCode(p.code)===canonicalCode(b.code)))throw Error('Ese código ya está en tu catálogo.');await post('products',b);toast('Producto guardado en el catálogo.')})}
function movementForm(type,mode='existing',fixedLot,category){
 const income=type==='in';category ||= data.lots.find(l=>l.id===fixedLot)?.category;
 if(income&&!category){show('Registrar ingreso','Elige qué vas a ingresar.','<div class="actions"><button type="button" class="btn primary" data-income-category="tinta">Ingreso de tintas</button><button type="button" class="btn primary" data-income-category="herramental">Ingreso de herramentales</button></div>');modal.querySelectorAll('[data-income-category]').forEach(el=>el.onclick=()=>movementForm(type,mode,fixedLot,el.dataset.incomeCategory));return;}
 const tinta=category==='tinta',eligible=data.lots.filter(l=>!l.archived_at&&(!category||l.category===category)&&(income||l.grams>0)),products=data.products.filter(p=>!category||p.category===category),selected=fixedLot||eligible[0]?.id;
 const lotOptions='<option value="">Selecciona un lote</option>'+eligible.map(l=>`<option value="${l.id}" ${l.id===selected?'selected':''}>${esc(l.name)} · ${esc(l.code)} · Lote ${esc(l.lot)} (${num(l.grams)} ${l.category==='tinta'?'g':'pzas'})</option>`).join(''),productOptions='<option value="">Selecciona un producto</option>'+products.map(p=>`<option value="${p.id}">${esc(p.name)} · ${esc(p.code)}</option>`).join('');
 const quantity=income&&tinta?`${selectField('Forma de capturar la tinta','container_mode','<option value="total">Total en gramos</option><option value="equal">Garrafones del mismo gramaje</option><option value="different">Garrafones con distinto gramaje</option>')}<div id="container-fields" class="full" hidden></div>${field('Total del ingreso (g)','grams','number','','min="0.001" step="any" required')}`:field(category==='herramental'?'Cantidad de piezas':category==='tinta'?'Cantidad en gramos':'Cantidad (g / piezas)','grams','number','',category==='herramental'?'min="1" step="1" required':'min="0.001" step="any" required');
 const body=(income?`<div class="switch-row"><button type="button" class="btn ${mode==='existing'?'chosen':''}" data-mode="existing">Lote existente</button><button type="button" class="btn ${mode==='lot'?'chosen':''}" data-mode="lot">Nuevo lote</button><button type="button" class="btn ${mode==='new'?'chosen':''}" data-mode="new">${tinta?'Nueva tinta':'Nuevo herramental'}</button></div>`:'')+(mode==='new'?productFields(category):'')+`<div class="form-grid" style="margin-top:18px">${mode==='existing'?`<div class="field full">${selectField('Selecciona el lote','lot_id',lotOptions,'required')}</div>`:mode==='lot'?`<div class="field full">${selectField('Producto del catálogo','product_id',productOptions,'required')}</div>`:''}${mode!=='existing'?field('Número de lote / identificación','lot','text','','required')+(tinta?field('Vida útil en días','shelf_days','number','365','min="0" max="36500" step="1" required'):'<input type="hidden" name="shelf_days" value="0">')+field(tinta?'Costo por kg (MXN)':'Costo por pieza (MXN)','cost_kg','number','','min="0" step="0.01" required'):''}${quantity}${income&&tinta?purchaseFields()+'<label class="field full">Foto del garrafón o de la tinta (opcional)<input type="file" name="receipt_file" accept="image/*"></label>':''}${field('Fecha del movimiento','date','date',data.today,`min="${data.baseline}" max="${data.today}" required`)}<label class="field full">Motivo / referencia<input name="reason" required maxlength="200" placeholder="Compra, devolución, ajuste de inventario…"></label></div><div class="cost-preview" id="movement-cost"></div><p class="form-hint">${income?'Al ingresar al mismo lote se conserva su costo registrado.':'No se permiten salidas mayores a la existencia disponible.'}</p>`;
 let containerWeights=[];
 show(income?`Ingreso de ${tinta?'tintas':'herramentales'}`:'Registrar egreso','Registra el movimiento con su lote y motivo.',body,income?'Guardar ingreso':'Guardar egreso',async f=>{const b={...Object.fromEntries(f),type};if(income&&tinta&&b.container_mode!=='total'){b.grams=decimalSum(containerWeights);if(!containerWeights.length||containerWeights.some(g=>!Number.isFinite(Number(g))||Number(g)<=0))throw Error('Captura el gramaje de todos los garrafones.');b.reason+=' · Garrafones: '+(b.container_mode==='equal'?containerWeights.length+' × '+containerWeights[0]+' g':containerWeights.length+' ['+containerWeights.map(g=>String(g)+' g').join(', ')+']');if(b.reason.length>200)throw Error('El detalle de garrafones y motivo supera 200 caracteres. Reduce el motivo o el número de garrafones por ingreso.');}if(b.purchase_kg&&b.container_mode!=='total')b.purchase_count=containerWeights.length;const photo=f.get('receipt_file');delete b.receipt_file;if(photo?.size)b.receipt_photo=await prepareIncidentPhoto(photo);delete b.container_mode;delete b.container_count;delete b.container_weight;for(const key of Object.keys(b))if(/^container_\d+$/.test(key))delete b[key];await post('movements',b);toast('Movimiento registrado. Inventario actualizado.');});
 modal.querySelectorAll('[data-mode]').forEach(el=>el.onclick=()=>movementForm(type,el.dataset.mode,fixedLot,category));
 const form=modal.querySelector('form'),grams=form.querySelector('[name=grams]'),containerMode=form.querySelector('[name=container_mode]'),containerFields=form.querySelector('#container-fields');
 const preview=()=>{if(containerMode&&containerMode.value!=='total'){const count=Number(form.querySelector('[name=container_count]')?.value||0);containerWeights=containerMode.value==='equal'?Array.from({length:Number.isInteger(count)&&count>0&&count<=100?count:0},()=>form.querySelector('[name=container_weight]')?.value||'0'):[...form.querySelectorAll('[data-container-weight]')].map(el=>el.value||'0');grams.value=decimalSum(containerWeights);}const f=new FormData(form),lot=data.lots.find(l=>l.id===Number(f.get('lot_id'))),p=data.products.find(p=>p.id===Number(f.get('product_id'))),cat=lot?.category||p?.category||category||'tinta',qty=Number(grams.value||0),cost=lot?.cost_kg??Number(f.get('cost_kg')||0);const purchaseCount=form.elements.purchase_count;
 if(purchaseCount&&containerMode.value!=='total')purchaseCount.value=containerWeights.length||1;
 if(purchaseCount)purchaseCount.readOnly=containerMode.value!=='total';
 const purchase=jarPurchase({purchase_kg:f.get('purchase_kg'),purchase_count:purchaseCount?.value,purchase_price_kg:f.get('purchase_price_kg')||cost})||
  receiptJarPurchase({type,category:cat,code:lot?.code??p?.code??f.get('code'),reason:f.get('reason'),grams:qty,cost_kg:cost,
   ...(containerMode?.value!=='total'&&containerWeights.length?{reason:f.get('reason')+' · Garrafones: '+containerWeights.length+' ×'}:{})});
 modal.querySelector('#movement-cost').innerHTML=`${num(qty)} ${cat==='tinta'?'gramos':'piezas'} registrados<strong>${purchase?money(purchase.unitCost)+' por garrafón · '+money(purchase.total)+' total'+(purchase.estimated?' (estimado)':''):income&&tinta?'Sin costo de compra registrado':money(qty*cost/(cat==='tinta'?1000:1))}</strong>`;};
 if(containerMode){containerMode.onchange=()=>{const total=containerMode.value==='total';containerFields.hidden=total;grams.readOnly=!total;containerFields.innerHTML=total?'':containerMode.value==='equal'?`<div class="form-grid">${field('Número de garrafones del mismo lote','container_count','number','1','required min="1" max="100" step="1"')}${field('Gramos por garrafón','container_weight','number','','required min="0.001" step="any"')}</div>`:`${field('Número de garrafones del mismo lote','container_count','number','1','required min="1" max="100" step="1"')}<div id="individual-containers"></div>`;const count=form.querySelector('[name=container_count]');if(count&&containerMode.value==='different'){const draw=()=>{const n=Number(count.value),previous=[...form.querySelectorAll('[data-container-weight]')].map(el=>el.value);form.querySelector('#individual-containers').innerHTML=Array.from({length:Number.isInteger(n)&&n>0&&n<=100?n:0},(_,i)=>field('Garrafón '+(i+1)+' (g)','container_'+i,'number',previous[i]||'','data-container-weight required min="0.001" step="any"')).join('');preview();};count.addEventListener('input',draw);draw();}preview();};}
 form.addEventListener('input',preview);const productSelect=form.querySelector('[name=product_id]');if(productSelect){const applyDefaults=()=>{const p=data.products.find(p=>p.id===Number(productSelect.value));if(p){form.querySelector('[name=shelf_days]').value=p.shelf_days??(tinta?365:0);form.querySelector('[name=cost_kg]').value=p.cost_kg??0;preview();}};productSelect.addEventListener('change',applyDefaults);applyDefaults();}preview();
}

function orderForm(existingId=null){
 const existing=existingId?data.orders.find(o=>o.id===existingId):null;
 if(cloud&&(existing?.specifications?.production_plan?.production_type==='cut'||existing?.specifications?.production_plan?.white_process==='material')){
  orderDetail(existing.id);
  return;
 }
 const eligible=data.lots.filter(l=>!l.archived_at&&l.category==='tinta'&&(l.grams>0||existing?.lines.some(i=>i.lot_id===l.id)));
 if(!eligible.length){toast('No hay lotes de tinta con existencia disponible.');return;}
 show(existing?'Completar registro de producción':'Nuevo registro de producción','Captura los pesos como en tu hoja. El consumo se calcula automáticamente.',`<div class="form-grid production-fields">${field('Orden / órdenes de producción','folio','text',existing?.folio||`OP-${data.today.slice(0,4)}-${String(data.orders.length+1).padStart(5,'0')}`,'required maxlength="100"')}${field('Fecha','date','date',existing?.date||data.today,`required min="${data.baseline}" max="${data.today}"`)}${field('Prensista','pressman','text',existing?.pressman||'','required maxlength="100"')}${field('Producto','product','text',existing?.product||'','required maxlength="150"')}${field('Cliente (opcional)','client','text',existing?.client||'','maxlength="150"')}${field('Metros corridos reales de la orden','run_meters','number','','min="0" step="any" required')}${selectField('Guardar como','status','<option value="confirmed">Confirmado · descontar consumo</option><option value="draft">Pendiente · sin descontar inventario</option>')}</div><div class="section-label">TINTAS Y PESOS · CANTIDADES EN GRAMOS</div><div class="order-lines-scroll"><div id="order-lines"></div></div><button type="button" class="btn" id="add-line">${icon('plus')}Agregar tinta</button><div class="cost-preview">Consumo calculado<strong id="order-total">0 g · $0.00</strong></div><label class="field" style="margin-top:17px">Notas generales<textarea name="notes" maxlength="1000">${esc(existing?.notes||'')}</textarea></label>${existing?orderCommentsPanel():''}<p class="form-hint">Ingreso es el peso inicial y egreso el peso final o devuelto. No son dos movimientos de inventario: se descuenta únicamente la diferencia al confirmar. Al confirmar, captura los metros reales totales de la orden: se cuentan una sola vez para el suaje y la pleca relacionados. Si falta el peso final, guarda como pendiente. Los lotes vencidos se señalan para revisión.</p>`,'Guardar registro',async f=>{
  const lines=[...modal.querySelectorAll('.order-line')].map(el=>Object.fromEntries([...el.querySelectorAll('input,select')].filter(e=>e.name).map(e=>[e.name,e.value])));
  for(const line of lines)line.meters=f.get('run_meters');const b={...Object.fromEntries(f),capture_mode:'weighing',lines};if(existing)b.id=existing.id;
  await post(existing?'orders/update':'orders',b);month=b.date.slice(0,7);page=1;render();toast(b.status==='draft'?'Registro pendiente guardado. No se descontó tinta.':'Registro confirmado. Solo se descontó el consumo calculado.');
 });
 modal.classList.add('wide-modal');if(existing)bindOrderComments(modal,cloud,existing.id,settings.reportName||cloud?.displayName?.()||'Usuario autorizado');
 const total=()=>{
  let grams=0,cost=0,pending=0;
  const draft=modal.querySelector('[name=status]').value==='draft';modal.querySelector('[name=run_meters]').required=!draft;
  modal.querySelectorAll('.order-line').forEach(el=>{
   const initial=el.querySelector('[name=initial_grams]'),final=el.querySelector('[name=final_grams]');final.required=!draft;
   const hasInitial=initial.value!==''&&Number.isFinite(Number(initial.value)),hasFinal=final.value!==''&&Number.isFinite(Number(final.value));
   final.setCustomValidity(hasInitial&&hasFinal&&Number(final.value)>Number(initial.value)?'El peso final no puede superar al inicial.':'');
   const g=hasInitial&&hasFinal?decimalDifference(initial.value,final.value):null;
   el.querySelector('.line-consumed').textContent=g===null?'Pendiente':num(g)+' g';
   if(g!==null&&g>=0){grams=decimalSum([grams,g]);const l=data.lots.find(l=>l.id===Number(el.querySelector('[name=lot_id]').value));cost+=g*(l?.cost_kg||0)/1000;}else pending++;
  });
  modal.querySelectorAll('.order-line [name=meters]').forEach(el=>el.value=modal.querySelector('[name=run_meters]').value);modal.querySelector('#order-total').textContent=`${num(grams)} g · ${money(cost)}${pending?' · '+pending+' sin peso final':''}`;
 };
 const add=(line={})=>{
  const row=document.createElement('div');row.className='order-line weighing-line';
  row.innerHTML=field('NP','np','text',line.np||'','required maxlength="100"')+selectField('Tinta · lote · disponible','lot_id',(line.requested_name&&!line.lot_id?`<option value="" selected disabled>${esc(line.requested_name)} · sin existencia; selecciona un lote</option>`:'')+eligible.map(l=>`<option value="${l.id}" ${l.id===line.lot_id?'selected':''}>${esc(l.name)} · ${esc(l.lot)} · ${num(l.grams)} g${days(l)<0?' · VENCIDA':''}</option>`).join(''),'required')+field('Ingreso / inicial (g)','initial_grams','number',line.initial_grams??'','required min="0" step="any"')+field('Egreso / final (g)','final_grams','number',line.final_grams??'','min="0" step="any"')+'<div class="field">Gramos totales<output class="line-consumed">Pendiente</output></div>'+field('Metros de la orden','meters','number','','readonly')+field('Notas del renglón','notes','text',line.notes||'','maxlength="500"')+`<button type="button" class="icon-button" aria-label="Eliminar tinta">${icon('x')}</button>`;
  row.querySelector('button').onclick=()=>{if(modal.querySelectorAll('.order-line').length>1){row.remove();total();}};row.addEventListener('input',total);modal.querySelector('#order-lines').append(row);total();
 };
 modal.querySelector('[name=status]').value=existing?.status==='draft'&&!existing.ended_at?'draft':'confirmed';
 modal.querySelector('[name=status]').addEventListener('change',total);modal.querySelector('[name=run_meters]').addEventListener('input',total);
 modal.querySelector('#add-line').onclick=()=>add();
 if(existing){const cancel=document.createElement('button');cancel.type='button';cancel.className='btn danger';cancel.textContent='Cancelar registro pendiente';cancel.onclick=()=>show('Cancelar registro pendiente','No hay consumos descontados que devolver.','<p class="form-hint">Se conservará el registro con estado cancelado.</p>','Confirmar cancelación',async()=>{await post('orders/cancel',{id:existing.id});toast('Registro pendiente cancelado.');});modal.querySelector('.modal-actions').prepend(cancel);}
 if(existing?.lines.length)existing.lines.forEach(add);else if(existing?.ink_selections?.length){
  for(const selection of existing.ink_selections){const request=(data.pantone_requests||[]).find(r=>r.order_id===existing.id&&r.slot===selection.slot),product=data.products.find(p=>p.id===selection.product_id),lot=selection.pantone?eligible.find(l=>l.id===request?.output_lot_id):eligible.filter(l=>l.product_id===selection.product_id).sort((a,b)=>a.entry_date.localeCompare(b.entry_date))[0];add({np:existing.np,lot_id:lot?.id||'',meters:existing.planned_meters??'',requested_name:selection.pantone?'Pantone '+selection.pantone:product?.name||'Tinta solicitada',notes:'Posición '+selection.slot});}
 }else add({np:existing?.np||'',meters:existing?.planned_meters??''});
}
async function viewReceiptPhoto(lotId,movementId=null){
 const activeForm=modal.querySelector('form');
 const wasOpen=modal.open;
 try{
  const response=cloud?await cloud.receiptPhoto(lotId,movementId):await fetch('/api/receipt-photo?lot='+lotId+(movementId?'&movement='+movementId:'')).then(async result=>{
   if(!result.ok)throw Error('No se pudo cargar la foto.');
   return result.json();
  });
  if(wasOpen&&(!modal.open||!activeForm?.isConnected))return;
  if(!response.photo){toast('No hay foto adjunta.');return;}
  show('Foto del garrafón o de la tinta',displayDate(response.date),'<img src="'+esc(response.photo)+'" alt="Foto del garrafón o de la tinta" style="max-width:100%;max-height:65vh;object-fit:contain">');
 }catch(error){toast(error.message);}
}
function lotDetail(id){const l=data.lots.find(l=>l.id===id),moves=data.movements.filter(m=>m.lot_id===id);show(esc(l.name),`Código ${esc(l.code)} · Lote ${esc(l.lot)}`,`${ink(l)}<div class="detail-grid"><div><small>Proveedor</small><strong>${esc(l.provider)}</strong></div><div><small>Tipo</small><strong>${esc(l.kind)}</strong></div><div><small>Existencia</small><strong>${num(l.grams)} ${l.category==='tinta'?'g':'pzas'}</strong></div><div><small>Valor de existencia</small><strong>${money(l.grams*l.cost_kg/(l.category==='tinta'?1000:1))}</strong></div><div><small>Fecha de entrada</small><strong>${displayDate(l.entry_date)}</strong></div><div><small>${l.category==='tinta'?'Caducidad':'Estado'}</small>${l.category==='tinta'?`<strong>${displayDate(new Date(Date.parse(l.entry_date)+l.shelf_days*86400000).toISOString().slice(0,10))}</strong><p>${badge(l)} · ${num(days(l))} días</p>`:badge(l)}</div></div>${l.category==='tinta'?`<div class="section-label">GARRAFONES DE 4,000 G · REPARTO ESTIMADO</div>${containerMarkup(l)}<p class="form-hint">Reparto calculado a partir del saldo; pendiente de verificar físicamente.</p>`:'<p class="notice">Herramental registrado en piezas.</p>'}${toolingDetailsMarkup(l)}${!readOnly&&l.category==='tinta'?button('Ver foto del lote','lot-photo','file'):''}<div class="section-label">MOVIMIENTOS DEL LOTE</div>${table(['FECHA','TIPO','CANTIDAD'],moves.map(m=>`<tr><td>${displayDate(m.date)}</td><td>${{in:'Ingreso',out:'Egreso',initial:'Carga inicial'}[m.type]}</td><td>${num(m.grams)}</td></tr>`).join(''))}<div class="actions" style="margin-top:20px">${l.archived_at?'<span class="status">Archivado</span>':button('Registrar ingreso','lot-in','plus',true)+button('Registrar egreso','lot-out','arrows')}
 ${cloud&&can('movements')?(l.archived_at?button('Reactivar lote','lot-restore','check'):button('Corregir saldo','lot-adjust','box')+button('Archivar lote','lot-archive','box')):''}</div>`);modal.querySelector('[data-action="lot-in"]')?.addEventListener('click',()=>movementForm('in','existing',id));
 modal.querySelector('[data-action="lot-photo"]')?.addEventListener('click',()=>viewReceiptPhoto(id));
 modal.querySelector('[data-action="lot-out"]')?.addEventListener('click',()=>movementForm('out','existing',id));
 for(const operation of ['adjust','archive','restore'])modal.querySelector('[data-action="lot-'+operation+'"]')?.addEventListener('click',()=>maintainLot(l,operation));
 }
function maintainLot(lot,operation){
 const label={adjust:'Corregir saldo',archive:'Archivar lote',restore:'Reactivar lote'}[operation];
 const unit=lot.category==='tinta'?'g':'pzas';
 const message=operation==='archive'?(lot.grams>0?
  `Al archivar se registrará una baja de ${num(lot.grams)} ${unit} en los movimientos de hoy. El lote dejará de mostrarse entre los activos.`:
  'El lote dejará de mostrarse entre los activos. Sus movimientos se conservarán.'):'';
 show(label,esc(lot.code+' · '+lot.lot),`${message?`<p class="notice">${message}</p>`:''}
  ${operation==='adjust'||operation==='restore'?field((operation==='restore'?'Saldo físico al reactivar (':'Nuevo saldo (')+unit+')','grams','number',Math.max(0,lot.grams),'required min="0" step="0.001"'):''}
  ${field('Motivo','reason','text','','required maxlength="250"')}`,'Confirmar',async form=>{
   await cloud.maintainLot({operation,id:lot.id,expected_grams:lot.grams,expected_archived_at:lot.archived_at??null,...Object.fromEntries(form)});
   await load();toast({adjust:'Saldo corregido.',archive:'Lote archivado.',restore:'Lote reactivado.'}[operation]);
  });
}

const preparationItemStates={pending:'Pendiente',ready:'Preparado',unavailable:'No disponible',review:'En revisión'};
function preparationChecklist(clock){
 if(!clock?.items.length)return '';
 const ready=clock.items.filter(item=>item.status==='ready').length;
 const editable=!clock.closed_at&&(clock.responsible===cloud.userId()||accountAccess.is_admin);
 const rows=clock.items.map(item=>`<tr><td>${esc(item.kind)}</td><td>${esc(item.label)}</td><td>${editable
  ?`<select aria-label="Estado de ${esc(item.label)}" data-preparation-item="${esc(item.key)}">${Object.entries(preparationItemStates).map(([value,label])=>`<option value="${value}" ${item.status===value?'selected':''}>${label}</option>`).join('')}</select>`
  :esc(preparationItemStates[item.status])}</td></tr>`).join('');
 return `<section class="settings-section"><h3>Lista de preparación</h3><progress value="${ready}" max="${clock.items.length}" aria-label="Avance de preparación"></progress> <span>${ready} de ${clock.items.length} preparados · ${Math.round(100*ready/clock.items.length)} %</span>${table(['ELEMENTO','DETALLE','ESTADO'],rows)}</section>`;
}
function bindPreparationChecklist(order){
 modal.querySelectorAll('[data-preparation-item]').forEach(select=>{
  select.onchange=async()=>{
   const clock=preparationClocks.find(item=>item.order_id===order.id);
   const previous=clock.items.find(item=>item.key===select.dataset.preparationItem).status;
   modal.querySelectorAll('[data-preparation-item]').forEach(input=>input.disabled=true);
   try{
    Object.assign(clock,await cloud.preparationWorkflow({operation:'check_item',id:order.id,version:clock.version,key:select.dataset.preparationItem,status:select.value}));
    preparationIndicator.update(preparationClocks,cloud.userId(),preparationReminders);
    if(select.isConnected)orderDetail(order.id);
   }catch(error){
    select.value=previous;
    modal.querySelectorAll('[data-preparation-item]').forEach(input=>input.disabled=false);
    toast(error.message);
   }
  };
 });
}
function orderDetail(id){
 const o=data.orders.find(o=>o.id===id),specs=o.specifications||{};
 const clock=preparationClocks.find(item=>item.order_id===id);
 const withoutInk=specs.production_plan?.production_type==='cut'||specs.production_plan?.white_process==='material';
 const timing=clock&&preparationTiming(o,clock);
 const summary=timing?`<p class="form-hint">${num(timing.elapsed/60)} min transcurridos · ${num(timing.effective/60)} min efectivos · ${num(timing.paused/60)} min de pausa · ${num(timing.idle/60)} min improductivos</p>`:'';

 const dataFields=[['Tipo de producción',productionTypes[specs.production_plan?.production_type]],['NP',o.np||[...new Set(o.lines.map(l=>l.np))].join(', ')],['Prensista',o.pressman],['Máquina',o.machine],['Secuencia',o.queue_number?String(o.queue_number):''],['Cliente',o.client],['Producto',o.product],['Piezas solicitadas',o.pieces==null?'':num(o.pieces)],['Metros solicitados',o.planned_meters==null?'':num(o.planned_meters)],['Fecha programada',o.scheduled_date?displayDate(o.scheduled_date):''],['Horario programado',[o.scheduled_start,o.scheduled_end].filter(Boolean).map(value=>formatWallTime(value,settings)).join(' → ')],['Inicio real',productionTime(o.started_at)],['Fin real',productionTime(o.ended_at)],['Fecha solicitada',o.specifications?.production_plan?.required_date||''],['Prioridad actual',effectivePriority(o.specifications?.production_plan||{},settings)],...Object.entries(specs).filter(([key])=>!key.endsWith('_id')&&key!=='production_plan')];
 show(esc(o.folio),`${esc(o.product||o.client)} · ${displayDate(o.date)}`,`<div class="incident-clock-panel"><small>Tiempo de preparación</small>${orderClockMarkup(o)}<span>${preparationState(o,clock)}</span></div>${summary}<div class="notice">${o.status==='cancelled'?'Registro cancelado. Los consumos confirmados fueron devueltos.':o.status==='draft'?'Pendiente. No se ha descontado inventario.':'Registro confirmado. El consumo ya fue descontado.'}</div><div class="detail-grid">${dataFields.map(([label,value])=>`<div><small>${esc(label)}</small><strong>${esc(value||'—')}</strong></div>`).join('')}</div>${o.lines.length?productionTable(productionRows([o])):withoutInk?'<p class="notice">Orden sin impresión.</p>':'<p class="notice">Orden recibida. Captura las tintas y sus pesos cuando estén disponibles.</p>'}${o.ended_at&&o.status!=='cancelled'&&(!cloud||accountAccess?.is_admin||accountAccess?.permissions?.some(p=>['production','preparation'].includes(p)))?'<button type="button" class="btn" id="open-press-order">Hoja para prensista</button>':''}${o.status==='draft'&&(o.ended_at||o.lines.length)?(withoutInk?'<button type="button" class="btn primary" id="close-without-ink">Confirmar metros de corte</button>':'<button type="button" class="btn primary" id="capture-order-weights">Capturar / completar tintas y pesos</button>'):''}<p class="form-hint">${esc(o.notes||'Sin notas generales.')}</p>${hasPreparationWorkflow&&can('preparation_correct')&&o.ended_at&&o.status!=='cancelled'?'<button type="button" class="btn" id="preparation-correction">Corregir tiempos</button>':''}${hasPreparationWorkflow&&can('preparation_edit')&&o.status==='draft'&&!o.ended_at?'<button type="button" class="btn" id="edit-preparation-order">Editar planeación</button>':''}${hasPreparationWorkflow&&can('preparation_edit')&&o.status==='draft'&&o.ink_selections?.some(ink=>ink.product_id)?'<button type="button" class="btn" id="reserve-preparation-inks">Reservar tintas</button>':''}${hasPreparationWorkflow&&can('preparation_handoff')&&o.ended_at&&o.status!=='cancelled'&&!clock?.handed_off_at?'<button type="button" class="btn" id="preparation-handoff">Registrar entrega a producción</button>':''}${hasPreparationWorkflow&&specs.die_id?'<section id="die-compatibility"></section>':''}${cloud&&can('production')&&o.np?'<button type="button" class="btn" id="open-plant-recipe">Receta por NP</button>':''}${preparationChecklist(clock)}${orderCommentsPanel()}`,o.status!=='cancelled'?'Cancelar orden':cloud&&accountAccess?.is_admin&&!o.started_at&&!o.ended_at?'Reactivar orden':'',async()=>{
  if(o.status==='cancelled'){
   show('Reactivar orden',esc(o.folio),'<p>La orden volverá a pendientes. Esta opción aplica a órdenes sin actividad registrada.</p>'+field('Motivo','reason','text','','required maxlength="250"'),'Reactivar orden',async form=>{
    await cloud.restoreOrder({id,reason:form.get('reason')});await load();toast('Orden reactivada.');
   });
   return;
  }
  show('Cancelar orden',esc(o.folio),'<p>Confirma la cancelación. Si la orden tiene consumos confirmados, se devolverán al inventario. El historial se conserva.</p>','Confirmar cancelación',async()=>{
   await post('orders/cancel',{id});toast('Orden cancelada.');
  });
 });
 modal.querySelector('#close-without-ink')?.addEventListener('click',()=>show('Confirmar metros de corte',esc(o.folio),field('Metros reales','meters','number','','required min="0.001" max="1000000000000" step="0.001"'),'Confirmar',async form=>{
  if(!cloud)throw Error('Esta operación requiere el flujo de Supabase.');
  await cloud.closeWithoutInk({id:o.id,meters:form.get('meters')});
  await load();
  toast('Orden confirmada sin consumo de tinta.');
 }));
 modal.querySelector('#open-plant-recipe')?.addEventListener('click',()=>bindPlant('recetas',o));
 bindPreparationChecklist(o);
 loadDieCompatibility(o);
 modal.querySelector('#preparation-handoff')?.addEventListener('click',()=>show('Entrega a producción',esc(o.folio),'<p>Confirma que la preparación se entregó a producción.</p>','Registrar entrega',async()=>{
  await cloud.preparationWorkflow({operation:'handoff',id:o.id});
  await load();
  toast('Entrega registrada.');
 }));
 modal.querySelector('#reserve-preparation-inks')?.addEventListener('click',()=>inkReservationForm(o));
 modal.querySelector('#edit-preparation-order')?.addEventListener('click',()=>editPreparationOrder(o));
 modal.querySelector('#preparation-correction')?.addEventListener('click',()=>preparationCorrection(o));
 modal.classList.add('wide-modal');bindOrderComments(modal,cloud,id,settings.reportName||cloud?.displayName?.()||'Usuario autorizado');modal.querySelectorAll('[data-order-detail]').forEach(el=>el.remove());modal.querySelector('#capture-order-weights')?.addEventListener('click',()=>orderForm(id));modal.querySelector('#open-press-order')?.addEventListener('click',async()=>{const target=window.open('about:blank','_blank');if(target)target.opener=null;try{const sheet=await pressSheetsRequest(cloud,{operation:'generate',order_id:id,profile:{reportName:settings.reportName,reportLogo:settings.reportLogo,timeZone:effectiveTimeZone(settings),timeFormat:settings.timeFormat}});if(target)target.location.replace(location.origin+'/hoja-prensista.html#key='+sheet.access_key);else location.hash='hojas';}catch(e){target?.close();toast(e.message);}});
}


async function inkReservationForm(order){
 try{
  const {revision,reservations,lots}=await cloud.inkReservations({operation:'get',id:order.id});
  const held=new Map(reservations.map(row=>[row.lot_id,row.grams]));
  if(!lots.length){toast('Las tintas de la orden aún no tienen lotes registrados.');return;}
  const rows=lots.map(lot=>`<tr><td>${esc(lot.name)}</td><td>${esc(lot.lot)}</td><td>${num(lot.available)} g</td><td><input type="number" name="lot_${lot.id}" aria-label="Gramos reservados de ${esc(lot.lot)}" value="${held.get(lot.id)??''}" min="0" max="${lot.available}" step="0.001"></td></tr>`).join('');
  show('Reservar tintas',esc(order.folio),`<p class="form-hint">Captura gramos por lote. Deja vacío para liberar su reserva. El consumo se registra al confirmar los pesajes.</p>${table(['TINTA','LOTE','DISPONIBLE','RESERVA (g)'],rows)}${field('Motivo','reason','text','','required maxlength="1000"')}`,'Guardar reservas',async form=>{
   const reservations=lots.map(lot=>({lot_id:lot.id,grams:form.get('lot_'+lot.id)})).filter(row=>Number(row.grams)>0);
   await cloud.inkReservations({operation:'save',id:order.id,revision,reservations,reason:form.get('reason')});
   toast('Reservas actualizadas.');
  });
 }catch(error){toast(error.message);}
}

async function loadDieCompatibility(order){
 const section=modal.querySelector('#die-compatibility');
 if(!section)return;
 try{
  const result=await cloud.dieMaterial({operation:'get',id:order.id});
  if(!section.isConnected)return;
  if(result.status==='compatible'){
   section.innerHTML='<p class="notice">Compatibilidad registrada para este material.</p>';
  }else if(result.status==='incompatible'){
   section.innerHTML=`<div class="notice"><strong>ADVERTENCIA: SUAJE NO COMPATIBLE CON EL MATERIAL</strong>
    <p>El suaje seleccionado no está registrado como compatible con el material solicitado en esta orden de producción.</p>
    <p>Utilizar calzas para compensar una diferencia de altura puede incrementar excesivamente la presión de corte, provocando deformación o achatamiento del filo, desgaste prematuro del suaje, daños en el liner y problemas de calidad.</p>
    <p>Antes de continuar, se recomienda verificar las especificaciones del suaje, consultar al responsable técnico y evaluar si es necesario utilizar otro suaje, realizar un ajuste autorizado o enviarlo a evaluación para reafile.</p></div>`;
  }else section.innerHTML='<p class="notice">Compatibilidad no verificada</p>';
  if(!result.applicable)return;
  const names={warning:'Incompatibilidad',unverified:'Compatibilidad sin verificar',review:'Revisión técnica solicitada',resharpen:'Evaluación para reafile solicitada',authorized:'Autorización',rule:'Dictamen técnico'};
  if(result.events.length) section.insertAdjacentHTML('beforeend',`<details><summary>Historial de compatibilidad</summary>${table(['FECHA','ACCIÓN','MOTIVO'],result.events.map(event=>`<tr><td>${esc(formatTimestamp(event.recorded_at,settings))}</td><td>${esc(names[event.decision])}</td><td>${esc(event.reason||'—')}</td></tr>`).join(''))}</details>`);
  if(order.status==='draft'&&!order.ended_at&&can('preparation_edit')){
   const change=document.createElement('button');
   change.type='button';
   change.className='btn';
   change.textContent='Cambiar suaje';
   change.onclick=()=>editPreparationOrder(order);
   section.append(change);
  }
  if(result.alternatives.length) section.insertAdjacentHTML('beforeend',`<details><summary>Ver suajes compatibles</summary><ul>${result.alternatives.map(tool=>`<li>${esc(tool.code)} · ${esc(tool.name)}</li>`).join('')}</ul></details>`);
  if(order.ended_at||order.status==='cancelled')return;
  const actions=[['review','Solicitar revisión técnica'],['resharpen','Solicitar evaluación para reafile']];
  if(accountAccess.is_admin){
   actions.push(['rule','Registrar dictamen técnico']);
  }
  if(result.status==='incompatible'&&can('die_authorize'))actions.push(['authorized','Continuar bajo autorización']);
  const controls=document.createElement('div');
  controls.className='actions';
  for(const [operation,label] of actions){
   const control=document.createElement('button');
   control.type='button';
   control.className='btn';
   control.textContent=label;
   control.onclick=()=>show(label,esc(order.folio),`${operation==='rule'?selectField('Resultado','assessment','<option value="yes">Compatible</option><option value="no">Incompatible</option>'):''}${field(operation==='rule'?'Fundamento técnico':'Motivo','reason','text','','required maxlength="1000"')}`,'Guardar',async form=>{
    await cloud.dieMaterial({operation,id:order.id,reason:form.get('reason'),compatible:form.get('assessment')==='yes'});
    toast('Decisión registrada.');
   });
   controls.append(control);
  }
  section.append(controls);
 }catch(error){
  if(section.isConnected&&error.code!=='DIE_COMPATIBILITY_REQUIRED')section.textContent=error.message;
 }
}

async function editPreparationOrder(order){
 try{
  const [{fields,revision},{history}]=await Promise.all([
   cloud.preparationWorkflow({operation:'edit_fields',id:order.id}),
   cloud.preparationWorkflow({operation:'history',id:order.id})
  ]);
  let inkEditor;
  const cut=order.specifications?.production_plan?.production_type!=='print';
  const bare=['cut','material'].includes(order.specifications?.production_plan?.white_process||order.specifications?.production_plan?.production_type);
  const tools=(prefix,selected)=>'<option value="">Sin selección</option>'+data.products.filter(product=>product.category==='herramental'&&product.code.startsWith(prefix)).map(product=>`<option value="${product.id}" ${String(product.id)===selected?'selected':''}>${esc(product.code)} · ${esc(product.name)}</option>`).join('');
  const headers=['FECHA','USUARIO','MOTIVO','ANTES','DESPUÉS'];
  const describe=value=>[value.machine,value.required_date,value.priority,value.estimated_minutes&&value.estimated_minutes+' min',value.die_id,value.crease_id,value.material_code,value.plates,value.requested_thousands,value.notes].filter(Boolean).join(' · ');
  const rows=history.filter(event=>event.operation==='edit_order').map(event=>'<tr>'+[
   formatTimestamp(event.recorded_at,settings),event.actor,event.reason,describe(event.before_value),describe(event.after_value)
  ].map(value=>`<td>${esc(value)}</td>`).join('')+'</tr>').join('');
  show('Editar planeación de preparación',esc(order.folio),`<div class="form-grid">
   ${selectField('Máquina','machine',options(incidentMachines,fields.machine,'Selecciona máquina'))}
   ${field('Fecha de entrega','required_date','date',fields.required_date||'','required')}
   ${selectField('Prioridad','priority',options(priorities,fields.priority||'Normal','Selecciona prioridad'))}
   ${field('Preparación estimada (min)','estimated_minutes','number',fields.estimated_minutes||'','min="1" max="1440" step="1"')}
   ${cut?selectField('Suaje','die_id',tools('SJ',fields.die_id))+selectField('Pleca','crease_id',tools('PD',fields.crease_id)):''}
   ${field('Código de material','material_code','text',fields.material_code||'','maxlength="200"')}
   ${bare?'':field('Placas o clichés','plates','text',fields.plates||'','maxlength="200"')}
   ${field('Millares solicitados','requested_thousands','number',fields.requested_thousands??'','min="0.001" max="1000000000" step="any"')}
   ${field('Observaciones','notes','text',fields.notes||'','maxlength="1000"')}
   ${field('Motivo de la modificación','reason','text','','required maxlength="1000"')}
   </div>${bare||order.lines.length?'':`<label><input type="checkbox" id="replace-preparation-inks"> Editar tintas y Pantones</label><fieldset id="preparation-ink-fields" hidden disabled><input type="hidden" name="colors"><div id="preparation-ink-picker"></div></fieldset>`}
   ${rows?table(headers,rows):''}`,'Guardar cambios',async form=>{
    const {reason,colors,...fields}=Object.fromEntries(form);
    if(modal.querySelector('#replace-preparation-inks')?.checked)fields.ink_selections=inkEditor.value();
    await cloud.preparationWorkflow({operation:'edit_order',id:order.id,revision,fields,reason});
    await load();
    toast('Planeación actualizada.');
   });
  const toggle=modal.querySelector('#replace-preparation-inks');
  if(toggle)toggle.onchange=()=>{
   const group=modal.querySelector('#preparation-ink-fields');
   group.hidden=!toggle.checked;
   group.disabled=!toggle.checked;
   if(!toggle.checked||inkEditor)return;
   const products=data.products.filter(product=>product.category==='tinta').map(product=>({
    ...product,available:data.lots.some(lot=>lot.product_id===product.id&&lot.grams>0)
   }));
   inkEditor=mountInkPicker(group.querySelector('#preparation-ink-picker'),modal.querySelector('[name=machine]'),products);
   inkEditor.restore(fields.ink_selections);
  };
 }catch(error){toast(error.message);}
}

async function preparationCorrection(order){
 const clock=preparationClocks.find(item=>item.order_id===order.id);
 const timing=preparationTiming(order,clock);
 const current=clock?.correction||order;
 const zone=effectiveTimeZone(settings);
 const minutes=value=>Number((value/60).toFixed(2));
 const reasons=['Olvido de finalizar el cronómetro','Interrupción de la preparación','Cambio de prioridad','Falta de materiales','Falla del sistema','Error de captura','Apoyo a otra área','Otros motivos'];
 try{
  const {history}=await cloud.preparationWorkflow({operation:'history',id:order.id});
  const corrections=history.filter(event=>event.operation==='correct');
  const columns=['FECHA','USUARIO','MOTIVO','ANTES','DESPUÉS'];
  const describe=value=>`${formatTimestamp(value.started_at,settings)} → ${formatTimestamp(value.ended_at,settings)} · ${num(value.effective_seconds/60)} min efectivos · ${num(value.paused_seconds/60)} min de pausa · ${num(value.idle_seconds/60)} min improductivos`;
  show('Corregir tiempos',esc(order.folio),`<p class="form-hint">Indica la duración en minutos o elige la hora de fin. Horario del perfil: ${esc(zone)}.</p>
   ${selectField('Cómo quieres corregir','mode','<option value="duration">Cambiar minutos efectivos</option><option value="end">Cambiar fecha y hora de fin</option>')}
   <div class="form-grid">
   ${field('Fecha y hora de inicio','started_at','datetime-local',preparationWallTime(current.started_at,zone),'required')}
   ${field('Fecha y hora de fin','ended_at','datetime-local',preparationWallTime(current.ended_at,zone),'required disabled')}
   ${field('Minutos efectivos','effective_minutes','number',minutes(timing.effective),'required min="0" step="any" inputmode="decimal"')}
   ${field('Minutos de pausa','paused_minutes','number',minutes(timing.paused),'required min="0" step="any" inputmode="decimal"')}
   ${field('Minutos improductivos','idle_minutes','number',minutes(timing.idle),'required min="0" step="any" inputmode="decimal"')}
   ${selectField('Motivo','category','<option value="">Selecciona un motivo</option>'+reasons.map(reason=>`<option>${esc(reason)}</option>`).join(''),'required')}
   ${field('Detalle opcional','description','text','','maxlength="900"')}</div>
   <p class="notice" id="correction-preview" aria-live="polite"></p>
   ${corrections.length?`<details><summary>Historial de correcciones</summary>${table(columns,corrections.map(event=>'<tr>'+[formatTimestamp(event.recorded_at,settings),event.actor,event.reason,describe(event.before_value),describe(event.after_value)].map(value=>`<td>${esc(value)}</td>`).join('')+'</tr>').join(''))}</details>`:''}`,
   'Guardar corrección',async form=>{
    const values=Object.fromEntries(form);
    await cloud.preparationWorkflow({operation:'correct',id:order.id,version:clock?.version??0,
     ...preparationCorrectionValues(values,current,zone),reason:[values.category,values.description.trim()].filter(Boolean).join(' · ')});
    await load();
    toast('Corrección guardada con su historial.');
   });
  const form=modal.querySelector('form');
  const update=()=>{
   const byEnd=form.elements.mode.value==='end';
   form.elements.ended_at.disabled=!byEnd;
   form.elements.ended_at.closest('label').hidden=!byEnd;
   form.elements.effective_minutes.disabled=byEnd;
   form.elements.effective_minutes.closest('label').hidden=byEnd;
   const preview=form.querySelector('#correction-preview');
   try{
    const result=preparationCorrectionValues(Object.fromEntries(new FormData(form)),current,zone);
    const total=result.effective_seconds+result.paused_seconds+result.idle_seconds;
    preview.textContent=`${preparationMinutesLabel(total)} totales · ${preparationMinutesLabel(result.effective_seconds)} efectivos · Fin: ${formatTimestamp(result.ended_at,settings,{dateStyle:'short',timeStyle:'short'})}`;
   }catch(error){preview.textContent=error.message;}
  };
  form.addEventListener('input',update);
  form.addEventListener('change',update);
  update();
 }catch(error){toast(error.message);}
}

function closeForm(){const closed=data.cuts.some(c=>c.month===month);if(closed)return;if(month>=data.today.slice(0,7)){toast('Puedes cerrar este mes cuando haya terminado. El resumen ya está disponible.');return}show('Confirmar corte mensual',reportLabel(),'<div class="notice">El reporte mensual mostrará las existencias iniciales, ingresos, egresos y saldos finales de los lotes de tinta.</div><p class="form-hint">Este cierre bloquea nuevos movimientos y cancelaciones en este mes y los anteriores. Los ajustes posteriores se registran en un período abierto.</p>','Cerrar mes',async()=>{await post('cuts',{month});toast('Corte mensual guardado. Período cerrado.')})}
async function exportPDF(format='pdf'){
 try {
  const excel=format==='excel',exportView=view;
  const numberCell=excel?value=>value==null||value===''?'':Number(value):num;
  const moneyCell=excel?value=>Number(value):money;
  const dateCell=excel?value=>/^\d{4}-\d{2}-\d{2}$/.test(value)?new Date(value+'T00:00:00Z'):value:displayDate;
  const notes=[readOnly?'Vista previa · datos del PDF original. No representa movimientos guardados en línea.':'Datos del inventario registrado.'];
  if(query&&view!=='cortes')notes.push('Búsqueda: '+query);
  const priceBooks=new Map(data.products.filter(p=>p.price_usd_kg!=null).map(p=>[p.code,p.price_usd_kg]));
  let exchange=null;
  if(['inventario','catalogo','cortes'].includes(view)&&priceBooks.size&&(view==='cortes'||(view==='catalogo'?catalogTab:tab)==='tinta')){
   const exportDate=todayInZone(settings);
   const since=new Date(Date.parse(exportDate)-8*86400000).toISOString().slice(0,10);
   const requestUrl='https://api.frankfurter.dev/v2/rates?'+new URLSearchParams({base:'USD',quotes:'MXN',from:since,to:exportDate});
   const result=await fetch(requestUrl,{signal:AbortSignal.timeout(6000)});
   if(!result.ok)throw Error('No se pudo consultar el tipo de cambio USD/MXN.');
   const rates=await result.json();
   if(view!==exportView)return;
   exchange=rates.filter(rate=>rate.base==='USD'&&rate.quote==='MXN'&&rate.date<=exportDate).sort((a,b)=>b.date.localeCompare(a.date))[0];
   if(!exchange||!Number.isFinite(exchange.rate)||exchange.rate<=0)throw Error('La cotización USD/MXN no está disponible.');
   notes.push('USD/MXN '+exchange.rate+' del '+exchange.date+' · Exportado el '+exportDate+' · Frankfurter, última cotización disponible a esa fecha. Las compras y salidas registradas conservan su costo histórico.');
  }
  const exportPrice=item=>exchange&&priceBooks.has(item.code)?Number(priceBooks.get(item.code))*exchange.rate:item.cost_kg;
  const currencyNote=item=>exchange&&priceBooks.has(item.code)?'USD '+priceBooks.get(item.code):'MXN';
  let title,columns,rows,summary='',sections=[];
  const col=(label,width)=>({label,width});
  if(view==='inventario'){
   const lots=visibleInventoryLots().sort((a,b)=>a.provider.localeCompare(b.provider,'es-MX')||a.code.localeCompare(b.code)||a.lot.localeCompare(b.lot));
   title=tab==='tinta'?'Inventario de tintas por proveedor':'Inventario de herramentales por proveedor';
   if(typeFilter)notes.push('Tipo: '+typeFilter);if(providerFilter)notes.push('Proveedor: '+providerFilter);if(statusFilter)notes.push('Estado: '+(statusFilter==='negative'?'Saldo negativo':statusFilter));
   notes.push('Garrafones: reparto estimado de 4,000 g más sobrante; pendiente de verificar físicamente. Los negativos se conservan para revisión.');
   columns=[col('Proveedor',78),col('Tinta / material',105),col('Código',75),...(tab==='tinta'?[col('Código interno',95)]:[]),col('Lote',60),col('Tipo',54),col('Existencia',56),col('Unidad',28),col('Garrafones estimados (g)',108),col('Estado / vence',77),col('Costo kg / pza MXN',65),...(exchange?[col('Precio original',80)]:[]),col('Valor MXN',72)];
   rows=lots.map(l=>[l.provider,l.name,l.code,...(tab==='tinta'?[internalInkCode(l)]:[]),l.lot,l.kind,numberCell(l.grams),l.category==='tinta'?'g':'pzas',l.category!=='tinta'?'-':l.grams<0?'Saldo negativo':splitContainers(l.grams).map(c=>numberCell(c.grams)).join(' + ')||'Sin existencia',t(status(l)[1])+(l.category==='tinta'?' / '+dateCell(new Date(Date.parse(l.entry_date)+l.shelf_days*86400000).toISOString().slice(0,10)):''),toolingCostMissing(l)?'No registrado':moneyCell(exportPrice(l)),...(exchange?[currencyNote(l)]:[]),toolingCostMissing(l)?'No registrado':moneyCell(l.grams*exportPrice(l)/(l.category==='tinta'?1000:1))]);
   summary=`${lots.length} lotes · ${groupLots(lots).length} códigos · Total: ${numberCell(decimalSum(lots.map(l=>l.grams)))} ${tab==='tinta'?'g':'pzas'} · Valor: ${moneyCell(lots.reduce((s,l)=>s+l.grams*l.cost_kg/(l.category==='tinta'?1000:1),0))} MXN`;
  }else if(view==='movimientos'){
   title='Ingresos y egresos · '+reportLabel();
   notes.push('Movimientos: '+({all:'Todos',in:'Ingresos',out:'Egresos',initial:'Carga inicial'}[movementTab]));
   const movements=data.movements.filter(m=>inReport(m.date)&&(movementTab==='all'||m.type===movementTab)&&`${m.name} ${m.lot} ${m.reason}`.toLowerCase().includes(query.toLowerCase()));
   columns=[col('Fecha',65),col('Tinta / material',130),col('Código',85),col('Lote',75),col('Movimiento',70),col('Cantidad',70),col('Unidad',40),col('Presentación',85),col('Precio / kg MXN',70),col('Costo / garrafón MXN',75),col('Importe compra MXN',75),col('Motivo / referencia',110)];
   rows=movements.map(m=>{
    const lot=data.lots.find(l=>l.id===m.lot_id),purchase=movementPurchase(m,lot);
    return [dateCell(m.date),m.name,m.code,m.lot,{in:'Ingreso',out:'Egreso',initial:'Carga inicial'}[m.type],excel?Number(m.grams)*(m.type==='out'?-1:1):(m.type==='out'?'-':m.type==='in'?'+':'')+numberCell(m.grams),lot?.category==='herramental'?'pzas':'g',...(purchase?[jarPresentation(purchase),moneyCell(purchase.price),moneyCell(purchase.unitCost),moneyCell(purchase.total)]:['—','—','—','—']),m.reason];
   });
   summary=movements.length+' movimientos. Incluye todos los resultados, sin límite por página.';
  }else if(view==='suajes'||view==='plecas'){
   const label=view==='plecas'?'Pleca':'Suaje',report=dieUsageRows();title='Metros corridos por '+label.toLowerCase()+' · '+reportLabel();columns=[col(label,180),col('Metros del mes',200),col('Metros históricos',200),col('Órdenes del mes',198)];rows=report.groups.map(g=>[g.code,numberCell(g.monthMeters),numberCell(g.meters),g.runs.length]);summary='Total del mes: '+numberCell(decimalSum(report.groups.map(g=>g.monthMeters)))+' m';sections=[{title:'Órdenes cerradas · '+reportLabel(),columns:[col(label,100),col('Orden / NP',180),col('Fecha',100),col('Máquina',110),col('Producto',170),col('Metros reales',118)],rows:report.groups.flatMap(g=>g.runs.map(r=>[g.code,r.order.folio+' / '+(r.order.np||'—'),dateCell(r.order.date),r.order.machine||'—',r.order.product||'—',numberCell(r.meters)]))}];if(report.pending.length)sections.push({title:'Órdenes sin acumulación de metros',columns:[col('Orden',250),col('Motivo',528)],rows:report.pending.map(r=>[r.order.folio,r.reason])});
  }else if(view==='catalogo'){
   title='Catálogo de '+(catalogTab==='tinta'?'tintas':'herramentales');
   const products=data.products.filter(p=>p.category===catalogTab&&`${p.name} ${p.code} ${internalInkCode(p)} ${p.provider}`.toLowerCase().includes(query.toLowerCase()));
   columns=[col('Proveedor',105),col('Producto',165),col('Código',95),...(catalogTab==='tinta'?[col('Código interno',95)]:[]),col('Tipo',65),col('Vida útil (días)',65),col('Recompra (g / pzas)',90),col('Máximo (g / pzas)',90),col('Costo kg / pza MXN',103),...(exchange?[col('Precio original',80)]:[])];
   rows=products.map(p=>[p.provider,p.name,p.code,...(catalogTab==='tinta'?[internalInkCode(p)]:[]),p.kind,p.shelf_days??365,numberCell(p.minimum),numberCell(p.maximum||0),toolingCostMissing(p)?'No registrado':moneyCell(exportPrice(p)||0),...(exchange?[currencyNote(p)]:[])]);summary=products.length+' productos. Las cantidades de catálogo no representan existencias.';
  }else if(view==='incidencias'){
   title='Registro de incidencias · '+reportLabel();const incidents=incidentRows();
   columns=[col('Folio',62),col('Fecha',62),col('ODP / NP',100),col('Máquina',70),col('Incidencia',170),col('Responsable',72),col('Acción realizada',126),col('Impacto',60),col('Estatus',56)];
   rows=incidents.map(i=>[i.folio,dateCell(i.date),i.order_ref+(i.np?' / '+i.np:''),i.machine,i.description,i.responsible,i.action||'-',i.impact,i.status]);
   summary=incidents.length+' incidencias · Los reportes individuales incluyen la evidencia y la validación.';
  }else if(view==='preparacion'){
   title='Tiempos de preparación · '+reportLabel();
   const preparations=preparationRows();
   columns=[col('Fecha',60),col('Orden',85),col('NP',48),col('Inicio',45),col('Fin',53),col('Tiempo (min)',55),col('Fecha solicitada',65),col('Hora solicitada',55),col('Insumos / herramental preparado',125),col('Producto',85),col('Observaciones',102)];
   rows=preparations.map(p=>[dateCell(p.date),p.folio,p.np,formatWallTime(p.start_time,settings),formatWallTime(p.end_time,settings)+(p.end_next_day?' (+1 día)':''),numberCell(p.minutes),p.requested_date?dateCell(p.requested_date):'-',formatWallTime(p.requested_time,settings),p.supplies,p.product,p.notes||'-']);
   summary=preparations.length+' preparaciones · Tiempo total: '+numberCell(preparations.reduce((s,p)=>s+Number(p.minutes),0))+' min';
   notes.push('Tiempo de preparación = fin - inicio; se indica si terminó al día siguiente. No modifica las existencias.');
   sections.push({title:(preparationTab==='prepared'?'Órdenes preparadas · horarios reales':'Seguimiento de preparación · horarios reales')+' ('+effectiveTimeZone(settings)+')',columns:[col('Orden / NP',130),col('Producto / máquina',160),col('Inicio real',140),col('Fin real',140),col('Tiempo (min)',88),col('Estado',120)],rows:trackedOrders().filter(o=>o.status!=='cancelled'&&(preparationTab==='prepared'?!!o.ended_at:preparationTab==='queue'?!o.ended_at:true)).map(o=>[o.folio+' / '+(o.np||'—'),(o.product||o.client)+' / '+(o.machine||'—'),productionTime(o.started_at),productionTime(o.ended_at),numberCell(preparationTiming(o,preparationClocks.find(clock=>clock.order_id===o.id)).effective/60),preparationState(o,preparationClocks.find(clock=>clock.order_id===o.id))])});
  }else if(view==='ordenes'){
   title='Órdenes de producción · '+reportLabel();const groups=closedProductionGroups();
   columns=[col('Orden',110),col('NP / producto',245),col('Tintas',50),col('Consumo confirmado (g)',115),col('Metros reales',100),col('Estado',158)];
   rows=groups.map(g=>[g.folio,[g.nps.join(', '),g.products.join(' · ')].filter(Boolean).join(' / '),g.inkCount,numberCell(g.grams),g.meters===null?'Revisar metraje':numberCell(g.meters),productionGroupStatus(g)]);
   summary=groups.length+' órdenes · Consumo confirmado: '+numberCell(decimalSum(groups.map(g=>g.grams)))+' g';
   sections=groups.map(g=>({title:'Orden '+g.folio+' · '+g.products.join(' · '),continuePage:true,forceTitle:true,columns:[col('NP / fecha',85),col('Prensista',75),col('Tinta / código',155),col('Lote',72),col('Inicial (g)',68),col('Final (g)',68),col('Consumo (g)',75),col('Metros',64),col('Notas / estado',180)],rows:g.lines.map(({order:o,line:l})=>[[l.np||o.np||'—',dateCell(o.date)].join(' / '),o.pressman||'—',l.name+' / '+l.code,l.lot,excel?numberCell(l.initial_grams):weight(l.initial_grams),excel?numberCell(l.final_grams):weight(l.final_grams),l.initial_grams!=null&&l.final_grams==null?'Pendiente':numberCell(l.grams),weight(l.meters),[l.notes||o.notes||'',o.status==='cancelled'?'Cancelado · consumo devuelto':'Confirmado'].filter(Boolean).join(' · ')]),emptyMessage:'Esta orden no tiene renglones de consumo registrados.',summary:'Consumo confirmado: '+numberCell(g.grams)+' g · Metros reales: '+(g.meters===null?'Revisar metraje':numberCell(g.meters))+' · '+productionGroupStatus(g)}));

  }else{
   title='Inventario de tintas · '+reportLabel();
   const saved=reportPeriod==='1'?data.cuts.find(c=>c.month===month):null,noHistory=reportRange().end<=data.baseline.slice(0,7)+'-01';
   notes.push(saved?'Corte definitivo guardado.':'Resumen sin cierre definitivo.');
   if(noHistory)notes.push('No hay historia registrada antes de '+data.baseline+'.');
   const lots=noHistory?[]:monthlyInkLots(saved?.snapshot||monthlyRows());
   const purchases=monthlyJarPurchases(data.movements,lots,reportRange());
   columns=[col('Tinta',125),col('Código',75),col('Lote',64),col('Inicial (g)',60),col('Ingresos (g)',62),col('Egresos (g)',60),col('Final (g)',60),col('Precio / kg MXN',80),...(exchange?[col('Precio original',80)]:[]),col('Valor final MXN',90),col('Compras del mes MXN',94)];
   rows=lots.map(l=>[l.name,l.code,l.lot,numberCell(l.opening),numberCell(l.incoming),numberCell(l.outgoing),numberCell(l.closing),exportPrice(l)==null?'—':moneyCell(exportPrice(l)),...(exchange?[currencyNote(l)]:[]),exportPrice(l)==null?'—':moneyCell(inkStockValue(l.closing,exportPrice(l))),
    purchases.byLot.has(l.lot_id??l.id)?moneyCell(purchases.byLot.get(l.lot_id??l.id)):'—']);
   summary=lots.length+' lotes de tintas · Valor de existencia: '+money(decimalSum(lots.map(l=>inkStockValue(l.closing,exportPrice(l))??0)))+' · Compras (incluye estimaciones): '+moneyCell(purchases.total)+' MXN';
   notes.push('El valor de existencia se calcula con el saldo final y el precio por kilo del lote. El costo de compra se calcula con los kg nominales del garrafón. Las compras estimadas usan garrafones de 4 kg. Los gramos entregados y consumidos se reportan por separado.');
   sections=['in','out'].map(type=>{
    const movements=purchases.details[type];
    const buying=type==='in';
    const baseColumns=[col('Fecha',65),col('Tinta',115),col('Código',80),col('Lote',69),col('Cantidad (g)',70),col('Motivo / referencia',120)];
    return {title:(buying?'Ingresos y compras':'Egresos')+' del mes · '+reportLabel(),
      columns:buying?[...baseColumns,col('Presentación',78),col('Precio / kg MXN',75),col('Costo / garrafón MXN',83),col('Total compra MXN',82)]:[...baseColumns,col('Precio / kg MXN',80),col('Valor de salida MXN',90)],
      rows:movements.map(m=>{
       const row=[dateCell(m.date),m.name,m.code,m.lot,numberCell(m.grams),m.reason];
       if(!buying)return [...row,m.cost_kg==null?'—':moneyCell(m.cost_kg),m.cost_kg==null?'—':moneyCell(inkStockValue(m.grams,m.cost_kg))];
       const purchase=receiptJarPurchase(m);
       return [...row,...(purchase?[jarPresentation(purchase),moneyCell(purchase.price),moneyCell(purchase.unitCost),moneyCell(purchase.total)]:['Sin compra registrada',m.cost_kg==null?'—':moneyCell(m.cost_kg),'—','—'])];
      }),
      summary:`${movements.length} movimientos`};
   });
   const cancelledOrders=new Set(data.orders.filter(o=>o.status==='cancelled').map(o=>o.id));
   for(const movement of data.movements)if(movement.type==='in'&&movement.order_id&&/^Cancelaci[oó]n /i.test(movement.reason||''))cancelledOrders.add(movement.order_id);
   const bookValue=(items,quantity,price)=>decimalSum(items.map(item=>inkStockValue(quantity(item),price(item))??0));
   const openingValue=bookValue(lots,l=>l.opening,l=>l.cost_kg),closingValue=bookValue(lots,l=>l.closing,l=>l.cost_kg);
   const incomingValue=bookValue(purchases.details.in,m=>m.grams,m=>m.cost_kg),outgoingValue=bookValue(purchases.details.out,m=>m.grams,m=>m.cost_kg);
   sections.push({title:'Conciliación contable MXN',columns:[col('Concepto',380),col('Importe MXN',190)],
    rows:[['Inventario inicial a costo de lote',openingValue],['Ingresos a costo registrado',incomingValue],['Egresos a costo registrado',outgoingValue],
     ['Inventario final a costo de lote',closingValue],['Diferencia de conciliación',decimalSum([closingValue,-openingValue,-incomingValue,outgoingValue])],
     ['Compras por garrafón (incluye estimaciones)',purchases.total]].map(([label,value])=>[label,moneyCell(value)]),
    notes:['La diferencia puede reflejar cambios de costo o movimientos a precios distintos al costo de lote. Los importes estimados deben cotejarse con factura.']});
   const consumption=purchases.details.out.filter(m=>m.order_id?!cancelledOrders.has(m.order_id):/^Preparación Pantone /i.test(m.reason||''));
   sections.push({title:'Consumo de tinta · '+reportLabel(),
    columns:[col('Fecha',90),col('Tinta',155),col('Lote',90),col('Consumo (g)',100),col('Orden / mezcla',200)],
    rows:consumption.map(m=>[dateCell(m.date),m.name,m.lot,numberCell(m.grams),m.reason]),
    summary:'Consumo registrado: '+num(decimalSum(consumption.map(m=>m.grams)))+' g'});

  }
  const bytes=(excel?createExcelReport:createTablePDF)({title:t(title),subtitle:t('Emitido el')+' '+formatTimestamp(new Date(),settings)+' · '+effectiveTimeZone(settings)+' · MXN',notes:notes.map(t),columns:columns.map(c=>({...c,label:t(c.label)})),rows,summary:t(summary),sections:sections.map(section=>({...section,title:t(section.title),columns:section.columns.map(c=>({...c,label:t(c.label)}))})),language:settings.language,logo:settings.reportLogo,pdfStyle:settings.pdfStyle});
  const blob=new Blob([bytes],{type:excel?'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'application/pdf'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=`reporte-${view}-${view==='inventario'||view==='catalogo'?data.today:reportPeriod==='1'?month:reportPeriod+'-'+reportRange().start}.${excel?'xlsx':'pdf'}`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);toast((excel?'Excel':'PDF')+(view==='cortes'?' del mes descargado.':' descargado con todos los resultados de los filtros.'));
 }catch(error){toast('No se pudo exportar: '+error.message)}
}
const languageObserver=new MutationObserver(()=>translateDOM(document.body,settings.language));languageObserver.observe(document.body,{childList:true,subtree:true});
applyPreferences();window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{if(settings.theme==='system')applyPreferences();});
load().then(()=>{if(location.hash)go(location.hash.slice(1))}).catch(e=>{main.innerHTML=empty('No pudimos conectar con el inventario',esc(e.message));});

document.addEventListener('visibilitychange',()=>{
 if(!document.hidden&&data&&cloud?.hasSession()&&accountAccess?.approved)loadPreparationClocks();
});
setInterval(()=>{
 if(!document.hidden&&data&&cloud?.hasSession()&&accountAccess?.approved&&hasPreparationWorkflow&&!modal.open)loadPreparationClocks();
},30000);

// Refresh Teams arrivals while viewing orders; preserve open forms and search input.
setInterval(()=>{if((['ordenes','preparacion','incidencias'].includes(view)||(data?.incidents||[]).some(i=>i.timer_mode&&!i.ended_at))&&data&&!readOnly&&!document.hidden&&!modal.open&&!['INPUT','SELECT','TEXTAREA'].includes(document.activeElement?.tagName))load().catch(()=>{});},30000);

setInterval(async()=>{if(!cloud?.hasSession()||!accountAccess||accountAccess.legacy||document.hidden)return;try{await cloud.heartbeat();const next=await cloud.accountAccess();if(next.approved!==accountAccess.approved||next.is_admin!==accountAccess.is_admin||next.session_closed||JSON.stringify(next.permissions)!==JSON.stringify(accountAccess.permissions))await load();}catch(error){if(!cloud.hasSession())renderLogin(error.message);}},60000);

let displayedDay=todayInZone(settings);setInterval(()=>{if(data){const label=document.querySelector('#today-label');if(label)label.textContent=formatTimestamp(new Date(),settings)+' · '+effectiveTimeZone(settings);const currentDay=todayInZone(settings);if(currentDay!==displayedDay&&!modal.open){displayedDay=currentDay;load().catch(()=>{});}}},1000);

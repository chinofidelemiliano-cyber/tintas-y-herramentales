import {jpegPhoto} from './incident-photos.js';
import {assemblePDF,pdfLiteral,wrapPDFText} from './pdf-report.js';

export const stationFields={family:'Tipo de tinta',color:'Color',anilox:'Anilox / LPI / BCM',plate:'Placa / manga',th:'Cilindro impresor (TH)',sticky:'Sticky Back',blade:'Rasqueta',dryer:'Nivel del secador',distance:'Distancia de placas',dr:'DR Roll',tray:'Charola',viscosity:'Viscosidad',ph:'pH',drying:'Secado'};
const subtle=value=>String(value??'').trim().toLowerCase();
export function mergeProductionRecipe({recipe,order,anilox}){
 const saved=recipe||{},source=order||{};
 const knownColors=Array.isArray(source.colors)?source.colors:[];
 const recorded=Array.isArray(saved.stations)?saved.stations:[];
 const stations=Array.from({length:Math.min(12,Math.max(6,...recorded.map(s=>Number(s.slot)||0),...knownColors.map(s=>Number(s.slot)||0)))},(_,index)=>{
  const slot=index+1,previous=recorded.find(s=>Number(s.slot)===slot)||{};
  const observed=knownColors.find(s=>Number(s.slot)===slot);
  if(source.without_ink)return {slot};
  if(!observed)return knownColors.length?{slot}:{...previous,slot};
  const sameColor=subtle(previous.color)===subtle(observed.color)&&(!previous.family||!observed.family||subtle(previous.family)===subtle(observed.family));
  return {...(sameColor?previous:{}),...observed,plate:(sameColor?previous.plate:null)||source.plates||'',slot};
 });
 const merged={...saved,...Object.fromEntries(Object.entries(source).filter(([,value])=>typeof value==='string'&&value.trim())),stations,anilox:anilox||{}};
 if(source.colors_text)merged.notes=[merged.notes,'Colores sin posición: '+source.colors_text].filter(Boolean).join('\n');
 return merged;
}
export function createProductionRecipePDF(recipe){
 const W=842,H=595,M=24,C=W-2*M;
 const columns=[['slot','Estación',43],...Object.entries(stationFields).filter(([key])=>!['viscosity','ph','drying'].includes(key)).map(([key,label],i)=>[key,label,[57,72,79,63,60,65,59,55,60,50,61][i]])];
 const ratio=C/columns.reduce((sum,col)=>sum+col[2],0);
 let stream='',y=M;
 const pages=[];
 function text(x,top,value,size=8,bold=false){
  stream+=`BT /${bold?'F2':'F1'} ${size} Tf 0.09 0.13 0.12 rg 1 0 0 1 ${x.toFixed(2)} ${(H-top).toFixed(2)} Tm (${pdfLiteral(value)}) Tj ET\n`;
 }
 function rect(x,top,width,height,shaded=false){
  const box=`${x} ${H-top-height} ${width} ${height} re`;
  if(shaded)stream+=`0.91 0.94 0.93 rg ${box} f\n`;
  stream+=`0.70 0.75 0.73 RG 0.5 w ${box} S\n`;
 }
 function boxes(fields,height=28){
  let x=M;
  for(const [label,value,width] of fields){
   rect(x,y,width,height);
   text(x+5,y+9,label,7,true);
   wrapPDFText(value||'',width-10,8).slice(0,Math.max(1,Math.floor((height-13)/9))).forEach((line,i)=>text(x+5,y+19+i*9,line));
   x+=width;
  }
  y+=height;
 }
 function firstBlock(){
  text(M,y+16,'Estándares de Producción',16,true);
  y+=23;
  boxes([['Producto',recipe.product,C*.5],['Prioridad',recipe.priority,C/6],['Versión',recipe.version,C/6],['Fecha',recipe.date,C/6]]);
  boxes([['NP',recipe.np,C*.22],['Orden',recipe.folio,C*.25],['Prensa',recipe.machine,C*.25],['Prensista',recipe.pressman,C*.28]]);
  boxes([['Suaje',recipe.die,C*.31],['Pleca',recipe.crease,C*.24],['Medida',recipe.measure,C*.19],['Material',recipe.material,C*.26]]);
  y+=8;
 }
 function stationRow(station,heading=false){
  const vals=columns.map(([key,label,width])=>{
   const ax=key==='anilox'&&recipe.anilox?.[station[key]];
   const selected=ax?[station[key],ax.lpi&&ax.lpi+' LPI',ax.bcm&&ax.bcm+' BCM'].filter(Boolean).join(' / '):station[key];
   return wrapPDFText(heading?label:selected??'',width*ratio-10,7);
  });
  const height=Math.max(18,Math.max(...vals.map(lines=>lines.length))*9+8);
  if(!heading&&y+height>H-M-18)nextPage();
  let x=M;
  for(const [index,col] of columns.entries()){
   const width=col[2]*ratio;
   rect(x,y,width,height,heading);
   vals[index].forEach((line,i)=>text(x+5,y+10+i*9,line,7,heading));
   x+=width;
  }
  y+=height;
 }
 function nextPage(){
  if(stream)pages.push(stream);
  stream='';y=M;firstBlock();stationRow({},true);
 }
 nextPage();
 for(const station of recipe.stations||[])stationRow(station);
 if(y+197>H-M-14)nextPage();
 y+=8;
 boxes([['Velocidad de ejecución',recipe.speed,C/3],['Volteador',recipe.turnbar,C/3],['Laminado (tipo)',recipe.laminate,C/3]]);
 boxes([['Tipo de rasqueta',recipe.blade,C/3],['Tensión del desbobinador',recipe.unwind,C/3],['Tensión del rebobinado',recipe.rewind,C/3]]);
 const measurements=(recipe.stations||[]).filter(s=>s.viscosity||s.ph||s.drying).map(s=>
  'Estación '+s.slot+' · '+[['Viscosidad',s.viscosity],['pH',s.ph],['Secado',s.drying]].filter(([,v])=>v).map(([label,value])=>label+' '+value).join(' · '));
 const instructions=wrapPDFText([recipe.notes,...measurements].filter(Boolean).join('\n'),C-10,8);
 boxes([['Instrucciones especiales',instructions.slice(0,5).join('\n'),C]],64);
 boxes([['Muestra física','',C]],32);
 boxes(['Encargado de producción','Preprensa','Prensista','Calidad'].map(label=>[label,'______________________',C/4]),29);
 for(let i=5;i<instructions.length;i++){
  if(i===5||y+12>H-M-14){pages.push(stream);stream='';y=M;text(M,y+12,'Instrucciones especiales · continuación',12,true);y+=22;}
  text(M,y+9,instructions[i]);y+=12;
 }
 pages.push(stream);
 return assemblePDF(pages,{width:W,height:H,footer:(page,total)=>[recipe.folio,`${page}/${total}`].filter(Boolean).join(' · ')});
}

export function createRecipeSourcePDF(photos,np){
 if(!photos.length)throw Error('No hay fotografías de origen para esta receta.');
 const width=595,height=842;
 const images=photos.map((photo,index)=>({...jpegPhoto(photo),name:'Source'+index}));
 const pages=images.map(image=>{
  const scale=Math.min((width-32)/image.width,(height-54)/image.height);
  const w=image.width*scale,h=image.height*scale;
  return 'q '+w+' 0 0 '+h+' '+((width-w)/2)+' '+((height-h)/2)+' cm /'+image.name+' Do Q\n';
 });
 return assemblePDF(pages,{width,height,images,footer:(page,total)=>np+' · Fuente de la receta · '+page+' / '+total});
}

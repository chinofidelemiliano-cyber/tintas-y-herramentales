const lines=text=>String(text).trim().split(/\r?\n/).map(line=>line.split(';').map(cell=>cell.trim()));
const number=value=>{const n=Number(String(value).replace(',','.'));if(!Number.isFinite(n)||!String(value).trim())throw Error('Revisa los valores numéricos.');return n;};
const sum=values=>values.reduce((a,b)=>a+b,0);
const mean=values=>sum(values)/values.length;

export function criticalPath(text){
 const tasks=new Map();
 for(const [name,minutes,previous=''] of lines(text)){
  const duration=number(minutes);
  if(!name||tasks.has(name)||duration<0)throw Error('Los identificadores deben ser únicos y la duración debe ser no negativa.');
  tasks.set(name,{name,duration,dependencies:previous?previous.split(',').map(x=>x.trim()):[],successors:[]});
 }
 if(tasks.size>200)throw Error('Captura hasta 200 tareas.');
 const visiting=new Set(),ordered=[];
 function forward(task){
  if(task.finish!=null)return;
  if(visiting.has(task.name))throw Error('La red tiene dependencias circulares.');
  visiting.add(task.name);task.start=0;
  for(const dep of task.dependencies){
   const previous=tasks.get(dep);
   if(!previous)throw Error('No existe la tarea '+dep+'.');
   forward(previous);task.start=Math.max(task.start,previous.finish);previous.successors.push(task);
  }
  task.finish=task.start+task.duration;
  visiting.delete(task.name);ordered.push(task);
 }
 for(const task of tasks.values())forward(task);
 const duration=Math.max(...ordered.map(task=>task.finish));
 for(const task of [...ordered].reverse()){
  task.latestFinish=task.successors.length?Math.min(...task.successors.map(next=>next.latestStart)):duration;
  task.latestStart=task.latestFinish-task.duration;
  task.slack=task.latestStart-task.start;
 }
 return {duration,tasks:ordered};
}
export function oneWayAnova(text){
 const groups=lines(text).map(([name,...values])=>({name,values:values.map(number)}));
 if(groups.length<2||groups.some(g=>g.values.length<2))throw Error('Captura al menos dos grupos con dos observaciones cada uno.');
 const flat=groups.flatMap(g=>g.values),average=mean(flat);
 const between=sum(groups.map(g=>g.values.length*(mean(g.values)-average)**2));
 const within=sum(groups.map(g=>sum(g.values.map(v=>(v-mean(g.values))**2))));
 const dfBetween=groups.length-1,dfWithin=flat.length-groups.length;
 if(within===0)throw Error('La variación dentro de los grupos es cero y F no es calculable.');
 return {between,within,dfBetween,dfWithin,f:(between/dfBetween)/(within/dfWithin)};
}
export function factorialDesign(text){
 const factors=lines(text);
 if(factors.length<2||factors.length>6||factors.some(row=>row.length!==3||row.some(x=>!x)||row[1]===row[2])||new Set(factors.map(x=>x[0])).size!==factors.length)throw Error('Captura de dos a seis factores únicos, cada uno con nivel bajo y alto distintos.');
 return {factors:factors.map(x=>x[0]),runs:Array.from({length:2**factors.length},(_,i)=>factors.map((x,j)=>x[1+((i>>j)&1)]))};
}
export function crossedGage(text){
 const entries=lines(text);
 const pieces=[...new Set(entries.map(row=>row[0]))],operators=[...new Set(entries.map(row=>row[1]))];
 if(pieces.length<2||operators.length<2||entries.length>1000||entries.some(row=>row.length!==3||!row[0]||!row[1]))throw Error('Captura pieza, operador y medida. Se necesitan al menos dos piezas y dos operadores.');
 const cells=pieces.map(piece=>operators.map(operator=>entries.filter(row=>row[0]===piece&&row[1]===operator).map(row=>number(row[2]))));
 const repeats=cells[0][0].length,p=pieces.length,o=operators.length;
 if(repeats<2||cells.some(row=>row.some(values=>values.length!==repeats)))throw Error('El estudio debe ser cruzado y balanceado, con al menos dos réplicas por combinación.');
 const grand=mean(cells.flat(2)),partMeans=cells.map(row=>mean(row.flat())),opMeans=operators.map((_,i)=>mean(cells.flatMap(row=>row[i])));
 const partMS=o*repeats*sum(partMeans.map(v=>(v-grand)**2))/(p-1);
 const opMS=p*repeats*sum(opMeans.map(v=>(v-grand)**2))/(o-1);
 const interactionMS=repeats*sum(cells.flatMap((row,i)=>row.map((values,j)=>(mean(values)-partMeans[i]-opMeans[j]+grand)**2)))/((p-1)*(o-1));
 const repeatMS=sum(cells.flatMap(row=>row.map(values=>sum(values.map(value=>(value-mean(values))**2)))))/(p*o*(repeats-1));
 const interaction=Math.max(0,(interactionMS-repeatMS)/repeats);
 const operator=Math.max(0,(opMS-interactionMS)/(p*repeats));
 const part=Math.max(0,(partMS-interactionMS)/(o*repeats));
 const reproducibility=interaction+operator,gage=repeatMS+reproducibility,total=gage+part;
 if(!total)throw Error('El estudio no contiene variación medible.');
 return {repeatability:Math.sqrt(repeatMS),reproducibility:Math.sqrt(reproducibility),gage:Math.sqrt(gage),percent:100*Math.sqrt(gage/total)};
}

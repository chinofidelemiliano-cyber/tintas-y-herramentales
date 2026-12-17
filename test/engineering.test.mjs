import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateEngineering,engineeringFormula,engineeringFormulas,engineeringUnits} from '../public/engineering-formulas.js';
import {parseEngineeringCsv} from '../public/engineering-import.js';
import {planProduction,unionDuration} from '../public/engineering-workspace.js';

const run=(id,values)=>calculateEngineering(id,engineeringFormula(id).fields.map((field,index)=>({
 value:String(values[index]),unit:field.mode==='%'?'%':field.unit
})));
const close=(actual,expected,tolerance=1e-9)=>assert.ok(Math.abs(actual-expected)<tolerance,actual+' != '+expected);

test('master numbering covers all 446 calculations and each entry runs through its declared input schema',()=>{
 assert.deepEqual(engineeringFormulas.map(formula=>formula.id),Array.from({length:446},(_,i)=>i+1));
 const fixtures={
  7:[20,2,1],9:[20,2,1,1],12:[2,18],13:[42,2],33:[20,10],36:[3,1,4],38:[2,1],39:[100,5],
  48:[2,1],50:[2,1],53:[100,50,.1],54:[100,50,100],63:[50,100],64:[100,50],
  65:[100,50,1],66:[100,50,50],73:[80,20,3],83:[20,40],84:[100,2,20],
  92:[5,3,6],113:[10,1,'10;20','1;2'],117:[100,40,20,80],134:[40],149:[60],
  150:[.5,1],151:[.5,1,2],164:['1;2;3','2;3;4','3;4;5'],165:['1;2;3'],178:[2,1],
  192:[10,2,3,10,15],193:[10,2,3,10,15],194:[2,3,10,15],195:[2,3,10,15],
  225:[30,10],251:['3;4;5'],268:[10,3,5],269:[3,5,10],304:['2;3;4'],
  325:[1,2,3],326:[3,1],327:[3,1],330:['1;2;3',2],
  336:['1;2;3','2;5;6',4],337:['1;2;3','2;5;6'],338:['1;2;3',2],
  344:[10,2,1],345:[10,2,5,1],346:[10,2,1],347:[10,2,5,1],
  355:[0,2,1],396:[10,6,2],415:[20,30,10],418:[50,50,50],421:['1;2','50;50'],
  422:[5,2],423:[5,2],427:[0,0,4,2],428:[0,0,4,8,2]
 };
 const failures=[];
 for(const formula of engineeringFormulas){
  const values=fixtures[formula.id]??formula.fields.map((field,index)=>field.unit==='fecha'?
   (index?'2026-12-04T08:00':'2026-12-04T09:00'):field.list?(field.mode==='%'?'20;30;50':'1;2;3'):field.mode==='%'?50:2);
  try{run(formula.id,values);}catch(error){failures.push(formula.id+' '+formula.title+' '+error.message);}
 }
 assert.deepEqual(failures,[]);
});

test('geometry, registration, roll length, ink transfer and production unit conversions',()=>{
 close(calculateEngineering(1,[{value:'1',unit:'in'}]),Math.PI*25.4);
 close(run(4,[60,3.175]),190.5);
 close(run(20,[60,5]),12);
 close(run(32,[660,300]),72);
 close(run(53,[100,50,.1]),run(54,[100,50,100]));
 close(run(76,[1000,200,4]),50);
 close(run(97,[100,50,4,50]),155);
 close(run(113,[10,1,'10;20','1;2']),20);
 close(run(286,[90,80,95]),68.4);
 close(run(435,[2]),120);
 assert.throws(()=>run(53,[50,100,.1]),/datos/);
 assert.throws(()=>run(224,[24,100]),/datos/);
 assert.throws(()=>run(427,[0,0,0,2]),/datos/);
});

test('CIEDE2000 matches the published Sharma reference pairs and is symmetric',()=>{
 const cases=[
 [[50,2.6772,-79.7751,50,0,-82.7485],2.0425],
 [[50,3.1571,-77.2803,50,0,-82.7485],2.8615],
 [[50,2.8361,-74.0200,50,0,-82.7485],3.4412],
 [[50,-1.3802,-84.2814,50,0,-82.7485],1],
 [[50,0,0,50,-1,2],2.3669]
 ];
 for(const [pair,expected] of cases){
  close(run(146,pair),expected,.0001);
  close(run(146,[...pair.slice(3),...pair.slice(0,3)]),expected,.0001);
 }
});

test('planning counts changes once and merges overlapping machine time',()=>{
 const plan=planProduction({start:'2026-12-04T08:00',due:'2026-12-04T11:00',meters:'1200',speed:'20',roll:'500',changeMinutes:'4',prep:'10',contingency:'10'});
 assert.equal(plan.changes,2);
 close(plan.minutes,85.8);
 assert.equal(unionDuration([[0,100],[25,150],[190,230]]),190);
});
test('round trips multiline CSV fields and escaped quotes',()=>{
 assert.deepEqual(parseEngineeringCsv('"A","B"\r\n"línea 1\nlínea 2","rojo ""P200"""\r\n'),[['A','B'],['línea 1\nlínea 2','rojo "P200"']]);
});

test('industrial methods calculate critical path, factorial runs and one-way F',async()=>{
 const {criticalPath,factorialDesign,oneWayAnova,crossedGage}=await import('../public/engineering-methods.js');
 const path=criticalPath('A;4;\nB;2;A\nC;6;A\nD;1;B,C');
 assert.equal(path.duration,11);
 assert.deepEqual(path.tasks.filter(row=>row.slack===0).map(row=>row.name),['A','C','D']);
 assert.throws(()=>criticalPath('A;1;B\nB;1;A'),/circulares/);
 assert.equal(factorialDesign('Anilox;1;2\nVelocidad;30;50').runs.length,4);
 close(oneWayAnova('A;1;2;3\nB;4;5;6').f,13.5);
 const gage=crossedGage('P1;A;10\nP1;A;11\nP1;B;10\nP1;B;11\nP2;A;20\nP2;A;21\nP2;B;20\nP2;B;21');
 close(gage.repeatability,Math.sqrt(.5));
 close(gage.reproducibility,0);
});

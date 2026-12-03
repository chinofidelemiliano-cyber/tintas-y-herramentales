import {reportBounds} from '../public/report-period.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {monthlyMovementDetails,monthlyJarPurchases,jarPurchase,receiptJarPurchase,monthlyInkLots,inkStockValue} from '../public/inventory-model.js';
import {createTablePDF} from '../public/pdf-report.js';
test('monthly detail includes income, production expenses and returns, excludes opening balances and other months',()=>{
 const lots=[{lot_id:1,name:'Amarillo',code:'A1',lot:'L1',category:'tinta'},{id:2,name:'Anilox',code:'H1',lot:'H2',category:'herramental'}];
 const movements=[
 {id:1,lot_id:1,type:'initial',date:'2026-11-01',grams:4000,cost_kg:100},
 {id:2,lot_id:1,type:'in',date:'2026-11-01',grams:4000,cost_kg:100,reason:'Compra'},
 {id:3,lot_id:1,type:'out',date:'2026-11-30',grams:250,cost_kg:100,reason:'Orden OP-001'},
 {id:4,lot_id:1,type:'in',date:'2026-11-30',grams:250,cost_kg:100,reason:'Cancelación OP-001'},
 {id:5,lot_id:1,type:'out',date:'2026-10-31',grams:50,cost_kg:100},
 {id:6,lot_id:1,type:'in',date:'2026-12-01',grams:4000,cost_kg:100},
 {id:7,lot_id:2,type:'out',date:'2026-11-15',grams:2,cost_kg:500,reason:'Uso'},
 ];
 const all=monthlyMovementDetails(movements,lots,'2026-11');
 assert.deepEqual(all.in.map(m=>m.id),[2,4]);assert.deepEqual(all.out.map(m=>m.id),[7,3]);
 assert.equal(all.in[0].value,400);assert.equal(all.out[0].value,1000);assert.equal(all.out[0].unit,'pzas');
 const filtered=monthlyMovementDetails(movements,lots,'2026-11',[1]);assert.deepEqual(filtered.out.map(m=>m.id),[3]);assert.equal(filtered.out[0].lot,'L1');assert.equal(filtered.out[0].value,25);
 assert.deepEqual(monthlyMovementDetails(movements,lots,'2026-11',[]),{in:[],out:[]});
});
test('monthly PDF keeps summary, income and expenses in one document with continuous page numbers',()=>{
 const columns=[{label:'Fecha',width:100},{label:'Motivo',width:678}];
 const bytes=createTablePDF({title:'Resumen mensual',columns,rows:[['2026-11-01','Existencia inicial']],sections:[
 {title:'Ingresos del mes',columns,rows:Array.from({length:50},(_,i)=>['2026-11-04','Compra '+i])},
 {title:'Egresos del mes',columns,rows:[],emptyMessage:'No se registraron egresos.'}
 ]});
 const pdf=Buffer.from(bytes).toString('latin1');
 for(const t of ['Resumen mensual','Ingresos del mes','Egresos del mes','Compra 49','No se registraron egresos.'])assert.ok(pdf.includes(t),t);
 const pages=Number(pdf.match(/\/Count (\d+)/)[1]);assert.ok(pages>=4);assert.ok(pdf.includes(`Página ${pages} de ${pages}`));assert.ok(pdf.includes('Existencia inicial'));assert.ok(pdf.includes('Compra 49'));
});

test('purchase cost uses nominal kilograms independently of grams received or consumed',()=>{
 const lots=[{id:1,category:'tinta'}], base={lot_id:1,date:'2026-11-25',type:'in',cost_kg:100};
 const movements=[
  {...base,id:1,grams:3850,purchase_kg:4,purchase_count:1,purchase_price_kg:100},
  {...base,id:2,grams:9760,purchase_kg:5,purchase_count:2,purchase_price_kg:111.25},
  {...base,id:3,grams:890},
  {...base,id:4,grams:500,type:'out'}
 ];
 assert.equal(jarPurchase(movements[0]).total,400);
 const result=monthlyJarPurchases(movements,lots,'2026-11');
 assert.equal(result.byLot.get(1),1512.5);
 assert.equal(result.total,1512.5);
 assert.equal(result.details.in[0].grams,3850);
 assert.equal(jarPurchase(movements[2]),null);
});

test('historical ink purchase rounds to nominal jars and honors captured counts and prices',()=>{
 const receipt={id:1,lot_id:1,type:'in',category:'tinta',code:'A1',date:'2026-11-04',reason:'Compra',grams:4136,cost_kg:205};
 assert.deepEqual(receiptJarPurchase(receipt),{capacity:4,count:1,price:205,unitCost:820,total:820,estimated:true});
 assert.equal(receiptJarPurchase({...receipt,grams:8136}).total,1640);
 assert.equal(receiptJarPurchase({...receipt,grams:10000,reason:'compra · Garrafones: 2 × 5000 g'}).count,2);
 assert.equal(receiptJarPurchase({...receipt,purchase_kg:5,purchase_count:1,purchase_price_kg:210}).total,1050);
 assert.equal(receiptJarPurchase({...receipt,cost_kg:null}),null);
 assert.equal(receiptJarPurchase({...receipt,reason:'Devolución de compra'}),null);
 assert.equal(receiptJarPurchase({...receipt,code:'MIX-PANTONE-10'}),null);
 assert.equal(receiptJarPurchase({...receipt,category:'herramental'}),null);
 const report=monthlyJarPurchases([receipt],[{id:1,category:'tinta'}],'2026-11');
 assert.equal(report.total,820);
 assert.equal(report.details.in[0].grams,4136);
});

test('monthly ink inventory excludes tooling and values the ending balance at the lot price',()=>{
 const lots=monthlyInkLots([
  {id:1,category:'tinta',closing:4136,cost_kg:205},
  {id:2,category:'herramental',closing:5,cost_kg:100},
  {id:3,category:'tinta',closing:0},
  {id:4,category:'tinta',closing:0,outgoing:300}
 ]);
 assert.deepEqual(lots.map(lot=>lot.id),[1,4]);
 assert.equal(inkStockValue(lots[0].closing,lots[0].cost_kg),847.88);
 assert.equal(inkStockValue(0,null),null);
 const movements=[{id:1,lot_id:2,type:'in',date:'2026-11-01',grams:2,cost_kg:100}];
 assert.deepEqual(monthlyJarPurchases(movements,lots,'2026-11').details.in,[]);
});

test('weekly and multi-month reports use calendar boundaries and exclude the following period',()=>{
 const week=reportBounds('2026-12-02','week');
 assert.deepEqual(week,{start:'2026-11-30',end:'2026-12-07'});
 assert.deepEqual(reportBounds('2026-12-02','2'),{start:'2026-11-01',end:'2027-01-01'});
 assert.deepEqual(reportBounds('2026-04-15','3'),{start:'2026-04-01',end:'2026-07-01'});
 const movements=['2026-11-29','2026-11-30','2026-12-06','2026-12-07'].map((date,id)=>({date,id,lot_id:1,type:'out',grams:5,cost_kg:100}));
 assert.deepEqual(monthlyMovementDetails(movements,[{id:1}],week).out.map(m=>m.id),[1,2]);
});

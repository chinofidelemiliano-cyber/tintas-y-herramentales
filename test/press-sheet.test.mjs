import {test} from 'node:test';import assert from 'node:assert/strict';import {normalizePressFields,pressSheetSnapshot,pressSheetLayout,pressSheetFields} from '../public/press-sheet-model.js';import {createPressSheetPDF} from '../public/press-sheet-pdf.js';
const order={id:1,folio:'OP-TEST-SHEET',np:'NP035-1',product:'WARNING BOPP REMOVIBLE',client:'Cliente',pressman:'Manuel',machine:'Comco 1',date:'2026-11-06',scheduled_date:'2026-11-07',planned_meters:11500.125,pieces:49994,started_at:'2026-11-06T14:00:00Z',ended_at:'2026-11-06T14:10:00Z',specifications:{suaje:'SJ009-1',pleca:'PD005-1'},ink_selections:[{slot:1,product_id:2,ink_family:'Film'}],cost_kg:1000,secret:'hidden'};
test('operator snapshot preloads order data and keeps empty operation fields without costs or secrets',()=>{const source=pressSheetSnapshot(order,[{id:2,name:'Negro',code:'BKF',cost_kg:999}],{reportName:'Emiliano',timeZone:'America/Mexico_City'});assert.equal(source.planned_meters,11500.125);assert.equal(source.suaje,'SJ009-1');assert.equal(source.colors[0].family,'Film');assert.ok(!('cost_kg' in source));assert.ok(!('secret' in source));const cells=pressSheetLayout({source,fields:{}}).flatMap(s=>s.rows.flat());assert.equal(cells.find(c=>c.key==='meters_actual').value,'');assert.equal(cells.find(c=>c.key==='die_identification').value,'SJ009-1');assert.equal(cells.filter(c=>c.key?.startsWith('bobina_')).length,25);assert.equal(new Set(pressSheetFields).size,pressSheetFields.length);});
test('operator form accepts only its own fields and preserves decimal grams/metres as typed',()=>{assert.deepEqual(normalizePressFields({meters_actual:'11500.123456',observations:'Ajuste\ncomprobado'}),{meters_actual:'11500.123456',observations:'Ajuste\ncomprobado'});for(const fields of [{order_id:'1'},{status:'confirmed'},{source:'replace'},{observations:'x'.repeat(2001)}])assert.throws(()=>normalizePressFields(fields));});
test('normal operator form fits one page and exports full long entries in an annex',()=>{const source=pressSheetSnapshot(order),pdf=Buffer.from(createPressSheetPDF({source,fields:{meters_actual:'11500.123456'}})).toString('latin1');assert.match(pdf,/\/Count 1\b/);for(const label of ['BOBINAS ASIGNADAS','HERRAMENTALES','EMPAQUE','RESULTADOS','11500.123456'])assert.ok(pdf.includes(label));const phrase='OBSERVACION COMPLETA '+Array.from({length:80},(_,i)=>'Dato'+i).join(' '),long=Buffer.from(createPressSheetPDF({source,fields:{observations:phrase}})).toString('latin1');assert.ok(long.includes('ANEXO'));assert.ok(long.includes('Dato79'));});

test('bobina planning preserves the exact remainder and enables independent stage layouts',async()=>{
 const {plannedBobinas,completeBobina,stageFields}=await import('../public/press-sheet-model.js');assert.deepEqual(plannedBobinas(3000).map(b=>b.planned_meters),[1500,1500]);assert.deepEqual(plannedBobinas(3000.123456).map(b=>b.planned_meters),[1500,1500,.123456]);assert.deepEqual(plannedBobinas(null),[]);let rows=plannedBobinas(3200);assert.throws(()=>completeBobina(rows,'rewind',1,'now'));assert.throws(()=>completeBobina(rows,'production',2,'now'));rows=completeBobina(rows,'production',1,'start');rows=completeBobina(rows,'rewind',1,'end');assert.equal(rows[0].rewound_at,'end');assert.equal(rows[1].produced_at,null);assert.deepEqual(completeBobina(rows,'production',1,'later'),rows);
 const source=pressSheetSnapshot(order),prod=pressSheetLayout({source,fields:{},stage:'production'}),rewind=pressSheetLayout({source,fields:{},stage:'rewind'});assert.ok(!prod.some(s=>s.heading.includes('REBOBINADO')));assert.ok(!rewind.some(s=>s.heading.includes('TIEMPOS DE PRENSA')));assert.ok(rewind.flatMap(s=>s.rows.flat()).filter(c=>c.key).every(c=>stageFields('rewind').includes(c.key)));
 const pdf=stage=>Buffer.from(createPressSheetPDF({source,stage,fields:{},bobinas:rows})).toString('latin1');assert.ok(!pdf('production').includes('Etiquetas por rollo'));assert.ok(pdf('rewind').includes('Etiquetas por rollo'));assert.ok(pdf('production').includes('200'));assert.equal(pressSheetLayout({source,stage:'production',fields:{},bobinas:rows})[1].rows.length,3);
});

test('complete production order prints three stages with the same folio and live bobina status', async () => {
 const {productionOrderLayout} = await import('../public/press-sheet-model.js');
 const {createProductionOrderPDF} = await import('../public/press-sheet-pdf.js');
 const sheet = {
  source: pressSheetSnapshot(order),
  fields: {labels_per_roll: '250'},
  bobinas: [
   {number: 1, planned_meters: 1500, actual_meters: 1495, produced_at: '2026-11-06T15:00:00Z'},
   {number: 2, planned_meters: 1500}
  ]
 };
 const stages = productionOrderLayout(sheet);
 assert.deepEqual(stages.map(stage => stage.name), ['Preprensa','Producción','Rebobinado']);
 const stageValues = index => stages[index].sections.flatMap(section => section.rows.flat().map(cell => cell.value));
 assert.ok(stageValues(0).includes('SJ009-1'));
 assert.ok(stageValues(1).includes('1495'));
 assert.ok(stageValues(2).includes('Lista para rebobinar'));
 assert.ok(stageValues(2).includes('Espera producción'));
 assert.ok(stageValues(2).includes('250'));
 const pdf = Buffer.from(createProductionOrderPDF(sheet)).toString('latin1');
 assert.match(pdf, /\/Count 3\b/);
 assert.ok(pdf.match(/OP-TEST-SHEET/g).length >= 3);
});

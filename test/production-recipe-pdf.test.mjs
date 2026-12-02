import test from 'node:test';
import assert from 'node:assert/strict';
import {createProductionRecipePDF,mergeProductionRecipe} from '../public/production-recipe-pdf.js';

test('press recipe keeps assigned supplies for matching colors and does not reuse them for a changed color',()=>{
 const result=mergeProductionRecipe({
  recipe:{product:'Plantilla',stations:[{slot:1,color:'P136',anilox:'AX1',tray:'CH1'},{slot:2,color:'P361',anilox:'AX2'}]},
  order:{product:'Etiqueta',folio:'ORD-01',np:'NP001-1',colors:[{slot:1,color:'P136'},{slot:2,color:'P005'}]},
  anilox:{AX1:{lpi:225,bcm:6.7}}
 });
 assert.equal(result.product,'Etiqueta');
 assert.equal(result.stations[0].tray,'CH1');
 assert.equal(result.stations[1].anilox,undefined);
 const pdf=Buffer.from(createProductionRecipePDF(result)).toString('latin1');
 assert.ok(pdf.startsWith('%PDF'));
 assert.match(pdf,/ORD-01/);
 assert.match(pdf,/225 LPI/);
 assert.match(pdf,/Sticky Back/);
 assert.match(pdf,/Muestra f/);
});

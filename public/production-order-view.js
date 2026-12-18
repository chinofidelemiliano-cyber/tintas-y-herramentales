import {pressSheetSnapshot, productionOrderLayout} from './press-sheet-model.js';
import {createProductionOrderPDF} from './press-sheet-pdf.js';

export function openProductionOrder(record, order, products, stageIndex = 0) {
 const snapshot = order ? pressSheetSnapshot(order, products) : {};
 const sheet = {...record, source: {...snapshot, ...record.source,
  colors: record.source.colors?.length ? record.source.colors : snapshot.colors,
  production_plan: {...snapshot.production_plan, ...record.source.production_plan}
 }};
 const dialog = document.createElement('dialog');
 dialog.className = 'production-order-dialog';
 dialog.setAttribute('aria-labelledby', 'production-order-title');
 dialog.innerHTML = `<div class="production-order-header">
  <h2 id="production-order-title"></h2><p data-order-product></p>
  <div class="actions"><button class="btn primary" data-order-pdf>Descargar PDF completo</button>
  <form method="dialog"><button class="btn">Cerrar</button></form></div>
  <p role="alert" data-order-error hidden></p>
 </div><div class="actions production-order-tabs" aria-label="Etapas de la orden"></div>
 <div class="production-order-details"></div>`;
 dialog.querySelector('h2').textContent = 'Orden ' + sheet.source.folio;
 dialog.querySelector('[data-order-product]').textContent = [sheet.source.np, sheet.source.product, sheet.source.machine].filter(Boolean).join(' · ');
 const sections = productionOrderLayout(sheet);
 const details = dialog.querySelector('.production-order-details');
 const tabs = dialog.querySelector('.production-order-tabs');
 function selectStage(index) {
  for (const [number, button] of [...tabs.children].entries()) button.setAttribute('aria-pressed', String(number === index));
  details.replaceChildren();
  for (const section of sections[index].sections) {
   const block = document.createElement('section');
   const heading = document.createElement('h3');
   heading.textContent = section.heading;
   block.append(heading);
   for (const row of section.rows) {
    const fields = document.createElement('dl');
    for (const cell of row) {
     const item = document.createElement('div');
     const label = document.createElement('dt');
     const value = document.createElement('dd');
     label.textContent = cell.label;
     value.textContent = cell.value || '—';
     item.append(label, value);
     fields.append(item);
    }
    block.append(fields);
   }
   details.append(block);
  }
 }
 for (const [index, stage] of sections.entries()) {
  const button = document.createElement('button');
  button.className = 'btn';
  button.textContent = stage.name;
  button.onclick = () => selectStage(index);
  tabs.append(button);
 }
 dialog.querySelector('[data-order-pdf]').onclick = () => {
  const error = dialog.querySelector('[data-order-error]');
  error.hidden = true;
  try {
   const url = URL.createObjectURL(new Blob([createProductionOrderPDF(sheet)], {type: 'application/pdf'}));
   const link = document.createElement('a');
   link.href = url;
   link.download = sheet.source.folio + '-orden-de-produccion.pdf';
   link.click();
   setTimeout(() => URL.revokeObjectURL(url), 10000);
  } catch (failure) {
   error.textContent = failure.message;
   error.hidden = false;
  }
 };
 dialog.addEventListener('close', () => dialog.remove(), {once: true});
 document.body.append(dialog);
 selectStage(stageIndex);
 dialog.showModal();
}

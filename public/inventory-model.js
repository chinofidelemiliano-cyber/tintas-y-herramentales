import {decimalDifference,decimalSum,decimalMultiply} from './quantity.js';
// Legacy code was joined to the preceding name in the original PDF extraction.
const aliases = { UIAPP50EP021ID: 'APP50EP021ID' };
export function canonicalCode(code) {
  const normalized = String(code).trim().toUpperCase();
  return aliases[normalized] || normalized;
}

export function splitContainers(grams, capacity = 4000) {
  if (!Number.isFinite(grams) || !Number.isFinite(capacity) || capacity <= 0) throw Error('Cantidad o capacidad no válida.');
  if (grams <= 0) return [];
  const result = [];
  const full = Math.floor(grams / capacity);
  for (let i = 0; i < full; i++) result.push({ number: i + 1, grams: capacity, capacity, estimated: true });
  const remainder = decimalDifference(grams,full*capacity);
  if (remainder > 0) result.push({ number: result.length + 1, grams: remainder, capacity, estimated: true });
  return result;
}

export function groupLots(lots) {
  const groups = new Map();
  for (const lot of lots) {
    const code = canonicalCode(lot.code);
    if (!groups.has(code)) groups.set(code, { ...lot, code, grams: 0, lots: [] });
    const group = groups.get(code);
    group.grams = decimalSum([group.grams,lot.grams]);
    group.lots.push(lot);
  }
  return [...groups.values()];
}

export function groupByProvider(lots) {
  const providers = new Map();
  for (const lot of lots) {
    const name = String(lot.provider || '').trim() || 'Sin proveedor';
    const key = name.toLocaleLowerCase('es-MX');
    if (!providers.has(key)) providers.set(key, { name, lots: [], grams: 0 });
    const provider = providers.get(key);
    provider.lots.push(lot);
    provider.grams = decimalSum([provider.grams,lot.grams]);
  }
  return [...providers.values()].sort((a, b) => a.name.localeCompare(b.name, 'es-MX')).map(p => ({...p, groups: groupLots(p.lots)}));
}

// Keep opening balances separate from actual monthly income and expenses.
export function monthlyMovementDetails(movements, lots, month, selectedLotIds = null) {
  const byId = new Map(lots.map(l => [l.lot_id ?? l.id, l]));
  const selected = selectedLotIds === null ? null : new Set(selectedLotIds);
  const result = { in: [], out: [] };
  for (const m of movements) {
    if (!result[m.type] || (typeof month==='string'?m.date.slice(0,7)!==month:m.date<month.start||m.date>=month.end) || (selected && !selected.has(m.lot_id))) continue;
    const lot = byId.get(m.lot_id);
    const category = lot?.category || 'tinta';
    result[m.type].push({...m, name: lot?.name ?? m.name, code: lot?.code ?? m.code, lot: lot?.lot ?? m.lot,
      category, unit: category === 'herramental' ? 'pzas' : 'g', value: m.grams * m.cost_kg / (category === 'herramental' ? 1 : 1000)});
  }
  for (const rows of Object.values(result)) rows.sort((a,b) => a.date.localeCompare(b.date) || a.id-b.id);
  return result;
}

export function jarPurchase(movement) {
  const capacity = Number(movement.purchase_kg);
  const count = Number(movement.purchase_count);
  const price = Number(movement.purchase_price_kg);
  if (![4,5].includes(capacity) || !Number.isSafeInteger(count) || count < 1 ||
      movement.purchase_price_kg == null || movement.purchase_price_kg === '' || !Number.isFinite(price) || price < 0) return null;
  const unitCost = decimalMultiply(capacity,price);
  return {capacity,count,price,unitCost,total:decimalMultiply(count,unitCost)};
}

export function receiptJarPurchase(movement) {
  if (movement.type !== 'in' || movement.category !== 'tinta' || movement.order_id ||
      movement.code?.startsWith('MIX-PANTONE-')) return null;
  const recorded = jarPurchase(movement);
  if (recorded) return recorded;
  if (!/^compra(?:$|[^\p{L}])/iu.test((movement.reason || '').trim())) return null;
  const grams = Number(movement.grams);
  if (!Number.isFinite(grams) || grams <= 0) return null;
  const capturedCount = /· Garrafones: ([1-9][0-9]*) (?:×|\[)/u.exec(movement.reason)?.[1];
  const estimate = jarPurchase({
    purchase_kg: 4,
    purchase_count: capturedCount ? Number(capturedCount) : Math.max(1, Math.round(grams / 4000)),
    purchase_price_kg: movement.cost_kg
  });
  return estimate && {...estimate, estimated: true};
}

export function monthlyInkLots(lots) {
  return lots.filter(lot=>lot.category==='tinta'&&(lot.opening||lot.incoming||lot.outgoing||lot.closing));
}

export function inkStockValue(grams,pricePerKg) {
  if (pricePerKg == null || pricePerKg === '' || !Number.isFinite(Number(pricePerKg))) return null;
  return decimalMultiply(grams,pricePerKg)/1000;
}

export function monthlyJarPurchases(movements,lots,month) {
  const details=monthlyMovementDetails(movements,lots,month,lots.map(l=>l.lot_id??l.id));
  const byLot=new Map();
  for(const movement of details.in){
    const purchase=receiptJarPurchase(movement);
    if(purchase)byLot.set(movement.lot_id,decimalSum([byLot.get(movement.lot_id)||0,purchase.total]));
  }
  return {details,byLot,total:decimalSum([...byLot.values()])};
}

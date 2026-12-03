export const reportPeriods=[['week','Semanal'],['1','Mensual'],['2','Bimestral'],['3','Trimestral'],['4','Cuatrimestral'],['6','Semestral'],['12','Anual']];
const iso=date=>date.toISOString().slice(0,10);

export function reportBounds(anchor,period){
 const date=new Date(anchor+'T00:00:00Z');
 if(!Number.isFinite(date.getTime())||iso(date)!==anchor||!reportPeriods.some(([key])=>key===period))throw Error('Selecciona una fecha y un período válidos.');
 if(period==='week'){
  date.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7);
  const start=iso(date);
  date.setUTCDate(date.getUTCDate()+7);
  return {start,end:iso(date)};
 }
 const months=Number(period),first=Math.floor(date.getUTCMonth()/months)*months,year=date.getUTCFullYear();
 return {start:iso(new Date(Date.UTC(year,first,1))),end:iso(new Date(Date.UTC(year,first+months,1)))};
}

import {zipFiles} from './pdf-zip.js';

const sheetNS='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const officeNS='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const packageNS='http://schemas.openxmlformats.org/package/2006/relationships';
const contentNS='http://schemas.openxmlformats.org/package/2006/content-types';
const xml=value=>String(value??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const enc=new TextEncoder();
const header='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const colName=index=>{let name='';for(let n=index+1;n;n=Math.floor((n-1)/26))name=String.fromCharCode(65+(n-1)%26)+name;return name;};
const relation=(id,type,target)=>`<Relationship Id="${id}" Type="${officeNS}/${type}" Target="${target}"/>`;

export function createExcelReport({title,columns,rows,summary='',notes=[],sections=[]}){
 const used=new Set();
 const reports=[{title,columns,rows,summary,notes},...sections].map(report=>{
  const clean=String(report.title||'Reporte').replace(/[\\/:*?\[\]]/g,' ').trim().replace(/^'+|'+$/g,'')||'Reporte';
  let name=clean.slice(0,31);
  for(let index=2;used.has(name.toLowerCase());index++){
   const suffix=' '+index;name=clean.slice(0,31-suffix.length)+suffix;
  }
  used.add(name.toLowerCase());
  return {...report,name};
 });
 const override=(path,type)=>`<Override PartName="/${path}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.${type}+xml"/>`;
 const files=new Map([
  ['[Content_Types].xml',`<Types xmlns="${contentNS}"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${override('xl/workbook.xml','sheet.main')}${override('xl/styles.xml','styles')}${reports.map((_,i)=>override('xl/worksheets/sheet'+(i+1)+'.xml','worksheet')).join('')}</Types>`],
  ['_rels/.rels',`<Relationships xmlns="${packageNS}">${relation('rId1','officeDocument','xl/workbook.xml')}</Relationships>`],
  ['xl/workbook.xml',`<workbook xmlns="${sheetNS}" xmlns:r="${officeNS}"><sheets>${reports.map((r,i)=>`<sheet name="${xml(r.name)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets></workbook>`],
  ['xl/_rels/workbook.xml.rels',`<Relationships xmlns="${packageNS}">${reports.map((_,i)=>relation('rId'+(i+1),'worksheet','worksheets/sheet'+(i+1)+'.xml')).join('')}${relation('rId'+(reports.length+1),'styles','styles.xml')}</Relationships>`],
  ['xl/styles.xml',`<styleSheet xmlns="${sheetNS}"><numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0.###"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF173E35"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf xfId="0"/><xf xfId="0" fontId="1" fillId="2" applyFill="1" applyFont="1"/><xf xfId="0" numFmtId="164" applyNumberFormat="1"/><xf xfId="0" numFmtId="165" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`]
 ]);
 for(const [index,report] of reports.entries()){
  const headings=report.columns.map(c=>c.label),values=[headings,...report.rows];
  if(report.summary||report.notes?.length)values.push([], ...[report.summary,...(report.notes||[])].filter(Boolean).map(value=>[value]));
  const widths=headings.map((label,i)=>Math.min(56,Math.max(13,label.length+3,...report.rows.slice(0,100).map(row=>(row[i] instanceof Date?10:String(row[i]??'').length)+2))));
  const rowXml=values.map((row,r)=>`<row r="${r+1}">${row.map((value,c)=>{
   const ref=colName(c)+(r+1);
   if(value instanceof Date&&Number.isFinite(value.getTime()))return `<c r="${ref}" s="3"><v>${value.getTime()/86400000+25569}</v></c>`;
   if(typeof value==='number'&&Number.isFinite(value))return `<c r="${ref}" s="2"><v>${value}</v></c>`;
   return `<c r="${ref}"${r===0?' s="1"':''} t="inlineStr"><is><t xml:space="preserve">${xml(value)}</t></is></c>`;
  }).join('')}</row>`).join('');
  files.set('xl/worksheets/sheet'+(index+1)+'.xml',`<worksheet xmlns="${sheetNS}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rowXml}</sheetData><autoFilter ref="A1:${colName(headings.length-1)}${report.rows.length+1}"/></worksheet>`);
 }
 return zipFiles([...files].map(([name,body])=>({name,bytes:enc.encode(header+body)})));
}

export function parseEngineeringCsv(source){
 const rows=[]; let row=[],value='',quoted=false;
 for(let index=0;index<source.length;index++){
  const char=source[index];
  if(quoted){
   if(char==='"'&&source[index+1]==='"'){value+='"';index++;}
   else if(char==='"')quoted=false;
   else value+=char;
  }else if(char==='"'&&!value)quoted=true;
  else if(char===','){row.push(value);value='';}
  else if(char==='\r'||char==='\n'){
   if(char==='\r'&&source[index+1]==='\n')index++;
   row.push(value);rows.push(row);row=[];value='';
  }else value+=char;
 }
 if(quoted)throw Error('El CSV tiene un campo sin cerrar.');
 if(row.length||value)rows.push([...row,value]);
 return rows;
}

async function worksheetParts(data){
 const view=new DataView(data),bytes=new Uint8Array(data),decoder=new TextDecoder();
 const u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true);
 let end=bytes.length-22;
 while(end>=Math.max(0,bytes.length-65557)&&u32(end)!==0x06054b50)end--;
 if(end<0||u32(end)!==0x06054b50)throw Error('El archivo Excel no es válido.');
 const files=new Map(),count=u16(end+10);
 if(count>1000)throw Error('El archivo tiene demasiadas entradas.');
 let offset=u32(end+16);
 for(let index=0;index<count;index++){
  if(u32(offset)!==0x02014b50)throw Error('El directorio del Excel no es válido.');
  const method=u16(offset+10),size=u32(offset+20),length=u32(offset+24);
  const nameSize=u16(offset+28),name=decoder.decode(bytes.subarray(offset+46,offset+46+nameSize));
  const start=u32(offset+42);
  offset+=46+nameSize+u16(offset+30)+u16(offset+32);
  if(!/^xl\/(?:worksheets\/sheet\d+\.xml|sharedStrings\.xml)$/.test(name))continue;
  if(length>5e6||start>=bytes.length||u32(start)!==0x04034b50)throw Error('La hoja excede el tamaño permitido o está dañada.');
  const position=start+30+u16(start+26)+u16(start+28);
  if(position+size>bytes.length)throw Error('El Excel está incompleto.');
  const dataPart=bytes.slice(position,position+size);
  if(method===0)files.set(name,decoder.decode(dataPart));
  else if(method===8){
   const stream=new Blob([dataPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
   const reader=stream.getReader(),parts=[];
   let actual=0;
   for(;;){
    const {value,done}=await reader.read();
    if(done)break;
    actual+=value.length;
    if(actual>5e6){await reader.cancel();throw Error('La hoja excede el tamaño permitido.');}
    parts.push(value);
   }
   files.set(name,await new Blob(parts).text());
  }else throw Error('La compresión de este Excel no es compatible.');
 }
 return files;
}
export async function parseEngineeringExcel(data){
 const files=await worksheetParts(data);
 const parse=xml=>new DOMParser().parseFromString(xml,'application/xml');
 const names=(node,name)=>[...node.getElementsByTagNameNS('*',name)];
 const content=node=>names(node,'t').map(t=>t.textContent).join('');
 const shared=files.has('xl/sharedStrings.xml')?names(parse(files.get('xl/sharedStrings.xml')),'si').map(content):[];
 for(const [name,body] of files){
  if(!name.includes('/worksheets/'))continue;
  const sheet=parse(body);
  const rows=names(sheet,'row').map(row=>names(row,'c').map(cell=>{
   const kind=cell.getAttribute('t'),value=names(cell,'v')[0]?.textContent||'';
   return kind==='inlineStr'?content(cell):kind==='s'?shared[Number(value)]:value;
  }));
  if(rows[0]?.includes('Registro de ingeniería'))return rows;
 }
 throw Error('Usa el formato Excel exportado desde Historial de cálculos.');
}

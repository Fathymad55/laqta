'use strict';
/* Laqta document export: PDF / DOCX / XLSX, all client-side, no libraries. */
(function(){
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc32(u8){let c=0xFFFFFFFF;for(let i=0;i<u8.length;i++)c=CRC[(c^u8[i])&0xFF]^(c>>>8);return (c^0xFFFFFFFF)>>>0}
const enc=new TextEncoder();
function zip(files){
 const parts=[],central=[];let off=0;
 const dt=new Date();
 const dosTime=((dt.getHours()<<11)|(dt.getMinutes()<<5)|(dt.getSeconds()>>1))&0xFFFF;
 const dosDate=(((dt.getFullYear()-1980)<<9)|((dt.getMonth()+1)<<5)|dt.getDate())&0xFFFF;
 for(const f of files){
  const name=enc.encode(f.name),data=f.data instanceof Uint8Array?f.data:enc.encode(f.data);
  const crc=crc32(data);
  const lh=new Uint8Array(30+name.length);const dv=new DataView(lh.buffer);
  dv.setUint32(0,0x04034b50,true);dv.setUint16(4,20,true);dv.setUint16(6,0x0800,true);dv.setUint16(8,0,true);
  dv.setUint16(10,dosTime,true);dv.setUint16(12,dosDate,true);dv.setUint32(14,crc,true);
  dv.setUint32(18,data.length,true);dv.setUint32(22,data.length,true);dv.setUint16(26,name.length,true);dv.setUint16(28,0,true);
  lh.set(name,30);
  parts.push(lh,data);
  const ch=new Uint8Array(46+name.length);const dv2=new DataView(ch.buffer);
  dv2.setUint32(0,0x02014b50,true);dv2.setUint16(4,20,true);dv2.setUint16(6,20,true);dv2.setUint16(8,0x0800,true);
  dv2.setUint16(10,0,true);dv2.setUint16(12,dosTime,true);dv2.setUint16(14,dosDate,true);dv2.setUint32(16,crc,true);
  dv2.setUint32(20,data.length,true);dv2.setUint32(24,data.length,true);dv2.setUint16(28,name.length,true);
  dv2.setUint16(30,0,true);dv2.setUint16(32,0,true);dv2.setUint16(34,0,true);dv2.setUint16(36,0,true);
  dv2.setUint32(38,0,true);dv2.setUint32(42,off,true);ch.set(name,46);
  central.push(ch);
  off+=lh.length+data.length;
 }
 let cdSize=0;central.forEach(c=>cdSize+=c.length);
 const end=new Uint8Array(22);const dv3=new DataView(end.buffer);
 dv3.setUint32(0,0x06054b50,true);dv3.setUint16(8,files.length,true);dv3.setUint16(10,files.length,true);
 dv3.setUint32(12,cdSize,true);dv3.setUint32(16,off,true);
 return new Blob([...parts,...central,end],{type:'application/zip'});
}
function pdfFromJpegs(pages,opts){
 opts=opts||{};
 const objs=[]; // 1-based strings/blobs
 const N=pages.length;
 const kids=[];
 let objNum=3; // 1 catalog, 2 pages
 const pageObjs=[];
 for(const p of pages){
  const imgNum=objNum++, contNum=objNum++, pageNum=objNum++;
  const w=p.w||1,h=p.h||1;
  const A4W=595.28,A4H=841.89;
  const margin=opts.margin==null?18:opts.margin;
  const sc=Math.min((A4W-margin*2)/w,(A4H-margin*2)/h);
  const dw=w*sc,dh=h*sc;
  const x=(A4W-dw)/2,y=(A4H-dh)/2;
  const content='q '+dw.toFixed(2)+' 0 0 '+dh.toFixed(2)+' '+x.toFixed(2)+' '+y.toFixed(2)+' cm /Im0 Do Q';
  objs[imgNum]={img:p};
  objs[contNum]={s:content};
  objs[pageNum]={page:{imgNum,contNum}};
  pageObjs.push({pageNum});
 }
 // build byte parts with xref
 const chunks=[];let pos=0;const offsets={};
 const push=(x)=>{const b=typeof x==='string'?enc.encode(x):x;chunks.push(b);pos+=b.length};
 const obj=(n,body)=>{offsets[n]=pos;push(n+' 0 obj\n'+body+'\nendobj\n')};
 const objStream=(n,head,data)=>{offsets[n]=pos;push(n+' 0 obj\n'+head+'\nstream\n');push(data);push('\nendstream\nendobj\n')};
 push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
 const maxObj=objNum-1;
 const kidsStr=pageObjs.map(p=>p.pageNum+' 0 R').join(' ');
 obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
 obj(2,'<< /Type /Pages /Kids ['+kidsStr+'] /Count '+N+' >>');
 for(const [n,v] of Object.entries(objs)){
  const num=+n;
  if(v.img){
   objStream(num,'<< /Type /XObject /Subtype /Image /Width '+v.img.w+' /Height '+v.img.h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+v.img.bytes.length+' >>',v.img.bytes);
  }else if(v.s!=null){
   objStream(num,'<< /Length '+enc.encode(v.s).length+' >>',v.s);
  }else if(v.page){
   obj(num,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 '+v.page.imgNum+' 0 R >> >> /Contents '+v.page.contNum+' 0 R >>');
  }
 }
 const xrefPos=pos;
 let xref='xref\n0 '+(maxObj+1)+'\n0000000000 65535 f \n';
 for(let i=1;i<=maxObj;i++){const o=offsets[i]||0;xref+=String(o).padStart(10,'0')+' 00000 n \n'}
 push(xref);
 push('trailer\n<< /Size '+(maxObj+1)+' /Root 1 0 R >>\nstartxref\n'+xrefPos+'\n%%EOF\n');
 return new Blob(chunks,{type:'application/pdf'});
}
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
function docxFromLines(lines,rtl){
 const ps=lines.map(t=>'<w:p><w:pPr><w:bidi w:val="'+(rtl?'1':'0')+'"/></w:pPr><w:r><w:rPr><w:rtl w:val="'+(rtl?'1':'0')+'"/><w:sz w:val="24"/></w:rPr><w:t xml:space="preserve">'+esc(t)+'</w:t></w:r></w:p>').join('');
 const doc='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+ps+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr></w:body></w:document>';
 return zip([
  {name:'[Content_Types].xml',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'},
  {name:'_rels/.rels',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'},
  {name:'word/document.xml',data:doc}
 ]);
}
function colName(i){let s='';i++;while(i>0){const m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=Math.floor((i-1)/26)}return s}
function xlsxFromRows(rows){
 const xml=rows.map((r,ri)=>'<row r="'+(ri+1)+'">'+r.map((c,ci)=>'<c r="'+colName(ci)+(ri+1)+'" t="inlineStr"><is><t xml:space="preserve">'+esc(c==null?'':c)+'</t></is></c>').join('')+'</row>').join('');
 return zip([
  {name:'[Content_Types].xml',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'},
  {name:'_rels/.rels',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'},
  {name:'xl/workbook.xml',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>'},
  {name:'xl/_rels/workbook.xml.rels',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'},
  {name:'xl/worksheets/sheet1.xml',data:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'+xml+'</sheetData></worksheet>'}
 ]);
}
const api={pdfFromJpegs,docxFromLines,xlsxFromRows,zip,crc32};
if(typeof window!=='undefined')window.LQDOC=api;
if(typeof module!=='undefined')module.exports=api;
})();

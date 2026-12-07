import {isAdmin,forbidden} from '../../../../../lib/auth';

export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=30;
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const clean=t=>String(t??'').trim().replace(/\s+/g,' ').slice(0,100);
const normalize=t=>clean(t).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[ _-]+/g,' ');
const intOrNull=x=>{const s=String(x??'').trim().replace(/[^\d.,]/g,'');if(!s)return null;const last=Math.max(s.lastIndexOf(','),s.lastIndexOf('.'));const v=(last===-1?s:s.slice(0,last).replace(/[.,]/g,'')+'.'+s.slice(last+1)).replace(',','.');const n=Number(v);return Number.isFinite(n)&&n>=0?n:null};

function parseCSV(text) {
 const lines=text.replace(/^\uFEFF/,'');
 const sep=[';',',','\t'].sort((a,b)=>lines.slice(0,3500).split(b).length-lines.slice(0,3500).split(a).length)[0];
 const output=[];let field='',row=[],quoted=false;
 for(let i=0;i<lines.length&&output.length<30000;i++){
  const c=lines[i];
  if(c==='"'){
   if(quoted&&lines[i+1]==='"'){field+='"';i++}else quoted=!quoted;
  }else if(c===sep&&!quoted){row.push(field);field=''}
  else if((c==='\n'||c==='\r')&&!quoted){
   if(c==='\r'&&lines[i+1]==='\n')i++;
   row.push(field);field='';
   if(row.some(x=>String(x).trim()))output.push(row);
   row=[];
  }else field+=c;
 }
 if(field||row.length){row.push(field);output.push(row)}
 return output;
}

function clickDate(value){
 const text=String(value??'').trim();
 const iso=/^(\d{4})-(\d{2})-(\d{2})(?:[ T]|$)/.exec(text);
 const br=/^(\d{2})[/-](\d{2})[/-](\d{4})(?:[ T]|$)/.exec(text);
 const date=iso?iso.slice(1).join('-'):br?[br[3],br[2],br[1]].join('-'):null;
 if(!date)return null;
 const d=new Date(date+'T00:00:00Z');
 return Number.isFinite(+d)&&d.toISOString().slice(0,10)===date?date:null;
}
function summarize(matrix) {
 if(!matrix.length)throw Error('Relatório vazio.');
 const normalized=matrix.slice(0,18).map(row=>(row||[]).map(normalize));
 const idPattern=/^(id (do|dos|de) cliques?|click id|click ids)$/;
 const datePattern=/^(data (do|dos|de) cliques?|tempo (do|dos|de) cliques?|click date|click time|click timestamp)$/;
 const headerIndex=normalized.findIndex(row=>row.some(col=>idPattern.test(col)||datePattern.test(col)||/^(cliques|clicks|sub ?id|utm ?content)$/.test(col)));
 const h=headerIndex>=0?headerIndex:0;
 const header=(matrix[h]||[]).map(clean).slice(0,80);
 const data=matrix.slice(h+1,30000).filter(row=>Array.isArray(row)&&row.some(x=>String(x??'').trim()));
 const named=header.map(normalize);
 const clickIndex=named.findIndex(t=>/^(cliques|clicks|numero de cliques|qtd cliques)$/.test(t));
 const idIndex=named.findIndex(t=>idPattern.test(t));
 const dateIndex=named.findIndex(t=>datePattern.test(t));
 const subIndex=named.findIndex(t=>/^(sub ?id|sub ?id 1|subids|sub ids|utm ?content|info adicional|informacao adicional)$/.test(t));
 const sourceIndex=named.findIndex(t=>/^(referenciador|referer|referrer|origem|source)$/.test(t));
 const numericMode=clickIndex>=0&&data.some(row=>intOrNull(row[clickIndex])!==null);
 const idMode=!numericMode&&idIndex>=0&&dateIndex>=0;
 const countBySub=new Map(),countByDay=new Map(),countBySource=new Map(),seen=new Set();
 let total=0,identifiable=0,missingIds=0,duplicates=0,undated=0;
 const add=(map,key,n)=>map.set(key,(map.get(key)||0)+n);
 for(const row of data){
  let n=1;
  if(numericMode){n=intOrNull(row[clickIndex]);if(n===null)continue}
  else if(idMode){
   const id=String(row[idIndex]??'').trim();
   if(!id){missingIds++;continue}
   if(seen.has(id)){duplicates++;continue}
   seen.add(id);
  }
  total+=n;
  if(subIndex>=0){
   const raw=clean(row[subIndex]);
   const key=!raw||/^-+$/.test(raw)?'(sem Sub ID)':raw;
   if(key!=='(sem Sub ID)')identifiable+=n;
   add(countBySub,key,n);
  }
  if(numericMode||idMode){
   const day=dateIndex>=0?clickDate(row[dateIndex]):null;
   if(day)add(countByDay,day,n);else undated+=n;
   if(sourceIndex>=0)add(countBySource,clean(row[sourceIndex])||'(sem origem)',n);
  }
 }
 const confirmed=numericMode||idMode;
 const list=map=>[...map].sort((a,b)=>b[1]-a[1]);
 return {
  status:'ok',kind:'shopee_clicks_export',source:'arquivo_enviado',
  headerRow:h+1,columns:header,rows:data.length,
  officialClicks:confirmed?total:null,
  officialClicksMeaning:numericMode?'soma_da_coluna_cliques':idMode?'ids_distintos':'nao_disponivel_nas_colunas',
  groupUnit:confirmed?'cliques':'linhas',
  identifiableClicks:confirmed&&subIndex>=0?identifiable:null,
  bySubId:list(countBySub).slice(0,15).map(([subId,count])=>({subId,count})),
  byDay:[...countByDay].sort((a,b)=>b[0].localeCompare(a[0])).map(([day,count])=>({day,count})),
  bySource:list(countBySource).map(([source,count])=>({source,count})),
  isComplete:data.length<29999,
  message:numericMode?'Somamos a coluna Cliques do arquivo.':idMode?'Contagem por ID de clique distinto.'+(duplicates?' Duplicados ignorados: '+duplicates+'.':'')+(missingIds?' Linhas sem ID ignoradas: '+missingIds+'.':'')+(undated?' Cliques sem data válida: '+undated+'.':''):'Não encontramos quantidade nem IDs e datas de cliques; mostramos apenas as linhas de dados.'
 };
}

export async function POST(req) {
 if(!await isAdmin())return forbidden();
 try{
  const data=await req.formData();
  const file=data.get('file');
  if(!file||typeof file.arrayBuffer!=='function')return Response.json({error:'Selecione um arquivo CSV ou XLSX.'},{status:400,headers});
  if(file.size>4200000)return Response.json({error:'Arquivo maior que 4,2 MB. Exporte um intervalo menor.'},{status:413,headers});
  const name=String(file.name||'').toLowerCase();
  let matrix;
  if(name.endsWith('.csv'))matrix=parseCSV(await file.text());
  else if(name.endsWith('.xlsx')){
    const ExcelJS=(await import('exceljs')).default;
    const wb=new ExcelJS.Workbook();
    await wb.xlsx.load(Buffer.from(await file.arrayBuffer()));
    const sheet=wb.worksheets[0];
    if(!sheet)throw Error('A planilha não possui abas.');
    matrix=[];
    sheet.eachRow({includeEmpty:false},row=>{
      if(matrix.length>=30000)return;
      matrix.push(Array.from({length:Math.min(row.cellCount,80)},(_,i)=>{
        const value=row.getCell(i+1).value;
        if(value===null||value===undefined)return '';
        if(value instanceof Date)return value.toISOString().slice(0,19).replace('T',' ');
        if(typeof value==='object')return clean(value.text??value.result??'');
        return clean(value);
      }));
    });
  }else return Response.json({error:'Formato não aceito. Utilize .csv ou .xlsx (Excel).'}, {status:400,headers});
  return Response.json(summarize(matrix),{headers});
 }catch(error){
  return Response.json({error:'Não foi possível processar o relatório: '+String(error?.message||'formato inesperado').slice(0,170)},{status:422,headers});
 }
}

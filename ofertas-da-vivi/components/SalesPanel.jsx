'use client';
import {useState} from 'react';
import {RefreshCw,ShoppingBag,ReceiptText,MousePointerClick,Wallet,ChartNoAxesCombined,AlertCircle,FileDown,CheckCircle2,ExternalLink} from 'lucide-react';

const brl=n=>Number(n||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const date=s=>s?new Date(Number(s)*1000).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'}):'—';
const panel={background:'#fff',padding:'22px',borderRadius:16,border:'1px solid #e9e9e9',marginBottom:16};
const action={border:'1px solid #e6602d',padding:'11px 15px',borderRadius:10,background:'#fff',color:'#df4a15',cursor:'pointer',fontWeight:700};
const dataBox={display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(160px,1fr))',gap:12,marginBottom:17};
const metric={borderRadius:12,background:'#fbf6f3',padding:15,display:'flex',flexDirection:'column',gap:8};
const btn={...action,background:'#f45b24',color:'white',border:0};
const controls={display:'flex',gap:8,flexWrap:'wrap',alignItems:'center'};
function SourceHeading({source,title,Icon,accent,background}){
 return <div style={{display:'flex',alignItems:'center',gap:12,marginBottom:16}}>
  <div style={{display:'grid',placeItems:'center',width:42,height:42,borderRadius:12,background,color:accent,flexShrink:0}}><Icon size={22}/></div>
  <div style={{minWidth:0}}><span style={{fontSize:11,fontWeight:800,letterSpacing:'.06em',color:accent}}>{source}</span><h2 style={{fontSize:21,margin:'3px 0 0',lineHeight:1.25}}>{title}</h2></div>
 </div>;
}
function historyCoverage(report){
 if(!report)return 'complete';
 const day=new Date(report.updatedAt).toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'});
 const shift=n=>new Date(Date.parse(day+'T00:00:00Z')-n*86400000).toISOString().slice(0,10);
 const end=shift(report.period==='yesterday'?1:0);
 const start=shift(report.period==='yesterday'?1:report.period==='7'?6:report.period==='30'?29:0);
 return end<'2026-12-07'?'unavailable':start<='2026-12-07'?'partial':'complete';
}
const statusNames={UNPAID:'Não pago',PENDING:'Pendente',COMPLETED:'Concluído',CANCELLED:'Cancelado',OTHER:'Outros'};
function KeyValue({name,value,small}){return <div style={metric}><span style={{color:'#7b7e88',fontSize:13}}>{name}</span><b style={{fontSize:small?18:23}}>{value}</b></div>}
function CsvDownload({report}){
 function download(){
  const rows=[['Conversão','Pedido','Data','Status','Produto','Qtd.','Valor aproximado','Comissão estimada','Sub ID','Dispositivo']];
  for(const o of report.conversionsList||[]) rows.push([o.conversionId,o.orderId,date(o.purchaseTime),o.status,o.firstProduct,o.itemsCount,o.valueApprox,o.commission,o.source,o.device]);
  const csv='\uFEFF'+rows.map(row=>row.map(value=>'"'+String(value??'').replaceAll('"','""')+'"').join(';')).join('\r\n');
  const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');a.href=url;a.download='ofertas-da-vivi-conversoes.csv';a.click();URL.revokeObjectURL(url);
 }
 return <button onClick={download} style={action}><FileDown size={16} style={{verticalAlign:'middle'}}/> Exportar CSV</button>;
}

export default function SalesPanel(){
 const [days,setDays]=useState('30'),[busy,setBusy]=useState(false);
 const [shareBusy,setShareBusy]=useState(false),[shareUrl,setShareUrl]=useState(''),[shareError,setShareError]=useState(''),[shareCopied,setShareCopied]=useState(false),[summaryCopied,setSummaryCopied]=useState(false);
 const [sitePeriod,setSitePeriod]=useState('today'),[siteReport,setSiteReport]=useState(null),[siteBusy,setSiteBusy]=useState(false),[siteError,setSiteError]=useState('');
 const [report,setReport]=useState(null),[error,setError]=useState('');
 const [validationId,setValidationId]=useState(''),[validated,setValidated]=useState(null),[valBusy,setValBusy]=useState(false),[valError,setValError]=useState('');
 const [clickImport,setClickImport]=useState(null),[clickBusy,setClickBusy]=useState(false),[clickError,setClickError]=useState('');
 async function load(period=days){
  setBusy(true);setError('');
  try{
   const r=await fetch('/api/admin/analytics?period='+encodeURIComponent(period),{cache:'no-store'});
   if(r.status===401){window.location.href='/adm/login';return}
   const d=await r.json();
   if(!r.ok)throw Error(d.error||'Falha ao consultar o relatório.');
   setReport(d);
  }catch(err){setReport(null);setError(err.message)}
  finally{setBusy(false)}
 }
 async function loadSiteClicks(){
  if(siteBusy)return;
  setSiteBusy(true);setSiteError('');
  try{
   const r=await fetch('/api/admin/analytics/site-clicks?period='+encodeURIComponent(sitePeriod),{cache:'no-store'});
   if(r.status===401){window.location.href='/adm/login';return}
   const data=await r.json();
   if(!r.ok)throw Error(data.error||'Não foi possível consultar os cliques.');
   setSiteReport(data);
  }catch(err){setSiteError(err.message)}
  finally{setSiteBusy(false)}
 }
 async function copySummaryToChatGPT(){
  if(!report)return;
  setShareError('');setSummaryCopied(false);
  const brlValue=value=>brl(value);
  const text=[
   'Relatório Shopee — Ofertas da Vivi',
   'Período: '+(report.periodLabel||days),
   'De: '+(report.from||'')+' até '+(report.to||''),
   'Pedidos: '+(report.orders??0),
   'Conversões: '+(report.conversions??0),
   'Itens vendidos: '+(report.itemsSold??0),
   'Valor aproximado: '+brlValue(report.estimatedOrderValue),
   'Comissão estimada: '+brlValue(report.commissionEstimated),
   'Comissão do vendedor: '+brlValue(report.sellerCommissionEstimated),
   'Comissão Shopee: '+brlValue(report.shopeeCommissionEstimated),
   'Situação: '+Object.entries(report.statusCounts||{}).map(([key,value])=>key+'='+value).join(', '),
   'Mais vendidos (quantidade; valor aprox.; comissão):',
   ...(report.topProducts||[]).slice(0,10).map(p=>
    '- '+String(p.name||'Produto').slice(0,140)+': '+p.quantity+' item(ns); '+brlValue(p.valueApprox)+'; '+brlValue(p.commission)
   ),
   'Relatório parcial: '+(report.partial?'SIM — totais incompletos':'não'),
   'Fonte: Shopee Affiliate Open API. Valores sujeitos a atraso, cancelamento e validação.'
  ].join('\n');
  try{
   await navigator.clipboard.writeText(text);
   setSummaryCopied(true);
  }catch{
   setShareError('Não foi possível copiar automaticamente. Use o CSV ou o link temporário.');
  }
 }
 async function shareWithChatGPT(){
  setShareBusy(true);setShareError('');setShareUrl('');setShareCopied(false);
  try{
   const response=await fetch('/api/admin/analytics/share',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({period:days}),cache:'no-store'
   });
   if(response.status===401){window.location.href='/adm/login';return}
   const data=await response.json();
   if(!response.ok)throw Error(data.error||'Falha ao preparar acesso temporário.');
   setShareUrl(data.url);
   try{await navigator.clipboard.writeText(data.url);setShareCopied(true)}catch{}
  }catch(err){setShareError(err.message)}
  finally{setShareBusy(false)}
 }
 async function getValidated(){
  setValBusy(true);setValError('');setValidated(null);
  try{
   const r=await fetch('/api/admin/analytics/validated',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({validationId})});
   if(r.status===401){window.location.href='/adm/login';return}
   const d=await r.json();
   if(!r.ok)throw Error(d.error||'Erro na consulta de validação');
   setValidated(d.report);
  }catch(e){setValError(e.message)}finally{setValBusy(false)}
 }
 async function importClicks(file){
   if(!file)return;
   setClickBusy(true);setClickError('');setClickImport(null);
   try{
    const form=new FormData();form.append('file',file);
    const r=await fetch('/api/admin/analytics/clicks-import',{method:'POST',body:form});
    if(r.status===401){window.location.href='/adm/login';return}
    const data=await r.json();
    if(!r.ok)throw Error(data.error||'Não foi possível ler o relatório de cliques.');
    setClickImport(data);
   }catch(e){setClickError(e.message)}finally{setClickBusy(false)}
 }
 const coverage=historyCoverage(siteReport);
 const summary=report||{};
 const st=summary.statusCounts||{};
 return <div style={{maxWidth:1140}}>
  <section style={panel}>
   <SourceHeading source="API SHOPEE" title="Vendas e comissões" Icon={ShoppingBag} accent="#c54b1b" background="#fff0e7"/>
   <div style={controls}>
     <select aria-label="Período de vendas" style={{...action,color:'#222'}} value={days} disabled={busy} onChange={e=>{setDays(e.target.value);setShareUrl('');setSummaryCopied(false)}}>
      <option value="today">Hoje (São Paulo)</option>
      <option value="yesterday">Ontem (São Paulo)</option>
      <option value={1}>Últimas 24 horas</option>
      <option value={7}>Últimos 7 dias</option>
      <option value={30}>Últimos 30 dias</option>
      <option value={60}>Últimos 60 dias</option>
      <option value={89}>Últimos 89 dias</option>
     </select>
     <button style={btn} disabled={busy} onClick={()=>load()}><RefreshCw size={16} style={{verticalAlign:'middle'}}/> {busy?'Consultando…':'Atualizar'}</button>
   </div>
   <div style={{...controls,marginTop:10}}>
     {report&&<CsvDownload report={report}/>}
     <button type="button" style={action} disabled={shareBusy} onClick={shareWithChatGPT}>{shareBusy?'Gerando link seguro…':'Compartilhar com ChatGPT'}</button>
     <button type="button" style={action} disabled={!report} onClick={copySummaryToChatGPT}>{summaryCopied?'Resumo copiado!':'Copiar resumo para ChatGPT'}</button>
   </div>
   <p style={{fontSize:12,color:'#777',margin:'12px 0 0'}}>{report?'Período: '+report.periodLabel+' · Valores sujeitos à validação.':'Aguardando consulta manual.'}</p>
   {shareError&&<p role="alert" style={{color:'#b43d27',fontSize:13}}>{shareError}</p>}
   {shareUrl&&<div style={{background:'#f2f7ff',padding:14,borderRadius:12,margin:'12px 0',fontSize:13,lineHeight:1.6}}>
     <b>{shareCopied?'Link seguro copiado!':'Link seguro gerado.'}</b>
     <p style={{margin:'7px 0'}}>Cole o link na conversa do ChatGPT. Ele permite consultar só totais e produtos agregados, sem IDs de pedidos. Expira em 10 minutos. Se o ChatGPT não conseguir abrir o endereço, use o botão Copiar resumo para ChatGPT.</p>
     <input readOnly aria-label="Link temporário para ChatGPT" value={shareUrl} onFocus={e=>e.target.select()} style={{width:'100%',padding:10,border:'1px solid #cfdaf2',borderRadius:8,boxSizing:'border-box'}}/>
     <button type="button" style={{...action,marginTop:8}} onClick={async()=>{try{await navigator.clipboard.writeText(shareUrl);setShareCopied(true)}catch{setShareError('Copie o link selecionando o texto acima.')}}}>Copiar link</button>
   </div>}
   {error&&<div role="alert" style={{borderRadius:10,background:'#fff1ea',color:'#a63213',padding:14,marginTop:15}}>
    <AlertCircle size={18} style={{verticalAlign:'middle'}}/> {error}
    <p style={{fontSize:13,marginBottom:0}}>Se a Shopee rejeitar algum campo GraphQL, copie essa mensagem para ajustarmos o formato da consulta.</p>
   </div>}
   {busy&&!report&&<p style={{padding:20,color:'#666'}}>Consultando a Shopee...</p>}
   {report&&<>
    <div style={dataBox}>
     <KeyValue name="Pedidos no período" value={summary.orders??0}/>
     <KeyValue name="Itens vendidos" value={summary.itemsSold??0}/>
     <KeyValue name="Valor estimado dos itens" value={brl(summary.estimatedOrderValue)}/>
     <KeyValue name="Comissão estimada" value={brl(summary.commissionEstimated)}/>
    </div>
    <div style={dataBox}>
     <KeyValue small name="Comissão do vendedor (estimada)" value={brl(summary.sellerCommissionEstimated)}/>
     <KeyValue small name="Comissão Shopee (estimada)" value={brl(summary.shopeeCommissionEstimated)}/>
     <KeyValue small name="Novos compradores identificados" value={summary.newBuyers??0}/>
     <KeyValue small name="Conversões" value={summary.conversions??0}/>
    </div>
    <div style={{display:'flex',gap:9,flexWrap:'wrap',alignItems:'center'}}>
     {Object.entries(statusNames).map(([status,label])=><span key={status} style={{padding:'8px 11px',border:'1px solid #eee',borderRadius:999,fontSize:13}}>{label}: <b>{st[status]||0}</b></span>)}
    </div>
    <p style={{fontSize:12,color:'#85858f',marginTop:15}}>
     Consultadas {summary.pagesFetched??0} páginas. {summary.partial?'Atenção: amostra parcial, totais não representam todo o período.':'Fim da paginação recebido da Shopee.'} O valor de itens é uma estimativa (quantidade × preço), não o GMV oficial consolidado.
    </p>
    {summary.warning&&<p style={{color:'#a63e20',fontSize:13}}>⚠️ {summary.warning}</p>}
   </>}
  </section>
  <section style={panel}>
    <SourceHeading source="NEON" title="Cliques nos botões de compra" Icon={MousePointerClick} accent="#087d69" background="#e6f6f1"/>
    <div style={controls}>
        <select aria-label="Período dos cliques" style={{...action,color:'#222'}} disabled={siteBusy} value={sitePeriod} onChange={e=>setSitePeriod(e.target.value)}>
          <option value="today">Hoje (São Paulo)</option>
          <option value="yesterday">Ontem (São Paulo)</option>
          <option value="7">Últimos 7 dias</option>
          <option value="30">Últimos 30 dias</option>
        </select>
        <button type="button" style={{...btn,background:'#087d69'}} disabled={siteBusy} onClick={loadSiteClicks}><RefreshCw size={16} style={{verticalAlign:'middle'}}/> {siteBusy?'Consultando…':'Atualizar cliques'}</button>
    </div>
    <p style={{fontSize:12,color:'#777',lineHeight:1.5,margin:'12px 0'}}>Redirecionamentos à Shopee, não cookies confirmados. Histórico diário desde 07/12/2026.</p>
    {siteError&&<p role="alert" style={{color:'#b43d27'}}>{siteError}</p>}
    {!siteReport&&<p style={{fontSize:12,color:'#777',margin:'0'}}>{siteBusy?'Consultando o Neon…':'Aguardando consulta manual.'}</p>}
    {siteReport&&<>
      <p style={{fontSize:13,color:'#777'}}>Período consultado: <b>{siteReport.periodLabel}</b> · Atualizado em {new Date(siteReport.updatedAt).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'})}.{siteReport.period!==sitePeriod?' Clique em Atualizar cliques para consultar o novo período.':''}</p>
      <div style={dataBox}>
        <KeyValue name="Cliques no período" value={coverage==='unavailable'?'Indisponível':siteReport.count.toLocaleString('pt-BR')}/>
        <KeyValue name="Com Sub ID confirmado" value={coverage==='unavailable'?'Indisponível':siteReport.verifiedCount.toLocaleString('pt-BR')}/>
        <KeyValue name="Acumulado histórico do catálogo" value={siteReport.historicalCount.toLocaleString('pt-BR')}/>
      </div>
      {coverage==='partial'&&<p style={{fontSize:12,color:'#ad5021'}}>Histórico parcial: o registro diário começou em 07/12/2026 às 19h07.</p>}
      {coverage==='unavailable'?<p style={{color:'#777'}}>Histórico diário indisponível nesse período. Consulte o CSV oficial da Shopee abaixo.</p>:siteReport.products.length===0?<p style={{color:'#777'}}>Nenhum redirecionamento registrado no período disponível.</p>:
        <div style={{overflowX:'auto'}}><table className="admin-table"><thead><tr><th>Produto</th><th>Cliques</th><th>Com Sub ID confirmado</th></tr></thead>
          <tbody>{siteReport.products.map(o=><tr key={o.id}><td>{o.title}</td><td>{o.clicks}</td><td>{o.verifiedClicks}</td></tr>)}</tbody>
        </table></div>}
    </>}
    <details style={{fontSize:12,color:'#777',lineHeight:1.5,marginTop:12}}>
      <summary style={{cursor:'pointer'}}>Sobre os cliques</summary>
      <p>Testes e cliques repetidos podem entrar no contador. O acumulado histórico está preservado. Somente a Shopee confirma a atribuição do cookie e da comissão.</p>
      <p>Relatório oficial: <a style={{color:'#c54b1b'}} href="https://affiliate.shopee.com.br/" target="_blank" rel="noopener noreferrer">Portal do Afiliado Shopee</a> → Relatório → Relatório de cliques → Exportar.</p>
    </details>
  </section>
  <section style={panel}>
    <SourceHeading source="CSV SHOPEE" title="Cliques oficiais" Icon={FileDown} accent="#c54b1b" background="#fff0e7"/>
    <p style={{fontSize:13,color:'#777',lineHeight:1.6}}>
      Importe o CSV ou Excel do Portal da Shopee. Consulta nesta sessão, sem gravar no Neon.
    </p>
    <input type="file" accept=".xlsx,.csv" aria-label="Selecionar relatório de cliques Shopee" onChange={e=>importClicks(e.target.files?.[0])} style={{display:'block',maxWidth:'100%',padding:'10px 0'}}/>
    {clickBusy&&<p style={{color:'#777'}}>Analisando relatório...</p>}
    {clickError&&<p role="alert" style={{color:'#b43d27'}}>{clickError}</p>}
    {clickImport&&<div style={{marginTop:12}}>
      <div style={dataBox}>
        <KeyValue name="Linhas de dados" value={clickImport.rows}/>
        <KeyValue name="Cliques oficiais" value={clickImport.officialClicks===null?'Não identificados':clickImport.officialClicks.toLocaleString('pt-BR')}/>
        {clickImport.identifiableClicks!=null&&<KeyValue name="Com Sub ID" value={clickImport.identifiableClicks}/>}
      </div>
      {clickImport.byDay?.length>0&&<div style={{overflowX:'auto',marginBottom:12}}><b>Cliques por dia</b><table className="admin-table"><thead><tr><th>Dia do relatório</th><th>Cliques</th></tr></thead><tbody>{clickImport.byDay.map(o=><tr key={o.day}><td>{o.day.split('-').reverse().join('/')}</td><td>{o.count}</td></tr>)}</tbody></table></div>}
      {clickImport.bySource?.length>0&&<div style={{marginBottom:12}}><b>Origem dos cliques</b>{clickImport.bySource.map(o=><div key={o.source} style={{display:'flex',justifyContent:'space-between',gap:10,padding:'8px 0',borderBottom:'1px solid #eee',fontSize:13}}><span>{o.source}</span><strong>{o.count}</strong></div>)}</div>}
      <p style={{fontSize:12,color:'#7b7e88',lineHeight:1.5}}>{clickImport.message} Colunas detectadas: {(clickImport.columns||[]).join(', ')||'Nenhuma'}.</p>
      {clickImport.bySubId?.length>0&&<div style={{marginTop:10}}>
        <b>Desempenho por Sub ID ({clickImport.groupUnit})</b>
        {clickImport.bySubId.map((o,i)=><div key={i} style={{display:'flex',gap:10,justifyContent:'space-between',borderBottom:'1px solid #eee',padding:'8px 0',fontSize:13}}><span>{o.subId}</span><strong>{o.count}</strong></div>)}
      </div>}
      {!clickImport.isComplete&&<p style={{color:'#ad5021'}}>Arquivo grande: somente as primeiras 30 mil linhas foram analisadas.</p>}
    </div>}
  </section>
  {report&&<section style={panel}>
    <h2 style={{fontSize:20,marginTop:0}}>Conversões por pedido</h2>
    {(summary.conversionsList||[]).length===0?<p style={{color:'#777'}}>Nenhuma conversão retornada pela API nesse período.</p>:
    <div style={{overflowX:'auto'}}>
     <table className="admin-table"><thead><tr><th>Data</th><th>Pedido / Produto</th><th>Status</th><th>Itens</th><th>Valor aprox.</th><th>Comissão est.</th><th>Origem</th></tr></thead>
      <tbody>{summary.conversionsList.map((o,i)=><tr key={(o.conversionId||o.orderId)+'-'+i}>
       <td>{date(o.purchaseTime)}</td>
       <td><b>{o.orderId||o.conversionId||'—'}</b><small style={{display:'block',color:'#777'}}>{o.firstProduct||'—'}</small></td>
       <td>{statusNames[o.status]||o.status}</td><td>{o.itemsCount}</td><td>{brl(o.valueApprox)}</td>
       <td>{brl(o.commission)}</td><td>{o.source||'—'}</td></tr>)}</tbody>
     </table>
    </div>}
   </section>}
   {report&&(report.topProducts||[]).length>0&&<section style={panel}>
    <h2 style={{fontSize:20,marginTop:0}}>Produtos com mais itens vendidos (nas conversões carregadas)</h2>
    <div style={{overflowX:'auto'}}><table className="admin-table"><thead><tr><th>Produto</th><th>Qtd.</th><th>Valor aprox.</th><th>Comissão item</th></tr></thead>
      <tbody>{report.topProducts.map((p,i)=><tr key={i}><td>{p.name||p.itemId||'—'}</td><td>{p.quantity}</td><td>{brl(p.valueApprox)}</td><td>{brl(p.commission)}</td></tr>)}</tbody>
    </table></div>
   </section>}
   <section style={panel}>
    <h2 style={{fontSize:20,marginTop:0}}>Comissões validadas pela Shopee</h2>
    <p style={{fontSize:13,color:'#777',lineHeight:1.6}}>Se você tiver um <b>ID de validação</b> no extrato da Shopee, consulte os valores validados. Isso não equivale a confirmação de depósito bancário.</p>
    <div style={{display:'flex',gap:9,flexWrap:'wrap',alignItems:'center'}}>
      <input value={validationId} onChange={e=>setValidationId(e.target.value)} placeholder="ID numérico de validação" inputMode="numeric" style={{minWidth:200,flex:'1 1 200px',border:'1px solid #ddd',padding:'12px',borderRadius:10}}/>
      <button style={btn} disabled={valBusy||!validationId} onClick={getValidated}>{valBusy?'Consultando…':'Consultar validação'}</button>
    </div>
    {valError&&<p style={{color:'#b83d20'}}>{valError}</p>}
    {validated&&<div style={{marginTop:14}}>
      <div style={dataBox}><KeyValue name="Registros" value={validated.totalRecords}/><KeyValue name="Comissão líquida" value={brl(validated.netCommission)}/><KeyValue name="Comissão bruta" value={brl(validated.grossCommission)}/></div>
      {validated.hasMore&&<p style={{color:'#a44323'}}>A validação possui mais páginas; os valores mostrados são parciais.</p>}
    </div>}
   </section>
 </div>;
}

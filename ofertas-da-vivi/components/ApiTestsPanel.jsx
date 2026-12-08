'use client';
import {useState} from 'react';
import {FlaskConical,Package,Store,Tag,BarChart3,CheckCircle2,Database,Download,Link2,Layers,Play,Copy,ChevronDown,AlertCircle,Clock} from 'lucide-react';
import styles from './ApiTestsPanel.module.css';

const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const field=(name,label,placeholder='',type='text')=>({name,label,placeholder,type});
const select=(name,label,options)=>({name,label,type:'select',options});
const pair=(...options)=>options;
const status=pair(['ALL','Todos'],['UNPAID','Não pago'],['PENDING','Pendente'],['COMPLETED','Concluído'],['CANCELLED','Cancelado']);
const yesNo=pair(['true','Sim'],['false','Não']);
const page=field('page','Página','1','number');
const sub=field('subIds','Sub IDs (opcional)','vivi,site,teste');
const operations=[
 {id:'productOfferV2',title:'Produtos e comissões',icon:Package,desc:'Teste por ID exato, loja ou palavra-chave. Retorna preços, avaliações, categorias e todas as taxas de comissão.',fields:[field('keyword','Nome do produto','Sandália'),field('itemId','ID Shopee do produto'),field('shopId','ID Shopee da loja'),field('productCatId','ID da categoria'),select('sortType','Ordenação',pair(['1','Relevância'],['2','Mais vendidos'],['3','Maior preço'],['4','Menor preço'],['5','Maior comissão'])),select('listType','Tipo de lista',pair(['0','Todas'],['1','Maiores comissões'],['2','Mais vendidos'],['3','Categoria inicial'],['4','Categoria detalhada'],['5','Loja'],['6','Coleção'])),field('matchId','ID da lista (se aplicável)'),select('isAMSOffer','Oferta AMS',yesNo),select('isKeySeller','Vendedor selecionado',yesNo),page]},
 {id:'shopOfferV2',title:'Lojas e banners',icon:Store,desc:'Comissões, avaliações, tipos de loja, banners e orçamento de comissão.',fields:[field('keyword','Nome da loja'),field('shopId','ID da loja'),select('sortType','Ordenação',pair(['1','Atualização recente'],['2','Maior comissão'],['3','Popularidade'])),select('isKeySeller','Vendedor selecionado',yesNo),page]},
 {id:'shopeeOfferV2',title:'Campanhas e promoções',icon:Tag,desc:'Campanhas oficiais, categorias, coleções, vigência e comissão.',fields:[field('keyword','Nome da campanha','Flash'),select('sortType','Ordenação',pair(['1','Atualização recente'],['2','Maior comissão'])),page]},
 {id:'conversionReport',title:'Vendas e conversões detalhadas',icon:BarChart3,desc:'Valor pago, comissões líquidas, Sub IDs, origem, atribuição, fraude, reembolso e dados dos itens.',date:true,fields:[field('start','Data inicial (São Paulo)','','date'),field('end','Data final (São Paulo)','','date'),select('dateType','Filtrar por',pair(['purchase','Data da compra'],['complete','Data da conclusão'])),field('productId','ID do produto'),field('productName','Nome do produto'),field('shopId','ID da loja'),field('shopName','Nome da loja'),field('orderId','ID do pedido'),select('orderStatus','Status do pedido',status),select('buyerType','Comprador',pair(['ALL','Todos'],['NEW','Novo'],['EXISTING','Recorrente'])),select('device','Dispositivo',pair(['ALL','Todos'],['APP','Aplicativo'],['WEB','Navegador'])),select('fraudStatus','Fraude',pair(['ALL','Todos'],['UNVERIFIED','Não verificado'],['VERIFIED','Verificado'],['FRAUD','Fraude'])),select('attributionType','Atribuição',pair(['ORDERED_IN_SAME_SHOP','Mesma loja'],['ORDERED_IN_DIFFERENT_SHOP','Outra loja']))]},
 {id:'validatedReport',title:'Comissões validadas',icon:CheckCircle2,desc:'Relatório oficial de validação, incluindo valor líquido, reembolsos e itens.',fields:[field('validationId','ID de validação do extrato')]},
 {id:'listItemFeeds',title:'Catálogos disponíveis',icon:Database,desc:'Descubra quais feeds estão habilitados na sua conta (FULL e DELTA).',fields:[select('feedMode','Modalidade',pair(['FULL','Completo (FULL)'],['DELTA','Alterações (DELTA)']))]},
 {id:'getItemFeedData',title:'Dados do catálogo',icon:Download,desc:'Inspecione as colunas reais do feed antes de qualquer integração. Não importa produtos.',fields:[field('datafeedId','ID retornado em Catálogos disponíveis','ID_FULL_20261207'),field('offset','Posição inicial','0','number')]},
 {id:'generateShortLink',title:'Gerar um link de afiliado',icon:Link2,desc:'Teste o link curto e longo, com seus Sub IDs. Não substitui nenhum link do site.',fields:[field('originUrl','Link original Shopee','https://shopee.com.br/...','url'),sub]},
 {id:'generateBatchShortLink',title:'Gerar links em lote',icon:Layers,desc:'Teste de até 5 links por vez (a API aceita até 50). Não altera os links do site.',fields:[field('urls','Links originais (um por linha)','https://shopee.com.br/...','textarea'),sub]}
];
const labels={productName:'Produto',shopName:'Loja',itemId:'ID do produto',shopId:'ID da loja',price:'Preço',priceMin:'Preço mínimo',priceMax:'Preço máximo',commission:'Comissão estimada',commissionRate:'Taxa de comissão',appNewRate:'Taxa cliente novo no app',appExistRate:'Taxa cliente recorrente no app',webNewRate:'Taxa cliente novo no navegador',webExistRate:'Taxa cliente recorrente no navegador',actualAmount:'Valor pago',netCommission:'Comissão líquida',totalCommission:'Comissão bruta',refundAmount:'Reembolso',itemNotes:'Observações do item',fraudReason:'Motivo de fraude',utmContent:'Rastreamento / Sub IDs',attributionType:'Atribuição',referrer:'Origem',channelType:'Canal',clickTime:'Horário do clique',purchaseTime:'Horário da compra',completeTime:'Horário de conclusão',datafeedId:'ID do feed',datafeedName:'Nome do feed',feedMode:'Modo do feed',columns:'Colunas do feed',updateType:'Tipo de alteração',shortLink:'Link curto',longLink:'Link longo',orderId:'ID do pedido',orderStatus:'Status do pedido',itemName:'Nome do item',offerName:'Campanha',totalCount:'Total de registros',periodStartTime:'Início da oferta',periodEndTime:'Fim da oferta'};
function showValue(key,value){
 if(value===null||value===undefined||value==='')return 'Não informado';
 if(['clickTime','purchaseTime','completeTime','periodStartTime','periodEndTime'].includes(key)&&Number(value)>0){
  const date=new Date(Number(value)*1000);if(Number.isFinite(date.getTime()))return date.toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'});
 }
 if(typeof value==='boolean')return value?'Sim':'Não';
 if(key==='columns'&&typeof value==='string'){try{return JSON.stringify(JSON.parse(value),null,2)}catch{}}
 if(typeof value==='object')return JSON.stringify(value,null,2);
 return String(value);
}
function Result({response,operation,onFeed}){
 const[copy,setCopy]=useState('');
 if(!response)return null;
 const result=response.result;
 const rows=result&&(result.nodes||result.feeds||result.rows||result.links||[result]);
 async function copyJson(){
  try{await navigator.clipboard.writeText(JSON.stringify(result,null,2));setCopy('Copiado!')}catch{setCopy('Não foi possível copiar. Selecione o JSON abaixo.')}
 }
 return <div className={styles.result} aria-live="polite">
  {response.error?<div className={styles.error}><AlertCircle size={18}/><div><b>Teste não concluído</b><p>{response.error}</p></div></div>:<>
   <div className={styles.success}><CheckCircle2 size={18}/><b>Resposta recebida da Shopee</b></div>
   <p className="footnote">{rows.length} registro(s) nesta amostra {result.pageInfo?.hasNextPage||result.pageInfo?.hasMore?'· Existem mais registros.':''}</p>
   {!rows.length&&<p className="footnote">Nenhum registro retornado com esses filtros. Isso não é uma falha de conexão.</p>}
   {rows.map((row,i)=><details key={i} className={styles.record} open={rows.length===1||undefined}>
    <summary>{row.productName||row.shopName||row.offerName||row.datafeedName||row.conversionId||row.originUrl||'Registro '+(i+1)}</summary>
    <dl className={styles.fields}>{Object.entries(row).map(([key,value])=><div key={key}><dt>{labels[key]||key}<small> {labels[key]&&'· '+key}</small></dt><dd>{showValue(key,value)}</dd></div>)}</dl>
    {operation==='listItemFeeds'&&row.datafeedId&&<button type="button" className="btn btn-outline btn-small" onClick={()=>onFeed(row.datafeedId)}>Usar ID no teste de dados</button>}
   </details>)}
   {result.pageInfo&&<details className={styles.raw}><summary>Paginação</summary><pre>{JSON.stringify(result.pageInfo,null,2)}</pre></details>}
   <div className={styles.actions}><button type="button" className="btn btn-outline btn-small" onClick={copyJson}><Copy size={15}/> Copiar resposta JSON</button>{copy&&<small>{copy}</small>}</div>
   <details className={styles.raw}><summary>Resposta completa (JSON)</summary><pre>{JSON.stringify(result,null,2)}</pre></details>
  </>}
  {response.query&&<details className={styles.raw}><summary>Consulta GraphQL executada</summary><pre>{response.query}</pre></details>}
  {response.requests===1&&<div className={styles.meta}><Clock size={14}/> 1 requisição Shopee · {(response.elapsedMs/1000).toFixed(2)} s</div>}
 </div>;
}
export default function ApiTestsPanel(){
 const[forms,setForms]=useState(()=>Object.fromEntries(operations.map(o=>[o.id,o.date?{start:today(),end:today(),dateType:'purchase'}:{}])));
 const[opened,setOpened]=useState({});
 const[results,setResults]=useState({});
 const[busy,setBusy]=useState(null);
 const change=(id,key,value)=>setForms(old=>({...old,[id]:{...old[id],[key]:value}}));
 async function run(id,override){
  if(busy)return;
  setBusy(id);setResults(old=>({...old,[id]:null}));
  try{
   const res=await fetch('/api/admin/shopee/api-tests',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({operation:id,input:override||forms[id]}),cache:'no-store'});
   const data=await res.json();
   const submitted=override||forms[id];
   setResults(old=>({...old,[id]:res.ok?{...data,submitted:{...submitted,asOf:submitted.asOf||data.asOf}}:{...data,error:data.error||'Não foi possível consultar.'}}));
  }catch{setResults(old=>({...old,[id]:{error:'Não foi possível acessar o servidor. Tente novamente.'}}))}
  finally{setBusy(null)}
 }
 function useFeed(id){change('getItemFeedData','datafeedId',id);change('getItemFeedData','offset','0');setOpened(old=>({...old,getItemFeedData:true}));document.getElementById('api-test-getItemFeedData')?.scrollIntoView({block:'start',behavior:'smooth'});}
 return <div className={styles.panel}>
  <section className={'admin-card '+styles.hero}>
   <span className={styles.kicker}><FlaskConical size={18}/> LABORATÓRIO SHOPEE</span>
   <h2>Testes de API</h2>
   <p>Experimente cada operação separadamente, sem afetar o site.</p>
   <div className={styles.chips}><span>9 operações</span><span>Atualização manual</span><span>Sem gravar resultados</span></div>
   <p className="footnote">Cada teste faz uma única consulta à Shopee. Amostras limitadas a 5 registros por página, quando aplicável. O login existente continua protegido.</p>
   <a href="https://open-api.affiliate.shopee.com.br/explorer/v2" target="_blank" rel="noreferrer" className="subtle-link">Documentação oficial ↗</a>
  </section>
  {operations.map((o,i)=>{const Icon=o.icon;const result=results[o.id];const active=opened[o.id]||false;const values=forms[o.id];return <section className={'admin-card '+styles.card} key={o.id} id={'api-test-'+o.id}>
   <button type="button" className={styles.heading} aria-expanded={active} onClick={()=>setOpened(old=>({...old,[o.id]:!old[o.id]}))}>
    <span className={styles.icon}><Icon size={22}/></span><span className={styles.title}><small>{String(i+1).padStart(2,'0')} · {o.id}</small><b>{o.title}</b></span>{result&&<span className={result.error?styles.bad:styles.ok}>{result.error?'Erro':'Respondido'}</span>}<ChevronDown size={19} style={{transform:active?'rotate(180deg)':'none',flexShrink:0}}/>
   </button>
   <p className={styles.desc}>{o.desc}</p>
   {active&&<><form className={styles.form} onSubmit={e=>{e.preventDefault();run(o.id)}}>
    <div className={styles.inputGrid}>{o.fields.map(f=><label key={f.name}>{f.label}{f.type==='select'?<select value={values[f.name]||''} onChange={e=>change(o.id,f.name,e.target.value)}><option value="">Padrão da API</option>{f.options.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select>:f.type==='textarea'?<textarea rows={4} value={values[f.name]||''} placeholder={f.placeholder} onChange={e=>change(o.id,f.name,e.target.value)}/>:<input type={f.type} value={values[f.name]||''} placeholder={f.placeholder} min={f.name==='offset'?0:f.type==='number'?1:undefined} onChange={e=>change(o.id,f.name,e.target.value)}/>}</label>)}</div>
    <button className="btn btn-primary" disabled={!!busy} type="submit"><Play size={16}/>{busy===o.id?'Consultando Shopee...':'Executar teste'}</button>
   </form><Result response={result} operation={o.id} onFeed={useFeed}/>
   {result?.result?.pageInfo?.hasMore&&<button type="button" className="btn btn-outline btn-small" disabled={!!busy} onClick={()=>{const next=String(Number(result.result.pageInfo.offset)+Number(result.result.pageInfo.limit));const input={...result.submitted,offset:next};change(o.id,'offset',next);run(o.id,input)}}>Próxima amostra</button>}
   {result?.result?.pageInfo?.hasNextPage&&['productOfferV2','shopOfferV2','shopeeOfferV2'].includes(o.id)&&<button type="button" className="btn btn-outline btn-small" disabled={!!busy} onClick={()=>{const next=String(Number(result.result.pageInfo.page||values.page||1)+1);const input={...result.submitted,page:next};change(o.id,'page',next);run(o.id,input)}}>Próxima página</button>}
   {result?.result?.pageInfo?.hasNextPage&&['conversionReport','validatedReport'].includes(o.id)&&result.result.pageInfo.scrollId&&<button type="button" className="btn btn-outline btn-small" disabled={!!busy} onClick={()=>run(o.id,{...result.submitted,scrollId:result.result.pageInfo.scrollId})}>Próxima página (cursor de 30 s)</button>}
   </>}
  </section>})}
 </div>;
}

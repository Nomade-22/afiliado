'use client';
import {useEffect,useState} from 'react';
import SalesPanel from './SalesPanel';
import AffiliateLinksPanel from './AffiliateLinksPanel';
import StorefrontPanel from './StorefrontPanel';
import BannerPanel from './BannerPanel';
import OfferEditor from './OfferEditor';
import CampaignAdminPanel from './CampaignAdminPanel';
import CatalogActionsPanel from './CatalogActionsPanel';
import DiscoverProductsPanel from './DiscoverProductsPanel';
import ScraplingTestPanel from './ScraplingTestPanel';
import ApiTestsPanel from './ApiTestsPanel';
import {actualSubIdIsCurrent} from '../lib/subid-format';
import {LayoutDashboard,Package,Tag,Star,Settings,PlugZap,LogOut,Plus,RefreshCw,Search,Save,Trash2,ExternalLink,Eye,EyeOff,ShieldCheck,AlertCircle,CheckCircle2,MessageCircle,ArrowLeft,Menu,X,MousePointerClick,Link2,Image as ImageIcon,Pencil,Compass,FlaskConical} from 'lucide-react';
const TABS=[['dashboard',LayoutDashboard,'Visão geral'],['ofertas',Package,'Produtos e ofertas'],['descobrir',Compass,'Importar produtos'],['scrapling-teste',RefreshCw,'Atualização Shopee'],['visual',ImageIcon,'Personalização do site'],['campanhas',Tag,'Promoções e cupons'],['vendas',MousePointerClick,'Vendas e cliques'],['links',Link2,'Links de afiliado'],['api-testes',FlaskConical,'Testes de API'],['config',Settings,'Configurações']];
const SUBTABS={
 ofertas:[['ofertas','Catálogo'],['manual','Cadastrar manualmente']],
 descobrir:[['descobrir','Descobrir produtos'],['vitrine','Minha Vitrine'],['busca-simples','Busca simples']],
 config:[['config','Identidade e canais'],['integracao','Integrações e diagnóstico']]
};
const mainTab=tab=>Object.keys(SUBTABS).find(key=>SUBTABS[key].some(([id])=>id===tab))||tab;
const brl=n=>Number(n||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const cats=['Casa','Beleza','Moda','Eletrônicos','Utilidades','Infantil','Outros'];
export default function AdminPanel(){
 const[tab,setTab]=useState('dashboard'),[offers,setOffers]=useState([]),[config,setConfig]=useState(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(null),[form,setForm]=useState({title:'',category:'Casa',price:'',oldPrice:'',image:'',url:'',featured:false}),[keyword,setKeyword]=useState(''),[search,setSearch]=useState(''),[mobileMenu,setMobileMenu]=useState(false),[preview,setPreview]=useState([]),[selected,setSelected]=useState([]),[page,setPage]=useState(1),[hasNextPage,setHasNextPage]=useState(false),[linkOrigin,setLinkOrigin]=useState(''),[linkItemId,setLinkItemId]=useState(''),[editingOffer,setEditingOffer]=useState(null),[importProgress,setImportProgress]=useState(null);
 async function load(){
  const [a,b]=await Promise.allSettled([
    fetch('/api/admin/offers',{cache:'no-store'}),
    fetch('/api/admin/settings',{cache:'no-store'})
  ]);
  const offersRes=a.status==='fulfilled'?a.value:null;
  const settingsRes=b.status==='fulfilled'?b.value:null;
  if(offersRes?.status===401||settingsRes?.status===401){location.href='/adm/login';return}
  const offersData=offersRes?.ok?await offersRes.json().catch(()=>({})):{};
  const settingsData=settingsRes?.ok?await settingsRes.json().catch(()=>({})):{};
  setOffers(offersData.offers||[]);
  setConfig({
    settings:{},
    shopeeConfigured:false,
    databaseConfigured:false,
    ...settingsData,
    databaseError:settingsData.databaseError||(!offersRes?.ok?'Banco Neon indisponível. A pesquisa Shopee continua funcionando.':null)
  });
 }
 useEffect(()=>{load().catch(()=>setMessage({type:'error',text:'Erro ao carregar dados do painel.'}))},[]);
 useEffect(()=>{
  let pending=false;
  try{pending=Boolean(sessionStorage.getItem('vivi-pending-capture-v1'))}catch{}
  if(window.location.hash.startsWith('#teste-importacao')||pending)setTab('scrapling-teste');
 },[]);
 async function run(action){setBusy(true);setMessage(null);try{const result=await action();setMessage({type:'ok',text:result||'Alterações salvas com sucesso.'});await load()}catch(e){setMessage({type:'error',text:e.message})}finally{setBusy(false)}}
 async function api(path,options={}){let resp=await fetch(path,{...options,headers:{'Content-Type':'application/json',...options.headers}}),d=await resp.json();if(!resp.ok)throw Error(d.error||'Não foi possível concluir');return d}
 async function findShopee(nextPage=1){
  setBusy(true);setMessage(null);
  try{
    const d=await api('/api/admin/shopee/preview',{
      method:'POST',body:JSON.stringify({keyword,limit:24,page:nextPage})
    });
    setPreview(d.offers||[]);
    setPage(d.page||nextPage);
    setHasNextPage(Boolean(d.hasNextPage));
    setSelected([]);
    setMessage({type:'ok',text:(d.offers||[]).length+' produtos encontrados na página '+(d.page||nextPage)+'.'});
  }catch(e){setMessage({type:'error',text:e.message})}
  finally{setBusy(false)}
 }
 function isImportedFromShopee(item){
   return offers.some(o=>o.id===item.id
     ||(item.itemId&&o.itemId===item.itemId&&o.shopId===item.shopId)
     ||(item.productLink&&o.productLink===item.productLink));
 }
 async function importShopeeSelected(ids){
  if(!ids.length)return;
  setBusy(true);setMessage(null);
  let imported=0,skipped=0,done=0;
  setImportProgress({done:0,total:ids.length});
  try{
   for(let i=0;i<ids.length;i+=8){
    const batch=ids.slice(i,i+8);
    const d=await api('/api/admin/sync',{method:'POST',
      body:JSON.stringify({keyword,limit:24,page,ids:batch})});
    imported+=d.imported??d.count??0;
    skipped+=d.skipped??0;
    if((d.errors||[]).length){throw Error(d.errors.map(x=>x.message).slice(0,2).join(' | '))}
    done+=batch.length;
    setImportProgress({done,total:ids.length});
    await load();
   }
   setSelected([]);
   setMessage({type:'ok',text:imported+' novos importados, '+skipped+' já cadastrados/ignorados. Revise na aba Produtos e ofertas.'});
  }catch(e){
   setMessage({type:'error',text:'Importação parcial: '+done+' de '+ids.length+' processados. '+e.message});
   await load();
  }finally{setBusy(false)}
 }
 async function renewAllProductLinks(){
  const legacy=offers.filter(x=>x.internalCode&&!actualSubIdIsCurrent(x.internalCode,x.affiliateSubIds,x.affiliateStatus));
  if(!legacy.length){
   setMessage({type:'ok',text:'Todos os produtos já têm o código interno no Sub ID.'});
   return;
  }
  if(!window.confirm('Converter '+legacy.length+' link(s) com os códigos internos de cada produto? Links anteriores serão substituídos somente se a Shopee confirmar a conversão.')){
   return;
  }
  setBusy(true);setMessage(null);let done=0,failed=[],processed=0;
  setImportProgress({done:0,total:legacy.length});
  const convert=async offer=>{
   try{
    await api('/api/admin/offers/'+encodeURIComponent(offer.id)+'/affiliate-link',{method:'POST'});
    done++;
    return true;
   }catch(e){
    failed.push(offer.internalCode+': '+e.message.slice(0,90));
    return false;
   }finally{
    processed++;
    setImportProgress({done:processed,total:legacy.length});
   }
  };
  try{
   // Uma conversão isolada confirma que o padrão de Sub ID é aceito antes
   // de enviar dezenas de chamadas para a Shopee.
   const first=await convert(legacy[0]);
   if(first){
    for(let i=1;i<legacy.length;i+=3){
     await Promise.all(legacy.slice(i,i+3).map(convert));
    }
   }else{
    failed.push('Interrompido após falha no primeiro produto; nenhuma conversão em massa foi tentada.');
   }
   await load();
   setMessage({type:failed.length?'error':'ok',
    text:done+' link(s) confirmados com código interno. '+(failed.length?
     failed.length+' aviso(s): '+failed.slice(0,3).join(' | '):
     'Todos os Sub IDs foram aceitos pela Shopee.')});
  }finally{setBusy(false)}
 }
 function updateOffer(id,k,value){run(async()=>{await api('/api/admin/offers/'+encodeURIComponent(id),{method:'PATCH',body:JSON.stringify({[k]:value})});return 'Oferta atualizada.'})}
 function deleteOffer(id){if(!window.confirm('Remover essa oferta definitivamente?'))return;run(async()=>{await api('/api/admin/offers/'+encodeURIComponent(id),{method:'DELETE'});return 'Oferta removida.'})}
 const filtered=offers.filter(o=>[o.title,o.internalCode,o.category].some(value=>String(value||'').toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR'))));const active=offers.filter(o=>o.active);const clickTotal=offers.reduce((a,o)=>a+(o.clicks||0),0);
 return <div className="admin-shell">{mobileMenu&&<button className="admin-backdrop" type="button" aria-label="Fechar menu" onClick={()=>setMobileMenu(false)}/>}<aside className={'admin-side '+(mobileMenu?'side-open':'')}><div className="admin-logo"><span className="logo-mark">♥</span><span>Ofertas da <em>Vivi</em><small>Painel Administrativo</small></span></div><div className="admin-nav">{TABS.map(([key,Icon,label])=><button key={key} className={mainTab(tab)===key?'selected':''} aria-current={mainTab(tab)===key?'page':undefined} onClick={()=>{setTab(key);setMobileMenu(false);setMessage(null)}}><Icon size={18}/>{label}</button>)}</div><div className="admin-bottom"><a href="/" target="_blank"><ExternalLink size={18}/> Visualizar site</a><button onClick={async()=>{await fetch('/api/admin/logout',{method:'POST'});location.href='/adm/login'}}><LogOut size={18}/> Sair do painel</button></div></aside><div className="admin-main"><header className="admin-top"><button className="mobile-menu" onClick={()=>setMobileMenu(!mobileMenu)}>{mobileMenu?<X/>:<Menu/>}</button><div><span>Painel administrativo</span><h1>{TABS.find(x=>x[0]===mainTab(tab))?.[2]}</h1></div><div className="admin-top-right"><span className="status-dot"/> Acesso protegido</div></header><div className="admin-inner">{message&&<div className={'admin-message '+(message.type==='error'?'error':'success')}>{message.type==='error'?<AlertCircle size={19}/>:<CheckCircle2 size={19}/>}<span>{message.text}</span><button aria-label="Fechar mensagem" onClick={()=>setMessage(null)}>×</button></div>}
 {SUBTABS[mainTab(tab)]&&<nav aria-label="Opções da seção" className="admin-card" style={{display:'flex',gap:8,flexWrap:'wrap',padding:12,marginBottom:16}}>{SUBTABS[mainTab(tab)].map(([id,label])=><button type="button" key={id} className={'btn btn-small '+(tab===id?'btn-primary':'btn-outline')} aria-pressed={tab===id} onClick={()=>{setTab(id);setMessage(null)}}>{label}</button>)}</nav>}
 {(tab==='dashboard')&&<><div className="stats-grid"><div className="stat-card"><span className="stat-icon orange"><Package size={23}/></span><small>Produtos cadastrados</small><strong>{offers.length}</strong></div><div className="stat-card"><span className="stat-icon pink"><Tag size={23}/></span><small>Ofertas ativas</small><strong>{active.length}</strong></div><div className="stat-card"><span className="stat-icon green"><MousePointerClick size={23}/></span><small>Cliques registrados</small><strong>{clickTotal}</strong></div></div><div className="admin-two-col"><div className="admin-card"><div className="admin-card-title"><h2>Ofertas recentes</h2><button className="subtle-link" onClick={()=>setTab('ofertas')}>Ver todas →</button></div><div className="admin-list">{offers.slice(0,6).map(o=><div className="admin-list-row" key={o.id}><img src={o.image||'/images/produto-1.webp'} alt=""/><div><strong>{o.title}</strong><small>{brl(o.price)}</small></div><span className={'admin-status '+(o.active?'on':'off')}>{o.active?'Ativa':'Inativa'}</span></div>)}{!offers.length&&<div className="no-data">Nenhuma oferta cadastrada. Conecte a Shopee ou inclua produtos manualmente.</div>}</div></div><div className="admin-card"><div className="admin-card-title"><h2>Situação do site</h2></div><div className="connection-list"><div><span>Banco de dados</span><b className={config?.databaseConfigured?'good':'muted'}>{config?.databaseConfigured?'Conectado':'Pendente'}</b></div><div><span>API Shopee</span><b className={config?.shopeeConfigured?'good':'muted'}>{config?.shopeeConfigured?'Configurada':'Pendente'}</b></div><div><span>Canal do WhatsApp</span><b className={config?.settings?.whatsapp?'good':'muted'}>{config?.settings?.whatsapp?'Configurado':'Pendente'}</b></div></div><button className="btn btn-outline btn-wide" onClick={()=>setTab('integracao')}>Configurar integrações →</button></div></div></>}
 {tab==='visual'&&<BannerPanel settings={config?.settings||{}} offers={offers} onSaved={load} onManageOffers={()=>setTab('ofertas')}/>}
 {tab==='campanhas'&&<CampaignAdminPanel settings={config?.settings||{}} onSaved={load}/>}
 {tab==='vitrine'&&<StorefrontPanel onImported={load}/>}
 {tab==='descobrir'&&<DiscoverProductsPanel offers={offers} onImported={load}/>}
 {tab==='scrapling-teste'&&<ScraplingTestPanel/>}
 {tab==='vendas'&&<SalesPanel/>}
 {tab==='api-testes'&&<ApiTestsPanel/>}
 {tab==='links'&&<AffiliateLinksPanel initialUrl={linkOrigin} initialItemId={linkItemId}/> }
 {tab==='ofertas'&&<div className="admin-card"><div className="admin-card-title"><h2>Catálogo de produtos e ofertas</h2><button className="btn btn-primary btn-small" onClick={()=>setTab('manual')}><Plus size={16}/> Nova oferta</button></div><CatalogActionsPanel offers={offers} onCompleted={load}/><div className="info-note"><button type="button" className="btn btn-outline" onClick={()=>setTab('scrapling-teste')}>Atualizar fotos e descrições com a Vivi</button></div><div className="vivi-code-repair"><div><b>Rastreamento por código interno</b><small>O código interno e o Sub ID são sempre iguais, com 10 dígitos: 2111260001. Sem sublinhado e sem letras. Os links antigos só mudam após confirmação da Shopee.</small></div><button className="btn btn-outline btn-small" disabled={busy} onClick={renewAllProductLinks}><Link2 size={16}/> Converter links antigos</button>{importProgress&&busy&&<span className="footnote">{importProgress.done}/{importProgress.total} processados</span>}</div>
 <div className="admin-search"><Search size={18}/><input placeholder="Buscar por nome, categoria ou código interno..." value={search} onChange={e=>setSearch(e.target.value)}/></div><div className="table-scroll vivi-admin-desktop-table"><table className="admin-table"><thead><tr><th>Produto</th><th>Preço</th><th>Status</th><th>Destaque</th><th>Cliques</th><th>Ações</th></tr></thead><tbody>{filtered.map(o=><tr key={o.id}><td><div className="table-prod"><img src={o.image||'/images/produto-1.webp'} alt=""/><span>{o.title}<small>{o.category} {o.internalCode?'· '+o.internalCode:''}</small><small>{o.internalCode&&!actualSubIdIsCurrent(o.internalCode,o.affiliateSubIds,o.affiliateStatus)?'⚠ Sub ID antigo — converter':''}</small>{o.origin==='shopee'&&<small>{o.affiliateSubIds?.length?'Sub IDs: '+o.affiliateSubIds.join(' · '):'Link da API Shopee · sem Sub IDs personalizados'}</small>}</span></div></td><td>{o.price==null?'Preço na Shopee':brl(o.price)}</td><td><button className={'toggle-pill '+(o.active?'on':'off')} disabled={busy} onClick={()=>updateOffer(o.id,'active',!o.active)}>{o.active?'Ativa':'Inativa'}</button></td><td><button className={'icon-toggle '+(o.featured?'chosen':'')} disabled={busy} onClick={()=>updateOffer(o.id,'featured',!o.featured)} title="Alternar destaque"><Star size={19} fill={o.featured?'currentColor':'none'}/></button></td><td>{o.clicks||0}</td><td><button className="icon-toggle" disabled={busy} onClick={()=>setEditingOffer(o)} title="Editar nome, preço, imagem e categoria"><Pencil size={18}/></button><button className="icon-toggle" disabled={busy} onClick={()=>run(async()=>{const d=await api('/api/admin/offers/'+encodeURIComponent(o.id)+'/affiliate-link',{method:'POST'});return d.message})} title="Gerar novo link de afiliado com Sub IDs"><Link2 size={18}/></button><button className="icon-toggle danger" disabled={busy} onClick={()=>deleteOffer(o.id)} title="Excluir"><Trash2 size={18}/></button></td></tr>)}</tbody></table>{!filtered.length&&<div className="no-data">Nenhum produto encontrado.</div>}</div>
<div className="vivi-admin-mobile-list">
{filtered.map(o=><article className="vivi-admin-offer-card" key={o.id}>
 <img src={o.image||'/images/produto-1.webp'} alt=""/>
 <div><h3>{o.title}</h3><small>{o.category} · {o.active?'Publicada':'Inativa'} {o.internalCode?'· '+o.internalCode:''}</small>{o.internalCode&&!actualSubIdIsCurrent(o.internalCode,o.affiliateSubIds,o.affiliateStatus)&&<small style={{color:'#b35332'}}>⚠ Link com Sub ID antigo</small>}
 <strong>{o.price==null?'Preço na Shopee':brl(o.price)}</strong>
 <div className="vivi-admin-offer-actions">
  <button className="btn btn-primary btn-small" disabled={busy} onClick={()=>setEditingOffer(o)}><Pencil size={15}/> Editar</button>
  <button className="btn btn-outline btn-small" disabled={busy} onClick={()=>updateOffer(o.id,'active',!o.active)}>{o.active?'Desativar':'Ativar'}</button>
  <button className="btn btn-outline btn-small" disabled={busy} onClick={()=>updateOffer(o.id,'featured',!o.featured)}><Star size={15}/> {o.featured?'Destaque ✓':'Destacar'}</button>
  <button className="btn btn-outline btn-small" disabled={busy} onClick={()=>run(async()=>{const d=await api('/api/admin/offers/'+encodeURIComponent(o.id)+'/affiliate-link',{method:'POST'});return d.message})}><Link2 size={15}/> Link</button>
 </div></div>
</article>)}
{!filtered.length&&<div className="no-data">Nenhuma oferta encontrada.</div>}
</div></div>}
 {tab==='integracao'&&<div className="admin-two-col">
<div className="admin-card"><div className="admin-card-title"><h2><PlugZap size={22}/> Integração Shopee</h2></div>
<p className="muted-text">As credenciais ficam exclusivamente nas variáveis Secret da Vercel. Nunca serão salvas no banco de ofertas ou enviadas ao navegador.</p>
<button type="button" className="btn btn-outline btn-wide" style={{marginBottom:18}} onClick={()=>setTab("descobrir")}><Compass size={18}/> Importar produtos →</button>
<button type="button" className="btn btn-outline btn-wide" style={{marginBottom:18}} onClick={()=>setTab("links")}><Link2 size={18}/> Converter links e adicionar Sub IDs →</button>

<div className="connection-list"><div><span>API Shopee</span><b className={config?.shopeeConfigured?'good':'muted'}>{config?.shopeeConfigured?'Configurada na Vercel':'Pendente'}</b></div><div><span>Banco Neon</span><b className={config?.databaseConfigured?'good':'muted'}>{config?.databaseConfigured?'Conectado':'Pendente'}</b></div></div>

<button className="btn btn-outline btn-wide" disabled={busy} onClick={()=>run(async()=>{let d=await api('/api/admin/shopee/test',{method:'POST'});return d.message})}><ShieldCheck size={17}/> Testar conexão com Shopee</button>

<button type="button" className="btn btn-outline btn-wide" disabled={busy} onClick={()=>run(async()=>{const d=await api('/api/admin/database-health');if(!d.connected)throw Error(d.message);return 'Banco Neon conectado e pronto para importar.'})}>Verificar conexão Neon e importação</button>
<details style={{marginTop:16}}><summary style={{cursor:"pointer",fontWeight:700}}>Ferramentas técnicas e diagnóstico avançado</summary><p className="footnote">As credenciais permanecem na Vercel. Não compartilhe segredos.</p><a href="/adm/teste-shopee" className="btn btn-outline btn-wide" style={{marginTop:10}}>Laboratório API Shopee →</a><a href="/adm/teste-neon" className="btn btn-outline btn-wide" style={{marginTop:10}}>Diagnóstico completo do Neon →</a></details>{config?.databaseError&&<p className="footnote" style={{color:"#b83d25"}}>⚠️ {config.databaseError} A busca pela API Shopee pode continuar normalmente.</p>}</div>
<div className="admin-card"><h2>Ajuda de configuração</h2><details><summary style={{cursor:"pointer",fontWeight:700}}>Como configurar ou recuperar a integração</summary><ol className="steps"><li>Solicite acesso à Open API da Shopee.</li><li>Adicione App ID e Secret como Secret na Vercel.</li><li>Cadastre DATABASE_URL do Neon.</li><li>Faça Redeploy, teste a conexão e pesquise os produtos.</li><li>Importe os escolhidos e ative-os na aba Produtos e ofertas.</li></ol><p className="footnote">O ADM precisa de ADMIN_PASSWORD e SESSION_SECRET.</p></details><a href="https://affiliate.shopee.com.br/open_api" target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-wide">Portal Shopee Afiliados <ExternalLink size={16}/></a></div></div>}
 {tab==='busca-simples'&&<div className="admin-card"><div className="admin-card-title"><h2><Search size={22}/> Pesquisar produtos na Shopee</h2></div>
<p className="muted-text">Encontre produtos, selecione os que deseja e importe para revisão. Nenhum produto é publicado automaticamente.</p>
<label className="admin-label">Palavra-chave</label><input className="admin-input" placeholder="Ex.: sandália, vestido, air fryer" value={keyword} onChange={e=>setKeyword(e.target.value)}/>
<div className="shopee-actions"><button className="btn btn-primary" disabled={busy} onClick={()=>findShopee(1)}><Search size={17}/> Buscar produtos</button></div>
{preview.length>0&&<><div className="shopee-preview"><div className="shopee-preview-bar"><label><input type="checkbox" checked={selected.length>0&&selected.length===preview.filter(x=>!isImportedFromShopee(x)).length} onChange={e=>setSelected(e.target.checked?preview.filter(x=>!isImportedFromShopee(x)).map(x=>x.id):[])}/> Selecionar todos novos</label><span>{selected.length} selecionados</span></div>{preview.map(x=><label className="shopee-result" key={x.id}><input type="checkbox" disabled={isImportedFromShopee(x)} checked={selected.includes(x.id)} onChange={e=>setSelected(e.target.checked?[...selected,x.id]:selected.filter(id=>id!==x.id))}/><img alt="" src={x.image||'/images/produto-1.webp'}/><div><strong>{x.title}</strong><small>{isImportedFromShopee(x)?'✓ Já cadastrado · ':''}{x.shopName||'Loja Shopee'} · Comissão indicada: {x.commissionRate!==null&&x.commissionRate!==undefined?(Number(x.commissionRate)*100).toLocaleString('pt-BR',{maximumFractionDigits:1})+'%':'não informada'}</small><small>Vendas: {x.sales??'—'} · Avaliação: {x.ratingStar??'—'}{x.priceMax>x.price?' · Até '+brl(x.priceMax):''}</small></div><b>{brl(x.price)}</b><button type="button" className="btn btn-outline btn-small" onClick={e=>{e.preventDefault();e.stopPropagation();setLinkOrigin(x.productLink||x.url);setLinkItemId(x.itemId||'');setTab('links')}}>Gerar link</button></label>)}</div>
<div className="shopee-actions"><button className="btn btn-primary" disabled={busy||!selected.length} onClick={()=>importShopeeSelected(selected)}><Package size={17}/> Importar {selected.length} selecionados</button><button className="btn btn-outline" disabled={busy||!preview.some(x=>!isImportedFromShopee(x))} onClick={()=>importShopeeSelected(preview.filter(x=>!isImportedFromShopee(x)).map(x=>x.id))}>Importar todos desta página</button></div>{importProgress&&<p className="footnote">Importação pesquisada: {importProgress.done} de {importProgress.total} processados.</p>}

<div className="shopee-actions" style={{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap'}}>
<button className="btn btn-outline" disabled={busy||page<=1} onClick={()=>findShopee(page-1)}>← Anterior</button>
<span style={{fontWeight:700}}>Página {page}</span>
<button className="btn btn-outline" disabled={busy||!hasNextPage} onClick={()=>findShopee(page+1)}>Próxima →</button>
</div></>}
{!preview.length&&<p className="footnote">Os resultados aparecerão aqui após a pesquisa.</p>}
<p className="footnote">Os produtos são salvos inicialmente inativos. A importação tenta gerar links com Sub IDs compactos; se a Shopee rejeitar os identificadores, usa um link aceito por sua API de afiliados e informa quando não há Sub IDs. Ative os produtos na aba Produtos e ofertas após revisar.</p>
</div>}
 {tab==='manual'&&<div className="admin-card"><div className="admin-card-title"><h2><Plus size={20}/> Cadastrar oferta manual</h2></div><form className="admin-form" onSubmit={e=>{e.preventDefault();run(async()=>{await api('/api/admin/offers',{method:'POST',body:JSON.stringify(form)});setForm({title:'',category:'Casa',price:'',oldPrice:'',image:'',url:'',featured:false});return 'Oferta cadastrada!'})}}><label>Nome do produto<input required value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="Ex.: Vestido midi feminino"/></label><label>Categoria<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{cats.map(c=><option key={c}>{c}</option>)}</select></label><div className="inline-fields"><label>Preço atual (R$)<input type="number" min="0.01" step="0.01" required value={form.price} onChange={e=>setForm({...form,price:e.target.value})}/></label><label>Preço antigo (R$)<input type="number" min="0" step="0.01" value={form.oldPrice} onChange={e=>setForm({...form,oldPrice:e.target.value})}/></label></div><label>URL da imagem (HTTPS)<input value={form.image} onChange={e=>setForm({...form,image:e.target.value})} placeholder="https://..."/></label><label>URL do produto Shopee (a API vai gerar seu link de afiliado)<input required value={form.url} onChange={e=>setForm({...form,url:e.target.value})} placeholder="https://shopee..."/></label><label className="check-label"><input type="checkbox" checked={form.featured} onChange={e=>setForm({...form,featured:e.target.checked})}/> Exibir em destaque</label><button className="btn btn-primary btn-wide" disabled={busy||!config?.databaseConfigured}><Save size={17}/> Converter link e salvar oferta</button>{!config?.databaseConfigured&&<p className="footnote">É preciso conectar o Neon para habilitar o cadastro.</p>}</form></div>}
 {tab==='config'&&<div className="admin-card"><div className="admin-card-title"><h2><Settings size={20}/> Identidade e canais</h2></div><form className="admin-form" onSubmit={e=>{e.preventDefault();run(async()=>{await api('/api/admin/settings',{method:'POST',body:JSON.stringify(config.settings)});return 'Configurações atualizadas.'})}}><label>Canal WhatsApp (link de convite)<input value={config?.settings?.whatsapp||''} onChange={e=>setConfig({...config,settings:{...config.settings,whatsapp:e.target.value}})} placeholder="https://whatsapp.com/channel/..."/></label><label>Instagram<input value={config?.settings?.instagram||''} onChange={e=>setConfig({...config,settings:{...config.settings,instagram:e.target.value}})} placeholder="https://instagram.com/..."/></label><label>TikTok<input value={config?.settings?.tiktok||''} onChange={e=>setConfig({...config,settings:{...config.settings,tiktok:e.target.value}})} placeholder="https://www.tiktok.com/@..."/></label><label>Telegram (canal ou grupo)<input type="url" value={config?.settings?.telegram||''} onChange={e=>setConfig({...config,settings:{...config.settings,telegram:e.target.value}})} placeholder="https://t.me/seu_canal"/><small style={{color:'#76808a',fontWeight:400}}>O ícone do Telegram no rodapé abre este link. Deixe em branco se ainda não tiver canal.</small></label><label>Mensagem de abertura<input value={config?.settings?.heroSubtitle||''} onChange={e=>setConfig({...config,settings:{...config.settings,heroSubtitle:e.target.value}})}/></label><button className="btn btn-primary btn-wide" disabled={busy||!config?.databaseConfigured}><Save size={17}/> Salvar configurações</button></form><div className="info-note"><ShieldCheck size={19}/><p>O painel não fica no menu público. O endereço de acesso é <strong>/adm</strong> e exige senha.</p></div></div>}
 </div></div>{editingOffer&&<OfferEditor key={editingOffer.id} offer={editingOffer} onClose={()=>setEditingOffer(null)} onSaved={load}/>}</div>
}

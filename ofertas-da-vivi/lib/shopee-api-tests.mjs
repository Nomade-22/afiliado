// Isolated manual tests. Only known GraphQL operations and fields, no database writes.
const PAGE='page limit hasNextPage scrollId';
const PRODUCT='itemId shopId productName shopName shopType imageUrl productLink offerLink price priceMin priceMax priceDiscountRate sales ratingStar productCatIds commission commissionRate sellerCommissionRate shopeeCommissionRate appNewRate appExistRate webNewRate webExistRate periodStartTime periodEndTime';
const SHOP='shopId shopName ratingStar shopType imageUrl originalLink offerLink commissionRate sellerCommCoveRatio remainingBudget periodStartTime periodEndTime bannerInfo { count banners { fileName imageHeight imageWidth imageSize imageUrl } }';
const CAMPAIGN='offerName offerType categoryId collectionId commissionRate imageUrl offerLink originalLink periodStartTime periodEndTime';
const REPORT='clickTime purchaseTime conversionId shopeeCommissionCapped sellerCommission totalCommission netCommission buyerType utmContent device productType referrer mcnManagementFeeRate mcnManagementFee mcnContractId linkedMcnName orders { orderId shopType orderStatus items { shopId shopName completeTime promotionId modelId itemId itemName itemPrice displayItemStatus actualAmount refundAmount qty imageUrl itemTotalCommission itemSellerCommission itemSellerCommissionRate itemShopeeCommissionCapped itemShopeeCommissionRate itemNotes globalCategoryLv1Name globalCategoryLv2Name globalCategoryLv3Name fraudStatus fraudReason attributionType channelType campaignPartnerName campaignType } }';
const clean=(v,max=100)=>String(v??'').trim().slice(0,max);
const quoted=(v)=>JSON.stringify(v);
function numeric(v,label,{required=false,max=9223372036854775807n,min=1n}={}){
 const s=clean(v,30);
 if(!s&&!required)return null;
 if(!/^\d{1,19}$/.test(s)||BigInt(s)<min||BigInt(s)>max)throw Error(label+' inválido.');
 return BigInt(s).toString();
}
function add(args,key,value){if(value!==null&&value!==undefined&&value!=='')args.push(key+': '+value);}
function option(v,values,label){const s=clean(v);if(!s)return null;if(!values.includes(s))throw Error(label+' inválido.');return s;}
function text(v,max=100){const s=clean(v,max);return s?quoted(s):null;}
function link(v){
 const s=clean(v,2000);
 let u;try{u=new URL(s)}catch{throw Error('Informe um link HTTPS válido da Shopee.')}
 if(u.protocol!=='https:'||u.username||u.password||u.port||!['shopee.com.br','shopee.com','shopee.ee','shope.ee'].some(d=>u.hostname===d||u.hostname.endsWith('.'+d)))throw Error('Use apenas links HTTPS da Shopee.');
 return s;
}
function subIds(v){
 const list=clean(v,250).split(',').map(s=>s.trim()).filter(Boolean);
 if(list.length>5||list.some(s=>! /^[a-zA-Z0-9_-]{1,40}$/.test(s)))throw Error('Use até 5 Sub IDs, separados por vírgula.');
 return list;
}
function range(start,end,now){
 const make=(v)=>{const s=clean(v);if(!/^\d{4}-\d{2}-\d{2}$/.test(s))throw Error('Informe as datas inicial e final.');
 const t=Date.parse(s+'T00:00:00-03:00');if(!Number.isFinite(t)||new Date(t-3*3600000).toISOString().slice(0,10)!==s)throw Error('Data inválida.');return Math.floor(t/1000);};
 const a=make(start),b=Math.min(make(end)+86399,Math.floor(now/1000));
 if(b<a||b-a>30*86400)throw Error('Escolha um período de até 30 dias, sem datas futuras.');
 return [a,b];
}
export const API_TEST_OPERATIONS=['productOfferV2','shopOfferV2','shopeeOfferV2','conversionReport','validatedReport','listItemFeeds','getItemFeedData','generateShortLink','generateBatchShortLink'];
export function buildApiTest(operation,input={},now=Date.now()){
 if(!API_TEST_OPERATIONS.includes(operation))throw Error('Operação desconhecida.');
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Parâmetros inválidos.');
 const args=[];
 const id=(k,label,required=false)=>add(args,k,numeric(input[k],label,{required}));
 const txt=(k,max)=>add(args,k,text(input[k],max));
 const opt=(k,values,label=k)=>add(args,k,option(input[k],values,label));
 const page=()=>{add(args,'page',numeric(input.page||1,'Página',{max:1000n}));add(args,'limit','5');};
 const reportPage=()=>{add(args,'limit','5');txt('scrollId',1024);};
 const query=(fields,mutation=false)=>`${mutation?'mutation ':''}{ ${operation}${args.length?'('+args.join(', ')+')':''} { ${fields} } }`;
 const nodes=(fields)=>query('nodes { '+fields+' } pageInfo { '+PAGE+' }');
 switch(operation){
 case 'productOfferV2':
  txt('keyword');id('itemId','ID do produto');id('shopId','ID da loja');id('productCatId','Categoria');
  opt('listType',['0','1','2','3','4','5','6']);id('matchId','ID de correspondência');
  opt('sortType',['1','2','3','4','5']);opt('isAMSOffer',['true','false']);opt('isKeySeller',['true','false']);
  page();return nodes(PRODUCT);
 case 'shopOfferV2':
  txt('keyword');id('shopId','ID da loja');opt('sortType',['1','2','3']);opt('isKeySeller',['true','false']);page();return nodes(SHOP);
 case 'shopeeOfferV2':
  txt('keyword');opt('sortType',['1','2']);page();return nodes(CAMPAIGN);
 case 'conversionReport':{
  const snapshot=Number(input.asOf);
  const asOf=Number.isSafeInteger(snapshot)&&snapshot>0&&snapshot<=now&&now-snapshot<=300000?snapshot:now;
  const [start,end]=range(input.start,input.end,asOf);
  const dateType=option(input.dateType,['purchase','complete'],'Tipo de data')||'purchase';
  add(args,dateType+'TimeStart',start);add(args,dateType+'TimeEnd',end);
  id('productId','ID do produto');id('shopId','ID da loja');txt('orderId');txt('productName');txt('shopName');
  opt('orderStatus',['ALL','UNPAID','PENDING','COMPLETED','CANCELLED']);opt('buyerType',['ALL','NEW','EXISTING']);opt('device',['ALL','APP','WEB']);opt('fraudStatus',['ALL','UNVERIFIED','VERIFIED','FRAUD']);opt('attributionType',['ORDERED_IN_SAME_SHOP','ORDERED_IN_DIFFERENT_SHOP']);
  reportPage();return nodes(REPORT);
 }
 case 'validatedReport':id('validationId','ID de validação',true);reportPage();return nodes(REPORT);
 case 'listItemFeeds':opt('feedMode',['FULL','DELTA']);return query('feeds { datafeedId referenceId datafeedName description totalCount date feedMode }');
 case 'getItemFeedData':{
  const feed=clean(input.datafeedId,200);if(!feed)throw Error('Informe o ID de um feed retornado pelo teste de listagem.');
  add(args,'datafeedId',quoted(feed));add(args,'offset',numeric(input.offset||0,'Offset',{min:0n,max:1000000000n}));add(args,'limit','5');
  return query('rows { columns updateType } pageInfo { offset limit totalCount hasMore }');
 }
 case 'generateShortLink':{
  const ids=subIds(input.subIds);add(args,'input','{ originUrl: '+quoted(link(input.originUrl))+', subIds: '+quoted(ids)+' }');
  return query('shortLink longLink',true);
 }
 case 'generateBatchShortLink':{
  const raw=String(input.urls??'');if(raw.length>10000)throw Error('Lista muito longa para este teste.');
  const urls=raw.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);if(!urls.length||urls.length>5)throw Error('Informe de 1 a 5 links, um por linha.');
  const ids=subIds(input.subIds);const links=urls.map(u=>'{ originUrl: '+quoted(link(u))+', subIds: '+quoted(ids)+' }');
  add(args,'input','{ links: ['+links.join(', ')+'] }');return query('total successCount links { originUrl shortLink longLink success errorMessage }',true);
 }
 }
}

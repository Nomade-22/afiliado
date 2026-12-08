// Preço oficial: nunca usar o preço de um anúncio parecido sem identificação.
const fields='itemId shopId productName imageUrl price priceMin priceMax priceDiscountRate';
const id=v=>/^\d{1,19}$/.test(String(v??''))&&BigInt(v)>0n&&BigInt(v)<=9223372036854775807n&&!(typeof v==='number'&&!Number.isSafeInteger(v))?String(v):null;
const positive=v=>{const n=Number(v);return v!==null&&v!==undefined&&v!==''&&Number.isFinite(n)&&n>0&&n<=9999999999.99?n:null};
const normalized=v=>String(v||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
function imageKey(url){try{return new URL(url).pathname.split('/').pop().replace(/(?:_tn|_webp|\.webp)$/i,'')}catch{return ''}}
export function matchPriceOffer(nodes,offer,ids){
 if(!Array.isArray(nodes))return null;
 const candidates=nodes.filter(row=>id(row?.itemId)&&id(row?.shopId)&&(
  ids?String(row.itemId)===ids.itemId&&String(row.shopId)===ids.shopId:
  normalized(offer.title).length>=12&&normalized(row.productName)===normalized(offer.title)&&
  imageKey(offer.image)&&imageKey(row.imageUrl)===imageKey(offer.image)
 ));
 const keys=new Set(candidates.map(row=>String(row.shopId)+':'+String(row.itemId)));
 if(keys.size!==1)return null;
 const row=candidates.find(row=>positive(row.priceMin)||positive(row.price))||candidates[0];
 const price=positive(row.priceMin)||positive(row.price);
 const max=positive(row.priceMax);
 const discount=row.priceDiscountRate==null||row.priceDiscountRate===''?null:Number(row.priceDiscountRate);
 return {ids:{itemId:String(row.itemId),shopId:String(row.shopId)},price,
  priceMax:price!==null&&max!==null&&max>=price?max:null,
  discountRate:price!==null&&Number.isFinite(discount)&&discount>=0&&discount<=95?discount:null,
  reason:price===null?'PRICE_UNAVAILABLE':null};
}
export async function lookupVitrinePrice(offer,{query,parseIds,identify}){
 let ids=null;
 const knownItem=id(offer.item_id||offer.itemId),knownShop=id(offer.shop_id||offer.shopId);
 if(knownItem&&knownShop)ids={itemId:knownItem,shopId:knownShop};
 const links=[...new Set([offer.product_link||offer.productLink,offer.url].filter(Boolean))];
 if(!ids)for(const link of links){const found=parseIds(link);if(id(found?.itemId)&&id(found?.shopId)){ids={itemId:id(found.itemId),shopId:id(found.shopId)};break}}
 if(!ids&&links.length){try{const found=(await identify(links[0])).ids;if(id(found?.itemId)&&id(found?.shopId))ids={itemId:id(found.itemId),shopId:id(found.shopId)}}catch{}}
 const keyword=String(offer.title||'').trim().split(/\s+/).slice(0,8).join(' ').slice(0,80);
 if(!ids&&!keyword)return {ids:null,price:null,reason:'IDENTITY_UNAVAILABLE'};
 const args=ids?'itemId:'+ids.itemId+',shopId:'+ids.shopId+',page:1,limit:5':'keyword:'+JSON.stringify(keyword)+',page:1,limit:40';
 try{
  const data=await query('{productOfferV2('+args+'){nodes{'+fields+'}}}');
  return matchPriceOffer(data?.productOfferV2?.nodes,offer,ids)||{ids,price:null,reason:'NO_EXACT_MATCH'};
 }catch{return {ids,price:null,reason:'API_UNAVAILABLE'}}
}

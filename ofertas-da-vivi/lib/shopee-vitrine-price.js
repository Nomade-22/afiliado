import {shopeeQuery,hasShopeeCredentials} from './shopee';
import {parseShopeeItemIds,identifyShopeeLink} from './shopee-public-metadata';
import {lookupVitrinePrice} from './vitrine-price.mjs';
export async function getVitrinePrice(offer){
 if(!hasShopeeCredentials())return {price:null,ids:null,reason:'API_UNAVAILABLE'};
 return lookupVitrinePrice(offer,{
  query:q=>shopeeQuery(q,{timeoutMs:8000}),
  parseIds:parseShopeeItemIds,
  identify:url=>identifyShopeeLink(url,{maxRedirects:3,timeoutMs:2000})
 });
}

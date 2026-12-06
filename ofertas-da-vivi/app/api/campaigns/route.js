import {getPublicSettings} from '../../../lib/public-cache';
import {unstable_cache} from 'next/cache';
import {defaultSettings} from '../../../lib/demo';
import {getShopeeCampaigns,getShopeeFlashCampaigns} from '../../../lib/shopee-campaigns';
import {isShopeeLink} from '../../../lib/shopee-links';

export const runtime='nodejs';
export const dynamic='force-static';
export const revalidate=1800;
export const maxDuration=25;
const headers={'X-Content-Type-Options':'nosniff'};
const cachedCampaigns=unstable_cache(async()=>Promise.all([getShopeeCampaigns(6),getShopeeFlashCampaigns(3)]),
 ['vivi-public-campaigns-v3'],{revalidate:1800});
export async function GET(){
 let settings={...defaultSettings};
 try{
  settings=await getPublicSettings();
 }catch(error){if(process.env.DATABASE_URL)throw error;}
 if(settings.campaignsEnabled==='off')return Response.json({enabled:false,links:[],offers:[],flashOffers:[]},{headers});
 const links=[
  {id:'flash',title:settings.flashSaleLabel||'Ofertas relâmpago',
   url:settings.flashSaleUrl,description:'Confira as ofertas disponíveis na Shopee.'},
  {id:'coupon',title:settings.couponLabel||'Cupons da Shopee',
   url:settings.couponUrl,description:'Consulte os cupons disponíveis e suas regras na Shopee.'}
 ].filter(item=>isShopeeLink(item.url));
 const [apiResult,flashResult]=settings.autoCampaigns==='on'?
  await cachedCampaigns():
  [{offers:[],warning:null},{offers:[],warning:'Campanhas automáticas desativadas.'}];
 return Response.json({enabled:true,links,offers:apiResult.offers.map(({commissionRate,...offer})=>offer),flashOffers:flashResult.offers,flashWarning:flashResult.warning,
  warning:apiResult.warning,
  note:'Campanhas da API são ofertas de divulgação, não necessariamente ofertas relâmpago ou cupons individuais. Validade e benefícios devem ser confirmados na Shopee.'
 },{headers});
}

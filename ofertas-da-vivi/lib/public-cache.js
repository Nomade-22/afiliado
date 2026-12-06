import {unstable_cache,revalidateTag,revalidatePath} from 'next/cache';
import {getExistingDB,mapOffer,getSettings} from './db';
import {defaultSettings} from './demo';
import {toPublicOffer,toPublicDetail} from './public-offer.mjs';
import {matchExisting,offerIdentityKeys} from './product-identity';

const CATALOG='vivi-public-catalog-v3';
const SETTINGS='vivi-public-settings-v3';
const productTag=id=>'vivi-public-product-v3:'+id;

async function database(){
 const sql=await getExistingDB();
 if(!sql)throw Error('DB_NOT_CONFIGURED');
 return sql;
}
export const getPublicSettings=unstable_cache(async()=>{
 const sql=await database();
 const stored=await getSettings(sql);
 // Só configurações explicitamente concebidas para exibição pública.
 return Object.fromEntries(Object.keys(defaultSettings).map(key=>[key,stored[key]??defaultSettings[key]]));
},[SETTINGS],{revalidate:86400,tags:[SETTINGS]});

export const getPublicCatalog=unstable_cache(async()=>{
 const sql=await database();
 const rows=await sql`SELECT * FROM vivi_offers WHERE active=true ORDER BY featured DESC,updated_at DESC LIMIT 300`;
 const seen=new Set(),offers=[];
 for(const row of rows){
  const identity={id:row.id,title:row.title,image:row.image,url:row.url,
   productLink:row.product_link,shopId:row.shop_id,itemId:row.item_id,dedupeKey:row.dedupe_key};
  if(matchExisting(identity,seen))continue;
  for(const key of offerIdentityKeys(identity))seen.add(key);
  offers.push(toPublicOffer(mapOffer(row)));
 }
 return JSON.parse(JSON.stringify(offers));
},[CATALOG],{revalidate:600,tags:[CATALOG]});

export async function getPublicProduct(id){
 if(typeof id!=='string'||!id||id.length>150)return null;
 return unstable_cache(async()=>{
  const sql=await database();
  const rows=await sql`SELECT * FROM vivi_offers WHERE id=${id} AND active=true LIMIT 1`;
  return rows.length?JSON.parse(JSON.stringify(toPublicDetail(mapOffer(rows[0])))):null;
 },[productTag(id)],{revalidate:1800,tags:[productTag(id)]})();
}

// Chamado exclusivamente após uma gravação autorizada no ADM ou sincronização.
// Não invalide o catálogo por cliques nem por consultas de visitantes.
export function invalidatePublicProducts(ids=[],{catalog=true}={}){
 try{
  if(catalog){
   revalidateTag(CATALOG,{expire:0});
   revalidatePath('/');
   revalidatePath('/api/offers');
   revalidatePath('/api/discount-offers');
  }
  for(const id of new Set(ids)){
   if(typeof id!=='string'||!id||id.length>150)continue;
   revalidateTag(productTag(id),{expire:0});
   revalidatePath('/produto/'+encodeURIComponent(id));
   revalidatePath('/api/product-info/'+encodeURIComponent(id));
  }
 }catch(error){console.error('vivi_public_cache_invalidation',String(error?.name||'ERROR'))}
}
export function invalidatePublicSettings(){
 try{
  revalidateTag(SETTINGS,{expire:0});
  revalidatePath('/');
  revalidatePath('/api/offers');
  revalidatePath('/api/campaigns');
  revalidatePath('/produto/[id]','page');
 }catch(error){console.error('vivi_settings_cache_invalidation',String(error?.name||'ERROR'))}
}

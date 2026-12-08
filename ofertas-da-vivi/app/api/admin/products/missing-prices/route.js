import {isAdmin,forbidden} from '../../../../../lib/auth';
import {getDB} from '../../../../../lib/db';
import {getVitrinePrice} from '../../../../../lib/shopee-vitrine-price';
import {invalidatePublicProducts} from '../../../../../lib/public-cache';

export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=45;
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const json=(body,status=200)=>Response.json(body,{status,headers});

export async function POST(req){
 if(!await isAdmin())return forbidden();
 const data=await req.json().catch(()=>({}));
 const ids=Array.isArray(data.ids)?[...new Set(data.ids.filter(x=>typeof x==='string'&&x.length<=150))]:[];
 if(!ids.length||ids.length>3)return json({error:'Selecione de 1 a 3 produtos por lote.'},400);
 try{
  const sql=await getDB();
  if(!sql)return json({error:'Banco indisponível.'},503);
  const rows=await sql`SELECT id,title,image,url,product_link,item_id,shop_id FROM vivi_offers
   WHERE origin='vitrine' AND (price IS NULL OR price<=0) AND id=ANY(${ids}::text[])`;
  const results=await Promise.all(rows.map(async row=>{
   const pricing=await getVitrinePrice(row);
   if(pricing.price===null)return {id:row.id,found:false,reason:pricing.reason};
   const updated=await sql`UPDATE vivi_offers SET price=${pricing.price},price_max=${pricing.priceMax},
    price_discount_rate=${pricing.discountRate},discount_checked_at=NOW(),
    updated_from_api_at=NOW(),updated_at=NOW(),item_id=COALESCE(item_id,${pricing.ids.itemId}),
    shop_id=COALESCE(shop_id,${pricing.ids.shopId})
    WHERE id=${row.id} AND origin='vitrine' AND (price IS NULL OR price<=0)
     AND title IS NOT DISTINCT FROM ${row.title} AND image IS NOT DISTINCT FROM ${row.image}
     AND url IS NOT DISTINCT FROM ${row.url} AND product_link IS NOT DISTINCT FROM ${row.product_link}
     AND item_id IS NOT DISTINCT FROM ${row.item_id} AND shop_id IS NOT DISTINCT FROM ${row.shop_id}
    RETURNING id`;
   return {id:row.id,found:updated.length>0,reason:updated.length?null:'PRODUCT_CHANGED'};
  }));
  const updated=results.filter(x=>x.found).map(x=>x.id);
  if(updated.length)invalidatePublicProducts(updated);
  return json({ok:true,updated:updated.length,missing:results.length-updated.length,skipped:ids.length-results.length,results});
 }catch{return json({error:'Não foi possível concluir a consulta de preços.'},502)}
}

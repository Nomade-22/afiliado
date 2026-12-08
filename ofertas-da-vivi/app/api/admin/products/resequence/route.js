import {isAdmin,forbidden} from '../../../../../lib/auth';
import {getDB} from '../../../../../lib/db';
import {allocateInternalCode} from '../../../../../lib/product-codes';
import {generateProductAffiliateLink} from '../../../../../lib/shopee-links';
import {invalidatePublicProducts} from '../../../../../lib/public-cache';

export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=90;
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const json=(body,status=200)=>Response.json(body,{status,headers});

export async function POST(){
 if(!await isAdmin())return forbidden();
 try{
  const sql=await getDB();
  if(!sql)return json({error:'Banco indisponível.'},503);
  // Conservar o primeiro código de cada sequência e renovar apenas os posteriores.
  const rows=await sql`WITH ranked AS (
   SELECT id,title,internal_code,affiliate_sub_ids,url,product_link,item_id,shop_id,
    row_number() OVER (PARTITION BY right(internal_code,4)
     ORDER BY substring(internal_code,5,2),substring(internal_code,3,2),left(internal_code,2),id) AS rn
   FROM vivi_offers WHERE internal_code ~ '^[0-9]{10}$'
  ) SELECT * FROM ranked WHERE rn>1 ORDER BY substring(internal_code,5,2),substring(internal_code,3,2),left(internal_code,2),internal_code LIMIT 3`;
  const results=[];
  for(const row of rows){
   try{
    const reserved=await allocateInternalCode(sql);
    const code=row.internal_code.slice(0,6)+reserved.slice(6);
    const link=await generateProductAffiliateLink(row.product_link||row.url,code,{shopId:row.shop_id,itemId:row.item_id,fallbackUrl:row.url});
    // O histórico e o novo código/URL são gravados juntos ou não são gravados.
    const saved=await sql`WITH changed AS (
     UPDATE vivi_offers SET internal_code=${code},url=${link.shortLink},affiliate_sub_ids=${link.usedSubId},
      affiliate_status='verified',affiliate_link_source='generateShortLink',updated_at=NOW()
     WHERE id=${row.id} AND internal_code=${row.internal_code} AND url IS NOT DISTINCT FROM ${row.url}
      AND affiliate_sub_ids IS NOT DISTINCT FROM ${row.affiliate_sub_ids}
     RETURNING id
    ) INSERT INTO vivi_product_code_history (old_code,offer_id,old_sub_ids,old_url,new_code)
     SELECT ${row.internal_code},id,${row.affiliate_sub_ids},${row.url},${code} FROM changed
     RETURNING offer_id`;
    if(!saved.length)throw Error('Produto alterado durante a consulta; tente novamente.');
    invalidatePublicProducts([row.id]);
    results.push({title:row.title,oldCode:row.internal_code,newCode:code,ok:true});
   }catch(error){
    results.push({title:row.title,oldCode:row.internal_code,ok:false,error:String(error?.message||'Falha na conversão').slice(0,150)});
   }
  }
  return json({ok:true,results,updated:results.filter(r=>r.ok).length});
 }catch{return json({error:'Não foi possível verificar os códigos.'},502)}
}

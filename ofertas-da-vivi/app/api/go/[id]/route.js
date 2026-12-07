import {getExistingDB,ensureDailyClickTable} from '../../../../lib/db';
import {isShopeeLink} from '../../../../lib/shopee-links';

export const dynamic='force-dynamic';
export async function GET(_req,{params}){
 try{
  const sql=await getExistingDB();
  if(!sql)return Response.json({error:'Não foi possível carregar esta oferta.'},{status:503});
  const {id}=await params;
  const rows=await sql`SELECT url FROM vivi_offers WHERE id=${id} AND active=true LIMIT 1`;
  if(!rows.length||!isShopeeLink(rows[0].url)){
    return Response.json({error:'Oferta indisponível ou link inválido.'},{status:404});
  }
  // Same two database round trips as before; both counters are updated atomically.
  // Only the existing purchase redirect performs a write, not page views.
  const recordClick=()=>sql`WITH updated AS (
    UPDATE vivi_offers SET clicks=COALESCE(clicks,0)+1 WHERE id=${id}
    RETURNING id,title,affiliate_status,internal_code,affiliate_sub_ids
   )
   INSERT INTO vivi_offer_click_days (day,offer_id,title,clicks,verified_clicks)
   SELECT (NOW() AT TIME ZONE 'America/Sao_Paulo')::date,id,title,1,
    CASE WHEN affiliate_status='verified' AND internal_code ~ '^[0-9]{10}$'
      AND internal_code=ANY(string_to_array(affiliate_sub_ids,',')) THEN 1 ELSE 0 END
   FROM updated
   ON CONFLICT (day,offer_id) DO UPDATE SET
    title=EXCLUDED.title,
    clicks=vivi_offer_click_days.clicks+1,
    verified_clicks=vivi_offer_click_days.verified_clicks+EXCLUDED.verified_clicks`;
  try{await recordClick()}catch(error){
   // During deployment before schema initialization, preserve the original purchase flow.
   if(error?.code!=='42P01')throw error;
   try{await ensureDailyClickTable(sql);await recordClick()}catch(initError){
    if(initError?.code!=='42P01'&&initError?.code!=='42501')throw initError;
    await sql`UPDATE vivi_offers SET clicks=COALESCE(clicks,0)+1 WHERE id=${id}`;
   }
  }
  return new Response(null,{status:302,headers:{Location:rows[0].url,'Cache-Control':'private, no-store'}});
 }catch{
  return Response.json({error:'Não foi possível abrir esta oferta. Tente novamente.'},{status:503});
 }
}

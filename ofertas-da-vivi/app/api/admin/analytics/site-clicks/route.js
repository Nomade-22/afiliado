import {isAdmin,forbidden} from '../../../../../lib/auth';
import {getExistingDB} from '../../../../../lib/db';

export const dynamic='force-dynamic';
export const runtime='nodejs';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const periods={
 today:{days:0,offset:0,label:'Hoje (São Paulo)'},
 yesterday:{days:1,offset:1,label:'Ontem (São Paulo)'},
 '7':{days:6,offset:0,label:'Últimos 7 dias (calendário)'},
 '30':{days:29,offset:0,label:'Últimos 30 dias (calendário)'}
};
export async function GET(req){
 if(!await isAdmin())return forbidden();
 const period=new URL(req.url).searchParams.get('period')||'today';
 if(!Object.hasOwn(periods,period))return Response.json({error:'Período inválido.'},{status:400,headers});
 const {days,offset,label}=periods[period];
 try{
  const sql=getExistingDB();
  if(!sql)throw Error('Banco indisponível.');
  const [data]=await sql`WITH grouped AS (
    SELECT d.offer_id,COALESCE(MAX(o.title),MAX(d.title)) AS title,
      SUM(d.clicks)::bigint AS clicks,SUM(d.verified_clicks)::bigint AS verified_clicks
    FROM vivi_offer_click_days d LEFT JOIN vivi_offers o ON o.id=d.offer_id
    WHERE d.day BETWEEN (NOW() AT TIME ZONE 'America/Sao_Paulo')::date - ${days}::int
      AND (NOW() AT TIME ZONE 'America/Sao_Paulo')::date - ${offset}::int
    GROUP BY d.offer_id
   )
   SELECT COALESCE((SELECT SUM(clicks) FROM grouped),0)::bigint AS total,
    COALESCE((SELECT SUM(verified_clicks) FROM grouped),0)::bigint AS verified,
    COALESCE((SELECT SUM(clicks) FROM vivi_offers),0)::bigint AS historical,
    COALESCE((SELECT json_agg(g ORDER BY g.clicks DESC,g.offer_id) FROM grouped g),'[]'::json) AS products,
    NOW() AS queried_at`;
  return Response.json({period,periodLabel:label,count:Number(data.total),
   verifiedCount:Number(data.verified),historicalCount:Number(data.historical),
   products:data.products.map(p=>({id:p.offer_id,title:p.title,clicks:Number(p.clicks),verifiedClicks:Number(p.verified_clicks)})),
   updatedAt:data.queried_at},{headers});
 }catch{
  return Response.json({error:'Não foi possível consultar os cliques no Neon. Tente novamente.'},{status:503,headers});
 }
}

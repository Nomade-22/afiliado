import {isAdmin,forbidden} from '../../../../lib/auth';
import {hasShopeeCredentials} from '../../../../lib/shopee';
import {loadSalesReport} from '../../../../lib/shopee-reports';
import {resolveSalesPeriod} from '../../../../lib/report-period';

export const dynamic='force-dynamic';
export const runtime='nodejs';
export const maxDuration=40;
const privateHeaders={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};

export async function GET(req){
 if(!await isAdmin())return forbidden();
 let range;
 try {
  const query=new URL(req.url).searchParams;
  range=resolveSalesPeriod(query.get('period')||query.get('days')||'30');
 } catch {
  return Response.json({status:'invalid_period',error:'Período inválido.'},{status:400,headers:privateHeaders});
 }
 if(!hasShopeeCredentials())return Response.json({
  status:'not_configured',error:'Cadastre SHOPEE_APP_ID e SHOPEE_APP_SECRET em Production na Vercel.'
 },{headers:privateHeaders,status:503});

 const [sales]=await Promise.allSettled([
  loadSalesReport({days:range.days,fromEpoch:range.fromEpoch,toEpoch:range.toEpoch,maximumPages:4})
 ]);
 if(sales.status==='rejected'){
  let message=String(sales.reason?.message||'Consulta de conversões indisponível.');
  for(const value of [process.env.SHOPEE_APP_SECRET,process.env.SHOPEE_APP_ID,process.env.DATABASE_URL]){
   if(value&&value.length>2)message=message.split(value).join('[protegido]');
  }
  return Response.json({
   status:'api_error',
   error:message.slice(0,340)
  },{status:502,headers:privateHeaders});
 }
 return Response.json({...sales.value,periodLabel:range.label}, {headers:privateHeaders});
}

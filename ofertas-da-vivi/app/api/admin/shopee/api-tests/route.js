import {isAdmin,forbidden} from '../../../../../lib/auth';
import {hasShopeeCredentials,shopeeQuery} from '../../../../../lib/shopee';
import {buildApiTest} from '../../../../../lib/shopee-api-tests.mjs';

export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=25;
const headers={'Cache-Control':'private, no-store, max-age=0','X-Content-Type-Options':'nosniff'};
const json=(body,status=200)=>Response.json(body,{status,headers});
function safeError(e){
 let message=String(e?.message||'Falha na consulta.').slice(0,400);
 for(const secret of [process.env.SHOPEE_APP_ID,process.env.SHOPEE_APP_SECRET,process.env.DATABASE_URL]){
  if(secret&&secret.length>2)message=message.split(secret).join('[protegido]');
 }
 return message;
}
export async function POST(request){
 if(!await isAdmin())return forbidden();
 let operation,query;
 const started=Date.now();
 try{
  const body=await request.json();operation=body?.operation;
  query=buildApiTest(operation,body?.input,started);
 }catch(e){return json({error:safeError(e)},400);}
 if(!hasShopeeCredentials())return json({error:'Credenciais Shopee não configuradas.'},503);
 try{
  const data=await shopeeQuery(query);
  if(!data||!Object.hasOwn(data,operation)||data[operation]==null)throw Error('A Shopee não retornou dados para esta operação.');
  return json({operation,query,result:data[operation],elapsedMs:Date.now()-started,requests:1,asOf:started});
 }catch(e){return json({operation,query,error:safeError(e),elapsedMs:Date.now()-started,requests:1},502);}
}

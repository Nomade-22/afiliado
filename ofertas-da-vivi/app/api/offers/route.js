import {getPublicCatalog,getPublicSettings} from '../../../lib/public-cache';
export const dynamic='force-static';
export const revalidate=600;
export async function GET(){
 try{
  const [offers,settings]=await Promise.all([getPublicCatalog(),getPublicSettings()]);
  return Response.json({offers,settings,mode:'live'},{headers:{'X-Content-Type-Options':'nosniff'}});
 }catch(error){
  if(process.env.DATABASE_URL)throw error;
  return Response.json({error:'O catálogo está temporariamente indisponível.'},{status:503,headers:{'Cache-Control':'no-store'}});
 }
}

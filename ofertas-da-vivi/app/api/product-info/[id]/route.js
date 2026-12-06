import {getPublicProduct} from '../../../../lib/public-cache';
export const runtime='nodejs';
export const revalidate=1800;
export async function generateStaticParams(){return []}
export async function GET(_req,{params}){
 const {id}=await params;
 try{
  const product=await getPublicProduct(id);
  if(!product)return Response.json({error:'Produto não encontrado.'},{status:404});
  // Visitantes não consultam nem escrevem na API Shopee; a sincronização ADM cuida disso.
  return Response.json({product,live:null,note:'Preço e disponibilidade são confirmados pela loja.'},
   {headers:{'X-Content-Type-Options':'nosniff'}});
 }catch(error){if(process.env.DATABASE_URL)throw error;return Response.json({error:'Não foi possível consultar dados adicionais.'},{status:503,headers:{'Cache-Control':'no-store'}})}
}

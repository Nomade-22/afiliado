import {isAdmin,forbidden} from '../../../../../lib/auth';
import {getDB} from '../../../../../lib/db';

export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const reply=(payload,status=200)=>Response.json(payload,{status,headers});
const imgHosts=['susercontent.com','shopee.com.br','shopee.com','shopee.sg'];

function parsedImage(raw){
 if(typeof raw!=='string'||raw.length>1100)return null;
 try{
  const u=new URL(raw);
  if(u.protocol!=='https:'||u.username||u.password||u.port)return null;
  const host=u.hostname.toLowerCase();
  if(!imgHosts.some(h=>host===h||host.endsWith('.'+h)))return null;
  if(!u.pathname||u.pathname==='/')return null;
  u.search='';u.hash='';
  return u.toString();
 }catch{return null}
}
function fingerprint(raw){
 const path=new URL(raw).pathname.toLowerCase();
 return path.replace(/(_tn|@resize_w\d+_n[lq]|_\d+x\d+)(?=\.|$)/g,'')
  .replace(/\.(webp|jpg|jpeg|png)$/,'').split('/').pop();
}
function sourceMatches(url,shopId,itemId){
 try{
  const u=new URL(url);
  if(u.protocol!=='https:'||u.hostname!=='shopee.com.br'||u.username||u.password||u.port)return false;
  const path=decodeURIComponent(u.pathname);
  const pattern1=/\/product\/(\d+)\/(\d+)/i.exec(path);
  const pattern2=/(?:^|[-/])i\.(\d+)\.(\d+)(?:$|\/)/i.exec(path);
  const pattern3=/\/opaanlp\/(\d+)\/(\d+)(?:$|\/)/i.exec(path);
  const match=pattern1||pattern2||pattern3;
  return Boolean(match&&match[1]===shopId&&match[2]===itemId);
 }catch{return false}
}

export async function POST(request){
 if(!await isAdmin())return forbidden();
 const origin=request.headers.get('origin');
 if(origin&&origin!==new URL(request.url).origin)return reply({error:'Origem não autorizada.'},403);
 const bytes=Number(request.headers.get('content-length')||0);
 if(bytes>70000)return reply({error:'Captura muito extensa para o ambiente de teste.'},413);
 let data;
 try{
  const text=await request.text();
  if(text.length>70000)return reply({error:'Dados muito extensos.'},413);
  data=JSON.parse(text);
 }catch{return reply({error:'Cole o JSON completo gerado pela extensão.'},400)}
 if(data?.type!=='vivi-shopee-capture-v1')return reply({error:'Formato incompatível com a extensão de teste.'},400);
 const {shopId,itemId}=data;
 if(!/^\d{1,24}$/.test(String(shopId||''))||!/^\d{1,24}$/.test(String(itemId||'')))return reply({error:'IDs do anúncio não identificados.'},400);
 if(!sourceMatches(String(data.sourceUrl||''),String(shopId),String(itemId)))return reply({error:'O link da captura não corresponde aos IDs do anúncio.'},400);
 const description=typeof data.description==='string'?data.description.trim().slice(0,12000):'';
 const images=Array.isArray(data.images)?data.images.slice(0,40):[];
 const valid=images.map(parsedImage).filter(Boolean);
 const unique=[];
 const seen=new Set();
 for(const url of valid){
  const fp=fingerprint(url);
  if(seen.has(fp))continue;
  seen.add(fp);unique.push(url);
  if(unique.length>=16)break;
 }
 if(description.length<25&&unique.length===0)return reply({error:'A extensão não conseguiu recuperar uma descrição válida ou imagem do anúncio. Não salvamos resultados vazios.'},422);
 try{
  const sql=await getDB();
  if(!sql)return reply({error:'Banco indisponível.'},503);
  const candidates=await sql`SELECT id,item_id,shop_id,title FROM vivi_offers WHERE active=TRUE AND item_id=${itemId} AND shop_id=${shopId}
   AND item_id ~ '^[0-9]{1,24}$' AND shop_id ~ '^[0-9]{1,24}$'
   ORDER BY CASE WHEN LOWER(title) LIKE '%play & joy%' THEN 0 ELSE 1 END,
   updated_at DESC LIMIT 1`;
  const matched=candidates.find(x=>String(x.item_id)===String(itemId)&&String(x.shop_id)===String(shopId));
  if(!matched)return reply({error:'Esse produto não está ativo no catálogo da Vivi.'},422);
  const duplicates=Number(data.duplicateImagesRemoved||0);
  const removed=Math.max(0,Math.min(99,Math.trunc(duplicates)+(valid.length-unique.length)));
  // Combinar tentativas do MESMO item sem substituir descrições boas por vazias.
  await sql`INSERT INTO vivi_extension_test_captures
   (offer_id,item_id,shop_id,title,description,images_json,source_url,duplicate_images_removed,captured_at)
   VALUES (${matched.id},${itemId},${shopId},${matched.title},${description},
    ${JSON.stringify(unique)},${data.sourceUrl},${removed},NOW())
   ON CONFLICT (offer_id) DO UPDATE SET
    description=CASE WHEN LENGTH(TRIM(vivi_extension_test_captures.description))<25
                          AND LENGTH(TRIM(EXCLUDED.description))>=25
                     THEN EXCLUDED.description ELSE vivi_extension_test_captures.description END,
    images_json=CASE WHEN jsonb_array_length(EXCLUDED.images_json::jsonb)>
                         jsonb_array_length(vivi_extension_test_captures.images_json::jsonb)
                     OR (jsonb_array_length(EXCLUDED.images_json::jsonb)=jsonb_array_length(vivi_extension_test_captures.images_json::jsonb) AND (SELECT COUNT(*) FROM jsonb_array_elements_text(EXCLUDED.images_json::jsonb) AS photo(url) WHERE url ~* '(_tn($|[.])|@resize_w[0-9]+|_[0-9]+x[0-9]+)') < (SELECT COUNT(*) FROM jsonb_array_elements_text(vivi_extension_test_captures.images_json::jsonb) AS photo(url) WHERE url ~* '(_tn($|[.])|@resize_w[0-9]+|_[0-9]+x[0-9]+)'))
                     THEN EXCLUDED.images_json ELSE vivi_extension_test_captures.images_json END,
    source_url=EXCLUDED.source_url,
    duplicate_images_removed=EXCLUDED.duplicate_images_removed,captured_at=NOW()`;
  const best=await sql`SELECT description,images_json FROM vivi_extension_test_captures
   WHERE offer_id=${matched.id} AND shop_id=${shopId} AND item_id=${itemId} LIMIT 1`;
  if(!best.length)return reply({error:'Não foi possível confirmar a captura consolidada.'},503);
  const consolidated=best[0];
  const bestDescription=String(consolidated.description||'');
  const bestImages=JSON.parse(consolidated.images_json||'[]');
  // Aplicar apenas os campos melhores do mesmo anúncio à vitrine pública.
  // Preços, links, comissões, imagem principal e updated_at não são alterados.
  const updated=await sql`UPDATE vivi_offers SET
   product_description=CASE
     WHEN LENGTH(TRIM(COALESCE(product_description,'')))<25 AND ${bestDescription.length}>=25
     THEN ${bestDescription} ELSE product_description END,
   product_images=CASE
     WHEN ${bestImages.length}>CASE
       WHEN NULLIF(TRIM(product_images),'') IS NULL THEN 0
       ELSE jsonb_array_length(product_images::jsonb) END OR (${bestImages.length}=jsonb_array_length(COALESCE(NULLIF(TRIM(product_images),''),'[]')::jsonb) AND (SELECT COUNT(*) FROM jsonb_array_elements_text(${JSON.stringify(bestImages)}::jsonb) AS photo(url) WHERE url ~* '(_tn($|[.])|@resize_w[0-9]+|_[0-9]+x[0-9]+)') < (SELECT COUNT(*) FROM jsonb_array_elements_text(COALESCE(NULLIF(TRIM(product_images),''),'[]')::jsonb) AS photo(url) WHERE url ~* '(_tn($|[.])|@resize_w[0-9]+|_[0-9]+x[0-9]+)'))
     THEN ${JSON.stringify(bestImages)} ELSE product_images END
   WHERE id=${matched.id} AND shop_id=${shopId} AND item_id=${itemId} AND active=TRUE
     AND (
       (LENGTH(TRIM(COALESCE(product_description,'')))<25 AND ${bestDescription.length}>=25)
       OR (${bestImages.length}>CASE
        WHEN NULLIF(TRIM(product_images),'') IS NULL THEN 0
        ELSE jsonb_array_length(product_images::jsonb) END OR (${bestImages.length}=jsonb_array_length(COALESCE(NULLIF(TRIM(product_images),''),'[]')::jsonb) AND (SELECT COUNT(*) FROM jsonb_array_elements_text(${JSON.stringify(bestImages)}::jsonb) AS photo(url) WHERE url ~* '(_tn($|[.])|@resize_w[0-9]+|_[0-9]+x[0-9]+)') < (SELECT COUNT(*) FROM jsonb_array_elements_text(COALESCE(NULLIF(TRIM(product_images),''),'[]')::jsonb) AS photo(url) WHERE url ~* '(_tn($|[.])|@resize_w[0-9]+|_[0-9]+x[0-9]+)')))
     )
   RETURNING id`;
  return reply({ok:true,offerId:matched.id,title:matched.title,
   descriptionChars:bestDescription.length,imageCount:bestImages.length,
   duplicatesRemoved:removed,publicStorefrontChanged:updated.length>0,
   descriptionPending:bestDescription.length<25});

 }catch(error){
  console.error('vivi_extension_test_save',String(error?.code||'ERROR'));
  return reply({error:'Não foi possível salvar a captura do teste.'},503);
 }
}

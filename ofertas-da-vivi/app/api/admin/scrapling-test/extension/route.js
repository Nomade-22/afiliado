import {invalidatePublicProducts} from '../../../../../lib/public-cache';
import {isAdmin,forbidden} from '../../../../../lib/auth';
import {getDB} from '../../../../../lib/db';
import {mergeGallery,parseGallery,upgradeCover} from '../../../../../lib/gallery-quality.mjs';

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
function parsedVideo(raw){
 if(typeof raw!=='string'||!raw||raw.length>1200)return null;
 try{
  const u=new URL(raw);
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.search)return null;
  if(!/(^|\.)(?:vod|video)\.susercontent\.com$/i.test(u.hostname)&&
     !['cvf.shopee.com.br','cf.shopee.com.br'].includes(u.hostname))return null;
  if(!/\.(mp4|webm)$/i.test(u.pathname))return null;
  u.hash='';return u.href;
 }catch{return null}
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
 const video=parsedVideo(data.video);
 const images=Array.isArray(data.images)?data.images.slice(0,40):[];
 const valid=images.map(parsedImage).filter(Boolean);
 const unique=mergeGallery(valid).slice(0,16);
 if(description.length<25&&unique.length===0&&!video)return reply({error:'A extensão não conseguiu recuperar uma descrição válida ou imagem do anúncio. Não salvamos resultados vazios.'},422);
 try{
  const sql=await getDB();
  if(!sql)return reply({error:'Banco indisponível.'},503);
  const candidates=await sql`SELECT id,item_id,shop_id,title,image,product_images,product_description,product_video_url FROM vivi_offers WHERE active=TRUE AND item_id=${itemId} AND shop_id=${shopId}
   AND item_id ~ '^[0-9]{1,24}$' AND shop_id ~ '^[0-9]{1,24}$'
   ORDER BY CASE WHEN LOWER(title) LIKE '%play & joy%' THEN 0 ELSE 1 END,
   updated_at DESC LIMIT 1`;
  const matched=candidates.find(x=>String(x.item_id)===String(itemId)&&String(x.shop_id)===String(shopId));
  if(!matched)return reply({error:'Esse produto não está ativo no catálogo da Vivi.'},422);
  const duplicates=Number(data.duplicateImagesRemoved||0)||0;
  const removed=Math.max(0,Math.min(99,Math.trunc(duplicates)+(valid.length-unique.length)));
  // Read the historical capture once; preserve every distinct photo.
  const prior=await sql`SELECT description,images_json FROM vivi_extension_test_captures
   WHERE offer_id=${matched.id} AND shop_id=${shopId} AND item_id=${itemId} LIMIT 1`;
  const previous=prior[0];
  const bestDescription=String(previous?.description||'').trim().length>=25?previous.description:description;
  const bestImages=mergeGallery(parseGallery(previous?.images_json),unique).slice(0,16);
  const gallery=mergeGallery(parseGallery(matched.product_images),bestImages).slice(0,16);
  const nextDescription=String(matched.product_description||'').trim().length>=25?matched.product_description:(bestDescription.length>=25?bestDescription:matched.product_description);
  const nextCover=upgradeCover(matched.image,gallery);
  const coverChanged=nextCover!==matched.image;
  const galleryChanged=JSON.stringify(gallery)!==JSON.stringify(parseGallery(matched.product_images));
  const descriptionChanged=nextDescription!==matched.product_description;
  const nextVideo=video||matched.product_video_url||null;
  const videoChanged=nextVideo!==(matched.product_video_url||null);
  // Compare-and-set avoids overwriting changes from a simultaneous sync.
  const updated=galleryChanged||descriptionChanged||coverChanged||videoChanged?await sql`UPDATE vivi_offers SET
   product_images=CASE WHEN ${galleryChanged} THEN ${JSON.stringify(gallery)} ELSE product_images END,
   product_description=${nextDescription},image=${nextCover},product_video_url=${nextVideo}
   WHERE id=${matched.id} AND shop_id=${shopId} AND item_id=${itemId} AND active=TRUE
    AND product_images IS NOT DISTINCT FROM ${matched.product_images}
    AND product_description IS NOT DISTINCT FROM ${matched.product_description}
    AND image IS NOT DISTINCT FROM ${matched.image}
    AND product_video_url IS NOT DISTINCT FROM ${matched.product_video_url}
   RETURNING id`:[{id:matched.id}];
  if(!updated.length)return reply({error:'Produto alterado durante a captura. Tente novamente.'},409);
  if(galleryChanged||descriptionChanged||coverChanged||videoChanged)invalidatePublicProducts([matched.id],{catalog:galleryChanged||coverChanged});
  if(!previous||bestDescription!==previous.description||JSON.stringify(bestImages)!==JSON.stringify(parseGallery(previous.images_json)))await sql`INSERT INTO vivi_extension_test_captures
   (offer_id,item_id,shop_id,title,description,images_json,source_url,duplicate_images_removed,captured_at)
   VALUES (${matched.id},${itemId},${shopId},${matched.title},${bestDescription},${JSON.stringify(bestImages)},${data.sourceUrl},${removed},NOW())
   ON CONFLICT (offer_id) DO UPDATE SET
    description=EXCLUDED.description,images_json=EXCLUDED.images_json,
    source_url=EXCLUDED.source_url,duplicate_images_removed=EXCLUDED.duplicate_images_removed,captured_at=NOW()
   WHERE vivi_extension_test_captures.shop_id=EXCLUDED.shop_id AND vivi_extension_test_captures.item_id=EXCLUDED.item_id`;
  return reply({ok:true,offerId:matched.id,title:matched.title,
   descriptionChars:String(nextDescription||'').length,imageCount:gallery.length,
   duplicatesRemoved:removed,publicStorefrontChanged:galleryChanged||descriptionChanged||coverChanged||videoChanged,videoSaved:Boolean(nextVideo),
   descriptionPending:String(nextDescription||'').length<25});

 }catch(error){
  console.error('vivi_extension_test_save',String(error?.code||'ERROR'));
  return reply({error:'Não foi possível salvar a captura do teste.'},503);
 }
}

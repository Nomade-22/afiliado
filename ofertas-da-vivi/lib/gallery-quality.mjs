// Preserve unique product photos; only collapse recognized Shopee CDN variants.
export function imageIdentity(raw){
 try{
  const u=new URL(raw);
  const cdn=(u.hostname.endsWith('.img.susercontent.com')||['cf.shopee.com.br','cf.shopee.sg'].includes(u.hostname))&&u.pathname.startsWith('/file/');
  if(cdn) return 'shopee:'+u.pathname.slice(6).replace(/(?:_tn|@resize_w\d+_n[lq]|_\d+x\d+)(?=\.|$)/gi,'').replace(/\.(webp|jpeg|jpg|png)$/i,'');
  return u.href;
 }catch{return String(raw||'')}
}
export function imageQuality(raw){
 try{const p=new URL(raw).pathname;const m=p.match(/@resize_w(\d+)|_(\d+)x\d+/i);return m?Number(m[1]||m[2]):/_tn(?:\.|$)/i.test(p)?1:10000;}catch{return 0}
}
export function mergeGallery(...groups){
 const selected=new Map();
 for(const raw of groups.flat()){
  if(typeof raw!=='string')continue;
  try{const u=new URL(raw);if(u.protocol!=='https:'||u.username||u.password)continue;}catch{continue}
  const key=imageIdentity(raw);
  if(!selected.has(key)||imageQuality(raw)>imageQuality(selected.get(key)))selected.set(key,raw);
 }
 return [...selected.values()];
}
export function parseGallery(raw){try{const v=JSON.parse(raw||'[]');return Array.isArray(v)?v:[]}catch{return []}}

// Keep the selected cover, replacing it only with a better variant of that same photo.
export function upgradeCover(cover,gallery){
 if(!cover)return gallery[0]||null;
 return mergeGallery([cover],gallery)[0]||cover;
}

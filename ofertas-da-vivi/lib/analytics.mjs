export const MEASUREMENT_ID='G-9JWT15HN8Z';
export const CONSENT_KEY='vivi-analytics-consent-v1';
const DENIED={analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'};
export function isPublicAnalyticsPath(path){
 return path==='/'||path==='/privacidade'||path==='/termos'||/^\/produto\/[a-zA-Z0-9_-]+\/?$/.test(path||'');
}
export function safePageLocation(value){
 const url=new URL(value);
 const out=new URL(url.pathname,url.origin);
 for(const key of ['gclid','gbraid','wbraid','utm_source','utm_medium','utm_campaign','utm_id','utm_term','utm_content']){
  const v=url.searchParams.get(key);
  if(v&&/^[a-zA-Z0-9_.~-]{1,150}$/.test(v))out.searchParams.set(key,v);
 }
 return out.href;
}
export function itemParams(offer){
 if(!offer?.id)return {};
 return {items:[{item_id:String(offer.id).slice(0,100)}]};
}
export function trackEvent(name,params={}){
 if(typeof window==='undefined'||!isPublicAnalyticsPath(window.location.pathname)||
  window['ga-disable-'+MEASUREMENT_ID]!==false||typeof window.gtag!=='function')return;
 try{window.gtag('event',name,{...params,send_to:MEASUREMENT_ID})}catch{}
}
export function startAnalytics(){
 if(!isPublicAnalyticsPath(window.location.pathname))return;
 window['ga-disable-'+MEASUREMENT_ID]=false;
 if(window.__viviAnalyticsLoaded){
  window.gtag('consent','update',{...DENIED,analytics_storage:'granted'});
  return;
 }
 window.dataLayer=window.dataLayer||[];
 window.gtag=window.gtag||function(){window.dataLayer.push(arguments)};
 window.gtag('consent','default',DENIED);
 window.gtag('consent','update',{...DENIED,analytics_storage:'granted'});
 window.gtag('js',new Date());
 window.gtag('config',MEASUREMENT_ID,{
  allow_google_signals:false,allow_ad_personalization_signals:false,
  page_location:safePageLocation(window.location.href)
 });
 const script=document.createElement('script');
 script.async=true;
 script.id='vivi-google-analytics';
 script.src='https://www.googletagmanager.com/gtag/js?id='+MEASUREMENT_ID;
 window.__viviAnalyticsLoaded=true;
 document.head.appendChild(script);
}
export function stopAnalytics({clearCookies=false}={}){
 window['ga-disable-'+MEASUREMENT_ID]=true;
 if(typeof window.gtag==='function')window.gtag('consent','update',DENIED);
 if(!clearCookies)return;
 try{
  for(const entry of document.cookie.split(';')){
   const name=entry.split('=')[0].trim();
   if(name==='_ga'||name.startsWith('_ga_')){
    for(const domain of ['',window.location.hostname,'.'+window.location.hostname]){
     document.cookie=name+'=; Max-Age=0; path=/'+(domain?'; domain='+domain:'');
    }
   }
  }
 }catch{}
}
export function classifyLink(raw,className='',currentOrigin='https://ofertas-da-vivi.vercel.app'){
 try{
  const u=new URL(raw,currentOrigin);
  if(u.origin===currentOrigin){
   const buy=u.pathname.match(/^\/api\/go\/([a-zA-Z0-9_-]+)$/);
   if(buy)return {name:'shopee_click',params:{items:[{item_id:buy[1]}],placement:'product_detail'}};
   const product=u.pathname.match(/^\/produto\/([a-zA-Z0-9_-]+)$/);
   if(product)return {name:'select_item',params:{items:[{item_id:product[1]}],placement:className.includes('discount')?'discounts':className.includes('hero')?'hero':'catalog'}};
   return null;
  }
  if(u.protocol!=='https:')return null;
  const host=u.hostname;
  const shopee=['shopee.com.br','shopee.com','shope.ee','shopee.ee'].some(x=>host===x||host.endsWith('.'+x));
  if(shopee){
   const name=className.includes('vivi-quick-coupon')?'coupon_click':
    /flash|vivi-hero-live-campaign/.test(className)?'flash_sale_click':'campaign_click';
   return {name,params:{placement:className.includes('hero')?'hero':className.includes('quick')?'quick_links':'campaigns'}};
  }
  if(host==='wa.me'||host==='whatsapp.com'||host.endsWith('.whatsapp.com')){
   return {name:'whatsapp_click',params:{placement:className.includes('nav')?'navigation':className.includes('cta')?'banner':'footer'}};
  }
  return null;
 }catch{return null}
}

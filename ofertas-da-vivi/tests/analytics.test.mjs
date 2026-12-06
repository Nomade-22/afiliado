import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyLink,isPublicAnalyticsPath,safePageLocation,trackEvent,startAnalytics,stopAnalytics,MEASUREMENT_ID} from '../lib/analytics.mjs';
test('somente páginas públicas são analisadas',()=>{
 assert.equal(isPublicAnalyticsPath('/'),true);
 assert.equal(isPublicAnalyticsPath('/produto/shopee-123-456'),true);
 for(const p of ['/adm','/adm/login','/api/go/123','/captura-vivi'])assert.equal(isPublicAnalyticsPath(p),false);
});
test('links internos e externos classificados sem expor a URL de afiliado',()=>{
 assert.deepEqual(classifyLink('/api/go/shopee-123-456'),{name:'shopee_click',params:{items:[{item_id:'shopee-123-456'}],placement:'product_detail'}});
 assert.equal(classifyLink('/produto/shopee-123-456').name,'select_item');
 assert.equal(classifyLink('https://s.shopee.com.br/test','vivi-quick-coupon').name,'coupon_click');
 assert.equal(classifyLink('https://s.shopee.com.br/test','vivi-quick-flash').name,'flash_sale_click');
 assert.equal(classifyLink('https://whatsapp.com/channel/test').name,'whatsapp_click');
 assert.equal(classifyLink('https://shopee.com.br.example.org/test'),null);
});
test('URL descarta parâmetros livres, preserva identificadores da campanha',()=>{
 assert.equal(safePageLocation('https://ofertas-da-vivi.vercel.app/?gclid=abc-123&q=email%40example.com&utm_source=google#ofertas'),'https://ofertas-da-vivi.vercel.app/?gclid=abc-123&utm_source=google');
});
test('não há tag ou evento antes do consentimento; após recusa bloqueia de novo',()=>{
 const scripts=[];
 globalThis.document={createElement:()=>({}),head:{appendChild:s=>scripts.push(s)},cookie:''};
 globalThis.window={location:{pathname:'/',hostname:'ofertas-da-vivi.vercel.app',href:'https://ofertas-da-vivi.vercel.app/'}};
 try{
  stopAnalytics();trackEvent('shopee_click');assert.equal(scripts.length,0);assert.equal(window.dataLayer,undefined);
  startAnalytics();assert.equal(scripts.length,1);assert.equal(scripts[0].src,'https://www.googletagmanager.com/gtag/js?id='+MEASUREMENT_ID);
  const calls=()=>window.dataLayer.map(a=>Array.from(a));
  assert.equal(calls()[0][0],'consent');assert.equal(calls()[0][2].analytics_storage,'denied');
  trackEvent('shopee_click');assert.equal(calls().at(-1)[1],'shopee_click');
  startAnalytics();assert.equal(scripts.length,1);
  const before=calls().length;stopAnalytics();trackEvent('shopee_click');assert.equal(calls().length,before+1);
  window.location.pathname='/adm';startAnalytics();assert.equal(window['ga-disable-'+MEASUREMENT_ID],true);
 }finally{delete globalThis.window;delete globalThis.document}
});

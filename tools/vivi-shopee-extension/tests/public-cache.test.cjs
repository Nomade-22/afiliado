'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'../../../ofertas-da-vivi');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('public pages use ISR and no visitor-triggered Shopee API calls',()=>{
 assert.match(read('app/page.jsx'),/revalidate=600/);
 assert.match(read('app/produto/[id]/page.jsx'),/revalidate=1800/);
 assert.match(read('app/produto/[id]/page.jsx'),/generateStaticParams\(\)\{return \[\]\}/);
 assert.doesNotMatch(read('components/ProductDetail.jsx'),/fetch\(|getShopeeProductMetadata/);
 assert.doesNotMatch(read('app/api/product-info/[id]/route.js'),/UPDATE vivi_offers|getShopeeProductMetadata/);
 assert.match(read('lib/public-cache.js'),/unstable_cache/);
 assert.match(read('lib/public-cache.js'),/getExistingDB/);
 assert.match(read('app/api/go/[id]/route.js'),/private, no-store/);
 assert.match(read('app/api/go/[id]/route.js'),/clicks=clicks\+1/);
 assert.match(read('app/api/go/[id]/route.js'),/Location:rows\[0\]\.url/);
});
test('admin mutations invalidate related public pages; sync and extension captures included',()=>{
 const paths=['app/api/admin/offers/[id]/route.js','app/api/admin/offers/[id]/affiliate-link/route.js',
 'app/api/admin/products/publish-batch/route.js','app/api/admin/products/enrich-batch/route.js',
 'app/api/admin/scrapling-test/extension/route.js','lib/product-sync.js'];
 for(const p of paths)assert.match(read(p),/invalidatePublicProducts\(/,p);
 assert.match(read('app/api/admin/settings/route.js'),/invalidatePublicSettings\(/);
 assert.match(read('lib/public-cache.js'),/revalidateTag\(CATALOG,\{expire:0\}\)/);
 assert.match(read('lib/public-cache.js'),/revalidateTag\(productTag\(id\),\{expire:0\}\)/);
});
test('catalog and banner share a single campaign/discount request',()=>{
 const home=read('components/HomePageClient.jsx');
 assert.equal((home.match(/fetch\('\/api\/campaigns'/g)||[]).length,1);
 assert.equal((home.match(/fetch\('\/api\/discount-offers'/g)||[]).length,1);
 assert.doesNotMatch(read('components/HeroCarousel.jsx'),/fetch\('/);
 assert.doesNotMatch(read('components/CampaignsSection.jsx'),/fetch\('/);
});

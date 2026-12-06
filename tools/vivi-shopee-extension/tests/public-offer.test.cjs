'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'../../../ofertas-da-vivi');
test('public reference retains four digits including leading zeroes; ADM source stays unchanged',async()=>{
 const {publicOfferCode,toPublicOffer}=await import('../../../ofertas-da-vivi/lib/public-offer.mjs');
 assert.equal(publicOfferCode('2211260001'),'0001');
 assert.equal(publicOfferCode(null),null);
 const offer={id:'item',internalCode:'2211260001',affiliateSubIds:['2211260001'],dedupeKey:'internal',url:'https://shopee.com.br/?sub=2211260001',title:'Bolsa'};
 const publicOffer=toPublicOffer(offer);
 assert.equal(publicOffer.internalCode,'0001');
 assert.equal(publicOffer.url,'/api/go/item');
 assert.equal(publicOffer.title,'Bolsa');
 assert.ok(!JSON.stringify(publicOffer).includes('2211260001'));
 assert.equal(offer.internalCode,'2211260001');
});
test('public detail and catalogue use server-side masking without technical API status',()=>{
 const read=p=>fs.readFileSync(path.join(root,p),'utf8');
 assert.match(read('app/produto/[id]/page.jsx'),/internalCode:publicOfferCode\(offer.internalCode\)/);
 assert.match(read('app/api/product-info/[id]/route.js'),/internalCode:publicOfferCode\(saved.internalCode\)/);
 assert.match(read('app/api/discount-offers/route.js'),/internalCode:publicOfferCode\(row.internal_code\)/);
 assert.match(read('app/page.jsx'),/toPublicOffer\(mapOffer\(row\)\)/);
 assert.match(read('app/api/offers/route.js'),/toPublicOffer\(mapOffer\(row\)\)/);
 assert.doesNotMatch(read('components/ProductDetail.jsx'),/vivi-product-api-status|Dados comerciais atualizados pela API/);
 assert.match(read('components/ProductDetail.jsx'),/disponibilidade são confirmados pela loja/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {lookupVitrinePrice,matchPriceOffer} from '../lib/vitrine-price.mjs';
const offer={title:'Sandália feminina rasteirinha preta',image:'https://img.example/a',url:'https://shopee.com.br/product/7/8'};
const row={itemId:'8',shopId:'7',productName:offer.title,imageUrl:offer.image,priceMin:'29.90',price:'30',priceMax:'35',priceDiscountRate:10};
test('exact IDs constrain the search and verify the response; minimum price takes precedence',async()=>{
 let calls=0;
 const out=await lookupVitrinePrice(offer,{parseIds:()=>({itemId:'8',shopId:'7'}),identify:()=>{throw Error('unexpected')},query:async q=>{calls++;assert.match(q,/itemId:8,shopId:7/);return {productOfferV2:{nodes:[{...row,itemId:'9',priceMin:'1'},row]}}}});
 assert.equal(out.price,29.90);assert.equal(out.priceMax,35);assert.equal(calls,1);
});
test('unresolved links require exact title and image and unique IDs',()=>{
 assert.equal(matchPriceOffer([{...row,productName:'Other sandal'}],offer,null),null);
 assert.equal(matchPriceOffer([{...row,imageUrl:'https://img.example/b'}],offer,null),null);
 assert.equal(matchPriceOffer([row,{...row,itemId:'9'}],offer,null),null);
 assert.equal(matchPriceOffer([row],offer,null).price,29.90);
});
test('price fallback and no fictional price',()=>{
 assert.equal(matchPriceOffer([{...row,priceMin:null}],offer,null).price,30);
 assert.equal(matchPriceOffer([{...row,priceMin:'0',price:''}],offer,null).price,null);
 assert.equal(matchPriceOffer([{...row,shopId:'9'}],offer,{itemId:'8',shopId:'7'}),null);
});
test('API error is not fatal to the import',async()=>{
 const out=await lookupVitrinePrice(offer,{parseIds:()=>null,identify:async()=>({ids:null}),query:async()=>{throw Error('unavailable')}});
 assert.equal(out.price,null);assert.equal(out.reason,'API_UNAVAILABLE');
});

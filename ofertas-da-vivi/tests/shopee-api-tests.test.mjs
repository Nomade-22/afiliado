import test from 'node:test';
import assert from 'node:assert/strict';
import {buildApiTest,API_TEST_OPERATIONS} from '../lib/shopee-api-tests.mjs';

const now=Date.parse('2026-12-08T01:00:00Z');
const input={start:'2026-12-07',end:'2026-12-07',validationId:'42',datafeedId:'123_FULL_20261207',originUrl:'https://shopee.com.br/product/1/2',urls:'https://shopee.com.br/product/1/2\nhttps://shopee.com.br/product/3/4'};
test('all nine documented operations generate one own query',()=>{
 assert.equal(API_TEST_OPERATIONS.length,9);
 for(const op of API_TEST_OPERATIONS)assert.match(buildApiTest(op,input,now),new RegExp('\\b'+op+'\\b'));
});
test('exact product identifiers are preserved as Int64 and additional rates requested',()=>{
 const q=buildApiTest('productOfferV2',{itemId:'9007199254740993',shopId:'29'});
 assert.match(q,/itemId: 9007199254740993/);assert.match(q,/shopId: 29/);assert.match(q,/appNewRate/);assert.match(q,/webExistRate/);assert.match(q,/limit: 5/);
});
test('conversion report uses Sao Paulo day from midnight until query time',()=>{
 const q=buildApiTest('conversionReport',input,now);
 assert.match(q,/purchaseTimeStart: 1796612400/);
 assert.match(q,new RegExp('purchaseTimeEnd: '+now/1000));
 assert.match(q,/actualAmount/);assert.match(q,/netCommission/);assert.match(q,/refundAmount/);
});
test('inputs cannot inject GraphQL operations or arbitrary IDs',()=>{
 assert.throws(()=>buildApiTest('arbitrary',{}));assert.throws(()=>buildApiTest('productOfferV2',{itemId:'1) { secrets }'}));
 assert.match(buildApiTest('productOfferV2',{keyword:'" malicious'}),/keyword: "\\" malicious"/);
 assert.throws(()=>buildApiTest('generateShortLink',{originUrl:'https://shopee.com.br.evil.com/a'}));
 assert.throws(()=>buildApiTest('generateBatchShortLink',{urls:Array(6).fill(input.originUrl).join('\n')}));
 assert.throws(()=>buildApiTest('getItemFeedData',{}));
 assert.throws(()=>buildApiTest('conversionReport',{start:'2026-11-01',end:'2026-12-07'},now));
});
test('feed samples are capped, and link tests have explicit maximums',()=>{
 assert.match(buildApiTest('getItemFeedData',{datafeedId:input.datafeedId,offset:'5',limit:500}),/offset: 5, limit: 5/);
 assert.match(buildApiTest('generateBatchShortLink',input),/successCount/);
 assert.throws(()=>buildApiTest('generateShortLink',{...input,subIds:'a,b,c,d,e,f'}));
});

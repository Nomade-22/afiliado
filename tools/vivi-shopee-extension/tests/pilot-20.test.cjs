'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const test=require('node:test');
const root=path.resolve(__dirname,'../../..');
const read=relative=>fs.readFileSync(path.join(root,relative),'utf8');

test('API do painel e recebimento da captura consultam o catálogo ativo',()=>{
 const api=read('ofertas-da-vivi/app/api/admin/scrapling-test/route.js');
 const save=read('ofertas-da-vivi/app/api/admin/scrapling-test/extension/route.js');
 assert.doesNotMatch(api,/updated_at DESC LIMIT 20/);
 assert.match(save,/item_id=\$\{itemId\} AND shop_id=\$\{shopId\}/);
 assert.match(save,/ativo no catálogo/);
 assert.match(api,/vivi_extension_test_captures WHERE offer_id IN/);
});
test('painel exibe vinte cards e total dinâmico',()=>{
 const panel=read('ofertas-da-vivi/components/ScraplingTestPanel.jsx');
 assert.match(panel,/Comparação dos produtos do catálogo/);
 assert.match(panel,/Atualização de produtos Shopee/);
 assert.match(panel,/\{index\+1\}\/\{data\?\.candidates\?\.length\|\|0\}/);
 assert.match(panel,/Na loja: \{item\.descriptionChars\}/);
});
test('extensão suporta lote do catálogo e sessão contínua limitada',()=>{
 const batch=read('tools/vivi-shopee-extension/batch.js');
 const background=read('tools/vivi-shopee-extension/background.js');
 const manifest=JSON.parse(read('tools/vivi-shopee-extension/manifest.json'));
 assert.match(batch,/const MAX_ITEMS=500;/);
 assert.match(background,/const MAX_PER_SESSION=20;/);
 assert.equal(manifest.version,'0.8.0');
});
test('a ficha pública continua expondo galerias e descrições sem entregar comissões',()=>{
 const mapper=read('ofertas-da-vivi/lib/db.js');
 assert.match(mapper,/description:o\.product_description/);
 assert.match(mapper,/JSON\.parse\(o\.product_images/);
 const publicCache=read('ofertas-da-vivi/lib/public-cache.js');
 const projection=read('ofertas-da-vivi/lib/public-offer.mjs');
 assert.match(publicCache,/toPublicDetail\(mapOffer\(rows\[0\]\)\)/);
 assert.match(projection,/'images','shopName','sales','ratingStar','description'/);
 assert.doesNotMatch(projection,/commissionRate|affiliateSubIds|clicks/);
});

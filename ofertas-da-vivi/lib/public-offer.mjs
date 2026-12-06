// Envie só campos necessários ao público; novos campos ADM ficam privados por padrão.
export function publicOfferCode(code){
 const value=String(code??'').trim();
 return value?value.slice(-4):null;
}
const catalogFields=['id','title','category','price','oldPrice','priceMax','discount',
 'verifiedDiscount','discountSource','discountCheckedAt','image','featured','active',
 'isDemo','isOfficialShop','shopType'];
const detailFields=['images','video','shopName','sales','ratingStar','description','stockQuantity',
 'updatedFromApiAt','importedAt','itemId','shopId'];
function pick(offer,fields){
 return Object.fromEntries(fields.filter(key=>offer[key]!==undefined).map(key=>[key,offer[key]]));
}
export function toPublicOffer(offer){
 return {...pick(offer,catalogFields),internalCode:publicOfferCode(offer.internalCode),
  url:offer.url?'/api/go/'+encodeURIComponent(offer.id):null};
}
export function toPublicDetail(offer){
 return {...toPublicOffer(offer),...pick(offer,detailFields)};
}

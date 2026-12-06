// Public product references never expose the full internal reference or tracking sub IDs.
export function publicOfferCode(code){
 const value=String(code??'').trim();
 return value?value.slice(-4):null;
}
export function toPublicOffer(offer){
 const {internalCode,affiliateSubIds,dedupeKey,url,...publicFields}=offer;
 return {...publicFields,internalCode:publicOfferCode(internalCode),
  url:url?'/api/go/'+encodeURIComponent(offer.id):null};
}

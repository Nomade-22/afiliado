import ProductDetail from '../../../components/ProductDetail';
import {notFound} from 'next/navigation';
import {getPublicProduct,getPublicSettings} from '../../../lib/public-cache';
export const revalidate=1800;
export const dynamicParams=true;
// Renderiza apenas produtos visitados, não os 300 na construção.
export async function generateStaticParams(){return []}
export const metadata={title:'Detalhes do produto | Ofertas da Vivi'};
export default async function ProductPage({params}){
 const {id}=await params;
 const offer=await getPublicProduct(id);
 if(!offer)notFound();
 const themeSettings=await getPublicSettings();
 return <ProductDetail offer={offer} themeSettings={themeSettings}/>;
}

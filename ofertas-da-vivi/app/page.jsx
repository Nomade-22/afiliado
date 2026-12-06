import HomePageClient from '../components/HomePageClient';
import {defaultSettings} from '../lib/demo';
import {getPublicCatalog,getPublicSettings} from '../lib/public-cache';

// ISR: o CDN entrega o HTML para todos os visitantes, inclusive anúncios.
export const revalidate=600;
export default async function HomePage(){
 // A verificação de build do GitHub não possui credenciais de produção.
 if(!process.env.DATABASE_URL)return <HomePageClient initialOffers={[]} initialSettings={defaultSettings}
  initialMode="error" initialError="As ofertas não foram carregadas. Tente novamente."/>;
 const [initialOffers,initialSettings]=await Promise.all([getPublicCatalog(),getPublicSettings()]);
 return <HomePageClient initialOffers={initialOffers} initialSettings={initialSettings} initialMode="live"/>;
}

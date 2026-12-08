import type { Metadata } from 'next';

import HomeView from '@/views/home';
import { generatePageMetadata } from '@/services/seo/metadataGenerator';
import { resolveStoreName } from '@/services/settings/storeName';
import { PADIRA_DEMO_COPY } from '@/content/padira-demo-content';

// ISR: the page is statically generated and refreshed at most once per 60s.
// Site info (MongoDB) is read through `unstable_cache` (see loadSiteInfo), which
// resolves at request time, so the page does NOT need `force-dynamic`. Keeping it
// off lets Next serve a cacheable response (no `Cache-Control: no-store`), which
// restores the browser Back/Forward cache (bfcache) and a fast first paint.
export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const storeName = await resolveStoreName();
  const homepageTitle = `${storeName} | فروشگاه لوازم قنادی`;
  const homepageDescription = `${PADIRA_DEMO_COPY.hero.description} خرید مواد اولیه و ابزار قنادی از ${storeName} با پرداخت امن و ارسال مطمئن.`;
  const { metadata } = await generatePageMetadata({
    slug: '/',
    defaults: { title: homepageTitle, description: homepageDescription },
  });
  return {
    ...metadata,
    title: { absolute: homepageTitle },
    description: homepageDescription,
    openGraph: {
      ...metadata.openGraph,
      title: homepageTitle,
      description: homepageDescription,
    },
    twitter: {
      ...metadata.twitter,
      title: homepageTitle,
      description: homepageDescription,
    },
  };
}

type HomePageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function Page({ searchParams }: HomePageProps) {
  const resolvedSearchParams = (await searchParams) ?? {};
  return <HomeView showWelcome={Boolean(resolvedSearchParams.offer)} />;
}

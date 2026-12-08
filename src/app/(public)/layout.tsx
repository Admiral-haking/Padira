import Script from 'next/script';
import SmartPopup from '@/components/smart-popup/SmartPopup';
import CartRecoveryPrompt from '@/components/cart/cart-recovery-prompt';
import { ProductCardDisplaySettingsProvider } from '@/components/product/product-card-display-settings';
import { resolveShowDigikalaOfferOnProductCards } from '@/components/product/card.shared';
import { isPadiraSystemDisabled } from '@/config/padira';
import StorefrontShell from '@/layout';
import { loadSiteConfig } from '@/lib/cache';
import SiteMaintenancePage from '@/components/site-maintenance-page';

export default async function Layout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const config = await loadSiteConfig();
  const maintenanceMode =
    config?.values?.maintenanceMode === true || config?.values?.maintenanceMode === 'true';
  if (maintenanceMode) return <SiteMaintenancePage />;
  const showDigikalaOffer =
    !isPadiraSystemDisabled('digikala') &&
    resolveShowDigikalaOfferOnProductCards(config?.values?.showDigikalaOfferOnProductCards);
  // Never ship a provider key from source. Web-push is opt-in and the key must
  // be supplied by the runtime environment for the specific deployment.
  const ghasedakWebpushKey = process.env.NEXT_PUBLIC_GHASEDAK_WEBPUSH_API_KEY?.trim();

  return (
    <>
      {/* Storefront chrome is scoped to this route group. It used to sit in the
          root layout, which meant every /admin screen rendered the shop header,
          mega menu and footer above the admin UI. */}
      <ProductCardDisplaySettingsProvider showDigikalaOffer={showDigikalaOffer}>
        <StorefrontShell>{children}</StorefrontShell>
      </ProductCardDisplaySettingsProvider>
      <CartRecoveryPrompt />
      <SmartPopup config={config?.smartPopup ?? null} />
      {/* lazyOnload: با afterInteractive این اسکریپت شخص‌ثالث در head با اولویت
          بالا preload می‌شد و درخواست اجازه نوتیفیکیشن هم زودتر از تعامل کاربر
          ظاهر می‌شد. بعد از load شدن صفحه کافی است. */}
      {ghasedakWebpushKey ? (
        <Script
          id="ghasedak-webpush"
          src={`https://cdn.ghasedak.me/webpush/gateway.iife.js?apiKey=${encodeURIComponent(ghasedakWebpushKey)}`}
          strategy="lazyOnload"
        />
      ) : null}
      <Script id="goftino-loader" strategy="lazyOnload">
        {`(function(){var loaded=false;function cleanup(){window.removeEventListener("pointerdown",inject);window.removeEventListener("keydown",inject);window.removeEventListener("touchstart",inject);window.removeEventListener("scroll",inject);}function inject(){if(loaded)return;loaded=true;cleanup();var s=document.createElement("script");s.src="/goftino.js";s.async=true;document.body.appendChild(s);}window.addEventListener("pointerdown",inject,{once:true,passive:true});window.addEventListener("touchstart",inject,{once:true,passive:true});window.addEventListener("keydown",inject,{once:true});window.addEventListener("scroll",inject,{once:true,passive:true});})();`}
      </Script>
    </>
  );
}

'use server';
import { loadSiteInfo } from '@/lib/cache';
import { resolveStoreName } from '@/services/settings/storeName';
import Link from 'next/link';
import OptimizedImage from '../image';

function BrandWordmark({ name, logoSize }: { name: string; logoSize: number }) {
  return (
    <span
      className="relative inline-flex items-center whitespace-nowrap px-1 pb-[0.65em] font-black leading-none tracking-normal text-[#101010]"
      style={{
        fontFamily:
          '"IranNastaliq", "Noto Nastaliq Urdu", "Noto Nastaliq Arabic", var(--font-default), Tahoma, sans-serif',
        fontSize: Math.max(logoSize * 0.56, 18),
        textShadow: '0 1px 0 rgba(255,255,255,.9), 0 7px 18px rgba(16,16,16,.16)',
      }}
    >
      {name}
      <span
        aria-hidden="true"
        className="absolute inset-x-[8%] bottom-0 rounded-full opacity-80"
        style={{
          height: Math.max(logoSize * 0.08, 3),
          background:
            'linear-gradient(90deg, rgba(16,16,16,0), rgba(16,16,16,.9) 24%, rgba(16,16,16,.9) 72%, rgba(16,16,16,0))',
          transform: 'skewX(-18deg)',
        }}
      />
      <span
        aria-hidden="true"
        className="absolute start-[-10%] rounded-b-full border-b-2 border-[#101010]/75"
        style={{
          bottom: Math.max(logoSize * 0.05, 2),
          width: Math.max(logoSize * 0.38, 14),
          height: Math.max(logoSize * 0.18, 7),
          transform: 'rotate(-10deg)',
        }}
      />
    </span>
  );
}

export default async function Logo({
  size = 40,
  showName = false,
}: {
  size?: number;
  showName?: boolean;
}) {
  const siteInfo = await loadSiteInfo();
  const appName = await resolveStoreName();
  const logoField = siteInfo?.logo;
  const logoId = logoField
    ? String(logoField.thumbId ?? logoField.mobileId ?? logoField.originalId ?? '')
    : '';
  const logoSrc = logoId ? `/api/media/${logoId}` : '/padira-icon.svg';

  return (
    <Link
      href="/"
      aria-label={appName}
      className={`inline-flex items-center text-inherit no-underline ${showName ? 'gap-2 md:gap-3' : 'gap-0'}`}
    >
      <span
        className="relative inline-flex shrink-0 rounded-md bg-white p-1"
        style={{ width: size, height: size }}
      >
        <OptimizedImage
          src={logoSrc}
          alt={appName}
          fill
          style={{
            objectFit: 'contain',
          }}
          priority={false}
        />
      </span>
      {showName ? <BrandWordmark name={appName} logoSize={size} /> : null}
    </Link>
  );
}

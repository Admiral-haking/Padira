import { loadSiteInfo } from '@/lib/cache';

export default async function SiteMaintenancePage() {
  const info = await loadSiteInfo();
  const logoId = info?.logo?.thumbId ?? info?.logo?.mobileId ?? info?.logo?.originalId;
  const name = info?.appName?.trim() || 'فروشگاه پادیرا';

  return (
    <main
      dir="rtl"
      style={{
        minHeight: '100svh',
        display: 'grid',
        placeItems: 'center',
        padding: '32px 20px',
        boxSizing: 'border-box',
        background: 'linear-gradient(145deg, #fff8f8 0%, #ffffff 48%, #f4f7ff 100%)',
        color: '#171923',
        fontFamily: 'Tahoma, Arial, sans-serif',
      }}
    >
      <section style={{ width: 'min(100%, 620px)', textAlign: 'center' }}>
        <div
          style={{
            width: 104,
            height: 104,
            margin: '0 auto 24px',
            borderRadius: 32,
            display: 'grid',
            placeItems: 'center',
            background: '#fff',
            boxShadow: '0 18px 55px rgba(31, 41, 83, 0.14)',
            border: '1px solid rgba(31, 41, 83, 0.08)',
            overflow: 'hidden',
          }}
        >
          {logoId ? (
            <img
              src={`/api/media/${logoId}`}
              alt={name}
              style={{ maxWidth: '78%', maxHeight: '78%', objectFit: 'contain' }}
            />
          ) : (
            <span style={{ color: '#d71920', fontSize: 58, lineHeight: 1 }}>♥</span>
          )}
        </div>
        <p style={{ margin: '0 0 10px', color: '#d71920', fontWeight: 700, fontSize: 14 }}>
          در حال به‌روزرسانی
        </p>
        <h1 style={{ margin: '0 0 16px', fontSize: 'clamp(28px, 6vw, 46px)', lineHeight: 1.35 }}>
          {name} به‌زودی برمی‌گردد
        </h1>
        <p
          style={{ margin: '0 auto', maxWidth: 500, color: '#596174', fontSize: 17, lineHeight: 2 }}
        >
          در حال انجام به‌روزرسانی و بررسی‌های فنی هستیم. اطلاعات شما محفوظ است و سایت در کوتاه‌ترین
          زمان دوباره در دسترس قرار می‌گیرد.
        </p>
        <div
          style={{
            margin: '30px auto 0',
            width: 180,
            height: 6,
            borderRadius: 99,
            background: '#e8ebf3',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: '42%',
              height: '100%',
              borderRadius: 99,
              background: '#d71920',
              animation: 'maintenance-progress 1.6s ease-in-out infinite',
            }}
          />
        </div>
        <style>
          {
            '@keyframes maintenance-progress{0%,100%{transform:translateX(230%)}50%{transform:translateX(0)}}'
          }
        </style>
      </section>
    </main>
  );
}

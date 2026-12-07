import { notFound } from 'next/navigation';

import { loadTorobProductSnapshot } from './data';

function formatPrice(value: number): string {
  return new Intl.NumberFormat('fa-IR').format(Math.max(0, Math.round(value)));
}

export default async function TorobProductSnapshot({ slug }: { slug: string }) {
  const product = await loadTorobProductSnapshot(slug);
  if (!product) {
    notFound();
  }

  const inStock = product.inventoryQuantity > 0;
  const oldPrice =
    product.unitPrice && product.finalPrice && product.unitPrice > product.finalPrice
      ? product.unitPrice
      : undefined;

  return (
    <main
      data-torob-product-snapshot="true"
      dir="rtl"
      style={{
        boxSizing: 'border-box',
        maxWidth: 1040,
        margin: '0 auto',
        padding: 24,
        fontFamily: 'Peyda, sans-serif',
      }}
    >
      <style>{`
        @media (max-width: 760px) {
          [data-torob-product-snapshot="true"] [data-torob-grid] {
            grid-template-columns: 1fr !important;
            gap: 18px !important;
          }
          [data-torob-product-snapshot="true"] {
            padding: 16px !important;
          }
          [data-torob-product-snapshot="true"] h1 {
            font-size: 22px !important;
            margin-bottom: 12px !important;
          }
        }
      `}</style>
      <section
        data-torob-grid
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(220px, 360px) minmax(0, 1fr)',
          gap: 28,
          alignItems: 'start',
        }}
      >
        <div
          style={{
            aspectRatio: '1 / 1',
            border: '1px solid #e5e7eb',
            borderRadius: 8,
            overflow: 'hidden',
            background: '#fff',
          }}
        >
          {product.imageUrl ? (
            <img
              src={product.imageUrl}
              alt={product.title}
              width={640}
              height={640}
              loading="eager"
              fetchPriority="high"
              style={{ display: 'block', width: '100%', height: '100%', objectFit: 'contain' }}
            />
          ) : null}
        </div>

        <div style={{ minWidth: 0 }}>
          <h1 style={{ margin: '0 0 16px', fontSize: 28, lineHeight: 1.5 }}>{product.title}</h1>
          <p
            data-torob-availability
            style={{ margin: '0 0 14px', color: inStock ? '#15803d' : '#b91c1c', fontWeight: 800 }}
          >
            {inStock ? 'موجود' : 'ناموجود'}
          </p>

          {product.finalPrice !== undefined ? (
            <div data-torob-price style={{ marginBottom: 14 }}>
              <p style={{ margin: 0, fontSize: 24, fontWeight: 900 }}>
                {formatPrice(product.finalPrice)} تومان
              </p>
              {oldPrice ? (
                <p style={{ margin: '6px 0 0', color: '#6b7280', textDecoration: 'line-through' }}>
                  {formatPrice(oldPrice)} تومان
                </p>
              ) : null}
              <p style={{ margin: '8px 0 0', color: '#4b5563' }}>
                موجودی: {formatPrice(product.inventoryQuantity)}
              </p>
            </div>
          ) : null}

          {product.guarantee ? (
            <p data-torob-guarantee style={{ margin: '0 0 14px' }}>
              گارانتی: {product.guarantee}
            </p>
          ) : null}

          {product.attributes.length > 0 ? (
            <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
              {product.attributes.map((entry) => (
                <li
                  key={`${entry.label}-${entry.value}`}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 16,
                    padding: '8px 0',
                    borderBottom: '1px solid #f3f4f6',
                  }}
                >
                  <span style={{ color: '#6b7280' }}>{entry.label}</span>
                  <strong>{entry.value}</strong>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </section>
    </main>
  );
}

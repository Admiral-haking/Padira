'use client';

import dynamic from 'next/dynamic';

const ProductSave = dynamic(() => import('@/views/admin/catalog/products/save'), {
  ssr: false,
  loading: () => null,
});

export default function ProductSaveClient() {
  return <ProductSave />;
}

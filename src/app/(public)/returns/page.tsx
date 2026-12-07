import type { Metadata } from 'next';

import StorePolicyView from '@/views/store-policies';

export const dynamic = 'force-static';
export const revalidate = 300;

export const metadata: Metadata = {
  title: 'تست و مرجوعی کالا | پادیرا',
  description: 'شرایط بررسی و مرجوعی کالا در پادیرا.',
};

export default function ReturnsPolicyPage() {
  return <StorePolicyView kind="returns" />;
}

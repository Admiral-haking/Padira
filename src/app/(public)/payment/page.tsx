import type { Metadata } from 'next';

import StorePolicyView from '@/views/store-policies';

export const dynamic = 'force-static';
export const revalidate = 300;

export const metadata: Metadata = {
  title: 'روش‌های پرداخت | پادیرا',
  description: 'روش‌های پرداخت و درگاه‌های قابل ارائه در پادیرا.',
};

export default function PaymentPolicyPage() {
  return <StorePolicyView kind="payment" />;
}

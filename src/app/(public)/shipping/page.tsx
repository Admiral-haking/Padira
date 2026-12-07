import type { Metadata } from 'next';

import StorePolicyView from '@/views/store-policies';

export const dynamic = 'force-static';
export const revalidate = 300;

export const metadata: Metadata = {
  title: 'شرایط ارسال و تحویل | پادیرا',
  description: 'روش‌های ارسال و شرایط تحویل سفارش‌های پادیرا.',
};

export default function ShippingPolicyPage() {
  return <StorePolicyView kind="shipping" />;
}

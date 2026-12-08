import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

const actions = [
  { href: '/admin/orders', label: 'سفارش‌ها' },
  { href: '/admin/catalog/products', label: 'محصولات' },
  { href: '/admin/catalog/variants', label: 'موجودی و تنوع‌ها' },
  { href: '/admin/offers', label: 'فروش ویژه' },
] as const;

export default function QuickActionsPanel() {
  return (
    <Card
      data-ui="dashboard-quick-actions"
      className="mb-5 gap-0 border-border bg-card p-3 text-card-foreground shadow-none md:p-4"
    >
      <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
        <h2 className="whitespace-nowrap px-1 text-sm font-extrabold">اقدام سریع</h2>
        <div className="flex flex-wrap gap-2">
          {actions.map((action) => (
            <Button key={action.href} asChild size="sm" variant="outline">
              <Link href={action.href}>{action.label}</Link>
            </Button>
          ))}
        </div>
      </div>
    </Card>
  );
}

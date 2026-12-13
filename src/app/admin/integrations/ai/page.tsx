import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { buildAdminMetadata } from '@/lib/admin-metadata';

export async function generateMetadata() {
  return buildAdminMetadata('اتصال هوش مصنوعی');
}

export default function AiIntegrationPage() {
  const enabled = process.env.AI_INTEGRATION_ENABLED !== 'false';
  const scopes = (
    process.env.AI_INTEGRATION_SCOPES ??
    'integration:manifest,integration:schema,integration:catalog,integration:orders,integration:inventory,integration:health'
  )
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  return (
    <div className="mx-auto max-w-[900px] space-y-6 p-6 md:p-8">
      <div className="space-y-1">
        <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
          اتصال سامانه هوش مصنوعی
        </h1>
      </div>
      <Card>
        <CardContent className="space-y-4 p-6">
          <Badge variant={enabled ? 'default' : 'secondary'} className="w-fit">
            {enabled ? 'فعال' : 'غیرفعال'}
          </Badge>
          <p>پروتکل: 1.0.0</p>
          <p>اکوسیستم: unified-commerce-ecosystem</p>
          <p>مؤلفه: padira-site</p>
          <p>
            Credential:{' '}
            {process.env.AI_INTEGRATION_API_KEY
              ? 'تنظیم شده — مقدار secret نمایش داده نمی‌شود'
              : 'تنظیم نشده'}
          </p>
          <p>Scopeها: {scopes.length ? scopes.join('، ') : 'تنظیم نشده'}</p>
          <p className="text-sm text-muted-foreground">
            این صفحه فقط وضعیت اتصال را نمایش می‌دهد. عملیات نوشتن، چرخش credential و تغییر موجودی
            از طریق آن انجام نمی‌شود.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

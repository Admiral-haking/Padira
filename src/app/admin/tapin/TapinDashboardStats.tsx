import { Card, CardContent } from '@/components/ui/card';
import { memo } from 'react';

export const TapinDashboardStats = memo(function TapinDashboardStats({
  items,
}: {
  items: Array<[string, string]>;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {items.map(([title, value]) => (
        <Card key={title}>
          <CardContent className="space-y-2 py-4">
            <p className="text-sm text-muted-foreground">{title}</p>
            <p className="text-xl font-semibold">{value}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
});

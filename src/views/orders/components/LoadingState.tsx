import { Card, CardContent } from '@/components/ui/card';

export default function LoadingState() {
  return (
    <div role="status" aria-label="در حال بارگذاری سفارش‌ها" className="space-y-3">
      {[0, 1].map((index) => (
        <Card key={index} className="shadow-none">
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="h-5 w-40 animate-pulse rounded bg-muted" />
              <div className="h-7 w-24 animate-pulse rounded-full bg-muted" />
            </div>
            <div className="h-4 w-2/5 animate-pulse rounded bg-muted" />
            <div className="h-2 w-full animate-pulse rounded-full bg-muted" />
            <div className="h-4 w-3/5 animate-pulse rounded bg-muted" />
            <div className="h-12 w-full animate-pulse rounded-md bg-muted" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

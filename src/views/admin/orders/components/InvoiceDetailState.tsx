import { Alert } from '@/components/ui/alert';
import Splash from '@/components/splash';

type Props = {
  loading?: boolean;
  error?: string | null;
  notFound?: boolean;
};

export function InvoiceDetailState({ loading, error, notFound }: Props) {
  if (loading) {
    return <Splash />;
  }

  if (error) {
    return (
      <Alert
        className={
          notFound
            ? 'border-warning/30 bg-warning/5 text-warning-foreground'
            : 'border-destructive/30 bg-destructive/5 text-destructive'
        }
      >
        {notFound ? 'سفارش مورد نظر یافت نشد.' : error}
      </Alert>
    );
  }

  return (
    <Alert className="border-warning/30 bg-warning/5 text-warning-foreground">
      سفارش مورد نظر یافت نشد.
    </Alert>
  );
}

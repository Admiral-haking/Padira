import { Alert, Container } from '@mui/material';
import Splash from '@/components/splash';

type Props = {
  loading?: boolean;
  error?: string | null;
  notFound?: boolean;
};

export function InvoiceDetailState({ loading, error, notFound }: Props) {
  if (loading) {
    return (
      <Container maxWidth="lg" sx={{ py: 6 }}>
        <Splash />
      </Container>
    );
  }

  if (error) {
    return (
      <Container maxWidth="lg" sx={{ py: 6 }}>
        <Alert severity={notFound ? 'warning' : 'error'}>
          {notFound ? 'سفارش مورد نظر یافت نشد.' : error}
        </Alert>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ py: 6 }}>
      <Alert severity="warning">سفارش مورد نظر یافت نشد.</Alert>
    </Container>
  );
}

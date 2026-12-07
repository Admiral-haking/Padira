import { Container } from '@mui/material';

import BrandAdminView from '@/views/admin/brand';
import { buildAdminMetadata } from '@/lib/admin-metadata';

const PAGE_TITLE = 'برندها';

export async function generateMetadata() {
  return buildAdminMetadata(PAGE_TITLE);
}

export default function Page() {
  return (
    <Container maxWidth="lg" sx={{ py: 0 }}>
      <BrandAdminView />
    </Container>
  );
}

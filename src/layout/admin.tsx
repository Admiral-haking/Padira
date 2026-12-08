import { Box, Container } from '@mui/material';
import AdminHeaderDesktop from './core/admin-header';
import AdminDrawer from './core/admin-drawer';
import AdminHeaderMobile from './core/admin-header-mobile';
import AdminAssistantWidget from './components/admin-assistant-widget';
import AdminAlertStack from '@/components/admin/admin-alert-stack';
import AdminBreadcrumbs from './core/admin-breadcrumbs';
import { AdminShadcnBridge } from '@/components/admin/admin-shadcn-bridge';

export function LayoutAdmin({ children }: ChildrenProps) {
  return (
    <AdminShadcnBridge>
      <Box
        position="relative"
        sx={{ minHeight: '100dvh', overflowX: 'clip', overflowY: 'visible', pb: { xs: 10, md: 3 } }}
      >
        <Box>
          <Container maxWidth="lg" sx={{ display: { xs: 'none', md: 'block' } }}>
            <AdminHeaderDesktop />
          </Container>
          <AdminBreadcrumbs />
          {children}
        </Box>
        <AdminHeaderMobile />
        <AdminAssistantWidget />
        <AdminAlertStack />
        <AdminDrawer />
      </Box>
    </AdminShadcnBridge>
  );
}

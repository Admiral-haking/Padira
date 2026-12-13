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
      <div className="relative min-h-dvh overflow-x-clip overflow-y-visible pb-10 md:pb-3">
        <div>
          <div className="mx-auto hidden w-full max-w-[1200px] px-6 md:block">
            <AdminHeaderDesktop />
          </div>
          <AdminBreadcrumbs />
          {children}
        </div>
        <AdminHeaderMobile />
        <AdminAssistantWidget />
        <AdminAlertStack />
        <AdminDrawer />
      </div>
    </AdminShadcnBridge>
  );
}

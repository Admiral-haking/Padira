'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';

const WebVitalsReporter = dynamic(() => import('@/components/web-vitals-reporter'), { ssr: false });
const CustomerVisitTracker = dynamic(() => import('@/components/customer-visit-tracker'), {
  ssr: false,
});

function scheduleIdle(callback: () => void) {
  if (typeof window === 'undefined') {
    return () => {};
  }
  const idleCallback = window.requestIdleCallback;
  if (typeof idleCallback === 'function') {
    const id = idleCallback(callback, { timeout: 4000 });
    return () => window.cancelIdleCallback?.(id);
  }
  const id = window.setTimeout(callback, 3500);
  return () => window.clearTimeout(id);
}

export default function DeferredClientEffects({
  customerMonitoringEnabled = true,
}: {
  customerMonitoringEnabled?: boolean;
}) {
  const [ready, setReady] = useState(false);
  const [isAdminRoute, setIsAdminRoute] = useState(false);

  useEffect(() => {
    setIsAdminRoute(window.location.pathname.startsWith('/admin'));
    return scheduleIdle(() => setReady(true));
  }, []);

  if (!ready) {
    return null;
  }

  return (
    <>
      <WebVitalsReporter />
      {customerMonitoringEnabled && !isAdminRoute ? <CustomerVisitTracker /> : null}
    </>
  );
}

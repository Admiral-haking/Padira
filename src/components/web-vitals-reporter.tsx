'use client';

import { useReportWebVitals } from 'next/web-vitals';

import { axiosRequest } from '@/utils/axios-request';

type WebVitalPayload = {
  id: string;
  name: string;
  value: number;
  rating?: string;
  delta?: number;
  navigationType?: string;
  route?: string;
};

export default function WebVitalsReporter() {
  useReportWebVitals((metric) => {
    const payload: WebVitalPayload = {
      id: metric.id,
      name: metric.name,
      value: metric.value,
      rating: metric.rating,
      delta: metric.delta,
      navigationType: metric.navigationType,
      route: typeof window !== 'undefined' ? window.location.pathname : undefined,
    };

    const body = JSON.stringify(payload);
    const send = () => {
      try {
        if (navigator.sendBeacon) {
          navigator.sendBeacon(
            '/api/client-vitals',
            new Blob([body], { type: 'application/json' }),
          );
          return;
        }
        void axiosRequest('/api/client-vitals', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body,
          keepalive: true,
        }).catch(() => {});
      } catch {
        // Reporting must never affect the user-facing page.
      }
    };

    window.setTimeout(send, 3000);
  });

  return null;
}

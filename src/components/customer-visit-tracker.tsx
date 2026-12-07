'use client';

import { useEffect, useRef } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { axiosRequest } from '@/utils/axios-request';

const VISITOR_KEY = 'customer_visit_visitor_id';
const SESSION_KEY = 'customer_visit_session';
const SESSION_TTL_MS = 30 * 60 * 1000;

type StoredSession = {
  id: string;
  landingPath: string;
  startedAt: number;
  lastSeenAt: number;
  pageSequence: number;
  referrer: string;
  source: string;
  medium: string;
  campaign: string;
};

function randomId(prefix: string) {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi?.randomUUID) return `${prefix}_${cryptoApi.randomUUID()}`;
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

function readJson<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Tracking must not affect the storefront.
  }
}

function getVisitorId() {
  try {
    const existing = window.localStorage.getItem(VISITOR_KEY);
    if (existing) return existing;
    const next = randomId('visitor');
    window.localStorage.setItem(VISITOR_KEY, next);
    return next;
  } catch {
    return randomId('visitor');
  }
}

function sourceFromReferrer(referrer: string, params: URLSearchParams) {
  const utmSource = params.get('utm_source')?.trim();
  if (utmSource) return utmSource.slice(0, 120);
  if (!referrer) return 'direct';
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, '');
    if (host.includes('google')) return 'google';
    if (host.includes('torob')) return 'torob';
    if (host.includes('instagram')) return 'instagram';
    if (host.includes('t.me') || host.includes('telegram')) return 'telegram';
    return host.slice(0, 120);
  } catch {
    return 'referral';
  }
}

function deviceFromViewport(): 'mobile' | 'tablet' | 'desktop' | 'unknown' {
  if (typeof window === 'undefined') return 'unknown';
  const width = window.innerWidth;
  if (width <= 640) return 'mobile';
  if (width <= 1024) return 'tablet';
  return 'desktop';
}

function getSession(path: string, params: URLSearchParams): StoredSession {
  const now = Date.now();
  const existing = readJson<StoredSession>(SESSION_KEY);
  if (existing && now - existing.lastSeenAt < SESSION_TTL_MS) {
    return { ...existing, lastSeenAt: now, pageSequence: existing.pageSequence + 1 };
  }

  const referrer = document.referrer || '';
  const source = sourceFromReferrer(referrer, params);
  return {
    id: randomId('session'),
    landingPath: path,
    startedAt: now,
    lastSeenAt: now,
    pageSequence: 1,
    referrer,
    source,
    medium: params.get('utm_medium')?.trim().slice(0, 120) || (referrer ? 'referral' : 'direct'),
    campaign: params.get('utm_campaign')?.trim().slice(0, 160) || '',
  };
}

function sendVisit(payload: Record<string, unknown>) {
  const body = JSON.stringify(payload);
  try {
    if (navigator.sendBeacon) {
      navigator.sendBeacon('/api/customer-visits', new Blob([body], { type: 'application/json' }));
      return;
    }
    void axiosRequest('/api/customer-visits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Ignore reporting failures.
  }
}

export default function CustomerVisitTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentPathRef = useRef('');
  const visitorIdRef = useRef('');
  const sessionRef = useRef<StoredSession | null>(null);
  const lastHeartbeatMsRef = useRef(0);
  const activeDurationMsRef = useRef(0);
  const activeStartedAtRef = useRef<number | null>(null);

  useEffect(() => {
    // Back-office activity is operational traffic, not customer behaviour. It
    // polluted conversion reports and produced sessions hundreds of minutes long.
    if (pathname === '/admin' || pathname.startsWith('/admin/')) {
      currentPathRef.current = '';
      sessionRef.current = null;
      activeDurationMsRef.current = 0;
      activeStartedAtRef.current = null;
      return;
    }
    const path = `${pathname}${searchParams.toString() ? `?${searchParams.toString()}` : ''}`;
    const params = new URLSearchParams(searchParams.toString());
    const visitorId = visitorIdRef.current || getVisitorId();
    visitorIdRef.current = visitorId;
    const session = getSession(path, params);
    sessionRef.current = session;
    writeJson(SESSION_KEY, session);
    activeDurationMsRef.current = 0;
    activeStartedAtRef.current = document.visibilityState === 'visible' ? Date.now() : null;
    lastHeartbeatMsRef.current = 0;
    currentPathRef.current = path;

    sendVisit({
      eventType: 'pageview',
      visitorId,
      sessionId: session.id,
      path,
      title: document.title,
      referrer: session.referrer,
      landingPath: session.landingPath,
      source: session.source,
      medium: session.medium,
      campaign: session.campaign,
      pageSequence: session.pageSequence,
      device: deviceFromViewport(),
      viewport: { width: window.innerWidth, height: window.innerHeight },
    });
  }, [pathname, searchParams]);

  useEffect(() => {
    const pauseActiveTimer = () => {
      if (activeStartedAtRef.current === null) return;
      activeDurationMsRef.current += Date.now() - activeStartedAtRef.current;
      activeStartedAtRef.current = null;
    };
    const resumeActiveTimer = () => {
      if (activeStartedAtRef.current === null && currentPathRef.current) {
        activeStartedAtRef.current = Date.now();
      }
    };
    const flush = () => {
      const session = sessionRef.current;
      if (!session || !visitorIdRef.current || !currentPathRef.current) return;
      const durationMs =
        activeDurationMsRef.current +
        (activeStartedAtRef.current === null ? 0 : Date.now() - activeStartedAtRef.current);
      if (durationMs > 0 && Math.abs(durationMs - lastHeartbeatMsRef.current) < 1500) return;
      lastHeartbeatMsRef.current = durationMs;
      sendVisit({
        eventType: 'heartbeat',
        visitorId: visitorIdRef.current,
        sessionId: session.id,
        path: currentPathRef.current,
        title: document.title,
        landingPath: session.landingPath,
        source: session.source,
        medium: session.medium,
        campaign: session.campaign,
        durationMs,
        pageSequence: session.pageSequence,
        device: deviceFromViewport(),
        viewport: { width: window.innerWidth, height: window.innerHeight },
      });
      writeJson(SESSION_KEY, { ...session, lastSeenAt: Date.now() });
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        pauseActiveTimer();
        flush();
      } else {
        resumeActiveTimer();
      }
    };
    const handlePageHide = () => {
      pauseActiveTimer();
      flush();
    };

    const interval = window.setInterval(flush, 20_000);
    window.addEventListener('pagehide', handlePageHide);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('pagehide', handlePageHide);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      pauseActiveTimer();
      flush();
    };
  }, []);

  return null;
}

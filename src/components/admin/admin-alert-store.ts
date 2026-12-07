'use client';

import { useSyncExternalStore } from 'react';
import type { AdminAlert } from './admin-alerts';
import {
  adminAlertEventName,
  adminAlertStorageKey,
  dedupeAlerts,
  normalizeAdminAlert,
} from './admin-alerts';

const MAX_ALERTS = 50;
let alerts: AdminAlert[] = [];
const listeners = new Set<() => void>();
let initialized = false;

function emit() {
  listeners.forEach((listener) => listener());
}

function persist() {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(adminAlertStorageKey(), JSON.stringify(alerts.slice(-MAX_ALERTS)));
}

function initialize() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  try {
    const stored = JSON.parse(window.localStorage.getItem(adminAlertStorageKey()) ?? '[]');
    alerts = Array.isArray(stored)
      ? dedupeAlerts(stored.map(normalizeAdminAlert)).slice(-MAX_ALERTS)
      : [];
  } catch {
    alerts = [];
  }
  window.addEventListener(adminAlertEventName(), ((event: CustomEvent<AdminAlert>) =>
    addAlert(event.detail)) as EventListener);
}

export function addAlert(alert: AdminAlert) {
  initialize();
  const next = normalizeAdminAlert({ ...alert, read: false });
  alerts = dedupeAlerts([...alerts, next]).slice(-MAX_ALERTS);
  persist();
  emit();
}

export function dismissAlert(id: string) {
  alerts = alerts.filter((alert) => alert.id !== id);
  persist();
  emit();
}

export function markAlertRead(id: string) {
  alerts = alerts.map((alert) => (alert.id === id ? { ...alert, read: true } : alert));
  persist();
  emit();
}

export function markAllAlertsRead() {
  alerts = alerts.map((alert) => ({ ...alert, read: true }));
  persist();
  emit();
}

export function clearDismissibleAlerts() {
  alerts = alerts.filter((alert) => alert.persistent && !alert.read);
  persist();
  emit();
}

function subscribe(listener: () => void) {
  initialize();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  initialize();
  return alerts;
}

export function useAdminAlerts() {
  return useSyncExternalStore(subscribe, getSnapshot, () => []);
}

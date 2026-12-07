'use client';

import { useEffect, useState } from 'react';
import { axiosRequest } from '@/utils/axios-request';
import type {
  ProductCreationDestination,
  ProductCreationOperationStatus,
} from '@/services/marketplace/product-creation/orchestration-contract';
import type { ProductCreationOperationResult } from '@/domain/product-creation/operation';

export type OperationDestinationSnapshot = {
  destination: ProductCreationDestination;
  jobId: string;
  status: string;
  attempts?: number;
  progress?: {
    total: number;
    completed: number;
    succeeded: number;
    failed: number;
    updatedAt?: string;
  };
  result?: Record<string, unknown>;
  lastError?: string | null;
  updatedAt?: string;
};

export type OperationSnapshot = {
  operationId: string;
  status: ProductCreationOperationStatus;
  destinations: OperationDestinationSnapshot[];
  summary?: {
    total?: number;
    verified?: number;
    pending?: number;
    failed?: number;
    mismatched?: number;
  };
  normalizedOperation?: ProductCreationOperationResult;
  updatedAt?: string;
};

const TERMINAL_STATUSES = new Set<ProductCreationOperationStatus>([
  'succeeded',
  'partial',
  'pending_reconciliation',
  'timeout_unknown',
  'failed',
  'cancelled',
  'blocked',
]);
const MAX_CONSECUTIVE_POLL_FAILURES = 8;

const STATUS_LABELS: Record<string, string> = {
  accepted: 'پذیرفته شد',
  queued: 'در صف اجرا',
  running: 'در حال اجرا',
  succeeded: 'تأیید شد',
  partial: 'ناقص',
  pending_reconciliation: 'نیازمند بررسی مجدد',
  timeout_unknown: 'نتیجه قطعی نیست؛ بررسی مجدد لازم است',
  failed: 'ناموفق',
  cancelled: 'لغو شد',
  blocked: 'متوقف به‌دلیل آماده نبودن worker',
};

export function buildDestinationKey(destination: ProductCreationDestination): string {
  return `${destination.platform}:${String(destination.vendorId).trim()}:${String(destination.categoryId).trim()}`;
}

export function normalizeOperationDestinations(
  destinations: ProductCreationDestination[],
): ProductCreationDestination[] {
  const seen = new Set<string>();
  return destinations.flatMap((destination) => {
    const normalized = {
      platform: destination.platform,
      vendorId: String(destination.vendorId).trim(),
      categoryId: String(destination.categoryId).trim(),
    } satisfies ProductCreationDestination;
    const key = buildDestinationKey(normalized);
    if (!normalized.vendorId || !normalized.categoryId || seen.has(key)) return [];
    seen.add(key);
    return [normalized];
  });
}

export function isTerminalOperationStatus(status: string): boolean {
  return TERMINAL_STATUSES.has(status as ProductCreationOperationStatus);
}

export function operationStatusLabel(status: string): string {
  return STATUS_LABELS[status] || 'وضعیت نامشخص';
}

export function useProductCreationOperation(
  operationId: string | null,
  options: {
    intervalMs?: number;
    onUpdate?: (snapshot: OperationSnapshot) => void;
  } = {},
) {
  const intervalMs = Math.max(500, options.intervalMs ?? 1000);
  const [snapshot, setSnapshot] = useState<OperationSnapshot | null>(null);
  const [loading, setLoading] = useState(Boolean(operationId));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!operationId) {
      setSnapshot(null);
      setLoading(false);
      setError(null);
      return;
    }
    const controller = new AbortController();
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let delay = intervalMs;
    let consecutiveFailures = 0;

    const poll = async () => {
      if (!active || controller.signal.aborted) return;
      try {
        const response = await axiosRequest(
          `/api/marketplace/product-creation-operations/${encodeURIComponent(operationId)}`,
          { signal: controller.signal, cache: 'no-store' },
        );
        const data = (await response.json().catch(() => ({}))) as {
          operation?: OperationSnapshot;
          error?: string;
        };
        if (!response.ok || !data.operation)
          throw new Error(data.error || 'خواندن وضعیت عملیات ناموفق بود');
        if (!active) return;
        setSnapshot(data.operation);
        setLoading(false);
        setError(null);
        consecutiveFailures = 0;
        options.onUpdate?.(data.operation);
        if (isTerminalOperationStatus(data.operation.status)) return;
        delay = intervalMs;
      } catch (pollError) {
        if (!active || controller.signal.aborted) return;
        setLoading(false);
        setError(pollError instanceof Error ? pollError.message : 'خطای پایش عملیات');
        consecutiveFailures += 1;
        if (consecutiveFailures >= MAX_CONSECUTIVE_POLL_FAILURES) return;
        delay = Math.min(5000, Math.max(intervalMs, delay * 2));
      }
      if (active && !controller.signal.aborted) timer = setTimeout(() => void poll(), delay);
    };

    void poll();
    return () => {
      active = false;
      controller.abort();
      if (timer) clearTimeout(timer);
    };
  }, [operationId, intervalMs, options.onUpdate]);

  return { snapshot, loading, error };
}

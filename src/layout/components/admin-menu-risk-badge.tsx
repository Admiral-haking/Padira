'use client';

import { useEffect, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { axiosRequest } from '@/utils/axios-request';

type RiskCounts = { total: number; critical: number; warning: number };

const POLL_MS = 120_000;

/**
 * Open-risk counter next to the inventory-risk menu entry. Oversell risks were
 * only visible to someone who already opened the risk page; the badge puts the
 * number in front of every admin on every screen.
 */
export default function AdminMenuRiskBadge() {
  const [counts, setCounts] = useState<RiskCounts | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const response = await axiosRequest('/api/admin/inventory-risk?countOnly=1', {
          credentials: 'include',
        });
        if (!response.ok) return;
        const payload = (await response.json()) as RiskCounts;
        if (active) setCounts(payload);
      } catch {
        /* the badge is decoration; a failed poll must not disturb the menu */
      }
    };
    void load();
    const timer = setInterval(load, POLL_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  if (!counts || counts.total <= 0) return null;

  const critical = counts.critical > 0;
  return (
    <Badge
      variant={critical ? 'destructive' : 'outline'}
      title={
        critical
          ? `${counts.critical} مورد بحرانی و ${counts.warning} هشدار موجودی باز است.`
          : `${counts.warning} هشدار موجودی باز است.`
      }
      className={
        critical
          ? 'h-5 px-1.5 font-extrabold'
          : 'h-5 border-amber-500/40 bg-amber-500/10 px-1.5 font-extrabold text-amber-700 dark:text-amber-300'
      }
    >
      {counts.total.toLocaleString('fa-IR')}
    </Badge>
  );
}

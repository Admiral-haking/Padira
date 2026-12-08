'use client';

import Link from 'next/link';
import { Ban, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import axios from 'axios';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { apiErrorMessage } from '@/utils/api';

import type { OfferListItem } from '..';

interface OffersTableProps {
  items: OfferListItem[];
}

function formatAmount(type: string, amount?: number): string {
  if (amount == null) return '—';
  if (type === 'percentage') return `${amount}%`;
  return `${new Intl.NumberFormat('fa-IR').format(amount)} تومان`;
}

function formatDate(value?: string): string {
  if (!value) return '—';
  return new Date(value).toLocaleString('fa-IR', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
}

export default function OffersTable({ items }: OffersTableProps) {
  const handleDelete = async (id: string, code: string) => {
    if (!window.confirm(`آیا از غیرفعال کردن کوپن «${code}» مطمئن هستید؟`)) return;

    try {
      await axios.delete(`/api/offers/${id}`, { withCredentials: true });
    } catch (err) {
      toast.error(apiErrorMessage(err, 'غیرفعال‌سازی با خطا مواجه شد'));
      return;
    }

    toast.success('کوپن غیرفعال شد');
    window.location.reload();
  };

  return (
    <Card className="overflow-hidden py-0 shadow-none">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>کد</TableHead>
            <TableHead>نوع</TableHead>
            <TableHead>مقدار</TableHead>
            <TableHead>محدودیت‌ها</TableHead>
            <TableHead>بازه زمانی</TableHead>
            <TableHead className="text-end">وضعیت</TableHead>
            <TableHead className="text-end">عملیات</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item) => (
            <TableRow key={item.id}>
              <TableCell>
                <p className="font-semibold">{item.code}</p>
                <p className="text-xs text-muted-foreground">
                  استفاده شده: {item.timesRedeemed.toLocaleString('fa-IR')}
                </p>
              </TableCell>
              <TableCell>{item.type}</TableCell>
              <TableCell className="font-semibold">
                {formatAmount(item.type, item.amount)}
              </TableCell>
              <TableCell>
                <div className="space-y-1 text-sm">
                  <p>کل: {item.usageLimitTotal ?? 'نامحدود'}</p>
                  <p>هر کاربر: {item.usageLimitPerUser ?? 'نامحدود'}</p>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {item.firstOrderOnly ? (
                      <Badge variant="outline" className="border-sky-300 text-sky-700">
                        اولین خرید
                      </Badge>
                    ) : null}
                    {item.cartRecoveryOnly ? (
                      <Badge variant="outline" className="border-amber-300 text-amber-700">
                        بازیابی سبد
                      </Badge>
                    ) : null}
                  </div>
                </div>
              </TableCell>
              <TableCell>
                <div className="space-y-1 text-sm text-muted-foreground">
                  <p>از: {formatDate(item.startsAt)}</p>
                  <p>تا: {formatDate(item.endsAt)}</p>
                </div>
              </TableCell>
              <TableCell className="text-end">
                <Badge
                  variant={item.isActive ? 'secondary' : 'outline'}
                  className={item.isActive ? 'bg-emerald-100 text-emerald-800' : undefined}
                >
                  {item.isActive ? 'فعال' : 'غیرفعال'}
                </Badge>
              </TableCell>
              <TableCell>
                <div className="flex justify-end gap-1">
                  <Button asChild size="icon" variant="ghost">
                    <Link
                      href={`/admin/offers/save?id=${item.id}`}
                      aria-label="ویرایش کوپن"
                      title="ویرایش کوپن"
                    >
                      <Pencil className="size-4" aria-hidden />
                    </Link>
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label="غیرفعال‌سازی کوپن"
                    title="غیرفعال‌سازی کوپن"
                    onClick={() => void handleDelete(item.id, item.code)}
                  >
                    <Ban className="size-4" aria-hidden />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
          {items.length === 0 ? (
            <TableRow>
              <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                هیچ کوپنی ثبت نشده است.
              </TableCell>
            </TableRow>
          ) : null}
        </TableBody>
      </Table>
    </Card>
  );
}

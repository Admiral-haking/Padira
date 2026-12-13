'use client';

import { Pencil, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { TransportListItem } from '..';
import { apiErrorMessage } from '@/utils/api';
import axios from 'axios';

interface TransportTableProps {
  items: TransportListItem[];
}

function formatPrice(value: number): string {
  return new Intl.NumberFormat('fa-IR').format(value);
}

export default function TransportTable({ items }: TransportTableProps) {
  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`آیا از حذف روش «${name}» مطمئن هستید؟`)) {
      return;
    }

    try {
      await axios.delete(`/api/transport/${id}`, { withCredentials: true });
    } catch (err) {
      toast.error(apiErrorMessage(err, 'حذف با خطا مواجه شد'));
      return;
    }

    toast.success('روش حمل و نقل حذف شد');
    window.location.reload();
  };

  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <Table className="min-w-[760px]">
        <TableHeader>
          <TableRow>
            <TableHead>نام</TableHead>
            <TableHead>وضعیت</TableHead>
            <TableHead>مقصد / پایه</TableHead>
            <TableHead>محدودیت وزن</TableHead>
            <TableHead className="text-right">به‌روزرسانی</TableHead>
            <TableHead className="text-right">عملیات</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
            {items.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="align-top">
                  <div className="space-y-1">
                    <p className="font-semibold">{item.name}</p>
                    {(item.pricingRows ?? []).map((row, idx) => (
                      <p className="text-xs leading-5 text-muted-foreground" key={idx}>
                        {row.label || row.destRegion || 'عمومی'} • {formatPrice(row.basePrice)}{' '}
                        تومان تا {row.baseWeightLimit} {row.baseWeightUnit}
                      </p>
                    ))}
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant={item.isActive ? 'default' : 'secondary'}>
                    {item.isActive ? 'فعال' : 'غیرفعال'}
                  </Badge>
                </TableCell>
                <TableCell>
                  {(item.pricingRows ?? []).map((row, idx) => (
                    <p className="text-sm" key={idx}>
                      {row.destRegion || 'عمومی'}
                    </p>
                  ))}
                </TableCell>
                <TableCell>
                  {(item.pricingRows ?? []).map((row, idx) => (
                    <p className="text-sm" key={idx}>
                      {row.maxWeight ? `${row.maxWeight} ${row.baseWeightUnit}` : '—'}
                    </p>
                  ))}
                </TableCell>
                <TableCell align="right">
                  <span className="text-sm text-muted-foreground">
                    {item.updatedAt ? new Date(item.updatedAt).toLocaleString('fa-IR') : '-'}
                  </span>
                </TableCell>
                <TableCell align="right">
                  <div className="flex items-center justify-end gap-1">
                    <Button asChild variant="ghost" size="icon" aria-label="ویرایش روش حمل و نقل">
                      <Link href={`/admin/transport/save?id=${item.id}`}>
                        <Pencil aria-hidden="true" />
                      </Link>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`حذف روش ${item.name}`}
                      onClick={() => handleDelete(item.id, item.name)}
                    >
                      <Trash2 aria-hidden="true" className="text-destructive" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}

            {items.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                  هیچ روش حمل و نقلی ثبت نشده است.
                </TableCell>
              </TableRow>
            )}
        </TableBody>
      </Table>
    </div>
  );
}

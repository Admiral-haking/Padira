'use client';

import Link from 'next/link';
import { Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { apiErrorMessage } from '@/utils/api';
import axios from 'axios';
import type { MetaOverrideListItem } from '..';

interface MetaOverridesTableProps {
  items: MetaOverrideListItem[];
}

export default function MetaOverridesTable({ items }: MetaOverridesTableProps) {
  const handleDelete = async (id: string, slug: string) => {
    const confirmed = window.confirm(`آیا از حذف Meta Override برای «${slug}» مطمئن هستید؟`);
    if (!confirmed) return;

    try {
      await axios.delete(`/api/seo/meta-overrides/${id}`, { withCredentials: true });
    } catch (err) {
      toast.error(apiErrorMessage(err, 'حذف با خطا مواجه شد'));
      return;
    }

    toast.success('Meta Override با موفقیت حذف شد');
    window.location.reload();
  };

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table className="min-w-[900px]">
            <TableHeader>
              <TableRow>
                <TableHead className="w-[18%]">مسیر</TableHead>
                <TableHead className="w-[18%]">عنوان</TableHead>
                <TableHead>توضیح</TableHead>
                <TableHead className="w-[10%]">وضعیت</TableHead>
                <TableHead className="w-[16%]">به‌روزرسانی</TableHead>
                <TableHead className="w-[9%] text-center">عملیات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.length ? (
                items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="max-w-56">
                      <p className="break-all font-semibold" dir="ltr">
                        {item.slug}
                      </p>
                      {item.canonical ? (
                        <p className="mt-1 break-all text-xs text-muted-foreground" dir="ltr">
                          Canonical: {item.canonical}
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell className="max-w-56">
                      <span className="line-clamp-2">{item.title ?? '-'}</span>
                    </TableCell>
                    <TableCell className="max-w-md">
                      <span className="line-clamp-3 text-sm text-muted-foreground">
                        {item.description ?? '-'}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={
                          item.noindex
                            ? 'border-warning/40 bg-warning/20 text-warning-foreground'
                            : 'border-success/30 bg-success/10 text-success'
                        }
                      >
                        {item.noindex ? 'Noindex' : 'Index'}
                      </Badge>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                      {item.updatedAt ? new Date(item.updatedAt).toLocaleString('fa-IR') : '-'}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-center gap-1">
                        <Button
                          asChild
                          variant="ghost"
                          size="icon"
                          aria-label="ویرایش Meta Override"
                          title="ویرایش"
                        >
                          <Link href={`/admin/seo/meta-overrides/save?id=${item.id}`}>
                            <Pencil aria-hidden="true" className="size-4" />
                          </Link>
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="حذف Meta Override"
                          title="حذف"
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => handleDelete(item.id, item.slug)}
                        >
                          <Trash2 aria-hidden="true" className="size-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell className="h-28 text-center text-muted-foreground" colSpan={6}>
                    هیچ Meta Override ثبت نشده است.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

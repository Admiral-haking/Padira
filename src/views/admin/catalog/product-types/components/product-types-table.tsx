'use client';

import { axiosRequest } from '@/utils/axios-request';
import Link from 'next/link';
import { toast } from 'sonner';
import type { ProductTypeListItem } from '..';
import { JSX } from 'react';
import { Card } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Pencil, Trash2 } from 'lucide-react';

interface ProductTypesTableProps {
  productTypes: ProductTypeListItem[];
  onRefresh?: () => Promise<void> | void;
}

export default function ProductTypesTable({
  productTypes,
  onRefresh,
}: ProductTypesTableProps): JSX.Element {
  async function handleDelete(id: string): Promise<void> {
    if (!window.confirm('آیا از حذف این نوع محصول مطمئن هستید؟')) {
      return;
    }

    const response = await axiosRequest(`/api/catalog/product-types/${id}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
    });

    if (!response.ok) {
      const message = (await response.text().catch(() => '')) || response.statusText;
      toast.error(message || 'خطا در حذف نوع محصول');
      return;
    }

    toast.success('نوع محصول با موفقیت حذف شد.');
    if (typeof onRefresh === 'function') {
      try {
        await onRefresh();
      } catch (err) {
        console.error(err);
        window.location.reload();
      }
    } else {
      window.location.reload();
    }
  }

  return (
    <Card className="overflow-hidden p-0">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>نام</TableHead>
            <TableHead className="text-end">نسخه</TableHead>
            <TableHead className="text-end">تعداد ویژگی‌ها</TableHead>
            <TableHead className="text-end">عملیات</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {productTypes.map((type) => (
            <TableRow key={type._id}>
              <TableCell className="font-semibold">{type.name}</TableCell>
              <TableCell className="text-end">
                <Badge variant="outline">{type.version ?? 1}</Badge>
              </TableCell>
              <TableCell className="text-end">{type.attributes?.length ?? 0}</TableCell>
              <TableCell>
                <div className="flex justify-end gap-1">
                  <Button asChild variant="ghost" size="icon" aria-label="ویرایش نوع محصول">
                    <Link href={`/admin/catalog/product-types/save?id=${type._id}`}>
                      <Pencil />
                    </Link>
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-destructive hover:text-destructive"
                    onClick={() => handleDelete(type._id)}
                    aria-label="حذف نوع محصول"
                  >
                    <Trash2 />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
          {productTypes.length === 0 && (
            <TableRow>
              <TableCell colSpan={4} className="py-10 text-center text-muted-foreground">
                نوع محصولی یافت نشد.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </Card>
  );
}

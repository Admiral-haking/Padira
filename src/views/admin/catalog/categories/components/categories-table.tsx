'use client';

import Link from 'next/link';
import { FolderOpen, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import axios from 'axios';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { apiErrorMessage } from '@/utils/api';

import type { CategoryListItem } from '..';

interface CategoriesTableProps {
  categories: CategoryListItem[];
  onOpen: (id: string) => void;
  loading: boolean;
}

export default function CategoriesTable({ categories, onOpen, loading }: CategoriesTableProps) {
  async function handleDelete(category: CategoryListItem) {
    if (category.childCount > 0) {
      toast.error('ابتدا زیردسته‌های این دسته‌بندی را حذف کنید');
      return;
    }
    const confirmed = window.confirm(`آیا از حذف «${category.name}» مطمئن هستید؟`);
    if (!confirmed) return;

    try {
      await axios.delete(`/api/catalog/categories/${category.id}`, { withCredentials: true });
    } catch (err) {
      toast.error(apiErrorMessage(err, 'حذف دسته‌بندی با خطا مواجه شد'));
      return;
    }

    toast.success('دسته‌بندی با موفقیت حذف شد');
    window.location.reload();
  }

  return (
    <Card className="overflow-hidden py-0 shadow-none">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>عنوان</TableHead>
            <TableHead>نوع محصول</TableHead>
            <TableHead className="text-end">وضعیت</TableHead>
            <TableHead className="w-44 text-end">عملیات</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading
            ? Array.from({ length: 8 }, (_, index) => (
                <TableRow key={`category-skeleton-${index}`}>
                  <TableCell colSpan={4}>
                    <Skeleton className="h-8 w-full" />
                  </TableCell>
                </TableRow>
              ))
            : categories.map((category) => (
                <TableRow key={category.id}>
                  <TableCell>
                    <div
                      className="space-y-1"
                      style={{ paddingInlineStart: `${category.depth * 1.25}rem` }}
                    >
                      <p className="font-semibold">{category.name}</p>
                      {category.parentId && (
                        <p className="text-xs text-muted-foreground">
                          شناسه والد: {category.parentId}
                        </p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    {category.productTypeName ? (
                      <div className="space-y-1">
                        <p className="text-sm">{category.productTypeName}</p>
                        {category.productTypeInherited && (
                          <p className="text-xs text-muted-foreground">ارث‌بری از والد</p>
                        )}
                      </div>
                    ) : (
                      <span className="text-sm text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell className="text-end">
                    <Badge
                      variant={category.isActive ? 'secondary' : 'outline'}
                      className={cn(category.isActive && 'bg-emerald-100 text-emerald-800')}
                    >
                      {category.isActive ? 'فعال' : 'غیرفعال'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label="حذف دسته‌بندی"
                        title={
                          category.childCount > 0 ? 'ابتدا زیردسته‌ها را حذف کنید' : 'حذف دسته‌بندی'
                        }
                        onClick={() => void handleDelete(category)}
                        disabled={category.childCount > 0}
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </Button>
                      <Button asChild size="icon" variant="ghost">
                        <Link
                          href={`/admin/catalog/categories/save?id=${category.id}`}
                          aria-label="ویرایش دسته‌بندی"
                          title="ویرایش دسته‌بندی"
                        >
                          <Pencil className="size-4" aria-hidden />
                        </Link>
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label="نمایش زیردسته‌ها"
                        title="نمایش زیردسته‌ها"
                        onClick={() => onOpen(category.id)}
                      >
                        <FolderOpen className="size-4" aria-hidden />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
          {!loading && categories.length === 0 ? (
            <TableRow>
              <TableCell colSpan={4} className="py-10 text-center text-muted-foreground">
                دسته‌بندی‌ای یافت نشد.
              </TableCell>
            </TableRow>
          ) : null}
        </TableBody>
      </Table>
    </Card>
  );
}

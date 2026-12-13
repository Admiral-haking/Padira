'use client';

import Link from 'next/link';
import { Pencil, Trash2 } from 'lucide-react';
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

import type { BlogCategoryListItem } from '..';

interface CategoriesTableProps {
  categories: BlogCategoryListItem[];
}

export default function CategoriesTable({ categories }: CategoriesTableProps) {
  async function handleDelete(category: BlogCategoryListItem) {
    if (category.childCount > 0) {
      toast.error('ابتدا زیردسته‌های این دسته را حذف کنید.');
      return;
    }
    if (category.postCount > 0) {
      toast.error('این دسته به نوشته‌های منتشر شده متصل است.');
      return;
    }
    if (!window.confirm(`آیا از حذف «${category.name}» مطمئن هستید؟`)) return;

    try {
      await axios.delete(`/api/blog/categories/${category.id}`, { withCredentials: true });
      toast.success('دسته با موفقیت حذف شد.');
      window.location.reload();
    } catch (error) {
      toast.error(apiErrorMessage(error, 'حذف دسته با خطا مواجه شد.'));
    }
  }

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/40 hover:bg-muted/40">
            <TableHead>عنوان</TableHead>
            <TableHead>اسلاگ</TableHead>
            <TableHead>مسیر</TableHead>
            <TableHead className="text-end">موقعیت</TableHead>
            <TableHead className="text-end">نوشته‌ها</TableHead>
            <TableHead className="text-end">وضعیت</TableHead>
            <TableHead className="text-end">عملیات</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {categories.map((category) => {
            const canDelete = category.childCount === 0 && category.postCount === 0;
            return (
              <TableRow key={category.id}>
                <TableCell className="min-w-52">
                  <div className="space-y-1" style={{ paddingInlineStart: category.depth * 12 }}>
                    <p className="font-semibold">{category.name}</p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {category.parentId ? (
                        <Badge variant="outline" className="font-normal">
                          دسته والد
                        </Badge>
                      ) : null}
                      <Badge variant="secondary" className="font-normal">
                        {category.childCount.toLocaleString('fa-IR')} زیردسته
                      </Badge>
                      {category.updatedAt ? (
                        <span className="text-xs text-muted-foreground">
                          ویرایش: {new Date(category.updatedAt).toLocaleDateString('fa-IR')}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </TableCell>
                <TableCell className="font-mono text-xs" dir="ltr">
                  {category.slug}
                </TableCell>
                <TableCell
                  className="max-w-64 truncate text-muted-foreground"
                  title={category.path}
                >
                  {category.path}
                </TableCell>
                <TableCell className="text-end tabular-nums">{category.position ?? '—'}</TableCell>
                <TableCell className="text-end">
                  <Badge variant={category.postCount > 0 ? 'default' : 'secondary'}>
                    {category.postCount.toLocaleString('fa-IR')}
                  </Badge>
                </TableCell>
                <TableCell className="text-end">
                  <Badge
                    variant="outline"
                    className={
                      category.isActive
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700'
                        : 'text-muted-foreground'
                    }
                  >
                    {category.isActive ? 'فعال' : 'غیرفعال'}
                  </Badge>
                </TableCell>
                <TableCell className="text-end">
                  <div className="flex justify-end gap-1">
                    <Button asChild size="icon" variant="ghost" title="ویرایش دسته">
                      <Link
                        href={`/admin/blog/categories/save?id=${category.id}`}
                        aria-label="ویرایش دسته"
                      >
                        <Pencil aria-hidden="true" />
                      </Link>
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="text-destructive hover:text-destructive"
                      title={
                        canDelete
                          ? 'حذف دسته'
                          : category.childCount > 0
                            ? 'ابتدا زیردسته‌ها را حذف کنید'
                            : 'ابتدا نوشته‌های مرتبط را جابجا یا حذف کنید'
                      }
                      aria-label="حذف دسته"
                      disabled={!canDelete}
                      onClick={() => handleDelete(category)}
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
          {categories.length === 0 ? (
            <TableRow>
              <TableCell colSpan={7} className="h-28 text-center text-muted-foreground">
                دسته‌ای مطابق جست‌وجو یافت نشد.
              </TableCell>
            </TableRow>
          ) : null}
        </TableBody>
      </Table>
    </Card>
  );
}

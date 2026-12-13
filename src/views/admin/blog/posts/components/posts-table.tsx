'use client';

import Link from 'next/link';
import { Archive, ExternalLink, Pencil } from 'lucide-react';
import { toast } from 'sonner';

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
import Pagination from '@/components/search/pagination';
import { apiFetch } from '@/utils/api';

import type { BlogPostListItem, BlogPostStatus } from '..';

interface PostsTableProps {
  items: BlogPostListItem[];
  page: number;
  pages: number;
  total: number;
}

const STATUS_STYLES: Record<BlogPostStatus, { label: string; className: string }> = {
  draft: {
    label: 'پیش‌نویس',
    className: 'border-amber-500/30 bg-amber-500/10 text-amber-800',
  },
  published: {
    label: 'منتشر شده',
    className: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800',
  },
  archived: { label: 'آرشیو', className: 'text-muted-foreground' },
};

function formatDate(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return '—';
  return date.toLocaleString('fa-IR', { dateStyle: 'medium', timeStyle: 'short' });
}

export default function PostsTable({ items, page, pages, total }: PostsTableProps) {
  async function handleArchive(post: BlogPostListItem) {
    if (!window.confirm(`آیا از انتقال «${post.title}» به آرشیو مطمئن هستید؟`)) return;

    try {
      await apiFetch(`/api/blog/posts/${post.id}`, { method: 'DELETE' }, 'عملیات با خطا مواجه شد.');
      toast.success('نوشته به آرشیو منتقل شد.');
      window.location.reload();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'عملیات با خطا مواجه شد.');
    }
  }

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/40 hover:bg-muted/40">
            <TableHead className="min-w-72">عنوان</TableHead>
            <TableHead className="min-w-44">دسته‌ها</TableHead>
            <TableHead className="text-end">وضعیت</TableHead>
            <TableHead className="min-w-36 text-end">انتشار</TableHead>
            <TableHead className="min-w-36 text-end">آخرین ویرایش</TableHead>
            <TableHead className="text-end">عملیات</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((post) => {
            const statusMeta = STATUS_STYLES[post.status];
            return (
              <TableRow key={post.id}>
                <TableCell>
                  <div className="max-w-xl space-y-1.5">
                    <p className="font-semibold leading-6">{post.title}</p>
                    <p className="font-mono text-xs text-muted-foreground" dir="ltr">
                      /{post.slug}
                    </p>
                    {post.excerpt ? (
                      <p className="line-clamp-2 text-sm leading-6 text-muted-foreground">
                        {post.excerpt}
                      </p>
                    ) : null}
                    {post.tags.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {post.tags.map((tag) => (
                          <Badge key={tag} variant="outline" className="font-normal">
                            #{tag}
                          </Badge>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex max-w-56 flex-wrap gap-1.5">
                    {post.categories.length ? (
                      post.categories.map((category) => (
                        <Badge key={category.id} variant="secondary" className="font-normal">
                          {category.name}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-sm text-muted-foreground">بدون دسته</span>
                    )}
                  </div>
                </TableCell>
                <TableCell className="text-end">
                  <Badge variant="outline" className={statusMeta.className}>
                    {statusMeta.label}
                  </Badge>
                </TableCell>
                <TableCell className="text-end text-sm tabular-nums text-muted-foreground">
                  {formatDate(post.publishedAt)}
                </TableCell>
                <TableCell className="text-end text-sm tabular-nums text-muted-foreground">
                  {formatDate(post.updatedAt ?? post.createdAt)}
                </TableCell>
                <TableCell className="text-end">
                  <div className="flex justify-end gap-1">
                    <Button asChild size="icon" variant="ghost" title="ویرایش نوشته">
                      <Link href={`/admin/blog/posts/save?id=${post.id}`} aria-label="ویرایش نوشته">
                        <Pencil aria-hidden="true" />
                      </Link>
                    </Button>
                    <Button asChild size="icon" variant="ghost" title="مشاهده در وب‌سایت">
                      <Link
                        href={`/blog/${post.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="مشاهده نوشته در وب‌سایت"
                      >
                        <ExternalLink aria-hidden="true" />
                      </Link>
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="text-muted-foreground hover:text-destructive"
                      title="انتقال به آرشیو"
                      aria-label="انتقال به آرشیو"
                      onClick={() => handleArchive(post)}
                      disabled={post.status === 'archived'}
                    >
                      <Archive aria-hidden="true" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
          {items.length === 0 ? (
            <TableRow>
              <TableCell colSpan={6} className="h-28 text-center text-muted-foreground">
                نوشته‌ای مطابق فیلترهای فعلی یافت نشد.
              </TableCell>
            </TableRow>
          ) : null}
        </TableBody>
      </Table>

      <div className="flex flex-col gap-3 border-t px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">{total.toLocaleString('fa-IR')} نوشته</p>
        <Pagination page={page} pages={pages} />
      </div>
    </Card>
  );
}

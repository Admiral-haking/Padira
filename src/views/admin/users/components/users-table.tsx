'use client';

import type { UserLean } from '@/business/model-access/User';
import Link from 'next/link';
import { toast } from 'sonner';
import { apiFetch } from '@/utils/api';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Pencil, Trash2 } from 'lucide-react';

export default function UsersTable({
  users,
  page,
  pageSize,
}: {
  users: UserLean[];
  pageSize: number;
  page: number;
}) {
  async function handleDelete(id: string) {
    await apiFetch(`/api/users/${id}`, { method: 'DELETE' }, 'خطا در ذخیره اطلاعات');

    toast.success('تغییرات با موفقیت ذخیره شد.');
    window.location.reload();
  }
  return (
    <Card className="overflow-hidden p-0">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>#</TableHead>
            <TableHead>نام کاربر</TableHead>
            <TableHead>شماره</TableHead>
            <TableHead>سن</TableHead>
            <TableHead>نقش</TableHead>
            <TableHead className="text-end">عملیات</TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {users.map((user, i) => (
            <TableRow key={user.phone}>
              <TableCell>{((page - 1) * pageSize + i + 1).toLocaleString('fa-IR')}</TableCell>
              <TableCell className="font-medium">
                {user.fname} {user.lname}
              </TableCell>
              <TableCell dir="ltr">{user.phone}</TableCell>
              <TableCell>{user.age ?? '—'}</TableCell>
              <TableCell>{user.roles.join(', ')}</TableCell>
              <TableCell>
                <div className="flex justify-end gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-destructive hover:text-destructive"
                    aria-label="حذف کاربر"
                    onClick={() => handleDelete(user._id)}
                  >
                    <Trash2 />
                  </Button>
                  <Button asChild variant="ghost" size="icon" aria-label="ویرایش کاربر">
                    <Link href={`/admin/users/save?id=${user._id}`}>
                      <Pencil />
                    </Link>
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
          {users.length === 0 ? (
            <TableRow>
              <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                کاربری یافت نشد.
              </TableCell>
            </TableRow>
          ) : null}
        </TableBody>
      </Table>
    </Card>
  );
}

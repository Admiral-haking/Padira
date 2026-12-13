'use client';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export type RecentCustomerSession = {
  sessionId: string;
  visitorId: string;
  startedAt: string;
  lastSeenAt: string;
  source: string;
  referrer: string;
  landingPath: string;
  pages: string[];
  pageviews: number;
  durationLabel: string;
  device: string;
  userId: string;
  user?: {
    id: string;
    name: string;
    phone: string;
    nationalId: string;
  } | null;
};

const dateFormatter = new Intl.DateTimeFormat('fa-IR', {
  dateStyle: 'short',
  timeStyle: 'short',
});

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '-' : dateFormatter.format(date);
}

export function RecentSessionsTable({ sessions }: { sessions: RecentCustomerSession[] }) {
  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">سشن‌های اخیر</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table className="min-w-[960px]" dir="rtl">
            <TableHeader>
              <TableRow>
                <TableHead>زمان</TableHead>
                <TableHead>منبع</TableHead>
                <TableHead>ورود</TableHead>
                <TableHead>صفحات</TableHead>
                <TableHead>مدت</TableHead>
                <TableHead>دستگاه</TableHead>
                <TableHead>کاربر</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sessions.length ? (
                sessions.map((item) => (
                  <TableRow key={item.sessionId}>
                    <TableCell className="whitespace-nowrap">
                      {formatDate(item.lastSeenAt)}
                    </TableCell>
                    <TableCell className="max-w-40 truncate" dir="ltr">
                      {item.source || '-'}
                    </TableCell>
                    <TableCell className="max-w-60" dir="ltr">
                      <p className="truncate text-sm">{item.landingPath || '-'}</p>
                      {item.referrer ? (
                        <p className="mt-1 truncate text-xs text-muted-foreground">
                          {item.referrer}
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell className="max-w-80">
                      <div className="flex flex-wrap gap-1">
                        {item.pages.length ? (
                          item.pages.map((page) => (
                            <Badge
                              key={page}
                              className="max-w-48 truncate font-normal"
                              variant="secondary"
                              dir="ltr"
                            >
                              {page}
                            </Badge>
                          ))
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{item.durationLabel || '-'}</TableCell>
                    <TableCell>{item.device || '-'}</TableCell>
                    <TableCell className="max-w-48" dir="ltr">
                      {item.user ? (
                        <div className="space-y-0.5">
                          <p className="truncate text-sm" dir="rtl">
                            {item.user.name || 'کاربر سایت'}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {item.user.phone || item.user.id}
                          </p>
                          {item.user.nationalId ? (
                            <p className="truncate text-xs text-muted-foreground" dir="rtl">
                              کد ملی: {item.user.nationalId}
                            </p>
                          ) : null}
                        </div>
                      ) : (
                        '-'
                      )}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell className="h-24 text-center text-muted-foreground" colSpan={7}>
                    سشنی برای این بازه ثبت نشده است.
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

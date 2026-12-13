import { Alert } from '@/components/ui/alert';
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
import { TAPIN_TASK_STATUSES, TAPIN_TASK_TYPES, type TapinOverview } from './tapin-dashboard.types';

type Props = { data?: TapinOverview; loading: boolean; onTaskClick: (id: string) => void };

function EmptyState({ children }: { children: React.ReactNode }) {
  return <Alert className="mt-4 border-sky-500/25 bg-sky-500/5 text-sky-900 dark:text-sky-100">{children}</Alert>;
}

export function TapinDashboardDataSections({ data, loading, onTaskClick }: Props) {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>آخرین تراکنش‌های افزایش اعتبار</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>مبلغ</TableHead>
                    <TableHead>روش</TableHead>
                    <TableHead>وضعیت</TableHead>
                    <TableHead>تاریخ</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data?.transactions.list ?? []).map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>{Math.round(item.price / 10).toLocaleString('fa-IR')} تومان</TableCell>
                      <TableCell>{item.pay_type_description}</TableCell>
                      <TableCell>{item.status_description}</TableCell>
                      <TableCell>{item.create_at}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {!loading && !data?.transactions.list.length ? <EmptyState>تراکنشی ثبت نشده است.</EmptyState> : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>کارهای گروهی تاپین</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>نوع</TableHead>
                    <TableHead>وضعیت</TableHead>
                    <TableHead>تاریخ</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data?.tasks.list ?? []).map((item) => (
                    <TableRow
                      key={item.id}
                      className="cursor-pointer"
                      tabIndex={0}
                      onClick={() => onTaskClick(item.id)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          onTaskClick(item.id);
                        }
                      }}
                    >
                      <TableCell>{TAPIN_TASK_TYPES[item.task_type] ?? `نوع ${item.task_type}`}</TableCell>
                      <TableCell>
                        <Badge
                          variant={item.task_status === 4 ? 'destructive' : 'secondary'}
                          className={
                            item.task_status === 3
                              ? 'border-transparent bg-emerald-600 text-white hover:bg-emerald-700'
                              : undefined
                          }
                        >
                          {TAPIN_TASK_STATUSES[item.task_status] ?? `کد ${item.task_status}`}
                        </Badge>
                      </TableCell>
                      <TableCell>{item.created_at}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {!loading && !data?.tasks.list.length ? <EmptyState>کاری در صف نیست.</EmptyState> : null}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-[7fr_5fr]">
        <Card>
          <CardHeader>
            <CardTitle>آخرین مشتریان تاپین</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>نام</TableHead>
                    <TableHead>موبایل</TableHead>
                    <TableHead>تاریخ عضویت</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data?.customers.list ?? []).map((item) => (
                    <TableRow key={item.customer_id}>
                      <TableCell>{item.first_name} {item.last_name}</TableCell>
                      <TableCell dir="ltr">{item.mobile}</TableCell>
                      <TableCell>{item.created_at}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {!loading && !data?.customers.list.length ? <EmptyState>مشتری‌ای در دفترچه تاپین نیست.</EmptyState> : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>کارکنان فروشگاه تاپین</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>نام</TableHead>
                    <TableHead>نام کاربری</TableHead>
                    <TableHead>کد</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data?.employees.list ?? []).map((item) => (
                    <TableRow key={`${item.username}-${item.employee_code}`}>
                      <TableCell>{item.first_name} {item.last_name}</TableCell>
                      <TableCell dir="ltr">{item.username}</TableCell>
                      <TableCell>{item.employee_code}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

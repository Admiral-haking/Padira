'use client';

import { X } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogTitle,
} from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';
import LogJsonPanel, { CopyValueButton } from '@/views/admin/components/LogJsonPanel';
import type { AuditLogItem } from '../audit-logs-types';
import {
  actionMeta,
  auditMetadataEntries,
  describeChange,
  entityHref,
  entityLabel,
  formatDate,
  formatValue,
  humanFieldLabel,
  metaString,
  roleLabels,
  severityMeta,
  subjectSubtitle,
  subjectTitle,
} from '../audit-logs-helpers';

function colorClass(color: string) {
  if (color === 'success') return 'border-success/40 bg-success/10 text-success';
  if (color === 'info') return 'border-sky-600/30 bg-sky-600/10 text-sky-700';
  if (color === 'warning') return 'border-warning/40 bg-warning/20 text-warning-foreground';
  if (color === 'error') return 'border-destructive/30 bg-destructive/10 text-destructive';
  return 'border-border bg-secondary text-secondary-foreground';
}

function SubjectPreview({ item }: { item: AuditLogItem }) {
  const imageUrl = metaString(item, 'imageUrl');
  const href = entityHref(item);
  const title = subjectTitle(item);
  const subtitle = subjectSubtitle(item);

  return (
    <Card className="shadow-none">
      <CardContent className="flex items-center gap-3">
        <div className="grid size-18 shrink-0 place-items-center overflow-hidden rounded-lg border bg-muted">
          {imageUrl ? (
            // Metadata images are optional previews associated with the audited record.
            <img src={imageUrl} alt={title} className="size-full object-cover" />
          ) : (
            <span className="px-2 text-center text-xs text-muted-foreground">
              {entityLabel(item.entity)}
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-xs text-muted-foreground">{entityLabel(item.entity)}</p>
          <p className="truncate text-sm font-bold">{title}</p>
          {subtitle ? <p className="truncate text-xs text-muted-foreground">{subtitle}</p> : null}
          {href ? (
            <a href={href} target="_blank" rel="noreferrer" className="text-xs font-semibold text-primary hover:underline">
              مشاهده در پنل
            </a>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

function ActorPreview({ item }: { item: AuditLogItem }) {
  const avatarUrl = metaString(item, 'actorAvatarUrl');
  const displayName = item.actorName || item.actorPhone || 'کاربر ناشناس';
  const initial = displayName.slice(0, 1);

  return (
    <Card className="shadow-none">
      <CardContent className="flex items-center gap-3">
        <div className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-full border bg-primary/10 font-bold text-primary">
          {avatarUrl ? (
            <img src={avatarUrl} alt={displayName} className="size-full object-cover" />
          ) : (
            initial
          )}
        </div>
        <div className="min-w-0 space-y-1">
          <p className="text-xs text-muted-foreground">کاربر</p>
          <p className="truncate text-sm font-bold">{displayName}</p>
          {item.actorName && item.actorPhone ? (
            <p className="text-xs text-muted-foreground">{item.actorPhone}</p>
          ) : null}
          {item.actorRoles?.length ? (
            <div className="flex flex-wrap gap-1 pt-1">
              {item.actorRoles.map((role) => (
                <Badge key={role} variant="outline">
                  {roleLabels[role] ?? role}
                </Badge>
              ))}
            </div>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

function ChangeCards({ item }: { item: AuditLogItem }) {
  const changes = item.changes ?? [];
  if (!changes.length) {
    return (
      <Card className="shadow-none">
        <CardContent className="space-y-1">
          <p className="text-xs text-muted-foreground">تغییرات قبل و بعد</p>
          <p className="text-sm font-semibold">برای این فعالیت تغییر فیلدی ثبت نشده است.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <section className="space-y-3">
      <h3 className="text-sm font-bold">تغییرات قبل و بعد</h3>
      {changes.map((change) => (
        <Card key={change.field} className="gap-3 bg-muted/30 py-4 shadow-none">
          <CardContent className="space-y-3">
            <div>
              <p className="text-xs text-muted-foreground">{humanFieldLabel(change.field)}</p>
              <p className="text-sm font-bold">{describeChange(change)}</p>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="space-y-1 rounded-lg border border-destructive/30 bg-destructive/5 p-3">
                <p className="text-xs font-bold text-destructive">قبل</p>
                <p className="whitespace-pre-wrap break-words text-sm">{formatValue(change.before)}</p>
              </div>
              <div className="space-y-1 rounded-lg border border-success/30 bg-success/10 p-3">
                <p className="text-xs font-bold text-success">بعد</p>
                <p className="whitespace-pre-wrap break-words text-sm">{formatValue(change.after)}</p>
              </div>
            </div>
            {item.rawPayload !== undefined ? (
              <LogJsonPanel label="Payload خام ثبت‌شده" value={item.rawPayload} />
            ) : null}
          </CardContent>
        </Card>
      ))}
    </section>
  );
}

function MetadataDetails({ item }: { item: AuditLogItem }) {
  const entries = auditMetadataEntries(item);
  if (!entries.length) return null;

  return (
    <section className="space-y-3">
      <h3 className="text-sm font-bold">جزئیات تکمیلی ثبت‌شده</h3>
      <div className="grid gap-3 md:grid-cols-2">
        {entries.map((entry) => (
          <Card key={entry.key} className="shadow-none">
            <CardContent className="space-y-2">
              <p className="text-xs text-muted-foreground">{entry.label}</p>
              <div className="flex items-start gap-2">
                <p className="min-w-0 flex-1 break-words text-sm font-semibold">{entry.value}</p>
                <CopyValueButton value={item.metadata?.[entry.key]} label={entry.label} />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}

export default function DetailDialog({
  item,
  onClose,
}: {
  item: AuditLogItem | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={Boolean(item)} onOpenChange={(open) => (!open ? onClose() : undefined)}>
      <DialogOverlay />
      <DialogContent
        dir="rtl"
        aria-labelledby="audit-details-title"
        className="max-w-3xl overflow-hidden p-0"
      >
        <header className="flex items-start justify-between gap-4 border-b px-6 py-4">
          <div className="space-y-1">
            <DialogTitle id="audit-details-title">جزئیات فعالیت</DialogTitle>
            <DialogDescription>اطلاعات ثبت‌شده برای این رویداد مدیریتی</DialogDescription>
          </div>
          <DialogClose asChild>
            <Button variant="ghost" size="icon" aria-label="بستن جزئیات">
              <X aria-hidden="true" />
            </Button>
          </DialogClose>
        </header>

        {item ? (
          <div className="max-h-[calc(85vh-76px)] space-y-4 overflow-y-auto p-6">
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline" className={colorClass(actionMeta[item.action].color)}>
                {actionMeta[item.action].label}
              </Badge>
              <Badge variant="outline">{entityLabel(item.entity)}</Badge>
              <Badge
                variant="outline"
                className={`${colorClass(severityMeta[item.severity].color)} ${item.suspicious ? 'ring-1 ring-warning/50' : ''}`}
              >
                {severityMeta[item.severity].label}
              </Badge>
              {item.method ? <Badge variant="outline">{item.method}</Badge> : null}
            </div>

            <SubjectPreview item={item} />
            <ActorPreview item={item} />

            {item.summary ? (
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">خلاصه</p>
                <p className="text-sm leading-6">{item.summary}</p>
              </div>
            ) : null}

            <Separator />
            <ChangeCards item={item} />
            <MetadataDetails item={item} />
            {item.metadata ? <LogJsonPanel label="دادهٔ خام فعالیت" value={item.metadata} /> : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">زمان</p>
                <p className="text-sm">{formatDate(item.createdAt)}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">آدرس IP</p>
                <p className="text-sm">{item.ip || '—'}</p>
              </div>
              {item.route ? (
                <div className="space-y-1 sm:col-span-2">
                  <p className="text-xs text-muted-foreground">مسیر</p>
                  <p className="break-all text-sm">{item.method} {item.route}</p>
                </div>
              ) : null}
              {item.requestId || item.sessionId || item.userAgent ? (
                <div className="space-y-1 sm:col-span-2">
                  <p className="text-xs text-muted-foreground">ردیابی درخواست</p>
                  <p dir="ltr" className="break-words text-sm">
                    {[
                      item.requestId && `request=${item.requestId}`,
                      item.sessionId && `session=${item.sessionId}`,
                      item.userAgent && `ua=${item.userAgent}`,
                    ]
                      .filter(Boolean)
                      .join(' | ')}
                  </p>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

import {
  Box,
  Chip,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  Paper,
  Stack,
  Typography,
} from '@mui/material';

import type { AuditLogItem } from '../audit-logs-types';
import LogJsonPanel, { CopyValueButton } from '@/views/admin/components/LogJsonPanel';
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

function SubjectPreview({ item }: { item: AuditLogItem }) {
  const imageUrl = metaString(item, 'imageUrl');
  const href = entityHref(item);
  const title = subjectTitle(item);
  const subtitle = subjectSubtitle(item);

  return (
    <Paper elevation={0} sx={{ p: 1.5, borderRadius: 2, border: 1, borderColor: 'divider' }}>
      <Stack direction="row" gap={1.5} alignItems="center">
        <Box
          sx={{
            width: 72,
            height: 72,
            flex: '0 0 72px',
            borderRadius: 2,
            overflow: 'hidden',
            bgcolor: 'action.hover',
            border: 1,
            borderColor: 'divider',
            display: 'grid',
            placeItems: 'center',
          }}
        >
          {imageUrl ? (
            <Box
              component="img"
              src={imageUrl}
              alt={title}
              sx={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ) : (
            <Typography variant="caption" color="text.secondary">
              {entityLabel(item.entity)}
            </Typography>
          )}
        </Box>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography variant="caption" color="text.secondary">
            {entityLabel(item.entity)}
          </Typography>
          <Typography variant="subtitle2" fontWeight={900} noWrap>
            {title}
          </Typography>
          {subtitle ? (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }} noWrap>
              {subtitle}
            </Typography>
          ) : null}
          {href ? (
            <Typography
              component="a"
              href={href}
              target="_blank"
              rel="noreferrer"
              variant="caption"
              sx={{ color: 'primary.main', textDecoration: 'none', fontWeight: 800 }}
            >
              مشاهده در پنل
            </Typography>
          ) : null}
        </Box>
      </Stack>
    </Paper>
  );
}

function ActorPreview({ item }: { item: AuditLogItem }) {
  const avatarUrl = metaString(item, 'actorAvatarUrl');
  const displayName = item.actorName || item.actorPhone || 'کاربر ناشناس';
  const initial = displayName.slice(0, 1);

  return (
    <Paper elevation={0} sx={{ p: 1.5, borderRadius: 2, border: 1, borderColor: 'divider' }}>
      <Stack direction="row" gap={1.5} alignItems="center">
        <Box
          sx={{
            width: 54,
            height: 54,
            flex: '0 0 54px',
            borderRadius: '50%',
            overflow: 'hidden',
            bgcolor: 'primary.lighter',
            color: 'primary.main',
            display: 'grid',
            placeItems: 'center',
            border: 1,
            borderColor: 'divider',
            fontWeight: 900,
          }}
        >
          {avatarUrl ? (
            <Box
              component="img"
              src={avatarUrl}
              alt={displayName}
              sx={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ) : (
            initial
          )}
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="caption" color="text.secondary">
            کاربر
          </Typography>
          <Typography variant="body2" fontWeight={900} noWrap>
            {displayName}
          </Typography>
          {item.actorName && item.actorPhone ? (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
              {item.actorPhone}
            </Typography>
          ) : null}
          {item.actorRoles?.length ? (
            <Stack direction="row" gap={0.5} sx={{ mt: 0.5 }} flexWrap="wrap">
              {item.actorRoles.map((r) => (
                <Chip key={r} size="small" variant="outlined" label={roleLabels[r] ?? r} />
              ))}
            </Stack>
          ) : null}
        </Box>
      </Stack>
    </Paper>
  );
}

function ChangeCards({ item }: { item: AuditLogItem }) {
  const changes = item.changes ?? [];
  if (!changes.length) {
    return (
      <Paper elevation={0} sx={{ p: 1.5, borderRadius: 2, border: 1, borderColor: 'divider' }}>
        <Typography variant="caption" color="text.secondary">
          تغییرات قبل و بعد
        </Typography>
        <Typography variant="body2" fontWeight={800}>
          برای این فعالیت تغییر فیلدی ثبت نشده است.
        </Typography>
      </Paper>
    );
  }

  return (
    <Stack spacing={1.25}>
      <Typography variant="subtitle2" fontWeight={900}>
        تغییرات قبل و بعد
      </Typography>
      {changes.map((change) => (
        <Paper
          key={change.field}
          elevation={0}
          sx={{
            p: 1.5,
            borderRadius: 2,
            border: 1,
            borderColor: 'divider',
            bgcolor: 'background.default',
          }}
        >
          <Stack spacing={1}>
            <Box>
              <Typography variant="caption" color="text.secondary">
                {humanFieldLabel(change.field)}
              </Typography>
              <Typography variant="body2" fontWeight={900}>
                {describeChange(change)}
              </Typography>
            </Box>
            <Grid container spacing={1}>
              <Grid size={{ xs: 12, md: 6 }}>
                <Paper
                  elevation={0}
                  sx={{
                    p: 1.25,
                    borderRadius: 2,
                    border: 1,
                    borderColor: 'error.light',
                    bgcolor: 'rgba(var(--mui-palette-error-mainChannel) / 0.055)',
                  }}
                >
                  <Typography variant="caption" color="error.main" fontWeight={900}>
                    قبل
                  </Typography>
                  <Typography
                    variant="body2"
                    sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}
                  >
                    {formatValue(change.before)}
                  </Typography>
                </Paper>
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Paper
                  elevation={0}
                  sx={{
                    p: 1.25,
                    borderRadius: 2,
                    border: 1,
                    borderColor: 'success.light',
                    bgcolor: 'rgba(var(--mui-palette-success-mainChannel) / 0.055)',
                  }}
                >
                  <Typography variant="caption" color="success.main" fontWeight={900}>
                    بعد
                  </Typography>
                  <Typography
                    variant="body2"
                    sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}
                  >
                    {formatValue(change.after)}
                  </Typography>
                </Paper>
              </Grid>
            </Grid>
            {item.rawPayload !== undefined ? (
              <Grid size={{ xs: 12 }}>
                <LogJsonPanel label="Payload خام ثبت‌شده" value={item.rawPayload} />
              </Grid>
            ) : null}
          </Stack>
        </Paper>
      ))}
    </Stack>
  );
}

function MetadataDetails({ item }: { item: AuditLogItem }) {
  const entries = auditMetadataEntries(item);
  if (!entries.length) return null;

  return (
    <Box>
      <Typography variant="subtitle2" fontWeight={900} sx={{ mb: 1 }}>
        جزئیات تکمیلی ثبت‌شده
      </Typography>
      <Grid container spacing={1}>
        {entries.map((entry) => (
          <Grid key={entry.key} size={{ xs: 12, md: 6 }}>
            <Paper
              elevation={0}
              sx={{ p: 1.25, borderRadius: 2, border: 1, borderColor: 'divider' }}
            >
              <Typography variant="caption" color="text.secondary">
                {entry.label}
              </Typography>
              <Stack direction="row" alignItems="center" gap={0.5}>
                <Typography
                  variant="body2"
                  fontWeight={800}
                  sx={{ wordBreak: 'break-word', flex: 1 }}
                >
                  {entry.value}
                </Typography>
                <CopyValueButton value={item.metadata?.[entry.key]} label={entry.label} />
              </Stack>
            </Paper>
          </Grid>
        ))}
      </Grid>
    </Box>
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
    <Dialog open={Boolean(item)} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>جزئیات فعالیت</DialogTitle>
      <DialogContent dir="rtl">
        {item ? (
          <Stack spacing={2} sx={{ py: 1 }}>
            <Stack direction="row" gap={1} flexWrap="wrap">
              <Chip label={actionMeta[item.action].label} color={actionMeta[item.action].color} />
              <Chip label={entityLabel(item.entity)} variant="outlined" />
              <Chip
                label={severityMeta[item.severity].label}
                color={severityMeta[item.severity].color}
                variant={item.suspicious ? 'filled' : 'outlined'}
              />
              {item.method ? <Chip label={item.method} variant="outlined" /> : null}
            </Stack>

            <SubjectPreview item={item} />

            <ActorPreview item={item} />

            {item.summary ? (
              <Box>
                <Typography variant="caption" color="text.secondary">
                  خلاصه
                </Typography>
                <Typography variant="body2">{item.summary}</Typography>
              </Box>
            ) : null}

            <Divider />

            <ChangeCards item={item} />

            <MetadataDetails item={item} />
            {item.metadata ? <LogJsonPanel label="دادهٔ خام فعالیت" value={item.metadata} /> : null}

            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Typography variant="caption" color="text.secondary">
                  زمان
                </Typography>
                <Typography variant="body2">{formatDate(item.createdAt)}</Typography>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Typography variant="caption" color="text.secondary">
                  آدرس IP
                </Typography>
                <Typography variant="body2">{item.ip || '—'}</Typography>
              </Grid>
              {item.route ? (
                <Grid size={{ xs: 12 }}>
                  <Typography variant="caption" color="text.secondary">
                    مسیر
                  </Typography>
                  <Typography variant="body2" sx={{ wordBreak: 'break-all' }}>
                    {item.method} {item.route}
                  </Typography>
                </Grid>
              ) : null}
              {item.requestId || item.sessionId || item.userAgent ? (
                <Grid size={{ xs: 12 }}>
                  <Typography variant="caption" color="text.secondary">
                    ردیابی درخواست
                  </Typography>
                  <Typography variant="body2" dir="ltr" sx={{ wordBreak: 'break-word' }}>
                    {[
                      item.requestId && `request=${item.requestId}`,
                      item.sessionId && `session=${item.sessionId}`,
                      item.userAgent && `ua=${item.userAgent}`,
                    ]
                      .filter(Boolean)
                      .join(' | ')}
                  </Typography>
                </Grid>
              ) : null}
            </Grid>
          </Stack>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

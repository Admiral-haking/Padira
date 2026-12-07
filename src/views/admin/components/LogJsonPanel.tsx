'use client';

import { ContentCopyRounded, DownloadRounded } from '@mui/icons-material';
import { Box, Button, Paper, Stack, Typography } from '@mui/material';
import { useMemo, useState, type ReactNode } from 'react';
import { toast } from 'sonner';

function safeJson(value: unknown) {
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

export function CopyValueButton({ value, label }: { value: unknown; label: string }) {
  async function copy() {
    const text = typeof value === 'string' ? value : safeJson(value);
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} کپی شد.`);
    } catch {
      toast.error(`کپی ${label} انجام نشد.`);
    }
  }

  return (
    <Button
      size="small"
      aria-label={`کپی ${label}`}
      onClick={() => void copy()}
      sx={{ minWidth: 32, px: 0.5 }}
    >
      <ContentCopyRounded fontSize="small" />
    </Button>
  );
}

function JsonTree({
  name,
  value,
  depth = 0,
  expandAll = false,
}: {
  name?: string;
  value: unknown;
  depth?: number;
  expandAll?: boolean;
}): ReactNode {
  const isObject = value !== null && typeof value === 'object';
  if (!isObject) {
    return (
      <Box
        dir="ltr"
        sx={{
          pl: depth * 1.5,
          fontFamily: 'monospace',
          fontSize: 12,
          lineHeight: 1.8,
          fontWeight: 750,
        }}
      >
        {name ? (
          <Typography
            component="span"
            sx={{ color: 'info.light', fontFamily: 'inherit', fontSize: 'inherit' }}
          >
            {name}:{' '}
          </Typography>
        ) : null}
        <Typography
          component="span"
          sx={{
            color:
              value === null
                ? 'warning.light'
                : typeof value === 'string'
                  ? 'success.light'
                  : 'secondary.light',
            fontFamily: 'inherit',
            fontSize: 'inherit',
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
          }}
        >
          {value === null
            ? 'null'
            : typeof value === 'string'
              ? JSON.stringify(value)
              : String(value)}
        </Typography>
      </Box>
    );
  }
  const entries = Array.isArray(value)
    ? value.map((item, index) => [String(index), item] as const)
    : Object.entries(value);
  return (
    <Box dir="ltr" sx={{ pl: depth * 1.5, fontWeight: 750 }}>
      <details open={expandAll || depth === 0}>
        <summary
          style={{ cursor: 'pointer', color: '#c4b5fd', fontFamily: 'monospace', fontSize: 12 }}
        >
          {name ? `${name}: ` : ''}
          {Array.isArray(value) ? '[' : '{'} {entries.length} مورد
        </summary>
        <Box sx={{ pl: 1 }}>
          {entries.map(([key, item]) => (
            <JsonTree key={key} name={key} value={item} depth={depth + 1} expandAll={expandAll} />
          ))}
        </Box>
      </details>
    </Box>
  );
}

export default function LogJsonPanel({ label, value }: { label: string; value: unknown }) {
  const text = useMemo(() => safeJson(value), [value]);
  const lines = text.split('\n');
  const parsed = useMemo(() => {
    try {
      return JSON.parse(text) as unknown;
    } catch {
      return undefined;
    }
  }, [text]);
  const [view, setView] = useState<'tree' | 'raw'>('tree');
  const [expandAll, setExpandAll] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} کپی شد.`);
    } catch {
      toast.error(`کپی ${label} انجام نشد.`);
    }
  }

  function download() {
    const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `log-${label.replace(/\s+/g, '-')}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Paper
      elevation={0}
      sx={{ overflow: 'hidden', border: 1, borderColor: 'divider', borderRadius: 2 }}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        sx={{ px: 1.5, py: 0.75, bgcolor: 'action.hover' }}
      >
        <Typography variant="caption" fontWeight={900}>
          {label}
        </Typography>
        <Stack direction="row" gap={0.5}>
          {parsed !== undefined ? (
            <Button size="small" onClick={() => setView(view === 'tree' ? 'raw' : 'tree')}>
              {view === 'tree' ? 'متن خام' : 'نمایش ساختاری'}
            </Button>
          ) : null}
          {parsed !== undefined && view === 'tree' ? (
            <Button size="small" onClick={() => setExpandAll((current) => !current)}>
              {expandAll ? 'بستن همه' : 'بازکردن همه'}
            </Button>
          ) : null}
          <Button size="small" onClick={() => void copy()} startIcon={<ContentCopyRounded />}>
            کپی
          </Button>
          <Button size="small" onClick={download} startIcon={<DownloadRounded />}>
            دانلود
          </Button>
        </Stack>
      </Stack>
      <Box
        dir="ltr"
        sx={{
          maxHeight: 380,
          overflow: 'auto',
          bgcolor: '#111827',
          color: '#f8fafc',
          p: 1.25,
          fontWeight: 750,
        }}
      >
        {view === 'tree' && parsed !== undefined ? (
          <JsonTree value={parsed} expandAll={expandAll} />
        ) : (
          lines.map((line, index) => (
            <Box
              key={`${index}-${line.slice(0, 12)}`}
              sx={{
                display: 'flex',
                minWidth: 'max-content',
                fontFamily: 'monospace',
                fontSize: 12,
                lineHeight: 1.75,
              }}
            >
              <Typography
                component="span"
                sx={{
                  width: 34,
                  flex: '0 0 34px',
                  color: 'grey.600',
                  userSelect: 'none',
                  textAlign: 'right',
                  mr: 1,
                }}
              >
                {index + 1}
              </Typography>
              <Typography
                component="span"
                dir="ltr"
                sx={{ whiteSpace: 'pre', color: '#f8fafc', fontWeight: 750 }}
              >
                {line || ' '}
              </Typography>
            </Box>
          ))
        )}
      </Box>
    </Paper>
  );
}

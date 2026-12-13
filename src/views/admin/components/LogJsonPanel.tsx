'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { Copy, Download } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';

function safeJson(value: unknown): string {
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value, null, 2) ?? String(value);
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
      type="button"
      variant="outline"
      size="icon"
      aria-label={`کپی ${label}`}
      onClick={() => void copy()}
      className="size-8"
    >
      <Copy aria-hidden="true" />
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
      <div
        dir="ltr"
        style={{ paddingInlineStart: depth * 12 }}
        className="font-mono text-xs font-bold leading-relaxed"
      >
        {name ? <span className="text-primary">{name}: </span> : null}
        <span
          className={
            value === null
              ? 'text-warning'
              : typeof value === 'string'
                ? 'text-success'
                : 'text-secondary'
          }
          style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}
        >
          {value === null
            ? 'null'
            : typeof value === 'string'
              ? JSON.stringify(value)
              : String(value)}
        </span>
      </div>
    );
  }

  const entries = Array.isArray(value)
    ? value.map((item, index) => [String(index), item] as const)
    : Object.entries(value);

  return (
    <div dir="ltr" style={{ paddingInlineStart: depth * 12 }} className="font-bold">
      <details open={expandAll || depth === 0}>
        <summary className="cursor-pointer font-mono text-xs text-violet-300">
          {name ? `${name}: ` : ''}
          {Array.isArray(value) ? '[' : '{'} {entries.length} مورد
        </summary>
        <div className="ps-3">
          {entries.map(([key, item]) => (
            <JsonTree key={key} name={key} value={item} depth={depth + 1} expandAll={expandAll} />
          ))}
        </div>
      </details>
    </div>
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
    <section className="overflow-hidden rounded-xl border border-border">
      <div className="flex flex-col justify-between gap-2 bg-muted/40 px-3 py-2 sm:flex-row sm:items-center">
        <h3 className="text-xs font-black">{label}</h3>
        <div className="flex flex-wrap gap-1">
          {parsed !== undefined ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setView(view === 'tree' ? 'raw' : 'tree')}
            >
              {view === 'tree' ? 'متن خام' : 'نمایش ساختاری'}
            </Button>
          ) : null}
          {parsed !== undefined && view === 'tree' ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setExpandAll((current) => !current)}
            >
              {expandAll ? 'بستن همه' : 'بازکردن همه'}
            </Button>
          ) : null}
          <Button type="button" size="sm" variant="ghost" onClick={() => void copy()}>
            <Copy aria-hidden="true" />
            کپی
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={download}>
            <Download aria-hidden="true" />
            دانلود
          </Button>
        </div>
      </div>

      <div
        dir="ltr"
        className="max-h-[380px] overflow-auto bg-[#111827] p-3 font-bold text-slate-50"
      >
        {view === 'tree' && parsed !== undefined ? (
          <JsonTree value={parsed} expandAll={expandAll} />
        ) : (
          lines.map((line, index) => (
            <div
              key={`${index}-${line.slice(0, 12)}`}
              className="flex min-w-max font-mono text-xs leading-7"
            >
              <span className="me-2 w-[34px] shrink-0 select-none text-end text-slate-500">
                {index + 1}
              </span>
              <span dir="ltr" className="whitespace-pre text-slate-50">
                {line || ' '}
              </span>
            </div>
          ))
        )}
      </div>
    </section>
  );
}

'use client';

import { useEffect, useState } from 'react';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type Props = {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** Unit shown inside the field, e.g. «میلی‌متر» or «٪». */
  adornment?: string;
};

/**
 * Millimetre/percentage input for the label editors.
 *
 * A plain controlled number field that clamps on every keystroke rewrites the
 * text under the operator's cursor — typing «120» into a field with a 50mm
 * minimum lands on «502». So the draft text is kept locally, committed only
 * once it is a number the setting accepts, and clamped on blur or Enter.
 */
export default function NumberField({
  label,
  value,
  onChange,
  min = 0,
  max = 400,
  step = 1,
  adornment = 'میلی‌متر',
}: Props) {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    setDraft((current) => (Number(current) === value ? current : String(value)));
  }, [value]);

  const commit = (raw: string) => {
    const parsed = Number(raw);
    if (raw.trim() === '' || !Number.isFinite(parsed)) {
      setDraft(String(value));
      return;
    }
    const next = Math.min(max, Math.max(min, parsed));
    setDraft(String(next));
    if (next !== value) onChange(next);
  };

  const id = `label-number-${label.replace(/\s+/g, '-')}`;

  return (
    <div className="grid min-w-0 flex-1 gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          type="number"
          value={draft}
          min={min}
          max={max}
          step={step}
          className="pe-20"
          onChange={(event) => {
            const raw = event.target.value;
            setDraft(raw);
            const parsed = Number(raw);
            if (raw !== '' && Number.isFinite(parsed) && parsed >= min && parsed <= max) {
              onChange(parsed);
            }
          }}
          onBlur={(event) => commit(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') commit((event.target as HTMLInputElement).value);
          }}
        />
        <span className="pointer-events-none absolute inset-y-0 end-3 flex items-center text-xs text-muted-foreground">
          {adornment}
        </span>
      </div>
    </div>
  );
}

'use client';

import type { Dispatch, SetStateAction } from 'react';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type Props = {
  form: Record<string, string>;
  setForm: Dispatch<SetStateAction<Record<string, string>>>;
  name: string;
  label: string;
  type?: string;
};

export default function FinancialField({ form, setForm, name, label, type = 'text' }: Props) {
  const id = `financial-field-${name}`;
  return (
    <div className="grid min-w-0 flex-1 gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={type}
        value={form[name] ?? ''}
        onChange={(event) => setForm((current) => ({ ...current, [name]: event.target.value }))}
      />
    </div>
  );
}

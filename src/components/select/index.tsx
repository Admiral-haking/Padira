'use client';

import { useEffect, useState, type ReactNode } from 'react';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

type Props = {
  defaultValue?: string;
  label: string;
  options: { label: ReactNode; value: string }[];
  value?: string;
  onChange?: (value: string) => void;
};

export default function SelectDropDown({ label, options, defaultValue, value, onChange }: Props) {
  const [internalValue, setInternalValue] = useState<string>(() => {
    if (value !== undefined) return value;
    if (defaultValue !== undefined) return defaultValue;
    return options[0]?.value ?? '';
  });

  useEffect(() => {
    if (value !== undefined) setInternalValue(value);
  }, [value]);

  useEffect(() => {
    if (value === undefined && defaultValue !== undefined) setInternalValue(defaultValue);
  }, [defaultValue, value]);

  const currentValue = value ?? internalValue;
  const selectedLabel = options.find((option) => option.value === currentValue)?.label ?? label;

  return (
    <Select
      value={currentValue}
      onValueChange={(selectedValue) => {
        if (value === undefined) setInternalValue(selectedValue);
        onChange?.(selectedValue);
      }}
      className="w-fit"
    >
      <SelectTrigger aria-label={label} className="h-10 min-w-[148px]">
        <SelectValue placeholder={label}>{selectedLabel}</SelectValue>
      </SelectTrigger>
      <SelectContent
        side="bottom"
        className="max-h-[min(360px,calc(100dvh-24px))] max-w-[calc(100vw-24px)]"
      >
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

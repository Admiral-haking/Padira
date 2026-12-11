'use client';

import { Ruler } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import type { VariantAttributeDefinition } from '../data';
import ColorAttributeControl from './ColorAttributeControl';
import SizeGuideDialog from './SizeGuideDialog';

type AttributeControlProps = {
  attribute: VariantAttributeDefinition;
  selectedValue: string | undefined;
  variantColorSwatchMap: Map<string, string[]>;
  isOptionDisabled: (attribute: VariantAttributeDefinition, optionValue: string) => boolean;
  onSelect: (attribute: VariantAttributeDefinition, value: string) => void;
};

export default function AttributeControl({
  attribute,
  selectedValue,
  variantColorSwatchMap,
  isOptionDisabled,
  onSelect,
}: AttributeControlProps) {
  const isSizeAttribute = attribute.key.toLowerCase() === 'size';
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);

  if (!attribute.options.length) return null;

  if (attribute.isColor) {
    return (
      <ColorAttributeControl
        attribute={attribute}
        selectedValue={selectedValue}
        variantColorSwatchMap={variantColorSwatchMap}
        isOptionDisabled={isOptionDisabled}
        onSelect={onSelect}
      />
    );
  }

  return (
    <fieldset className="min-w-0 space-y-3 border-0 p-0">
      <legend className="flex w-full flex-wrap items-center justify-between gap-x-2 gap-y-1 pb-1 text-sm font-bold">
        <span>
          انتخاب {attribute.label}
          {selectedValue ? (
            <span className="mr-3 font-normal text-muted-foreground">
              : {attribute.options.find((option) => option.value === selectedValue)?.label}
            </span>
          ) : null}
        </span>

        {isSizeAttribute ? (
          <Button
            type="button"
            size="sm"
            variant="link"
            onClick={() => setSizeGuideOpen(true)}
            className="min-h-11 whitespace-nowrap px-2 text-xs font-bold text-primary underline underline-offset-4 hover:no-underline sm:text-[13px]"
          >
            <Ruler aria-hidden="true" className="size-[18px]" />
            راهنمای {attribute.label}
          </Button>
        ) : null}
      </legend>

      {isSizeAttribute ? (
        <SizeGuideDialog
          open={sizeGuideOpen}
          onClose={() => setSizeGuideOpen(false)}
          sizeLabel={attribute.label}
        />
      ) : null}

      <div className="flex min-w-0 max-w-full flex-wrap gap-1.5">
        {attribute.options.map((option) => {
          const isActive = option.value === selectedValue;
          const isDisabled = isOptionDisabled(attribute, option.value);

          return (
            <Button
              key={option.value}
              type="button"
              variant="outline"
              disabled={isDisabled}
              onClick={() => onSelect(attribute, option.value)}
              aria-pressed={isActive}
              className={`min-h-10 min-w-[60px] max-w-full rounded-lg px-3 py-2 text-sm font-normal transition-colors ${
                isActive
                  ? 'border-primary bg-primary/10 text-foreground'
                  : 'border-input bg-card text-foreground'
              } ${isDisabled ? 'opacity-45 line-through' : 'hover:border-foreground'}`}
            >
              <span className="max-w-full break-words text-center text-sm leading-[1.4]">
                {option.label}
              </span>
            </Button>
          );
        })}
      </div>
    </fieldset>
  );
}

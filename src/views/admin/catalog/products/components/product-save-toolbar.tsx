import { LoaderCircle, Save } from 'lucide-react';

import { Button } from '@/components/ui/button';

type ProductSaveToolbarProps = {
  submitting: boolean;
};

export function ProductSaveToolbar({ submitting }: ProductSaveToolbarProps) {
  return (
    <Button type="submit" disabled={submitting} className="min-h-11">
      {submitting ? (
        <LoaderCircle aria-hidden className="size-4 animate-spin" />
      ) : (
        <Save aria-hidden className="size-4" />
      )}
      {submitting ? 'در حال ذخیره…' : 'ذخیره محصول'}
    </Button>
  );
}

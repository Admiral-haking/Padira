import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ProductSaveToolbar } from './product-save-toolbar';

type ProductSaveHeaderProps = {
  editing: boolean;
  submitting: boolean;
  formError?: string | null;
  onResolveError: () => void;
};

export function ProductSaveHeader({
  editing,
  submitting,
  formError,
  onResolveError,
}: ProductSaveHeaderProps) {
  return (
    <div className="space-y-3">
      <div className="flex flex-col items-stretch justify-between gap-3 md:flex-row md:items-center">
        <h1 className="text-xl font-extrabold md:text-2xl">
          {editing ? 'ویرایش محصول' : 'ایجاد محصول جدید'}
        </h1>
        <ProductSaveToolbar submitting={submitting} />
      </div>

      <p className="text-xs leading-7 text-muted-foreground">
        اطلاعات واقعی محصول، دسته‌بندی، واریانت‌ها و تصاویر را مستقیم در فرم وارد کنید؛ اطلاعات پیش
        از ذخیره قابل ویرایش است.
      </p>

      {formError ? (
        <Alert className="flex flex-wrap items-center justify-between gap-2 border-destructive/40 bg-destructive/5 text-destructive">
          <span>{formError}</span>
          <Button type="button" size="sm" variant="outline" onClick={onResolveError}>
            بررسی با دستیار هوشمند
          </Button>
        </Alert>
      ) : null}
    </div>
  );
}

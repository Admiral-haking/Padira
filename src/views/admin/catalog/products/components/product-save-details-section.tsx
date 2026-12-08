import { Field } from '@/components/hook-form';
import Product3DModelField from './product-3d-model-field';
import { STATUS_OPTIONS } from '../save-constants';
import type { CategoryOption, ProductTypeOption } from '../product-dto-types';

type SelectOption = {
  value: string;
  label: string;
};

type ProductSaveDetailsSectionProps = {
  productTypes: ProductTypeOption[];
  categories: CategoryOption[];
  bundleProductOptions: SelectOption[];
  selectedBundleProductIds?: string[];
};

export function ProductSaveDetailsSection({
  productTypes,
  categories,
  bundleProductOptions,
  selectedBundleProductIds,
}: ProductSaveDetailsSectionProps) {
  return (
    <>
      <header className="flex flex-wrap items-start justify-between gap-3 border-b px-6 py-5">
        <div>
          <h2 className="font-semibold">اطلاعات اصلی</h2>
          <p className="mt-1 text-sm text-muted-foreground">جزئیات عمومی محصول را تکمیل کنید</p>
        </div>
        <Field.Switch name="showInCart" label="نمایش در صفحه سبد خرید" />
      </header>
      <div className="grid gap-4 px-6 pb-6 pt-5 md:grid-cols-12">
        <div className="md:col-span-4">
          <Field.Select name="productTypeId" label="نوع محصول" required fullWidth native>
            <option value="">انتخاب کنید</option>
            {productTypes.map((type) => (
              <option key={type.id} value={type.id}>
                {type.name}
              </option>
            ))}
          </Field.Select>
        </div>

        <div className="md:col-span-3">
          <Field.Select name="status" label="وضعیت" fullWidth native>
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Field.Select>
        </div>

        <div className="md:col-span-5">
          <Field.MultiSelect
            name="categories"
            label="دسته‌بندی‌ها"
            options={categories.map((category) => ({
              value: category.id,
              label: category.name,
            }))}
            checkbox
            chip
            fullWidth
          />
        </div>

        <div className="md:col-span-12">
          <Field.MultiSelect
            name="bundleProductIds"
            label="باندل صریح / خرید مکمل"
            options={bundleProductOptions}
            chip
            fullWidth
            helperText="این کالاها در باکس خرید مکمل این محصول با اولویت نمایش داده می‌شوند."
          />
          {selectedBundleProductIds?.length ? (
            <p className="mt-1 text-xs text-muted-foreground">
              {selectedBundleProductIds.length.toLocaleString('fa-IR')} کالای مکمل به‌صورت صریح
              انتخاب شده است.
            </p>
          ) : null}
        </div>

        <div className="md:col-span-6">
          <Field.Text name="title" label="عنوان" required fullWidth />
        </div>

        <div className="md:col-span-3">
          <Field.Text
            name="slug"
            label="شناسه یکتا"
            required
            fullWidth
            helperText="برای استفاده در URL"
          />
        </div>

        <div className="md:col-span-3">
          <Field.Text name="brand" label="برند" fullWidth />
        </div>
        <div className="md:col-span-12">
          <Field.Text name="description" label="توضیحات" fullWidth multiline minRows={3} />
        </div>
        <div className="md:col-span-12">
          <Product3DModelField />
        </div>
      </div>
    </>
  );
}

import { useEffect, useRef, type MutableRefObject } from 'react';
import type { FieldPath, UseFormReturn } from 'react-hook-form';
import { toast } from 'sonner';
import type { AttributeRecord, ProductDTO, ProductTypeOption } from './product-dto-types';
import { attributeDefaultValue } from './save-attribute-helpers';
import { ensureWeightVariantAttribute } from './product-normalizers';
import { buildDefaultValues, createEmptyVariant } from './save-form-helpers';
import type { ProductFormValues, VariantFormValue } from './save-types';

type Options = {
  methods: UseFormReturn<ProductFormValues>;
  defaultValues?: ProductDTO | null;
  obj?: ProductFormValues | null;
  productTypes: ProductTypeOption[];
  productTypeId?: string;
  productType?: ProductTypeOption;
  globalAttributes: ProductTypeOption['attributes'];
  variantAttributes: ProductTypeOption['attributes'];
  variantFields: Array<{ id: string }>;
  variantFieldIds: string;
  isEditing: boolean;
  setFormError: (value: string | null) => void;
};

export function useProductFormLifecycle({
  methods,
  defaultValues,
  obj,
  productTypes,
  productTypeId,
  productType,
  globalAttributes,
  variantAttributes,
  variantFields,
  variantFieldIds,
  isEditing,
  setFormError,
}: Options): MutableRefObject<string | undefined> {
  const previousProductTypeIdRef = useRef<string | undefined>(productTypeId);

  useEffect(() => {
    methods.reset(obj || buildDefaultValues(defaultValues ?? undefined, productTypes));
    setFormError(null);
  }, [defaultValues, methods, obj, productTypes, setFormError]);

  useEffect(() => {
    if (!productTypeId) {
      previousProductTypeIdRef.current = productTypeId;
      return;
    }
    const previousTypeId = previousProductTypeIdRef.current;
    if (previousTypeId === productTypeId) {
      previousProductTypeIdRef.current = productTypeId;
      return;
    }
    const nextProductType = productTypes.find((type) => type.id === productTypeId);
    if (!nextProductType) {
      previousProductTypeIdRef.current = productTypeId;
      return;
    }
    if (isEditing) {
      toast.warning(
        'نوع محصول تغییر کرد. ویژگی‌ها و واریانت‌ها بر اساس نوع جدید بازنشانی شدند، لطفاً بررسی کنید.',
      );
    }
    const currentValues = methods.getValues();
    const nextGlobalAttributes = nextProductType.attributes.filter((attr) => !attr.variant);
    const nextVariantAttributes = ensureWeightVariantAttribute(
      nextProductType.attributes.filter((attr) => attr.variant),
    );
    const nextAttributeValues: AttributeRecord = {};
    nextGlobalAttributes.forEach((attr) => {
      const existing = (currentValues.attributeValues as AttributeRecord | undefined)?.[attr.key];
      nextAttributeValues[attr.key] =
        existing !== undefined ? existing : attributeDefaultValue(attr);
    });
    const nextVariants = (currentValues.variants ?? []).map((variant) => {
      const existingAttributes = (variant.attributeValues ?? {}) as AttributeRecord;
      const updatedAttributes: AttributeRecord = {};
      nextVariantAttributes.forEach((attr) => {
        const existing = existingAttributes[attr.key];
        updatedAttributes[attr.key] =
          existing !== undefined ? existing : attributeDefaultValue(attr);
      });
      return { ...variant, attributeValues: updatedAttributes };
    });
    if (nextVariants.length === 0) nextVariants.push(createEmptyVariant(nextVariantAttributes));
    previousProductTypeIdRef.current = productTypeId;
    methods.reset(
      {
        ...currentValues,
        productTypeId,
        attributeValues: nextAttributeValues,
        variants: nextVariants,
      },
      { keepDirty: false, keepTouched: false },
    );
  }, [isEditing, methods, productTypeId, productTypes]);

  useEffect(() => {
    if (!productType) return;
    const attributeValues: AttributeRecord = {};
    globalAttributes.forEach((attr) => {
      attributeValues[attr.key] = attributeDefaultValue(attr);
    });
    methods.setValue('attributeValues', {
      ...attributeValues,
      ...methods.getValues('attributeValues'),
    });
  }, [globalAttributes, methods, productType]);

  useEffect(() => {
    variantFields.forEach((_, index) => {
      variantAttributes.forEach((attr) => {
        const path = `variants.${index}.attributeValues.${attr.key}`;
        const currentValue = methods.getValues(path as never);
        if (currentValue === undefined)
          methods.setValue(path as FieldPath<ProductFormValues>, attributeDefaultValue(attr));
      });
    });
  }, [methods, variantAttributes, variantFieldIds, variantFields]);

  return previousProductTypeIdRef;
}

'use client';

import { axiosRequest, safeJson } from '@/utils/axios-request';
import React, { JSX, useEffect, useMemo, useState } from 'react';
import useRequestCache from '@/hooks/use-request-cache';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  Divider,
  Grid,
  IconButton,
  Menu,
  MenuItem,
  Stack,
  Typography,
} from '@mui/material';
import { Form, Field } from '@/components/hook-form';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { useRouter, useSearchParams } from 'next/navigation';
import type { AttributeKind, ColorFamily } from '@/business/model-access/catalog/ProductType';
import AIProductTypeChatDialog from './components/llm-text';
import Orderly from '@/components/orderly';
import ColorValuesEditor from './components/ColorValuesEditor';
import {
  ATTRIBUTE_KIND_VALUES,
  ATTRIBUTE_KIND_LABEL,
  fetcher,
  productTypeSchema,
  normalizeProductTypeResponse,
  buildDefaultValues,
  createEmptyAttribute,
  type ProductTypeFormValues,
  type ProductTypeDTO,
  type ProductTypeApiResponse,
} from './product-type-helpers';
import { ProductTypeSaveFormProps } from './save';

export function useProductTypeSaveFormController({
  defaultValues = null,
  productTypesData,
}: ProductTypeSaveFormProps) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);

  const [llm, setLLM] = useState(false);

  const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);
  const open = Boolean(anchorEl);
  const handleClick = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };
  const handleClose = () => {
    setAnchorEl(null);
  };

  const methods = useForm<ProductTypeFormValues>({
    resolver: zodResolver(productTypeSchema as any),
    defaultValues: buildDefaultValues(defaultValues ?? undefined),
  });

  const {
    control,
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = methods;

  const attributeValues = useWatch({ control, name: 'attributes' });
  const { fields, append, remove } = useFieldArray({ control, name: 'attributes' });

  useEffect(() => {
    reset(buildDefaultValues(defaultValues ?? undefined));
    setFormError(null);
  }, [defaultValues, reset]);

  const isUpdate = useMemo(() => Boolean(defaultValues?._id), [defaultValues?._id]);

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);

    const payload: Record<string, unknown> = {
      name: values.name.trim(),
    };

    const versionRaw = values.version.trim();
    if (versionRaw) {
      payload.version = Number(versionRaw);
    }

    payload.attributes = values.attributes.map((attr) => {
      const base: Record<string, unknown> = {
        key: attr.key?.trim(),
        label: attr.label?.trim(),
        kind: attr.kind,
      };

      if (attr.required) base.required = true;
      if (attr.variant) base.variant = true;
      if (attr.filterable) base.filterable = true;
      if (attr.searchable) base.searchable = true;

      if (attr.kind === 'enum' || attr.kind === 'multi-enum') {
        const enumValues = attr.enumValuesText
          .split('\n')
          .map((value) => value?.trim())
          .filter((value) => value.length > 0);
        if (enumValues.length > 0) {
          base.enumValues = enumValues;
        }
      }

      if (attr.kind === 'color') {
        base.values = attr.colorValues.map((color) => {
          const swatches = color.swatches
            .map((swatch) => swatch.value?.trim())
            .filter((swatch) => swatch.length > 0);
          const aliases = color.aliases
            .split('\n')
            .map((alias) => alias?.trim())
            .filter((alias) => alias.length > 0);
          return {
            key: color.key?.trim(),
            name: color.name?.trim(),
            swatches,
            family: color.family || undefined,
            rtlName: color.rtlName?.trim() || undefined,
            aliases: aliases.length > 0 ? aliases : undefined,
            active: color.active,
          };
        });
      }

      const minRaw = attr.min?.trim();
      const maxRaw = attr.max?.trim();
      if (minRaw) base.min = Number(minRaw);
      if (maxRaw) base.max = Number(maxRaw);

      if (attr.regex?.trim()) base.regex = attr.regex.trim();
      if (attr.unit?.trim()) base.unit = attr.unit.trim();

      return base;
    });

    try {
      const url = isUpdate
        ? `/api/catalog/product-types/${defaultValues!._id}`
        : '/api/catalog/product-types';
      const method = isUpdate ? 'PATCH' : 'POST';

      const response = await axiosRequest(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        let message = response.statusText || 'خطا در ذخیره نوع محصول';
        const data = await safeJson<{ error?: string }>(response);
        if (data?.error) message = data.error;
        setFormError(message);
        toast.error(message);
        return;
      }

      toast.success(isUpdate ? 'نوع محصول با موفقیت به‌روزرسانی شد.' : 'نوع محصول جدید ایجاد شد.');
      router.push('/admin/catalog/product-types');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'خطایی رخ داد';
      setFormError(message);
      toast.error(message);
    }
  });

  return {
    defaultValues,
    productTypesData,
    router,
    formError,
    setFormError,
    llm,
    setLLM,
    anchorEl,
    setAnchorEl,
    open,
    handleClick,
    handleClose,
    methods,
    control,
    handleSubmit,
    reset,
    isSubmitting,
    attributeValues,
    fields,
    append,
    remove,
    isUpdate,
    onSubmit,
  };
}

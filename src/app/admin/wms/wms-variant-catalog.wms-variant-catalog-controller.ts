'use client';

import { axiosRequest } from '@/utils/axios-request';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Grid,
  LinearProgress,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { EditRounded, FilterAltRounded, ImageNotSupportedRounded } from '@mui/icons-material';
import {
  VariantCatalogItem,
  VariantCatalogResponse,
  numberFormatter,
  attributeText,
} from './wms-variant-catalog';

export function useWmsVariantCatalogController() {
  const [data, setData] = useState<VariantCatalogResponse | null>(null);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [stock, setStock] = useState('all');
  const [image, setImage] = useState('all');
  const [sort, setSort] = useState('updated_desc');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const url = useMemo(() => {
    const params = new URLSearchParams({
      page: String(page),
      limit: '24',
      status,
      stock,
      image,
      sort,
    });
    if (q.trim()) params.set('q', q.trim());
    return `/api/admin/wms/variants?${params.toString()}`;
  }, [image, page, q, sort, status, stock]);

  async function loadVariants() {
    setLoading(true);
    setError(null);
    try {
      const response = await axiosRequest(url, { credentials: 'include' });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'خطا در دریافت واریانت‌ها');
      setData(payload);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'خطا در دریافت واریانت‌ها');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadVariants();
  }, [url]);

  return {
    data,
    setData,
    q,
    setQ,
    status,
    setStatus,
    stock,
    setStock,
    image,
    setImage,
    sort,
    setSort,
    page,
    setPage,
    loading,
    setLoading,
    error,
    setError,
    url,
    loadVariants,
  };
}

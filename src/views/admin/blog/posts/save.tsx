'use client';
import { useBlogPostSaveController } from './save.blog-post-save-controller';
import { renderBlogPostSave } from './save.blog-post-save-view';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CardHeader,
  CircularProgress,
  Divider,
  Grid,
  IconButton,
  MenuItem,
  Stack,
  Typography,
} from '@mui/material';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';

import { Form, Field } from '@/components/hook-form';

import type {
  BlogCategoryOption,
  BlogPostDTO,
  BlogPostSaveProps,
  BlogPostSeoDTO,
  BlogPostStatus,
} from './blog-post-types';
import { postFormSchema, type PostFormValues } from './blog-post-schema';
import {
  STATUS_OPTIONS,
  slugify,
  parseDateInput,
  parseJson,
  trimmed,
  buildDefaultValues,
} from './blog-post-helpers';

export type { BlogCategoryOption, BlogPostSeoDTO, BlogPostDTO, BlogPostStatus };

export default function BlogPostSave({ defaultValues = null, categories }: BlogPostSaveProps) {
  const model = useBlogPostSaveController({ defaultValues, categories });
  return renderBlogPostSave(model);
}

'use client';

import { axiosRequest, safeJson } from '@/utils/axios-request';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import useRequestCache from '@/hooks/use-request-cache';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CardHeader,
  CircularProgress,
  IconButton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import Grid from '@mui/material/Grid';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { toast } from 'sonner';
import { Form, Field } from '@/components/hook-form';
import Splash from '@/components/splash';
import {
  SlideListItem,
  SlideResponse,
  objectIdRegex,
  slideFormSchema,
  SlideFormValues,
  fetcher,
  formatDate,
  renderPreview,
  DEFAULT_SLIDE_PLACEMENT,
  SLIDE_PLACEMENTS,
  DEFAULT_SLIDE_DEVICE,
  SLIDE_DEVICES,
  type SlideDevice,
  type SlidePlacement,
} from './index';
import { useTheme } from '@mui/material/styles';
import { buildSlidePrompt, type SlideArtworkKind } from '@/content/slide-prompts';
import { copyTextToClipboard } from '@/views/admin/digikala/components/variant-helpers';

/** The PUT/POST body. Both routes take a complete slide, never a patch. */
type SlideWritePayload = {
  placement: SlidePlacement;
  device: SlideDevice;
  mediaDesktopId?: string;
  mediaMobileId?: string;
  href: string;
  position: number;
  active: boolean;
};

export function useSlideAdminViewController() {
  const [formError, setFormError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  /** `null` = the form is creating a new slide; an id = editing that one. */
  const [editingId, setEditingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const { data, error, isLoading, mutate } = useRequestCache('/api/slides', fetcher);

  const methods = useForm<SlideFormValues>({
    resolver: zodResolver(slideFormSchema),
    defaultValues: {
      placement: DEFAULT_SLIDE_PLACEMENT,
      device: DEFAULT_SLIDE_DEVICE,
      mediaDesktopId: '',
      mediaMobileId: '',
      href: '',
      position: 0,
      active: true,
    },
  });

  const {
    handleSubmit,
    reset,
    watch,
    formState: { isSubmitting },
  } = methods;

  // Drives the "required dimensions" panel, so it follows the placement the
  // operator has selected rather than showing one fixed size for every slot.
  const selectedPlacement = watch('placement') ?? DEFAULT_SLIDE_PLACEMENT;
  const activePlacement =
    SLIDE_PLACEMENTS[selectedPlacement] ?? SLIDE_PLACEMENTS[DEFAULT_SLIDE_PLACEMENT];

  // Drives which artwork fields are shown and marked required. A mobile-only
  // slide needs no desktop export, which is the point of the setting.
  const selectedDevice = watch('device') ?? DEFAULT_SLIDE_DEVICE;
  const activeDevice = SLIDE_DEVICES[selectedDevice] ?? SLIDE_DEVICES[DEFAULT_SLIDE_DEVICE];
  // Each device-only slide owns exactly one artwork. Keeping a hidden image id
  // from the other mode made an edited desktop slide appear to have a mobile
  // version (and vice versa), which was the source of the apparent image bleed.
  const showsDesktopField = selectedDevice !== 'mobile';
  const showsMobileField = selectedDevice !== 'desktop';
  const mobileFieldRequired = showsMobileField;

  const slides = useMemo<SlideListItem[]>(() => data?.data ?? [], [data?.data]);

  // The prompt quotes the live accent rather than a hex written into the prompt
  // file, which would go stale the next time the palette moves — and it has
  // moved more than once.
  const theme = useTheme();
  const promptBrandColor = theme.palette.secondary.main;

  // `copyTextToClipboard` rather than `navigator.clipboard` directly: the admin
  // is served over plain HTTP in production, where the Clipboard API is not
  // exposed at all. That helper already falls back to the legacy execCommand
  // path, which still works on an insecure origin.
  const copyPrompt = async (kind: SlideArtworkKind) => {
    const prompt = buildSlidePrompt(selectedPlacement, kind, promptBrandColor);
    try {
      await copyTextToClipboard(prompt);
      toast.success(
        kind === 'desktop' ? 'پرامپت تصویر دسکتاپ کپی شد.' : 'پرامپت تصویر موبایل کپی شد.',
      );
    } catch {
      toast.error('کپی پرامپت ممکن نشد.');
    }
  };

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const mobileId = values.device === 'desktop' ? '' : values.mediaMobileId?.trim();
    // A mobile-only slide sends no desktop id at all — the server treats the
    // mobile file as the slide's single artwork.
    const desktopId = values.device === 'mobile' ? '' : values.mediaDesktopId?.trim();
    const payload: SlideWritePayload = {
      placement: values.placement,
      device: values.device,
      href: values.href.trim(),
      position: values.position ?? 0,
      active: values.active !== false,
    };

    if (desktopId) {
      payload.mediaDesktopId = desktopId;
    }
    if (mobileId) {
      payload.mediaMobileId = mobileId;
    }

    const isEditing = Boolean(editingId);
    const failureMessage = isEditing
      ? 'ویرایش اسلاید با خطا مواجه شد'
      : 'ثبت اسلاید با خطا مواجه شد';

    try {
      const response = await axiosRequest(isEditing ? `/api/slides/${editingId}` : '/api/slides', {
        method: isEditing ? 'PUT' : 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const result = await safeJson(response);
        const message = result.error || response.statusText;
        throw new Error(message || failureMessage);
      }

      toast.success(isEditing ? 'اسلاید ویرایش شد.' : 'اسلاید ثبت شد.');
      setEditingId(null);
      // Keep the placement the operator was working in — they are usually adding
      // several slides to the same slot in a row.
      reset({
        placement: values.placement,
        device: values.device,
        mediaDesktopId: '',
        mediaMobileId: '',
        href: '',
        position: 0,
        active: true,
      });
      mutate();
    } catch (err) {
      const message = err instanceof Error ? err.message : failureMessage;
      setFormError(message);
      toast.error(message);
    }
  });

  /**
   * Loads a row into the form above the table.
   *
   * The desktop id is deliberately blanked for a mobile-only slide: the stored
   * document mirrors the mobile file into `mediaDesktopId` so legacy readers
   * keep working, and echoing that back would make the form look like the slide
   * has desktop artwork it never had.
   */
  const startEdit = (slide: SlideListItem) => {
    const device = slide.device ?? DEFAULT_SLIDE_DEVICE;
    setFormError(null);
    setEditingId(slide.id);
    reset({
      placement: slide.placement ?? DEFAULT_SLIDE_PLACEMENT,
      device,
      mediaDesktopId: device === 'mobile' ? '' : (slide.mediaDesktopId ?? slide.mediaId ?? ''),
      mediaMobileId: device === 'desktop' ? '' : (slide.mediaMobileId ?? ''),
      href: slide.href ?? '',
      position: slide.position ?? 0,
      active: slide.active !== false,
    });
    if (typeof window !== 'undefined') {
      requestAnimationFrame(() => {
        const editor = document.getElementById('slide-editor');
        if (!editor) return;
        const bounds = editor.getBoundingClientRect();
        const isEditorStartVisible = bounds.top >= 0 && bounds.top <= window.innerHeight * 0.5;
        if (isEditorStartVisible) return;
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        editor.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
      });
    }
  };

  const cancelEdit = () => {
    setEditingId(null);
    setFormError(null);
    reset({
      placement: DEFAULT_SLIDE_PLACEMENT,
      device: DEFAULT_SLIDE_DEVICE,
      mediaDesktopId: '',
      mediaMobileId: '',
      href: '',
      position: 0,
      active: true,
    });
  };

  /**
   * Flips a slide's active flag straight from the list.
   *
   * Retiring a campaign is a one-click job an operator does often, and routing
   * it through the edit form would mean loading the whole slide just to change
   * one boolean. The route replaces the whole document, so the rest of the
   * slide's own values are sent back unchanged.
   */
  const toggleActive = async (slide: SlideListItem) => {
    const device = slide.device ?? DEFAULT_SLIDE_DEVICE;
    const payload: SlideWritePayload = {
      placement: slide.placement ?? DEFAULT_SLIDE_PLACEMENT,
      device,
      href: slide.href,
      position: slide.position ?? 0,
      active: slide.active === false,
    };
    const desktopId = device === 'mobile' ? '' : (slide.mediaDesktopId ?? slide.mediaId ?? '');
    if (desktopId) payload.mediaDesktopId = desktopId;
    if (device !== 'desktop' && slide.mediaMobileId) {
      payload.mediaMobileId = slide.mediaMobileId;
    }

    setTogglingId(slide.id);
    setFormError(null);
    try {
      const response = await axiosRequest(`/api/slides/${slide.id}`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const result = await safeJson(response);
        const message = result.error || response.statusText;
        throw new Error(message || 'تغییر وضعیت اسلاید با خطا مواجه شد');
      }
      toast.success(payload.active ? 'اسلاید فعال شد.' : 'اسلاید غیرفعال شد.');
      mutate();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'تغییر وضعیت اسلاید با خطا مواجه شد';
      setFormError(message);
      toast.error(message);
    } finally {
      setTogglingId(null);
    }
  };

  return {
    formError,
    setFormError,
    deletingId,
    setDeletingId,
    data,
    error,
    isLoading,
    mutate,
    methods,
    handleSubmit,
    reset,
    isSubmitting,
    slides,
    onSubmit,
    activePlacement,
    activeDevice,
    showsDesktopField,
    showsMobileField,
    mobileFieldRequired,
    copyPrompt,
    editingId,
    startEdit,
    cancelEdit,
    togglingId,
    toggleActive,
  };
}

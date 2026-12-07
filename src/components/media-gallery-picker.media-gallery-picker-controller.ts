'use client';
import axios from 'axios';
import { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  Pagination,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import { MediaItem, faDate } from './media-gallery-picker';

export function useMediaGalleryPickerController({
  open,
  onClose,
  multiple = false,
  onSelect,
  maxFiles,
}: {
  open: boolean;
  onClose: () => void;
  multiple?: boolean;
  onSelect: (ids: string[]) => void;
  maxFiles?: number;
}) {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!open) {
      setSelected(new Set());
      setQ('');
      setDebouncedQ('');
      setPage(1);
    }
  }, [open]);
  useEffect(() => {
    const h = setTimeout(() => {
      setDebouncedQ(q.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(h);
  }, [q]);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), scope: 'all', kind: 'image' });
    if (debouncedQ) params.set('q', debouncedQ);
    axios
      .get(`/api/admin/media?${params.toString()}`, { withCredentials: true })
      .then((r) => r.data)
      .catch(() => ({ items: [], pages: 1 }))
      .then((d) => {
        if (!alive) return;
        setItems(Array.isArray(d?.items) ? d.items : []);
        setPages(Math.max(1, Number(d?.pages) || 1));
      })
      .catch(() => {
        if (alive) setItems([]);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [open, page, debouncedQ]);

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
        return next;
      }
      if (!multiple) return new Set([id]);
      if (maxFiles && next.size >= maxFiles) return prev;
      next.add(id);
      return next;
    });
  }

  const selectedList = useMemo(() => Array.from(selected), [selected]);

  function confirm() {
    if (!selectedList.length) return;
    onSelect(selectedList);
    onClose();
  }

  return {
    open,
    onClose,
    multiple,
    onSelect,
    maxFiles,
    items,
    setItems,
    loading,
    setLoading,
    page,
    setPage,
    pages,
    setPages,
    q,
    setQ,
    debouncedQ,
    setDebouncedQ,
    selected,
    setSelected,
    toggle,
    selectedList,
    confirm,
  };
}

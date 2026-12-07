'use client';
import React, { useMemo, useRef, useState, useCallback, useEffect } from 'react';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  alpha,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogProps,
  DialogTitle,
  Divider,
  FormControlLabel,
  IconButton,
  ImageList,
  ImageListItem,
  ImageListItemBar,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import axios from 'axios';
import { useDropzone } from 'react-dropzone';
import { toast } from 'sonner';
import { DEFAULT_AI_IMAGE_SYSTEM_PROMPT } from '@/ai/constants';
import useLocalStorage from '@/hooks/use-localStorage';
import {
  type BaseImage,
  type EditedItem,
  type PromptOption,
  sanitizeFileNameSegment,
  buildGeneratedFileName,
} from './ai-image-helpers';
import { Props } from './index';

export function useAiImageDialogController({
  open,
  onClose,
  onSave,
  sampleMediaIds = [],
  ...rest
}: Props) {
  const [url] = useLocalStorage('gpt');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<EditedItem[]>([]);
  const [baseImage, setBaseImageState] = useState<BaseImage | null>(null);
  const [busyGenerate, setBusyGenerate] = useState(false);
  const [busySave, setBusySave] = useState(false);
  const [viewer, setViewer] = useState<{ open: boolean; src?: string }>({
    open: false,
  });
  const [prompts, setPrompts] = useState<PromptOption[]>([]);
  const [selectedPromptIds, setSelectedPromptIds] = useState<string[]>([]);
  const [systemPrompt, setSystemPrompt] = useState(DEFAULT_AI_IMAGE_SYSTEM_PROMPT);
  const [loadingPrompts, setLoadingPrompts] = useState(false);
  const [savingPrompt, setSavingPrompt] = useState(false);
  const [deletingPromptId, setDeletingPromptId] = useState<string | null>(null);
  const [newPromptName, setNewPromptName] = useState('');
  const [newPromptText, setNewPromptText] = useState('');

  const clearGeneratedItems = useCallback(() => {
    setItems((prev) => {
      prev.forEach((item) => URL.revokeObjectURL(item.url));
      return [];
    });
  }, []);

  const setBaseImage = useCallback(
    (file: File | null) => {
      setBaseImageState((prev) => {
        if (prev) URL.revokeObjectURL(prev.url);
        return file ? { file, url: URL.createObjectURL(file) } : null;
      });
      if (file) {
        clearGeneratedItems();
      }
    },
    [clearGeneratedItems],
  );

  const revokeAll = useCallback(() => {
    items.forEach((i) => URL.revokeObjectURL(i.url));
    if (baseImage) {
      URL.revokeObjectURL(baseImage.url);
    }
  }, [items, baseImage]);

  const handleClose = () => {
    revokeAll();
    setItems([]);
    setBaseImageState(null);
    setSelectedPromptIds([]);
    setSystemPrompt(DEFAULT_AI_IMAGE_SYSTEM_PROMPT);
    setNewPromptName('');
    setNewPromptText('');
    onClose();
  };

  const appendEdited = (edited: File, prompt: PromptOption) => {
    const url = URL.createObjectURL(edited);
    setItems((prev) => [
      ...prev,
      {
        id: `${Date.now()}_${Math.random().toString(36).slice(2)}`,
        url,
        file: edited,
        checked: true,
        promptId: prompt.id,
        promptName: prompt.name,
        promptText: prompt.prompt,
      },
    ]);
  };

  const callAI = async (file: File, prompt: PromptOption, systemPromptText: string) => {
    const form = new FormData();
    form.append('file', file);
    form.append('prompt', prompt.prompt);
    form.append('systemPrompt', systemPromptText);
    let blob: Blob;
    try {
      const response = await axios.post(url || '/api/ai/image', form, { responseType: 'blob' });
      blob = response.data;
    } catch (err) {
      let message = 'خطا در پردازش تصویر';
      if (axios.isAxiosError(err) && err.response?.data instanceof Blob) {
        try {
          const data = JSON.parse(await err.response.data.text());
          if (data?.error) message = data.error;
        } catch {
          // ignore non-JSON errors
        }
      }
      throw new Error(message);
    }
    return new File([blob], buildGeneratedFileName(file, prompt.name), {
      type: 'image/png',
    });
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setBaseImage(file);
      toast.success(`تصویر «${file.name}» انتخاب شد.`);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDropFiles = useCallback(
    (files: File[]) => {
      const first = files[0];
      if (!first) return;
      setBaseImage(first);
      toast.success(`تصویر «${first.name}» انتخاب شد.`);
    },
    [setBaseImage],
  );

  const handleSampleSelect = useCallback(
    async (mediaId: string) => {
      try {
        let blob: Blob;
        try {
          const response = await axios.get(`/api/media/${mediaId}?type=original`, {
            responseType: 'blob',
          });
          blob = response.data;
        } catch {
          throw new Error('دریافت تصویر نمونه ناموفق بود.');
        }
        const extension = blob.type.split('/')[1] || 'jpg';
        const file = new File([blob], `variant-${mediaId}.${extension}`, {
          type: blob.type || 'image/jpeg',
        });
        setBaseImage(file);
        toast.success('تصویر واریانت به عنوان نمونه انتخاب شد.');
      } catch (error) {
        console.error(error);
        toast.error(error instanceof Error ? error.message : 'دریافت تصویر نمونه ناموفق بود.');
      }
    },
    [setBaseImage],
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: { 'image/*': [] },
    onDrop: handleDropFiles,
    multiple: false,
    noClick: true,
  });

  const toggleCheck = (id: string) =>
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, checked: !i.checked } : i)));

  const togglePromptSelection = useCallback((id: string) => {
    setSelectedPromptIds((prev) =>
      prev.includes(id) ? prev.filter((pid) => pid !== id) : [id, ...prev],
    );
  }, []);

  const handleDeletePrompt = useCallback(async (id: string) => {
    setDeletingPromptId(id);
    try {
      try {
        await axios.delete(`/api/ai/prompts/${id}`);
      } catch (err) {
        const message =
          (axios.isAxiosError(err) && (err.response?.data as any)?.error) ??
          'حذف پرامپت ناموفق بود.';
        throw new Error(message);
      }
      setPrompts((prev) => prev.filter((item) => item.id !== id));
      setSelectedPromptIds((prev) => prev.filter((pid) => pid !== id));
      toast.success('پرامپت حذف شد.');
    } catch (error) {
      console.error(error);
      const message = error instanceof Error ? error.message : 'حذف پرامپت ناموفق بود.';
      toast.error(message);
    } finally {
      setDeletingPromptId((current) => (current === id ? null : current));
    }
  }, []);

  const selectedFiles = useMemo(() => items.filter((i) => i.checked).map((i) => i.file), [items]);
  const selectedCount = selectedFiles.length;
  const selectedPrompts = useMemo(
    () => prompts.filter((prompt) => selectedPromptIds.includes(prompt.id)),
    [prompts, selectedPromptIds],
  );

  const fetchPrompts = useCallback(async () => {
    setLoadingPrompts(true);
    try {
      let data: any;
      try {
        data = (await axios.get('/api/ai/prompts')).data;
      } catch {
        throw new Error('امکان دریافت پرامپت‌ها وجود ندارد.');
      }
      const items: PromptOption[] = Array.isArray(data?.prompts) ? data.prompts : [];
      setPrompts(items);
    } catch (error) {
      console.error(error);
      toast.error(error instanceof Error ? error.message : 'بارگذاری پرامپت‌ها ناموفق بود.');
    } finally {
      setLoadingPrompts(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    void fetchPrompts();
  }, [open, fetchPrompts]);

  useEffect(() => {
    return () => {
      revokeAll();
    };
  }, [revokeAll]);

  const handleGenerate = async () => {
    if (!baseImage?.file) {
      toast.message('ابتدا یک تصویر ورودی انتخاب کنید.');
      return;
    }
    if (!selectedPrompts.length) {
      toast.message('حداقل یک پرامپت را انتخاب کنید.');
      return;
    }
    setBusyGenerate(true);
    const statusId = toast.loading('در حال تولید تصاویر…');
    const failures: string[] = [];
    let successCount = 0;

    try {
      for (const prompt of selectedPrompts) {
        try {
          const edited = await callAI(baseImage.file, prompt, systemPrompt);
          appendEdited(edited, prompt);
          successCount += 1;
        } catch (error) {
          console.error(error);
          failures.push(prompt.name);
        }
      }

      if (successCount > 0) {
        toast.success(`${successCount} تصویر با موفقیت تولید شد.`, {
          id: statusId,
        });
      } else {
        toast.error('تولید تصاویر ناموفق بود.', { id: statusId });
      }

      if (failures.length) {
        const failedPrompts = failures.join('، ');
        toast.error(`پردازش برای پرامپت‌های ${failedPrompts} ناموفق بود.`);
      }
    } finally {
      setBusyGenerate(false);
    }
  };

  const handleCreatePrompt = async () => {
    const name = newPromptName.trim();
    const promptText = newPromptText.trim();
    if (!name) {
      toast.message('نام پرامپت را وارد کنید.');
      return;
    }
    if (!promptText) {
      toast.message('متن پرامپت را وارد کنید.');
      return;
    }
    setSavingPrompt(true);
    try {
      let data: any;
      try {
        data = (await axios.post('/api/ai/prompts', { name, prompt: promptText })).data;
      } catch (err) {
        const message =
          (axios.isAxiosError(err) && (err.response?.data as any)?.error) ??
          'ذخیره پرامپت ناموفق بود.';
        throw new Error(message);
      }
      const created: PromptOption | undefined = data?.prompt;
      if (created) {
        setPrompts((prev) => [created, ...prev.filter((item) => item.id !== created.id)]);
        setSelectedPromptIds((prev) => (prev.includes(created.id) ? prev : [created.id, ...prev]));
        toast.success(`پرامپت «${created.name}» ذخیره شد.`);
      }
      setNewPromptName('');
      setNewPromptText('');
    } catch (error) {
      console.error(error);
      toast.error(error instanceof Error ? error.message : 'ذخیره پرامپت ناموفق بود.');
    } finally {
      setSavingPrompt(false);
    }
  };

  const handleSaveAll = async () => {
    if (!selectedCount) {
      toast.message('هیچ تصویری انتخاب نشده است.');
      return;
    }
    setBusySave(true);
    const t = toast.loading('در حال ذخیره تصاویر…');
    try {
      const dt = new DataTransfer();
      selectedFiles.forEach((f) => dt.items.add(f));
      await onSave(dt.files);
      toast.success('ذخیره تصاویر انجام شد.', { id: t });
    } catch (err) {
      console.error(err);
      toast.error('خطا در ذخیره تصاویر.', { id: t });
    } finally {
      setBusySave(false);
    }
  };

  return {
    open,
    onClose,
    onSave,
    sampleMediaIds,
    rest,
    url,
    fileInputRef,
    items,
    setItems,
    baseImage,
    setBaseImageState,
    busyGenerate,
    setBusyGenerate,
    busySave,
    setBusySave,
    viewer,
    setViewer,
    prompts,
    setPrompts,
    selectedPromptIds,
    setSelectedPromptIds,
    systemPrompt,
    setSystemPrompt,
    loadingPrompts,
    setLoadingPrompts,
    savingPrompt,
    setSavingPrompt,
    deletingPromptId,
    setDeletingPromptId,
    newPromptName,
    setNewPromptName,
    newPromptText,
    setNewPromptText,
    clearGeneratedItems,
    setBaseImage,
    revokeAll,
    handleClose,
    appendEdited,
    callAI,
    handleFileChange,
    handleDropFiles,
    handleSampleSelect,
    getRootProps,
    getInputProps,
    isDragActive,
    toggleCheck,
    togglePromptSelection,
    handleDeletePrompt,
    selectedFiles,
    selectedCount,
    selectedPrompts,
    fetchPrompts,
    handleGenerate,
    handleCreatePrompt,
    handleSaveAll,
  };
}

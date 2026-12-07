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

import type { useAiImageDialogController } from './index.ai-image-dialog-controller';

type Model = ReturnType<typeof useAiImageDialogController>;

export function renderAiImageDialog(model: Model) {
  const {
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
  } = model;
  return (
    <Dialog
      open={open}
      onClose={handleClose}
      fullScreen
      slotProps={{
        paper: {
          sx: {
            bgcolor: 'background.default',
            backgroundImage: 'none',
            backdropFilter: 'blur(5px)',
          },
        },
      }}
      {...rest}
    >
      <DialogTitle
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Typography fontWeight={700}>ویرایش تصویر با هوش مصنوعی</Typography>
        <IconButton onClick={handleClose} aria-label="بستن" sx={{ width: 44, height: 44 }}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers>
        <Box
          {...getRootProps()}
          sx={{
            border: '2px dashed',
            borderColor: isDragActive ? 'primary.main' : 'divider',
            borderRadius: 2,
            p: 3,
            textAlign: 'center',
            transition: 'border-color .15s ease',
            mb: 2,
            cursor: 'pointer',
          }}
        >
          <input {...getInputProps()} />
          <Typography variant="body1" gutterBottom>
            تصویر پایه را اینجا رها کنید یا از دکمه «انتخاب تصویر» استفاده کنید.
          </Typography>
          <Typography variant="body2" color="text.secondary">
            این تصویر برای تمام پرامپت‌های انتخابی استفاده می‌شود.
          </Typography>
          {(busyGenerate || busySave) && (
            <Box display="inline-flex" alignItems="center" gap={1} mt={2}>
              <CircularProgress size={18} />
              <Typography variant="body2">
                {busyGenerate ? 'در حال تولید تصاویر…' : 'در حال ذخیره…'}
              </Typography>
            </Box>
          )}
        </Box>

        {baseImage ? (
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 2,
              p: 2,
              border: '1px solid',
              borderColor: 'divider',
              borderRadius: 2,
              mb: 3,
            }}
          >
            <Box
              component="img"
              src={baseImage.url}
              alt="تصویر ورودی"
              sx={{
                width: 96,
                height: 96,
                objectFit: 'cover',
                borderRadius: 2,
              }}
            />
            <Box flexGrow={1}>
              <Typography fontWeight={600}>{baseImage.file.name}</Typography>
              <Typography variant="body2" color="text.secondary">
                اندازه: {Math.round(baseImage.file.size / 1024)} کیلوبایت
              </Typography>
            </Box>
            <Button variant="outlined" onClick={() => setBaseImage(null)}>
              حذف تصویر
            </Button>
          </Box>
        ) : (
          <Box py={2}>
            <Typography color="text.secondary">هنوز تصویری انتخاب نشده است.</Typography>
          </Box>
        )}

        {sampleMediaIds.length > 0 && (
          <Box sx={{ mb: 3 }}>
            <Typography variant="subtitle1" fontWeight={600} gutterBottom>
              تصاویر فعلی واریانت برای نمونه
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
              روی هر تصویر کلیک کنید تا به عنوان تصویر پایه هوش مصنوعی استفاده شود.
            </Typography>
            <Stack direction="row" gap={1.25} flexWrap="wrap">
              {sampleMediaIds.map((mediaId, index) => (
                <Box
                  key={`${mediaId}-${index}`}
                  component="button"
                  type="button"
                  onClick={() => void handleSampleSelect(mediaId)}
                  sx={{
                    width: 96,
                    height: 96,
                    p: 0.5,
                    border: '1px solid',
                    borderColor: 'divider',
                    borderRadius: 2,
                    bgcolor: 'background.paper',
                    cursor: 'pointer',
                    overflow: 'hidden',
                    transition: 'border-color .15s ease, box-shadow .15s ease',
                    '&:hover': {
                      borderColor: 'primary.main',
                      boxShadow: 2,
                    },
                  }}
                >
                  <Box
                    component="img"
                    src={`/api/media/${mediaId}`}
                    alt={`تصویر نمونه ${index + 1}`}
                    sx={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      borderRadius: 1.5,
                      display: 'block',
                    }}
                  />
                </Box>
              ))}
            </Stack>
          </Box>
        )}

        <Box sx={{ my: 2 }}>
          <Accordion>
            <AccordionSummary>پرامپت سیستم</AccordionSummary>
            <AccordionDetails>
              <Box>
                <Typography variant="subtitle1" fontWeight={600} gutterBottom>
                  پرامپت سیستمی (قابل ویرایش)
                </Typography>
                <TextField
                  multiline
                  minRows={4}
                  fullWidth
                  value={systemPrompt}
                  onChange={(event) => setSystemPrompt(event.target.value)}
                  placeholder="پرامپت پایه برای همه پردازش‌ها"
                  slotProps={{
                    input: {
                      style: {
                        direction: 'ltr',
                        textAlign: 'left',
                      },
                    },
                  }}
                />
              </Box>
            </AccordionDetails>
          </Accordion>

          <Accordion>
            <AccordionSummary>پرامپت های شما</AccordionSummary>
            <AccordionDetails>
              <Box>
                <Box display="flex" alignItems="center" justifyContent="space-between" mb={1}>
                  <Typography variant="subtitle1" fontWeight={600}>
                    پرامپت‌های ذخیره‌شده
                  </Typography>
                  <Button size="small" onClick={() => fetchPrompts()} disabled={loadingPrompts}>
                    به‌روزرسانی
                  </Button>
                </Box>
                {loadingPrompts ? (
                  <Box display="flex" alignItems="center" gap={1}>
                    <CircularProgress size={18} />
                    <Typography variant="body2">در حال بارگذاری پرامپت‌ها…</Typography>
                  </Box>
                ) : prompts.length === 0 ? (
                  <Typography color="text.secondary">
                    هنوز پرامپتی ذخیره نشده است. از فرم زیر یک پرامپت جدید بسازید.
                  </Typography>
                ) : (
                  <Stack spacing={1.5} sx={{ mb: 3 }}>
                    {prompts.map((prompt) => {
                      const selected = selectedPromptIds.includes(prompt.id);
                      const deleting = deletingPromptId === prompt.id;
                      return (
                        <Box
                          key={prompt.id}
                          onClick={() => togglePromptSelection(prompt.id)}
                          sx={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: 1,
                            border: '1px solid',
                            borderColor: selected ? 'primary.main' : 'divider',
                            borderRadius: 2,
                            p: 1.5,
                            bgcolor: selected ? 'primary.main' : 'background.paper',
                            color: selected ? 'primary.contrastText' : 'inherit',
                            cursor: 'pointer',
                            transition: 'border-color .15s ease, background-color .15s ease',
                          }}
                        >
                          <Checkbox
                            checked={selected}
                            onClick={(event) => event.stopPropagation()}
                            onChange={() => togglePromptSelection(prompt.id)}
                            sx={{
                              alignSelf: 'flex-start',
                              color: selected ? 'primary.contrastText' : undefined,
                              '&.Mui-checked': {
                                color: selected ? 'primary.contrastText' : 'primary.main',
                              },
                            }}
                            inputProps={{
                              'aria-label': `انتخاب ${prompt.name}`,
                            }}
                          />
                          <Box flex={1} minWidth={0} sx={{ pr: 1 }}>
                            <Typography fontWeight={700}>{prompt.name}</Typography>
                            <Typography
                              variant="body2"
                              color={selected ? 'primary.contrastText' : 'text.secondary'}
                            >
                              {prompt.prompt}
                            </Typography>
                          </Box>
                          {deleting ? (
                            <CircularProgress
                              size={18}
                              sx={{
                                alignSelf: 'center',
                                color: selected ? 'primary.contrastText' : 'text.secondary',
                              }}
                            />
                          ) : (
                            <IconButton
                              size="small"
                              onClick={(event) => {
                                event.stopPropagation();
                                void handleDeletePrompt(prompt.id);
                              }}
                              sx={{
                                ml: 0.5,
                                alignSelf: 'flex-start',
                                color: selected ? 'primary.contrastText' : 'text.secondary',
                              }}
                              aria-label={`حذف ${prompt.name}`}
                            >
                              <DeleteOutlineIcon fontSize="small" />
                            </IconButton>
                          )}
                        </Box>
                      );
                    })}
                  </Stack>
                )}
              </Box>

              <Box sx={{ mt: 3 }}>
                <Typography variant="subtitle1" fontWeight={600} gutterBottom>
                  ایجاد پرامپت جدید
                </Typography>
                <Stack spacing={1.5}>
                  <TextField
                    fullWidth
                    label="نام پرامپت"
                    value={newPromptName}
                    onChange={(event) => setNewPromptName(event.target.value)}
                  />
                  <TextField
                    fullWidth
                    label="متن پرامپت"
                    multiline
                    minRows={3}
                    value={newPromptText}
                    onChange={(event) => setNewPromptText(event.target.value)}
                  />
                  <Box display="flex" gap={1}>
                    <Button
                      variant="contained"
                      onClick={handleCreatePrompt}
                      disabled={savingPrompt}
                      startIcon={savingPrompt ? <CircularProgress size={16} /> : undefined}
                    >
                      {savingPrompt ? 'در حال ذخیره…' : 'ذخیره پرامپت'}
                    </Button>
                    <Button
                      variant="outlined"
                      onClick={() => {
                        setNewPromptName('');
                        setNewPromptText('');
                      }}
                    >
                      پاک‌سازی فرم
                    </Button>
                  </Box>
                </Stack>
              </Box>
            </AccordionDetails>
          </Accordion>
        </Box>

        <Stack direction="row" gap={2} alignItems="center" flexWrap="wrap" sx={{ my: 2 }}>
          {prompts.map((prompt) => {
            const selected = selectedPromptIds.includes(prompt.id);
            return (
              <FormControlLabel
                key={prompt.id}
                label={prompt.name}
                control={
                  <Checkbox
                    checked={selected}
                    onClick={(event) => event.stopPropagation()}
                    onChange={() => togglePromptSelection(prompt.id)}
                  />
                }
              />
            );
          })}
        </Stack>

        <Typography variant="subtitle1" fontWeight={600} gutterBottom>
          تصاویر تولید شده
        </Typography>
        {items.length === 0 ? (
          <Box py={4} textAlign="center">
            <Typography color="text.secondary">هنوز تصویری اضافه نشده است.</Typography>
          </Box>
        ) : (
          <ImageList cols={4} gap={12}>
            {items.map((item) => (
              <ImageListItem key={item.id} sx={{ borderRadius: 2, overflow: 'hidden' }}>
                <img
                  src={item.url}
                  alt="تصویر ویرایش‌شده"
                  loading="lazy"
                  style={{ cursor: 'zoom-in', background: 'transparent' }}
                  onClick={() => setViewer({ open: true, src: item.url })}
                />
                <ImageListItemBar
                  position="bottom"
                  sx={{ bgcolor: 'rgba(var(--mui-palette-common-onBackgroundChannel) / 0.35)' }}
                  title={item.promptName}
                  actionIcon={
                    <Box sx={{ display: 'flex', alignItems: 'center', pr: 1 }}>
                      <IconButton
                        aria-label="بزرگ‌نمایی"
                        onClick={() => setViewer({ open: true, src: item.url })}
                        sx={{ color: 'white' }}
                      >
                        <ZoomInIcon />
                      </IconButton>
                      <Checkbox
                        checked={item.checked}
                        onChange={() => toggleCheck(item.id)}
                        sx={{ color: 'white' }}
                        inputProps={{ 'aria-label': 'انتخاب' }}
                      />
                    </Box>
                  }
                  subtitle={item.checked ? 'انتخاب‌شده' : 'انتخاب‌نشده'}
                />
              </ImageListItem>
            ))}
          </ImageList>
        )}

        <input ref={fileInputRef} type="file" accept="image/*" hidden onChange={handleFileChange} />
      </DialogContent>

      <DialogActions sx={{ justifyContent: 'space-between' }}>
        <Box>
          <Button onClick={handleClose}>بستن</Button>
        </Box>
        <Box display="flex" alignItems="center" gap={1.5}>
          <Button
            variant="outlined"
            onClick={() => fileInputRef.current?.click()}
            disabled={busyGenerate || busySave}
          >
            انتخاب تصویر
          </Button>
          <Button
            variant="contained"
            color="secondary"
            onClick={handleGenerate}
            disabled={busyGenerate || busySave || !baseImage || selectedPrompts.length === 0}
            startIcon={busyGenerate ? <CircularProgress size={16} /> : undefined}
          >
            {busyGenerate ? 'در حال تولید…' : `تولید (${selectedPrompts.length})`}
          </Button>
          <Button
            variant="contained"
            onClick={handleSaveAll}
            disabled={busySave || selectedCount === 0}
            startIcon={busySave ? <CircularProgress size={16} /> : undefined}
          >
            {busySave ? 'در حال ذخیره…' : `ذخیره (${selectedCount})`}
          </Button>
        </Box>
      </DialogActions>

      <Dialog open={viewer.open} onClose={() => setViewer({ open: false })} maxWidth="lg" fullWidth>
        <DialogTitle
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Typography>نمایش تصویر</Typography>
          <IconButton onClick={() => setViewer({ open: false })}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          {viewer.src && (
            <Box display="flex" justifyContent="center">
              <img
                src={viewer.src}
                alt="نمایش بزرگ"
                style={{
                  maxWidth: '100%',
                  height: 'auto',
                  background: 'transparent',
                }}
              />
            </Box>
          )}
        </DialogContent>
      </Dialog>
    </Dialog>
  );
}

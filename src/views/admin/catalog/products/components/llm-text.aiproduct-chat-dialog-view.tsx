import * as React from 'react';
import {
  Box,
  Dialog,
  DialogTitle,
  DialogContent,
  IconButton,
  InputAdornment,
  CircularProgress,
  Stack,
  Typography,
  Chip,
  Button,
  Tooltip,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  InputBase,
  useTheme,
  FormControlLabel,
  Checkbox,
} from '@mui/material';
import SendRoundedIcon from '@mui/icons-material/SendRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import { SYSTEM_PRODUCT_PROMPT } from '../constants/product-propmt';
import { ShinyText } from '@/components/react-bits/shiny';
import { useFormContext } from 'react-hook-form';
import { useEasyLLM } from 'easy-llm-call/react';
import { toast } from 'sonner';
import { FuzzyText } from '@/components/react-bits';
import ProductLLMRender from './llm-product-render';
import { ImageUploader } from '@/components/image-uploader';
import useLocalStorage from '@/hooks/use-localStorage';
import { type AIProductChatDialogProps, type LLMToolCall, getMediaIds } from './llm-text-helpers';
import { MessageBubble } from './message-bubble';

import type { useAIProductChatDialogController } from './llm-text.aiproduct-chat-dialog-controller';

type Model = ReturnType<typeof useAIProductChatDialogController>;

export function renderAIProductChatDialog(model: Model) {
  const {
    props,
    categories,
    productTypes,
    onTypeUpdate,
    createEmptyVariant,
    open,
    onClose,
    title,
    formError,
    schema,
    append,
    remove,
    theme,
    url,
    includeVariantImagesForAi,
    setIncludeVariantImagesForAi,
    variantImageAsPrimary,
    setVariantImageAsPrimary,
    messages,
    loading,
    send,
    axiosErrors,
    easyLLMErrors,
    toolErrors,
    llm,
    setMessages,
    setValue,
    getValues,
    errors,
    buildAiImageContext,
    input,
    setInput,
    viewportRef,
    handleClose,
    handleSend,
    onKeyDown,
  } = model;
  return (
    <Dialog
      open={!!open}
      fullScreen
      onClose={handleClose}
      slotProps={{
        paper: {
          sx: {
            bgcolor: 'background.default',
            backgroundImage: 'none',
            backdropFilter: 'blur(5px)',
          },
        },
      }}
    >
      <DialogContent
        sx={{
          p: 0,
          maxHeight: '99vh',
          height: '100%',
          py: 8,
          pb: 16,
          display: 'flex',
          gap: 2,
        }}
      >
        <Box
          ref={viewportRef}
          sx={{
            maxHeight: '100%',
            overflowY: 'auto',
            flex: '1 1 auto',
            height: '100%',
          }}
        >
          {/* Context header */}
          <Box sx={{ px: 2.5, pt: 2, pb: 1.5 }}>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1.5}
              alignItems={{ xs: 'flex-start', sm: 'center' }}
            >
              <Chip label={`انواع محصول: ${productTypes?.length ?? 0}`} size="small" />
              <Chip label={`نوع محصول ارائه‌شده`} size="small" color="primary" />
              <Chip label={`دسته‌ها: ${categories?.length ?? 0}`} size="small" />
            </Stack>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={{ xs: 0, sm: 2 }}
              sx={{ mt: 1 }}
            >
              <FormControlLabel
                control={
                  <Checkbox
                    checked={includeVariantImagesForAi}
                    onChange={(event) => setIncludeVariantImagesForAi(event.target.checked)}
                    size="small"
                  />
                }
                label={<Typography variant="caption">استفاده از تصاویر فعلی واریانت‌ها</Typography>}
              />
              <FormControlLabel
                control={
                  <Checkbox
                    checked={variantImageAsPrimary}
                    onChange={(event) => setVariantImageAsPrimary(event.target.checked)}
                    size="small"
                  />
                }
                label={
                  <Typography variant="caption">اولین تصویر، تصویر اصلی واریانت باشد</Typography>
                }
              />
            </Stack>
          </Box>

          {/* Messages viewport */}
          <Box sx={{ py: 2, px: 1.5 }}>
            <Stack gap={2}>
              {messages
                .filter((x) => x.role !== 'system')
                .map((m, i) => (
                  <MessageBubble
                    key={i}
                    role={m.role}
                    text={m.content || ''}
                    tools={m.tool_calls as any}
                    send={send}
                  />
                ))}
              {loading && (
                <Box sx={{ display: 'flex', justifyContent: 'flex-start', px: 1 }}>
                  <ShinyText text="در حال پردازش..." speed={1} />
                </Box>
              )}
              {!!(easyLLMErrors.length + axiosErrors.length + toolErrors.length) && (
                <Accordion>
                  <AccordionSummary>
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      gap={2}
                    >
                      <Typography variant="caption">خطاهای سیستم</Typography>
                      <Chip
                        color="error"
                        label={easyLLMErrors.length + axiosErrors.length + toolErrors.length}
                      />
                    </Stack>
                  </AccordionSummary>
                  <AccordionDetails>
                    {easyLLMErrors.map((x) => (
                      <Typography key={x.timestamp}>{x.message}</Typography>
                    ))}
                    {toolErrors.map((x) => (
                      <Typography key={x.timestamp}>{x.message}</Typography>
                    ))}
                    {axiosErrors.map((x) => (
                      <Typography key={x.timestamp}>{x.message}</Typography>
                    ))}
                  </AccordionDetails>
                </Accordion>
              )}
            </Stack>
          </Box>

          {messages.length === 1 && (
            <Stack
              alignItems="center"
              justifyContent="center"
              sx={{ width: '100%', height: '80%' }}
            >
              <FuzzyText children="Deepseek Assistant" fontSize={32} />
              <ShinyText text="Waiting for orders master" speed={1} />
            </Stack>
          )}
        </Box>
        <Box
          sx={{
            maxHeight: '100%',
            height: '100%',
            overflowY: 'auto',
            minWidth: 400,
            display: { xs: 'none', md: 'block' },
            backdropFilter: 'blur(3px)',
            borderRadius: '1rem',
            p: 2,

            maxWidth: 400,
          }}
        >
          <Typography variant="subtitle1">اطلاعات محصول</Typography>

          {React.useMemo(
            () => (
              <ProductLLMRender categories={categories} productTypes={productTypes} />
            ),
            [],
          )}
        </Box>
      </DialogContent>

      <DialogTitle
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          position: 'absolute',
          top: 0,
          right: 0,
          left: 0,

          backgroundColor: theme.vars?.palette.background.defaultChannel,
          backgroundImage: 'none',
          backdropFilter: 'blur(5px)',
        }}
      >
        <Typography variant="h6" component="div" sx={{ flex: 1 }}>
          {title}
        </Typography>
        <Tooltip title="بستن">
          <IconButton onClick={handleClose} aria-label="بستن" sx={{ width: 44, height: 44 }}>
            <CloseRoundedIcon />
          </IconButton>
        </Tooltip>
      </DialogTitle>
      <Box
        sx={{
          p: 1.5,
          position: 'absolute',
          bottom: 0,
          right: 0,
          left: 0,
          backgroundColor: theme.vars?.palette.background.defaultChannel,
          backgroundImage: 'none',
          backdropFilter: 'blur(5px)',
        }}
      >
        <InputBase
          multiline
          minRows={2}
          maxRows={6}
          fullWidth
          placeholder="اینجا بنویسید یا جای‌گذاری کنید…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          endAdornment={
            <InputAdornment position="end">
              <Tooltip title="ارسال">
                <span>
                  <IconButton onClick={() => handleSend()} disabled={loading || !input.trim()}>
                    {loading ? (
                      <CircularProgress size={20} />
                    ) : (
                      <SendRoundedIcon
                        sx={{
                          rotate: '180deg',
                        }}
                      />
                    )}
                  </IconButton>
                </span>
              </Tooltip>
            </InputAdornment>
          }
        />
        {/* Quick helper row */}
        <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
          <Button
            size="small"
            variant="text"
            onClick={() => setInput((i) => (i ? i + '\n' : '') + 'عنوان: ')}
          >
            عنوان
          </Button>
          <Button
            size="small"
            variant="text"
            onClick={() => setInput((i) => (i ? i + '\n' : '') + 'قیمت پایه (تومان): ')}
          >
            قیمت
          </Button>
          <Button
            size="small"
            variant="text"
            onClick={() => setInput((i) => (i ? i + '\n' : '') + 'واریانت‌ها: ')}
          >
            واریانت‌ها
          </Button>
          <Button
            size="small"
            variant="text"
            onClick={() => setInput((i) => (i ? i + '\n' : '') + 'تخفیف: ٪ و تاریخ‌ها: ')}
          >
            تخفیف
          </Button>
        </Stack>
      </Box>
    </Dialog>
  );
}

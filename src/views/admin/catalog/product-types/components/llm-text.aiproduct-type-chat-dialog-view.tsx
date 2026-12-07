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
  Divider,
  Tooltip,
  Accordion,
  AccordionSummary,
  Chip,
  AccordionDetails,
  InputBase,
} from '@mui/material';
import SendRoundedIcon from '@mui/icons-material/SendRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import { ShinyText } from '@/components/react-bits/shiny';
import { useFormContext } from 'react-hook-form';
import { SYSTEM_PRODUCT_TYPE_PROMPT } from '../constants/product-type-prompt';
import { useEasyLLM } from 'easy-llm-call/react';
import { toast } from 'sonner';
import { MessageBubble } from '../../products/components/llm-text';
import { FuzzyText } from '@/components/react-bits';
import z from 'zod';
import { LlmResponse, AIProductChatDialogProps } from './llm-text';

import type { useAIProductTypeChatDialogController } from './llm-text.aiproduct-type-chat-dialog-controller';

type Model = ReturnType<typeof useAIProductTypeChatDialogController>;

export function renderAIProductTypeChatDialog(model: Model) {
  const {
    props,
    open,
    onClose,
    title,
    append,
    createEmptyAttribute,
    remove,
    schema,
    productTypesData,
    errors,
    setValue,
    getValues,
    messages,
    loading,
    send,
    axiosErrors,
    easyLLMErrors,
    toolErrors,
    llm,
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
      fullWidth
      maxWidth="md"
      onClose={handleClose}
      slotProps={{
        paper: {
          sx: {
            backgroundImage: 'none',
          },
        },
      }}
    >
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Typography variant="h6" component="div" sx={{ flex: 1 }}>
          {title}
        </Typography>
        <Tooltip title="بستن">
          <IconButton onClick={handleClose} aria-label="بستن" sx={{ width: 44, height: 44 }}>
            <CloseRoundedIcon />
          </IconButton>
        </Tooltip>
      </DialogTitle>

      <DialogContent dividers sx={{ p: 0 }}>
        {/* Messages viewport */}
        <Box ref={viewportRef} sx={{ maxHeight: 480, overflow: 'auto', py: 2, px: 1.5 }}>
          <Stack gap={1}>
            {messages
              .filter((x) => x.role !== 'system')
              .map((m, i) => (
                <MessageBubble
                  key={i}
                  role={m.role}
                  text={m.content || ''}
                  tools={m.tool_calls as any}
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
                  <Stack direction="row" justifyContent="space-between" alignItems="center" gap={2}>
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
        <Divider />

        {/* Composer */}
        <Box sx={{ p: 1.5 }}>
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
        </Box>
      </DialogContent>
    </Dialog>
  );
}

import { useAIProductTypeChatDialogController } from './llm-text.aiproduct-type-chat-dialog-controller';
import { renderAIProductTypeChatDialog } from './llm-text.aiproduct-type-chat-dialog-view';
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

// -------------------------
// Types
// -------------------------
export type LlmResponse = {
  message: string;
  object?: any; // full product object (minus productTypeId/mediaIds)
};

export type AIProductChatDialogProps = {
  open?: boolean;
  onClose?: () => void;
  title?: string;

  createEmptyAttribute: VoidFunction;
  schema: z.ZodObject;
  append: (value: any, options?: any) => any;
  remove: (value: number) => any;
  productTypesData: any;
};

// -------------------------
// Main Component
// -------------------------
export default function AIProductTypeChatDialog(props: AIProductChatDialogProps) {
  const model = useAIProductTypeChatDialogController(props);
  return renderAIProductTypeChatDialog(model);
}

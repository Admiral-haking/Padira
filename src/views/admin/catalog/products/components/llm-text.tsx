import { useAIProductChatDialogController } from './llm-text.aiproduct-chat-dialog-controller';
import { renderAIProductChatDialog } from './llm-text.aiproduct-chat-dialog-view';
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

export { MessageBubble };
export type { AIProductChatDialogProps, LLMToolCall };

// -------------------------
// Main Component
// -------------------------

export default function AIProductChatDialog(props: AIProductChatDialogProps) {
  const model = useAIProductChatDialogController(props);
  return renderAIProductChatDialog(model);
}

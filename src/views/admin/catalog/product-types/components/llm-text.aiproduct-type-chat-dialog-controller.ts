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
import { summarizeProductTypeForm, summarizeValidation } from './llm-text-helpers';
import { compactProductTypeForPrompt } from '@/ai/prompt-payloads';
import { registerFormValueTools } from '../../products/components/register-form-value-tools';

export function useAIProductTypeChatDialogController(props: AIProductChatDialogProps) {
  const {
    open,
    onClose,
    title = 'افزودن با هوش مصنوعی',
    append,
    createEmptyAttribute,
    remove,
    schema,
    productTypesData,
  } = props;

  const {
    formState: { errors },
    setValue,
    getValues,
  } = useFormContext();
  const existingProductTypes = Array.isArray(productTypesData)
    ? productTypesData
    : Array.isArray(productTypesData?.productTypes)
      ? productTypesData.productTypes
      : [];
  const {
    messages,
    loading,
    send,
    errors: { axiosErrors, errors: easyLLMErrors, toolErrors },
    llm,
  } = useEasyLLM({
    // Resent every turn, so the existing-types list is compacted to the shape the
    // model compares against (see @/ai/prompt-payloads).
    systemPrompt: SYSTEM_PRODUCT_TYPE_PROMPT.replaceAll(
      '__TYPES__',
      JSON.stringify(existingProductTypes.map(compactProductTypeForPrompt).filter(Boolean)),
    ),
    url: '/api/ai/extract',
    retries: 2,
    retryDelay: 5e3,
    onError(err) {
      toast.error(err.message);
    },
    onToolError(name, id, err) {
      toast.error(`Tool Error: tool-name: ${name} Error: ${err?.message}`);
    },
  });

  registerFormValueTools({
    llm,
    setValue,
    getValues,
    summarize: (values) => summarizeProductTypeForm(values),
  });

  llm.registerTool('attributes_append', {
    desc: 'for appending a new row to attributes. it will return full form object.',
    props: {
      attribute: {
        desc: 'attribute object to append to form',
        required: true,
        type: 'object',
      },
    },
    func: ({ attribute }) => {
      if (attribute) {
        append(attribute);
      } else createEmptyAttribute();
      return summarizeProductTypeForm(getValues());
    },
    type: 'auto',
  });
  llm.registerTool('attributes_remove', {
    desc: 'remove a attribute by index. it will return full form object.',
    props: {
      index: {
        desc: 'the index of the attribute you want to remove',
        required: true,
        type: 'number',
      },
    },
    func: ({ index }) => {
      remove(index);
      return summarizeProductTypeForm(getValues());
    },
    type: 'auto',
  });

  llm.registerTool('check_errors', {
    desc: 'it validates the current form values with zod',
    func: async () => {
      return summarizeValidation(schema.safeParse(getValues()));
    },
    type: 'auto',
  });

  const [input, setInput] = React.useState('');
  const viewportRef = React.useRef<HTMLDivElement | null>(null);

  // Auto-scroll on message add
  React.useEffect(() => {
    viewportRef.current?.scrollTo({ top: viewportRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, loading]);

  const handleClose = () => {
    onClose?.();
  };

  const handleSend = async () => {
    if (!input.trim() || loading) return;
    send({
      message: {
        role: 'user',
        content: input,
      },
      model: 'deepseek-v4-flash',
      tool_choice: 'auto',
    });
    setInput('');
  };

  // Enter to send, Shift+Enter for newline
  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  React.useEffect(() => {
    if (!errors) return;
    try {
      if (Object.keys(errors).length === 0) return;
      setInput(`خطای اعتبار سنجی:\n${JSON.stringify(errors)}`);
    } catch {}
  }, [errors]);

  return {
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
  };
}

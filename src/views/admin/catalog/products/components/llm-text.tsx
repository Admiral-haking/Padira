import { useAIProductChatDialogController } from './llm-text.aiproduct-chat-dialog-controller';
import { renderAIProductChatDialog } from './llm-text.aiproduct-chat-dialog-view';
import { type AIProductChatDialogProps, type LLMToolCall } from './llm-text-helpers';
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

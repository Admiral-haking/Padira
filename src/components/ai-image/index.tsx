'use client';
import { useAiImageDialogController } from './index.ai-image-dialog-controller';
import { renderAiImageDialog } from './index.ai-image-dialog-view';

export type Props = {
  open: boolean;
  onClose: () => void;
  onSave: (files: FileList) => Promise<any>;
  sampleMediaIds?: string[];
};

export default function AiImageDialog({ open, onClose, onSave, sampleMediaIds = [] }: Props) {
  const model = useAiImageDialogController({ open, onClose, onSave, sampleMediaIds });
  return renderAiImageDialog(model);
}

'use client';

import { useState, type ReactNode } from 'react';
import { useEditorState } from '@tiptap/react';
import type { Editor } from '@tiptap/react';

import { Button } from '@/components/ui/button';
import { renderEditorToolbar } from './EditorToolbar.editor-toolbar-view';

export type EditorToolbarProps = {
  editor: Editor | null;
  disabled?: boolean;
  fullScreen: boolean;
  onToggleFullScreen: () => void;
};

export type ToolbarButtonProps = {
  title: string;
  icon: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
};

export type EditorToolbarModel = EditorToolbarProps & {
  linkDialogOpen: boolean;
  setLinkDialogOpen: (open: boolean) => void;
  imageDialogOpen: boolean;
  setImageDialogOpen: (open: boolean) => void;
  controlsDisabled: boolean;
  currentHeadingLevel: number | null;
};

export const HEADING_LEVELS = [1, 2, 3, 4, 5, 6] as const;

export function ToolbarButton({ title, icon, onClick, disabled, active }: ToolbarButtonProps) {
  return (
    <Button
      type="button"
      variant={active ? 'secondary' : 'ghost'}
      size="icon"
      className="size-8"
      title={title}
      aria-label={title}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
    >
      {icon}
    </Button>
  );
}

export function EditorToolbar({
  editor,
  disabled,
  fullScreen,
  onToggleFullScreen,
}: EditorToolbarProps) {
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [imageDialogOpen, setImageDialogOpen] = useState(false);

  // Keep active marks and heading selection in sync with Tiptap transactions.
  useEditorState({ editor, selector: ({ transactionNumber }) => transactionNumber });

  const currentHeadingLevel =
    editor && HEADING_LEVELS.find((level) => editor.isActive('heading', { level }));

  return renderEditorToolbar({
    editor,
    disabled,
    fullScreen,
    onToggleFullScreen,
    linkDialogOpen,
    setLinkDialogOpen,
    imageDialogOpen,
    setImageDialogOpen,
    controlsDisabled: disabled || !editor?.isEditable,
    currentHeadingLevel: currentHeadingLevel || null,
  });
}

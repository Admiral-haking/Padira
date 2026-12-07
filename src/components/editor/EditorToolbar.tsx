import { useEditorToolbarController } from './EditorToolbar.editor-toolbar-controller';
import { renderEditorToolbar } from './EditorToolbar.editor-toolbar-view';
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { Editor } from '@tiptap/react';

import Stack from '@mui/material/Stack';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Divider from '@mui/material/Divider';
import Button from '@mui/material/Button';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import IconButton from '@mui/material/IconButton';
import { styled } from '@mui/material/styles';

import FormatBoldIcon from '@mui/icons-material/FormatBold';
import FormatItalicIcon from '@mui/icons-material/FormatItalic';
import StrikethroughSIcon from '@mui/icons-material/StrikethroughS';
import FormatListBulletedIcon from '@mui/icons-material/FormatListBulleted';
import FormatListNumberedIcon from '@mui/icons-material/FormatListNumbered';
import FormatAlignLeftIcon from '@mui/icons-material/FormatAlignLeft';
import FormatAlignCenterIcon from '@mui/icons-material/FormatAlignCenter';
import FormatAlignRightIcon from '@mui/icons-material/FormatAlignRight';
import FormatAlignJustifyIcon from '@mui/icons-material/FormatAlignJustify';
import CodeIcon from '@mui/icons-material/Code';
import TerminalIcon from '@mui/icons-material/Terminal';
import FormatQuoteIcon from '@mui/icons-material/FormatQuote';
import HorizontalRuleIcon from '@mui/icons-material/HorizontalRule';
import LinkIcon from '@mui/icons-material/Link';
import LinkOffIcon from '@mui/icons-material/LinkOff';
import ImageIcon from '@mui/icons-material/Image';
import KeyboardReturnIcon from '@mui/icons-material/KeyboardReturn';
import FormatClearIcon from '@mui/icons-material/FormatClear';
import UndoIcon from '@mui/icons-material/Undo';
import RedoIcon from '@mui/icons-material/Redo';
import FullscreenIcon from '@mui/icons-material/Fullscreen';
import FullscreenExitIcon from '@mui/icons-material/FullscreenExit';
import TextFieldsIcon from '@mui/icons-material/TextFields';

import { LinkDialog } from './LinkDialog';
import { ImageDialog } from './ImageDialog';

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

export const ToolbarRoot = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
  padding: theme.spacing(1.25, 1.5),
  flexWrap: 'wrap',
  alignItems: 'center',
  borderBottom: `1px solid var(--mui-palette-divider)`,
  backgroundColor: 'var(--mui-palette-background-paper)',
  borderTopLeftRadius: theme.shape.borderRadius,
  borderTopRightRadius: theme.shape.borderRadius,
}));

export const ToolbarIconButton = styled(IconButton, {
  shouldForwardProp: (prop) => prop !== 'active',
})<{ active?: boolean }>(({ theme, active }) => ({
  width: 32,
  height: 32,
  borderRadius: theme.shape.borderRadius,
  color: active ? 'var(--mui-palette-primary-main)' : 'var(--mui-palette-text-primary)',
  backgroundColor: active ? 'rgba(var(--mui-palette-primary-mainChannel) / 0.12)' : 'transparent',
  '&:hover': {
    backgroundColor: active
      ? 'rgba(var(--mui-palette-primary-mainChannel) / 0.24)'
      : 'rgba(var(--mui-palette-text-primaryChannel) / 0.08)',
  },
}));

export const HeadingButton = styled(Button)(({ theme }) => ({
  minWidth: 120,
  height: 32,
  justifyContent: 'space-between',
  textTransform: 'none',
  borderRadius: theme.shape.borderRadius,
  border: `1px solid rgba(var(--mui-palette-text-primaryChannel) / 0.12)`,
}));

export const HEADING_LEVELS = [1, 2, 3, 4, 5, 6] as const;

export function ToolbarButton({ title, icon, onClick, disabled, active }: ToolbarButtonProps) {
  return (
    <Tooltip title={title}>
      <span>
        <ToolbarIconButton
          onClick={onClick}
          disabled={disabled}
          color={active ? 'primary' : 'default'}
          active={active}
          size="small"
        >
          {icon}
        </ToolbarIconButton>
      </span>
    </Tooltip>
  );
}

export function EditorToolbar({
  editor,
  disabled,
  fullScreen,
  onToggleFullScreen,
}: EditorToolbarProps) {
  const model = useEditorToolbarController({ editor, disabled, fullScreen, onToggleFullScreen });
  return renderEditorToolbar(model);
}

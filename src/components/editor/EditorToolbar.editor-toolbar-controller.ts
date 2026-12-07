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
import {
  EditorToolbarProps,
  ToolbarButtonProps,
  ToolbarRoot,
  ToolbarIconButton,
  HeadingButton,
  HEADING_LEVELS,
  ToolbarButton,
} from './EditorToolbar';

export function useEditorToolbarController({
  editor,
  disabled,
  fullScreen,
  onToggleFullScreen,
}: EditorToolbarProps) {
  const [headingAnchor, setHeadingAnchor] = useState<null | HTMLElement>(null);
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [imageDialogOpen, setImageDialogOpen] = useState(false);

  const controlsDisabled = disabled || !editor?.isEditable;

  const currentHeadingLabel = useMemo(() => {
    if (!editor) {
      return 'Paragraph';
    }
    const activeLevel = HEADING_LEVELS.find((level) => editor.isActive('heading', { level }));
    return activeLevel ? `Heading ${activeLevel}` : 'Paragraph';
  }, [editor]);

  return {
    editor,
    disabled,
    fullScreen,
    onToggleFullScreen,
    headingAnchor,
    setHeadingAnchor,
    linkDialogOpen,
    setLinkDialogOpen,
    imageDialogOpen,
    setImageDialogOpen,
    controlsDisabled,
    currentHeadingLabel,
  };
}

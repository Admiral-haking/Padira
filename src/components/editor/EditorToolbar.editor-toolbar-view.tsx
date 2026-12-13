'use client';

import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  ChevronDown,
  Code,
  CornerDownLeft,
  Image as ImageIcon,
  Italic,
  Link,
  List,
  ListOrdered,
  Maximize2,
  Minimize2,
  Minus,
  Quote,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  SquareTerminal,
  Type,
  Undo2,
  Unlink,
} from 'lucide-react';

import { Separator } from '@/components/ui/separator';
import { ImageDialog } from './ImageDialog';
import { LinkDialog } from './LinkDialog';
import { HEADING_LEVELS, ToolbarButton } from './EditorToolbar';
import type { EditorToolbarModel } from './EditorToolbar';

export function renderEditorToolbar(model: EditorToolbarModel) {
  const {
    editor,
    disabled,
    fullScreen,
    onToggleFullScreen,
    linkDialogOpen,
    setLinkDialogOpen,
    imageDialogOpen,
    setImageDialogOpen,
    controlsDisabled,
    currentHeadingLevel,
  } = model;

  if (!editor) return null;

  const canUndo = !controlsDisabled && editor.can().chain().focus().undo().run();
  const canRedo = !controlsDisabled && editor.can().chain().focus().redo().run();
  const isLinkActive = editor.isActive('link');

  const handleApplyLink = (url: string) => {
    if (!url) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
    } else {
      editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
    }
    setLinkDialogOpen(false);
  };

  const handleInsertImage = ({ src, alt }: { src: string; alt?: string }) => {
    if (!src) return;
    editor.chain().focus().setImage({ src, alt }).run();
    setImageDialogOpen(false);
  };

  const handleHeadingChange = (value: string) => {
    if (value === 'p') {
      editor.chain().focus().setParagraph().run();
    } else {
      const level = Number(value.slice(1));
      if (HEADING_LEVELS.includes(level as (typeof HEADING_LEVELS)[number])) {
        editor.chain().focus().toggleHeading({ level: level as (typeof HEADING_LEVELS)[number] }).run();
      }
    }
  };

  const headingValue = currentHeadingLevel ? 'h' + currentHeadingLevel : 'p';

  return (
    <>
      <div
        role="toolbar"
        aria-label="ویرایشگر متن"
        className="flex flex-wrap items-center gap-1 rounded-t-[inherit] border-b bg-card px-3 py-2"
      >
        <div className="relative flex h-8 items-center">
          <Type aria-hidden="true" className="pointer-events-none absolute start-2 size-4 text-muted-foreground" />
          <select
            aria-label="نوع متن"
            className="h-8 min-w-36 appearance-none rounded-md border bg-background pe-8 ps-8 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={controlsDisabled}
            value={headingValue}
            onChange={(event) => handleHeadingChange(event.target.value)}
          >
            <option value="p">Paragraph</option>
            {HEADING_LEVELS.map((level) => (
              <option key={level} value={'h' + level}>
                Heading {level}
              </option>
            ))}
          </select>
          <ChevronDown aria-hidden="true" className="pointer-events-none absolute end-2 size-4 text-muted-foreground" />
        </div>

        <Separator orientation="vertical" className="mx-1 hidden h-6 sm:block" />

        <div className="flex items-center gap-0.5">
          <ToolbarButton title="Bold" icon={<Bold />} disabled={controlsDisabled} active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()} />
          <ToolbarButton title="Italic" icon={<Italic />} disabled={controlsDisabled} active={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()} />
          <ToolbarButton title="Strike" icon={<Strikethrough />} disabled={controlsDisabled} active={editor.isActive('strike')} onClick={() => editor.chain().focus().toggleStrike().run()} />
          <ToolbarButton title="Inline code" icon={<Code />} disabled={controlsDisabled} active={editor.isActive('code')} onClick={() => editor.chain().focus().toggleCode().run()} />
        </div>

        <Separator orientation="vertical" className="mx-1 hidden h-6 sm:block" />

        <div className="flex items-center gap-0.5">
          <ToolbarButton title="Bullet list" icon={<List />} disabled={controlsDisabled} active={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()} />
          <ToolbarButton title="Numbered list" icon={<ListOrdered />} disabled={controlsDisabled} active={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()} />
          <ToolbarButton title="Blockquote" icon={<Quote />} disabled={controlsDisabled} active={editor.isActive('blockquote')} onClick={() => editor.chain().focus().toggleBlockquote().run()} />
          <ToolbarButton title="Horizontal rule" icon={<Minus />} disabled={controlsDisabled} onClick={() => editor.chain().focus().setHorizontalRule().run()} />
        </div>

        <Separator orientation="vertical" className="mx-1 hidden h-6 sm:block" />

        <div className="flex items-center gap-0.5">
          <ToolbarButton title="Align left" icon={<AlignLeft />} disabled={controlsDisabled} active={editor.isActive({ textAlign: 'left' })} onClick={() => editor.chain().focus().setTextAlign('left').run()} />
          <ToolbarButton title="Align center" icon={<AlignCenter />} disabled={controlsDisabled} active={editor.isActive({ textAlign: 'center' })} onClick={() => editor.chain().focus().setTextAlign('center').run()} />
          <ToolbarButton title="Align right" icon={<AlignRight />} disabled={controlsDisabled} active={editor.isActive({ textAlign: 'right' })} onClick={() => editor.chain().focus().setTextAlign('right').run()} />
          <ToolbarButton title="Justify" icon={<AlignJustify />} disabled={controlsDisabled} active={editor.isActive({ textAlign: 'justify' })} onClick={() => editor.chain().focus().setTextAlign('justify').run()} />
        </div>

        <Separator orientation="vertical" className="mx-1 hidden h-6 sm:block" />

        <div className="flex items-center gap-0.5">
          <ToolbarButton title="Code block" icon={<SquareTerminal />} disabled={controlsDisabled} active={editor.isActive('codeBlock')} onClick={() => editor.chain().focus().toggleCodeBlock().run()} />
          <ToolbarButton title="Hard break" icon={<CornerDownLeft />} disabled={controlsDisabled} onClick={() => editor.chain().focus().setHardBreak().run()} />
          <ToolbarButton title="Clear formatting" icon={<RemoveFormatting />} disabled={controlsDisabled} onClick={() => editor.chain().focus().clearNodes().unsetAllMarks().run()} />
        </div>

        <Separator orientation="vertical" className="mx-1 hidden h-6 sm:block" />

        <div className="flex items-center gap-0.5">
          <ToolbarButton title="Add link" icon={<Link />} disabled={controlsDisabled} active={isLinkActive} onClick={() => setLinkDialogOpen(true)} />
          <ToolbarButton title="Remove link" icon={<Unlink />} disabled={controlsDisabled || !isLinkActive} onClick={() => editor.chain().focus().extendMarkRange('link').unsetLink().run()} />
          <ToolbarButton title="Insert image" icon={<ImageIcon />} disabled={controlsDisabled} onClick={() => setImageDialogOpen(true)} />
        </div>

        <Separator orientation="vertical" className="mx-1 hidden h-6 sm:block" />

        <div className="flex items-center gap-0.5">
          <ToolbarButton title="Undo" icon={<Undo2 />} disabled={controlsDisabled || !canUndo} onClick={() => editor.chain().focus().undo().run()} />
          <ToolbarButton title="Redo" icon={<Redo2 />} disabled={controlsDisabled || !canRedo} onClick={() => editor.chain().focus().redo().run()} />
          <ToolbarButton
            title={fullScreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            icon={fullScreen ? <Minimize2 /> : <Maximize2 />}
            onClick={onToggleFullScreen}
          />
        </div>
      </div>

      <LinkDialog
        open={linkDialogOpen && !disabled}
        initialUrl={isLinkActive ? editor.getAttributes('link').href : ''}
        onClose={() => setLinkDialogOpen(false)}
        onSubmit={handleApplyLink}
      />
      <ImageDialog
        open={imageDialogOpen && !disabled}
        onClose={() => setImageDialogOpen(false)}
        onSubmit={handleInsertImage}
      />
    </>
  );
}

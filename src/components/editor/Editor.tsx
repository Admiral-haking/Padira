'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useEditor, EditorContent, ReactNodeViewRenderer } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import Link from '@tiptap/extension-link';
import Image from '@tiptap/extension-image';
import TextAlign from '@tiptap/extension-text-align';
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import { common, createLowlight } from 'lowlight';

import { EditorToolbar } from './EditorToolbar';
import { CodeBlockView } from './CodeBlockView';
import styles from './Editor.module.css';

export type EditorProps = {
  value?: string | null;
  onChange?: (value: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  helperText?: ReactNode;
  error?: boolean;
  disabled?: boolean;
  minHeight?: number;
  label?: ReactNode;
};

const EMPTY_PARAGRAPH = '<p></p>';

export function Editor({
  value,
  onChange,
  onBlur,
  placeholder,
  helperText,
  error,
  disabled,
  minHeight = 240,
  label,
}: EditorProps) {
  const [fullScreen, setFullScreen] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  const lowlight = useMemo(() => createLowlight(common), []);

  const extensions = useMemo(
    () => [
      StarterKit.configure({
        codeBlock: false,
        bulletList: { keepMarks: true },
        orderedList: { keepMarks: true },
        heading: { levels: [1, 2, 3, 4, 5, 6] },
      }),
      Placeholder.configure({
        placeholder: placeholder ?? 'Write something brilliant...',
      }),
      Link.configure({ openOnClick: false, autolink: true }),
      Image.configure({ allowBase64: true }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      CodeBlockLowlight.extend({
        addNodeView() {
          return ReactNodeViewRenderer(CodeBlockView as any);
        },
      }).configure({ lowlight }),
    ],
    [lowlight, placeholder],
  );

  const editor = useEditor({
    editable: !disabled,
    content: value ?? EMPTY_PARAGRAPH,
    extensions,
    onUpdate({ editor: instance }) {
      onChange?.(instance.getHTML());
    },
    onFocus() {
      setIsFocused(true);
    },
    onBlur() {
      setIsFocused(false);
      onBlur?.();
    },
  });

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(!disabled);
  }, [disabled, editor]);

  useEffect(() => {
    if (!editor) return;
    const next = value ?? EMPTY_PARAGRAPH;
    const current = editor.getHTML();
    if (next === current || (!next && editor.isEmpty)) return;
    editor.commands.setContent(next, false);
  }, [value, editor]);

  useEffect(() => {
    if (!fullScreen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [fullScreen]);

  const toggleFullScreen = useCallback(() => {
    setFullScreen((previous) => !previous);
  }, []);

  if (!editor) return null;

  const editorSurface = (
    <>
      {fullScreen && <div aria-hidden="true" className={styles.overlay} />}
      <div
        className={[
          styles.surface,
          fullScreen ? styles.fullscreen : '',
          isFocused ? styles.focused : '',
        ].join(' ')}
        data-error={Boolean(error)}
        data-disabled={Boolean(disabled)}
      >
        <EditorToolbar
          editor={editor}
          disabled={disabled}
          fullScreen={fullScreen}
          onToggleFullScreen={toggleFullScreen}
        />
        <div
          className={styles.content}
          style={{ '--editor-min-height': minHeight + 'px' } as CSSProperties}
        >
          <EditorContent
            editor={editor}
            className="tiptap"
            spellCheck="false"
            autoComplete="off"
            autoCapitalize="off"
            aria-label={typeof label === 'string' ? label : undefined}
          />
        </div>
      </div>
    </>
  );

  return (
    <div className={styles.root}>
      {label && (
        <div className={error ? styles.labelError : styles.label}>
          {label}
        </div>
      )}
      {fullScreen ? createPortal(editorSurface, document.body) : editorSurface}
      {helperText && (
        <div className={error ? styles.helperError : styles.helper}>
          {helperText}
        </div>
      )}
    </div>
  );
}

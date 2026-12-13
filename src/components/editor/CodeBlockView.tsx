import { useId } from 'react';
import { NodeViewContent, NodeViewWrapper } from '@tiptap/react';

import styles from './CodeBlockView.module.css';

type CodeBlockViewProps = {
  extension: { options: { lowlight: { listLanguages: () => string[] } } };
  updateAttributes: (attributes: Record<string, unknown>) => void;
  node: {
    attrs: {
      language?: string;
    };
  };
};

export function CodeBlockView({ extension, node, updateAttributes }: CodeBlockViewProps) {
  const currentLanguage = node.attrs.language ?? 'null';
  const languages = extension.options.lowlight.listLanguages();
  const selectId = useId();

  return (
    <NodeViewWrapper className={styles.wrapper}>
      <label className="sr-only" htmlFor={selectId}>زبان بلوک کد</label>
      <select
        id={selectId}
        name="language"
        aria-label="زبان بلوک کد"
        title="زبان بلوک کد"
        className={styles.languageSelect}
        contentEditable={false}
        defaultValue={currentLanguage}
        onChange={(event) => updateAttributes({ language: event.target.value })}
      >
        <option value="null">auto</option>
        <option disabled>—</option>
        {languages.map((lang) => (
          <option key={lang} value={lang}>
            {lang}
          </option>
        ))}
      </select>

      <pre>
        <NodeViewContent as="code" />
      </pre>
    </NodeViewWrapper>
  );
}

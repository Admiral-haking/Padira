import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();

describe('editor accessibility guards', () => {
  it('gives the code block language select an accessible name', async () => {
    const source = await readFile(
      path.join(root, 'src/components/editor/CodeBlockView.tsx'),
      'utf8',
    );

    expect(source).toContain('aria-label="زبان بلوک کد"');
    expect(source).toContain('title="زبان بلوک کد"');
    expect(source).toContain('htmlFor={selectId}');
    expect(source).toContain('id={selectId}');
  });
});

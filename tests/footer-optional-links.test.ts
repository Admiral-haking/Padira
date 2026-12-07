import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

describe('footer optional links', () => {
  it('does not render an empty ZarinPal href', async () => {
    const footer = await readFile('src/layout/core/footer.tsx', 'utf8');

    expect(footer).not.toContain("href={String(zarinLink ?? '')}");
    expect(footer).toContain("if (typeof zarinLink !== 'string' || !zarinLink.trim()) return null");
    expect(footer).toContain('{zarinHref ? (');
    expect(footer).toContain('href={zarinHref}');
  });

  it('uses the official Padira Enamad seal', async () => {
    const footer = await readFile('src/layout/core/footer.tsx', 'utf8');

    expect(footer).toContain('id=646915&Code=v64cvBncsm6yLoVWsUcpvPP9gLdKSdeo');
  });
});

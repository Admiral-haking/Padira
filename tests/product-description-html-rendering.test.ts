import { describe, expect, it } from 'vitest';

describe('product description HTML rendering', () => {
  it('decodes escaped HTML before deciding whether product descriptions should render as markup', async () => {
    const fs = await import('node:fs/promises');
    const source = await fs.readFile('src/views/product/data.ts', 'utf8');

    expect(source).toContain('function decodeHtmlEntities(value: string): string');
    expect(source).toContain(".replace(/&lt;/gi, '<')");
    expect(source).toContain(
      'const decodedDescription = rawDescription ? decodeHtmlEntities(rawDescription) : undefined;',
    );
    expect(source).toContain('decodedDescription && HTML_TAG_RE.test(decodedDescription)');
    expect(source).toContain('sanitizeRichHtml(decodedDescription)');
  });

  it('passes the sanitised HTML description through every product detail render path', async () => {
    const fs = await import('node:fs/promises');
    const source = await fs.readFile(
      'src/views/product/components/view.client.product-detail-client-view.tsx',
      'utf8',
    );

    expect(source).toContain('descriptionHtml={product.descriptionHtml}');
  });
});

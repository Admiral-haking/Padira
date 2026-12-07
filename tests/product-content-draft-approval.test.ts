import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildProductCreationDraftFilter,
  buildProductContentApprovalUpdate,
  normalizeProductContentApprovalPatch,
} from '@/services/marketplace/product-creation/draft-service';

describe('product content draft approval', () => {
  it('scopes ordinary draft access by id, actor, and site', () => {
    expect(
      buildProductCreationDraftFilter('draft-1', {
        actorId: 'actor-1',
        siteKey: 'ghalb-dovom',
      }),
    ).toEqual({ _id: 'draft-1', createdBy: 'actor-1', siteKey: 'ghalb-dovom' });
  });

  it('keeps the internal MCP scope explicit instead of widening the public filter', () => {
    expect(
      buildProductCreationDraftFilter('draft-1', {
        actorId: 'codex-cli',
        siteKey: 'ghalb-dovom',
        internal: true,
      }),
    ).toEqual({ _id: 'draft-1', siteKey: 'ghalb-dovom' });
  });

  it('normalizes an approval patch to content fields and drops operational fields', () => {
    const patch = normalizeProductContentApprovalPatch({
      title: 'عنوان جدید',
      seoTitle: 'SEO جدید',
      contentSections: {
        usage: ['استفاده روزمره'],
        imageAlt: [{ imageRef: 'main', text: 'تصویر' }],
      },
      price: 100,
      stock: 2,
      supplierCode: 'bad-sku',
      active: true,
    });

    expect(patch).toMatchObject({ title: 'عنوان جدید', seoTitle: 'SEO جدید' });
    expect(patch).toHaveProperty('contentSections.usage');
    expect(patch).not.toHaveProperty('price');
    expect(patch).not.toHaveProperty('stock');
    expect(patch).not.toHaveProperty('supplierCode');
    expect(patch).not.toHaveProperty('active');
  });

  it('captures previous values for a reversible atomic approval update', () => {
    const update = buildProductContentApprovalUpdate({
      payload: {
        title: 'عنوان قبلی',
        seoTitle: 'SEO قبلی',
        variants: [{ price: 100, stock: 2 }],
      },
      patch: { title: 'عنوان جدید', seoTitle: 'SEO جدید' },
      actorId: 'actor-1',
      proposalDigest: 'a'.repeat(64),
      expectedVersion: 4,
    });

    expect(update.payload).toMatchObject({ title: 'عنوان جدید', seoTitle: 'SEO جدید' });
    expect(update.previousValues).toEqual({ title: 'عنوان قبلی', seoTitle: 'SEO قبلی' });
    expect(update.approval).toMatchObject({
      actorId: 'actor-1',
      proposalDigest: 'a'.repeat(64),
      draftVersion: 4,
      appliedFields: ['title', 'seoTitle'],
    });
    expect(JSON.stringify(update.payload)).toContain('price');
    expect(JSON.stringify(update.payload)).toContain('stock');
  });

  it('merges a reviewed content section without dropping other content metadata', () => {
    const update = buildProductContentApprovalUpdate({
      payload: {
        contentSections: {
          imageAlt: [{ imageRef: 'main', text: 'تصویر قبلی' }],
          usage: ['استفاده قبلی'],
        },
      },
      patch: { contentSections: { usage: ['استفاده جدید'] } },
      actorId: 'actor-1',
      proposalDigest: 'b'.repeat(64),
      expectedVersion: 1,
    });

    expect(update.payload.contentSections).toEqual({
      imageAlt: [{ imageRef: 'main', text: 'تصویر قبلی' }],
      usage: ['استفاده جدید'],
    });
  });

  it('exposes owner/site/version guards and the approval endpoint', () => {
    const service = readFileSync(
      resolve(process.cwd(), 'src/services/marketplace/product-creation/draft-service.ts'),
      'utf8',
    );
    const route = readFileSync(
      resolve(
        process.cwd(),
        'src/app/api/marketplace/product-creation/drafts/[id]/content-approval/route.ts',
      ),
      'utf8',
    );
    expect(service).toContain('createdBy');
    expect(service).toContain('siteKey');
    expect(service).toContain('version');
    expect(route).toContain('proposalDigest');
    expect(route).toContain('expectedVersion');
    expect(route).toContain('draft_version_conflict');
  });
});

import { McpServer, createMcpHandler, type McpRequestContext } from '@modelcontextprotocol/server';
import { z } from 'zod';
import ProductModel from '@/models/catalog/Product';
import { connectMongoose } from '@/lib/mongoose';
import {
  getMarketplaceCapabilities,
  normalizeProductCreationDraft,
  validateProductCreationDraft,
  type ProductCreationDestination,
  type ProductCreationPlatform,
} from '@/domain/product-creation';
import {
  getProductCreationDraft,
  submitProductCreationDraftById,
  validateProductCreationDraftById,
} from '@/services/marketplace/product-creation/draft-service';
import {
  getMarketplaceProductCreationOperation,
  retryMarketplaceProductCreationChildren,
} from '@/services/marketplace/product-creation/orchestration';
import {
  loadCodexDigikalaTransferPreflight,
  submitCodexDigikalaTransfer,
} from '@/services/digikala/codex-transfer';
import { consumeMarketplaceAgentApproval } from './marketplace-agent-approval';
import { currentSiteKey } from '@/services/settings/siteScope';
import {
  PADIRA_EXTERNAL_CATALOG_SYNC_DISABLED,
  isPadiraSystemDisabled,
  padiraCatalogSyncMessage,
  padiraDisabledSystemMessage,
} from '@/config/padira';

const platformSchema = z.enum(['digikala', 'basalaam', 'snapp', 'tapin', 'other']);
const destinationSchema = z.object({
  platform: platformSchema,
  vendorId: z.string().trim().min(1).max(160),
  categoryId: z.string().trim().min(1).max(160),
  productTypeId: z.string().trim().min(1).max(160).optional(),
});
const transferVariantSchema = z.record(z.string(), z.unknown());
const transferInputSchema = z.object({
  sourceVendorId: z.string().trim().min(1).max(160),
  destinationVendorId: z.string().trim().min(1).max(160),
  productId: z.string().trim().regex(/^\d+$/).max(80),
  variants: z.array(transferVariantSchema).min(1).max(250),
  packageDimensions: z.record(z.string(), z.unknown()).optional(),
});

function textResult(value: unknown) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(value) }] };
}

function safeProduct(product: Record<string, unknown>) {
  const variants = Array.isArray(product.variants) ? product.variants : [];
  return {
    id: String(product._id ?? ''),
    title: String(product.title ?? ''),
    slug: String(product.slug ?? ''),
    brand: product.brand ?? null,
    status: product.status ?? null,
    sites: Array.isArray(product.sites) ? product.sites.map(String) : [],
    variants: variants.slice(0, 100).map((variant) => {
      const row = variant as Record<string, unknown>;
      const inventory = (row.inventory ?? {}) as Record<string, unknown>;
      const price = (row.price ?? {}) as Record<string, unknown>;
      return {
        id: String(row._id ?? ''),
        sku: String(row.sku ?? ''),
        color: row.colorName ?? null,
        attributes: row.attributeValues ?? [],
        price: price.amount ?? null,
        stock: inventory.quantity ?? null,
        active: row.active === true,
      };
    }),
  };
}

function requireApprovalResult() {
  return textResult({
    status: 'blocked',
    code: 'APPROVAL_REQUIRED',
    message: 'این عملیات تغییر‌دهنده فقط پس از ایجاد و ارائهٔ approval معتبر اجرا می‌شود.',
  });
}

export function buildCodexMcpServer(ctx?: McpRequestContext) {
  const server = new McpServer(
    { name: 'commerce-codex-gateway', version: '1.0.0' },
    { maxToolInputElements: 250 },
  );

  server.registerTool(
    'catalog.search',
    {
      title: 'جست‌وجوی کاتالوگ',
      description: 'جست‌وجوی محدود و فقط‌خواندنی محصول و واریانت در کاتالوگ داخلی.',
      inputSchema: z.object({
        query: z.string().trim().max(120).default(''),
        limit: z.number().int().min(1).max(20).default(10),
      }),
    },
    async ({ query, limit }) => {
      await connectMongoose();
      const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const filter = query
        ? {
            status: 'active',
            $or: [
              { title: { $regex: escaped, $options: 'i' } },
              { brand: { $regex: escaped, $options: 'i' } },
              { 'variants.sku': { $regex: escaped, $options: 'i' } },
            ],
          }
        : { status: 'active' };
      const products = await ProductModel.find(filter)
        .select({ title: 1, slug: 1, brand: 1, status: 1, sites: 1, variants: 1 })
        .sort({ updatedAt: -1 })
        .limit(limit)
        .lean();
      return textResult({
        products: products.map((product) =>
          safeProduct(product as unknown as Record<string, unknown>),
        ),
      });
    },
  );

  server.registerTool(
    'catalog.get',
    {
      title: 'مشاهدهٔ محصول',
      description: 'نمایش امن محصول داخلی و واریانت‌های آن بدون اطلاعات محرمانه.',
      inputSchema: z.object({ productId: z.string().trim().min(1).max(80) }),
    },
    async ({ productId }) => {
      await connectMongoose();
      const product = await ProductModel.findById(productId)
        .select({ title: 1, slug: 1, brand: 1, status: 1, sites: 1, variants: 1 })
        .lean();
      return product
        ? textResult({ product: safeProduct(product as unknown as Record<string, unknown>) })
        : textResult({ status: 'not_found', productId });
    },
  );

  server.registerTool(
    'marketplace.capabilities',
    {
      title: 'قابلیت‌های مقصد',
      description: 'نمایش capabilityهای ثبت‌شدهٔ مقصد، بدون mutation.',
      inputSchema: z.object({ platform: platformSchema }),
    },
    async ({ platform }) =>
      textResult({
        platform,
        capabilities: getMarketplaceCapabilities(platform as ProductCreationPlatform),
      }),
  );

  server.registerTool(
    'product_creation.propose',
    {
      title: 'پیشنهاد ساخت محصول',
      description:
        'نرمال‌سازی و اعتبارسنجی پیشنهاد محصول؛ این ابزار هیچ ذخیره یا mutation انجام نمی‌دهد.',
      inputSchema: z.object({
        payload: z.record(z.string(), z.unknown()),
        platform: platformSchema.default('digikala'),
        categoryTheme: z.enum(['no_color_no_size', 'colored', 'sized']).default('no_color_no_size'),
      }),
    },
    async ({ payload, platform, categoryTheme }) => {
      const draft = normalizeProductCreationDraft(payload);
      const issues = validateProductCreationDraft({ ...draft, platform, categoryTheme });
      return textResult({
        status: issues.length ? 'invalid' : 'preview_ready',
        draft,
        issues,
        capabilities: getMarketplaceCapabilities(platform),
        mutation: 'not_executed',
      });
    },
  );

  server.registerTool(
    'product_creation.validate',
    {
      title: 'اعتبارسنجی draft',
      description: 'اعتبارسنجی draft ذخیره‌شده بدون ارسال به مارکت‌پلیس.',
      inputSchema: z.object({ draftId: z.string().trim().min(1).max(80) }),
    },
    async ({ draftId }) => {
      const result = await validateProductCreationDraftById({
        id: draftId,
        actorId: 'codex-cli',
        siteKey: currentSiteKey(),
        internal: true,
      });
      return result ? textResult(result) : textResult({ status: 'not_found', draftId });
    },
  );

  server.registerTool(
    'product_creation.preview',
    {
      title: 'پیش‌نمایش ساخت محصول',
      description: 'نمایش diff و validation پیش از هر mutation.',
      inputSchema: z.object({ draftId: z.string().trim().min(1).max(80) }),
    },
    async ({ draftId }) => {
      const scope = { actorId: 'codex-cli', siteKey: currentSiteKey(), internal: true } as const;
      const draft = await getProductCreationDraft({ id: draftId, ...scope });
      if (!draft) return textResult({ status: 'not_found', draftId });
      const validation = await validateProductCreationDraftById({
        id: draftId,
        ...scope,
        preview: true,
      });
      return textResult({
        status: validation?.valid ? 'preview_ready' : 'invalid',
        draft,
        validation,
        mutation: 'not_executed',
      });
    },
  );

  server.registerTool(
    'product_creation.submit',
    {
      title: 'ثبت ساخت محصول',
      description: 'اجرای ثبت محصول فقط با approval یک‌بارمصرف و مقصدهای مشخص.',
      inputSchema: z.object({
        draftId: z.string().trim().min(1).max(80),
        destinations: z.array(destinationSchema).min(1).max(16),
        approvalId: z.string().trim().min(10).max(120),
        approvalDigest: z.string().regex(/^[a-f0-9]{64}$/i),
      }),
    },
    async ({ draftId, destinations, approvalId, approvalDigest }) => {
      if (PADIRA_EXTERNAL_CATALOG_SYNC_DISABLED) {
        return textResult({
          status: 'blocked',
          code: 'integration_disabled',
          message: padiraCatalogSyncMessage(),
        });
      }
      const approval = await consumeMarketplaceAgentApproval({
        approvalId,
        digest: approvalDigest,
        draftId,
        action: 'product_creation.submit',
        destinations,
      });
      if (!approval) return requireApprovalResult();
      const result = await submitProductCreationDraftById({
        id: draftId,
        actorId: 'codex-cli',
        siteKey: currentSiteKey(),
        internal: true,
        destinations: destinations as ProductCreationDestination[],
      });
      return textResult({ status: result?.accepted ? 'submitted' : 'blocked', result, approvalId });
    },
  );

  server.registerTool(
    'transfer.preview',
    {
      title: 'پیش‌نمایش انتقال',
      description: 'بررسی اولیهٔ انتقال پنل‌به‌پنل بدون ارسال درخواست mutation.',
      inputSchema: z.object({
        sourceVendorId: z.string().trim().min(1).max(160),
        productId: z.string().trim().min(1).max(80),
        destinationVendorId: z.string().trim().min(1).max(160),
      }),
    },
    async ({ productId, destinationVendorId }) => {
      if (isPadiraSystemDisabled('digikala')) {
        return textResult({
          status: 'blocked',
          code: 'integration_disabled',
          message: padiraDisabledSystemMessage('digikala'),
          mutation: 'not_executed',
        });
      }
      try {
        const preflight = await loadCodexDigikalaTransferPreflight({
          targetVendorId: destinationVendorId,
          productId,
        });
        return textResult({
          status: preflight.canSell ? 'preview_ready' : 'blocked',
          productId,
          destinationVendorId,
          preflight,
          mutation: 'not_executed',
          note: 'برای اجرای انتقال، approval صریح و read-back مقصد لازم است.',
        });
      } catch (error) {
        return textResult({
          status: 'blocked',
          code: 'TRANSFER_PREFLIGHT_FAILED',
          productId,
          destinationVendorId,
          message: error instanceof Error ? error.message.slice(0, 500) : 'preflight_failed',
          mutation: 'not_executed',
        });
      }
    },
  );

  server.registerTool(
    'transfer.submit',
    {
      title: 'ثبت انتقال',
      description: 'ثبت انتقال دیجی‌کالا با approval، preflight و read-back durable.',
      inputSchema: transferInputSchema.extend({
        approvalId: z.string().trim().min(10).max(120),
        approvalDigest: z.string().regex(/^[a-f0-9]{64}$/i),
      }),
    },
    async ({
      sourceVendorId,
      destinationVendorId,
      productId,
      variants,
      packageDimensions,
      approvalId,
      approvalDigest,
    }) => {
      if (isPadiraSystemDisabled('digikala')) {
        return textResult({
          status: 'blocked',
          code: 'integration_disabled',
          message: padiraDisabledSystemMessage('digikala'),
          mutation: 'not_executed',
        });
      }
      const target = {
        sourceVendorId,
        destinationVendorId,
        productId,
        variants,
        ...(packageDimensions ? { packageDimensions } : {}),
      };
      try {
        const preflight = await loadCodexDigikalaTransferPreflight({
          targetVendorId: destinationVendorId,
          productId,
        });
        if (!preflight.canSell)
          return textResult({
            status: 'blocked',
            code: 'TRANSFER_DESTINATION_NOT_ELIGIBLE',
            message: 'مقصد طبق preflight دیجی‌کالا مجاز به فروش این کالا نیست.',
            preflight,
            mutation: 'not_executed',
          });
        const approval = await consumeMarketplaceAgentApproval({
          approvalId,
          digest: approvalDigest,
          draftId: productId,
          action: 'transfer.submit',
          destinations: target,
        });
        if (!approval) return requireApprovalResult();
        const result = await submitCodexDigikalaTransfer({
          sourceVendorId,
          destinationVendorId,
          productId,
          variants: variants as Array<Record<string, unknown>>,
          packageDimensions,
        });
        return textResult({
          ...result,
          approvalId,
          mutation:
            result.status === 'submitted' ? 'queued_with_readback_required' : 'not_executed',
        });
      } catch (error) {
        return textResult({
          status: 'blocked',
          code: 'TRANSFER_SUBMIT_FAILED',
          message: error instanceof Error ? error.message.slice(0, 500) : 'transfer_submit_failed',
          mutation: 'not_executed',
        });
      }
    },
  );

  server.registerTool(
    'operation.get',
    {
      title: 'وضعیت عملیات',
      description: 'خواندن وضعیت durable عملیات و نتیجهٔ مقصدها.',
      inputSchema: z.object({ operationId: z.string().trim().min(1).max(120) }),
    },
    async ({ operationId }) => {
      const operation = await getMarketplaceProductCreationOperation(operationId);
      return operation ? textResult(operation) : textResult({ status: 'not_found', operationId });
    },
  );

  server.registerTool(
    'operation.reconcile',
    {
      title: 'بررسی مجدد عملیات',
      description: 'retry محدود childهای مشخص‌شده پس از approval؛ نتیجهٔ read-back مرجع است.',
      inputSchema: z.object({
        operationId: z.string().trim().min(1).max(120),
        childJobIds: z.array(z.string().trim().min(1).max(120)).min(1).max(50),
        approvalId: z.string().trim().min(10).max(120),
        approvalDigest: z.string().regex(/^[a-f0-9]{64}$/i),
      }),
    },
    async ({ operationId, childJobIds, approvalId, approvalDigest }) => {
      if (PADIRA_EXTERNAL_CATALOG_SYNC_DISABLED) {
        return textResult({
          status: 'blocked',
          code: 'integration_disabled',
          message: padiraCatalogSyncMessage(),
        });
      }
      const approval = await consumeMarketplaceAgentApproval({
        approvalId,
        digest: approvalDigest,
        draftId: operationId,
        action: 'operation.reconcile',
        destinations: childJobIds,
      });
      if (!approval) return requireApprovalResult();
      const result = await retryMarketplaceProductCreationChildren({ operationId, childJobIds });
      return textResult({ status: 'submitted', result, operationId });
    },
  );

  void ctx;
  return server;
}

export const codexMcpHandler = createMcpHandler((ctx) => buildCodexMcpServer(ctx), {
  legacy: 'stateless',
  responseMode: 'json',
});

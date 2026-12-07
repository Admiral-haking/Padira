import { NextRequest, NextResponse } from 'next/server';
import { chatCompletionWithRetry } from '@/utils/ai-proxy';
import { loadAssistantAiProvider, assistantAiDisabledError } from '@/services/ai/assistantProvider';
import { requirePermission } from '@/lib/auth';
import { dgkOpenApiRequest } from '@/services/digikala/open-api';
import { bslApiRoutes } from '@/basalaam/constants/route';
import { bslBearerHeader } from '@/services/basalaam/auth';
import { Get } from '@/services/http/client';
import { getVendors } from '@/services/settings/vendorService';
import { currentSiteKey } from '@/services/settings/siteScope';
import { getMarketplaceCapabilities } from '@/domain/product-creation';
import {
  assertProductContentBodySize,
  generateProductContentProposal,
  parseProductContentRequest,
} from '@/services/ai/product-content-assistant';

const schema = {
  title: 'string',
  model: 'string',
  saleType: 'original|non_original',
  identityType: 'common|exclusive',
  isIranian: 'boolean',
  fake: 'boolean',
  description: 'string',
  brandId: 'string',
  categoryId: 'number',
  attributes: 'array',
  variants: 'array',
  imageSuggestions: 'array',
  warnings: 'array',
  confidence: 'number',
  package: '{width,height,length,weight}',
  advantages: 'array',
  disadvantages: 'array',
};

const marketplaceLabels: Record<string, string> = {
  dgk: 'دیجی‌کالا',
  basalaam: 'باسلام',
  snapp: 'اسنپ‌شاپ',
};

function parseJson(content: unknown) {
  const text = String(content ?? '')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start)
    throw Object.assign(new Error('پاسخ هوش مصنوعی ساختار JSON معتبر ندارد'), { status: 502 });
  let value: any;
  try {
    value = JSON.parse(text.slice(start, end + 1));
  } catch {
    throw Object.assign(new Error('پاسخ هوش مصنوعی قابل خواندن نیست'), { status: 502 });
  }
  if (!value || typeof value !== 'object')
    throw Object.assign(new Error('ساختار پیشنهاد محصول معتبر نیست'), { status: 502 });
  return {
    title: String(value.title ?? '').slice(0, 200),
    model: String(value.model ?? '').slice(0, 160),
    saleType: value.saleType === 'non_original' ? 'non_original' : 'original',
    identityType: value.identityType === 'exclusive' ? 'exclusive' : 'common',
    isIranian: value.isIranian === true,
    fake: value.fake === true,
    description: String(value.description ?? ''),
    brandId: String(value.brandId ?? ''),
    categoryId: Number(value.categoryId) || 0,
    attributes: Array.isArray(value.attributes) ? value.attributes : [],
    variants: Array.isArray(value.variants) ? value.variants : [],
    imageSuggestions: Array.isArray(value.imageSuggestions) ? value.imageSuggestions : [],
    warnings: Array.isArray(value.warnings) ? value.warnings.map(String) : [],
    confidence: Math.max(0, Math.min(1, Number(value.confidence) || 0)),
    package: value.package && typeof value.package === 'object' ? value.package : {},
    advantages: Array.isArray(value.advantages) ? value.advantages : [],
    disadvantages: Array.isArray(value.disadvantages) ? value.disadvantages : [],
  };
}

function unwrap(value: any): any {
  return value?.data?.data ?? value?.data ?? value;
}

async function readMarketplaceContext(
  platform: 'digikala' | 'basalaam' | 'snapp',
  vendorId: string,
  categoryId: number,
) {
  const warnings: string[] = [];
  const configuredVendors = await Promise.all(
    (['dgk', 'basalaam', 'snapp'] as const).map(async (service) => ({
      service,
      platformLabel: marketplaceLabels[service],
      vendors: (await getVendors(service).catch(() => [])).map((vendor) => ({
        value: vendor,
        labelFa: `${marketplaceLabels[service]} / ${vendor}`,
      })),
    })),
  );
  if (!vendorId || !categoryId) {
    return {
      sources: ['configured.marketplace.vendors'],
      rules: { configuredVendors },
      selection: { marketplace: platform, vendorId, categoryId },
      warnings: ['کد فروشنده و شناسه دسته وارد نشده؛ قوانین مقصد کامل خوانده نشدند.'],
    };
  }
  try {
    if (platform === 'snapp') {
      return {
        sources: ['configured.marketplace.vendors', 'snapp.capabilities'],
        rules: {
          capabilities: getMarketplaceCapabilities('snapp'),
          configuredVendors,
          selection: { marketplace: platform, vendorId, categoryId },
        },
        warnings: [
          'ساخت مستقیم محصول در اسنپ‌شاپ در این مسیر پشتیبانی نمی‌شود؛ این پیشنهاد فقط برای اتصال SKU یا کالای موجود است.',
        ],
      };
    }
    if (platform === 'digikala') {
      const [category, attributes] = await Promise.all([
        dgkOpenApiRequest({
          vendorId,
          method: 'GET',
          path: ['product-creation', 'category', String(categoryId), 'validation'],
        }),
        dgkOpenApiRequest({
          vendorId,
          method: 'GET',
          path: ['product-creation', 'attributes', String(categoryId)],
        }),
      ]);
      return {
        sources: [
          'configured.marketplace.vendors',
          'digikala.category.validation',
          'digikala.category.attributes',
        ],
        rules: {
          category: unwrap(category),
          requiredAttributes: unwrap(attributes),
          configuredVendors,
          selection: { marketplace: platform, vendorId, categoryId },
        },
        warnings,
      };
    }
    const { headers, vendor_id } = await bslBearerHeader(vendorId);
    const [category, attributes, shipping] = await Promise.all([
      Get<any>(bslApiRoutes.category(categoryId), headers),
      Get<any>(bslApiRoutes.category_attributes(categoryId), headers),
      Get<any>(bslApiRoutes.working_shipping_methods(vendor_id), headers),
    ]);
    return {
      sources: ['basalaam.category', 'basalaam.category.attributes', 'basalaam.shipping.methods'],
      rules: {
        category: unwrap(category),
        requiredAttributes: unwrap(attributes),
        shippingMethods: unwrap(shipping),
        configuredVendors,
        selection: { marketplace: platform, vendorId, categoryId },
      },
      warnings,
    };
  } catch (error: any) {
    warnings.push(
      `خواندن قوانین مقصد کامل نشد: ${String(error?.message || 'خطای اتصال').slice(0, 240)}`,
    );
    return {
      sources: ['configured.marketplace.vendors'],
      rules: {
        configuredVendors,
        selection: { marketplace: platform, vendorId, categoryId },
      },
      warnings,
    };
  }
}

export async function POST(req: NextRequest) {
  const actor = await requirePermission(req, 'products:write');
  try {
    const body = await req.json();
    if (body?.mode === 'content') {
      const serialized = JSON.stringify(body);
      assertProductContentBodySize(serialized);
      const request = parseProductContentRequest(body);
      const provider = await loadAssistantAiProvider();
      if (provider === 'off') throw assistantAiDisabledError();
      const draft = request.draft as Record<string, unknown>;
      const vendorId = String(draft.vendorId ?? '').trim();
      const categoryId = Number(request.categoryId ?? draft.categoryId) || 0;
      const context = await readMarketplaceContext(request.marketplace, vendorId, categoryId);
      const generated = await generateProductContentProposal({
        request,
        provider,
        actorId: String((actor as any)?._id ?? (actor as any)?.id ?? ''),
        siteKey: currentSiteKey(),
        marketplaceContext: context,
      });
      return NextResponse.json({
        status: 'proposal',
        ...generated,
        context: { ...generated.context, warnings: context.warnings ?? [] },
        requiresApproval: true,
      });
    }
    const provider = await loadAssistantAiProvider();
    if (provider === 'off') throw assistantAiDisabledError();
    const draft = body?.draft && typeof body.draft === 'object' ? body.draft : {};
    const instruction = String(body?.instruction ?? '').slice(0, 6000);
    const marketplace = body?.marketplace === 'basalaam' ? 'basalaam' : 'digikala';
    const vendorId = String(draft?.vendorId ?? '').trim();
    const categoryId = Number(draft?.categoryId) || 0;
    const marketplaceContext = await readMarketplaceContext(marketplace, vendorId, categoryId);
    const system = `تو دستیار حرفه ای ساخت کالای ${marketplace} هستی. فقط JSON معتبر و بدون markdown برگردان.
هرگز شناسه، قیمت، موجودی، برند، دسته یا ویژگی را حدس قطعی نزن؛ موارد نامطمئن را در warnings بنویس.
خروجی دقیقاً با این کلیدها باشد: ${JSON.stringify(schema)}.
variants هرکدام شامل supplier_code, price, stock, is_active و attributes است. قیمت عددی و موجودی غیرمنفی باشد.
عنوان فارسی کوتاه و دقیق، توضیحات کاربردی و بدون ادعای اثبات‌نشده تولید کن. اگر داده کافی نیست مقدار خالی بده.
قوانین و داده‌های خوانده‌شده از API مقصد، منبع معتبر هستند؛ shipping methods، ویژگی‌های اجباری، نوع دسته و محدودیت‌های مقصد را رعایت کن و هر ابهام را هشدار بده.`;
    const { data } = await chatCompletionWithRetry(
      {
        model: 'deepseek-flash',
        temperature: 0.1,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: system },
          {
            role: 'user',
            content: JSON.stringify({ instruction, marketplace, currentDraft: draft }),
          },
          {
            role: 'user',
            content: JSON.stringify({ readOnlyMarketplaceContext: marketplaceContext }),
          },
        ],
      },
      { provider, cacheTask: 'product-creation-assistant', maxTokens: 3500, reasoning: false },
    );
    const proposal = parseJson(data?.choices?.[0]?.message?.content);
    return NextResponse.json({
      status: 'proposal',
      provider,
      proposal,
      context: marketplaceContext,
      requiresApproval: true,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'تولید پیشنهاد ناموفق بود' },
      { status: Number(error?.status) || 500 },
    );
  }
}

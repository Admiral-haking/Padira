import { NextRequest, NextResponse } from 'next/server';
import { Types } from 'mongoose';

import { requirePermission } from '@/lib/auth';
import { connectMongoose } from '@/lib/mongoose';
import { InvoiceModel } from '@/business/model-access/orders/Invoice';
import ProductModel from '@/business/model-access/catalog/Product';
import MediaModel from '@/business/model-access/media/Media';
import DgkOrder from '@/business/model-access/digikala/orders';
import SnpOrder from '@/business/model-access/snapp/orders';
import BslOrder from '@/business/model-access/basalaam/orders';
import DgkVariantModel from '@/business/model-access/digikala/variants';
import SnapVariantModel from '@/business/model-access/snapp/variants';
import BslVariantModel from '@/business/model-access/basalaam/variants';
import { jsonError } from '@/lib/http';

const SALE_STATUSES = ['paid'] as const;

type RangePreset = 'all' | 'today' | '7d' | '30d' | '90d' | '365d';

interface SalesAggregateRow {
  _id: {
    variantId?: Types.ObjectId;
    productId?: Types.ObjectId;
    sku?: string;
    title?: string;
    variantSummary?: string;
  };
  units: number;
  revenue: number;
  orders: number;
  firstSoldAt?: Date;
  lastSoldAt?: Date;
  grossUnitPrice: number;
  discount: number;
}

type SalesPlatform = 'site' | 'digikala' | 'snapp' | 'basalaam';

interface ChannelSale {
  platform: SalesPlatform;
  platformLabel: string;
  vendorId: string;
  vendorLabel: string;
  variantId?: string;
  barcode?: string;
  sku?: string;
  title: string;
  variantSummary?: string;
  imageUrl?: string;
  units: number;
  revenue: number;
  orders: number;
  firstSoldAt?: Date;
  lastSoldAt?: Date;
  discount?: number;
  inventoryShortfall?: number;
  oversoldOrders?: number;
}

interface CatalogVariantRow {
  _id: Types.ObjectId;
  title: string;
  slug: string;
  brand?: string;
  status: string;
  variant: {
    _id: Types.ObjectId;
    sku?: string;
    barcode?: string;
    active?: boolean;
    mediaIds?: Types.ObjectId[];
    colorName?: string;
    price?: { amount?: number; costPrice?: number; unitOfMeasure?: string; model?: string };
    inventory?: {
      quantity?: number;
      baseQuantity?: number;
      trackingUnit?: string;
      lowStockThreshold?: number;
      reservations?: Record<string, number>;
    };
  };
}

function parseDate(value: string | null, endOfDay = false): Date | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  if (endOfDay) {
    date.setHours(23, 59, 59, 999);
  } else {
    date.setHours(0, 0, 0, 0);
  }
  return date;
}

function presetStartDate(preset: RangePreset): Date | undefined {
  if (preset === 'all') return undefined;
  const date = new Date();
  if (preset === 'today') {
    date.setHours(0, 0, 0, 0);
    return date;
  }
  const days = preset === '7d' ? 7 : preset === '30d' ? 30 : preset === '90d' ? 90 : 365;
  date.setDate(date.getDate() - days);
  date.setHours(0, 0, 0, 0);
  return date;
}

function toRange(searchParams: URLSearchParams) {
  const preset = (searchParams.get('range') || 'all') as RangePreset;
  const from = parseDate(searchParams.get('from')) ?? presetStartDate(preset);
  const to = parseDate(searchParams.get('to'), true);
  return { preset, from, to };
}

function numberValue(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function envNumber(name: string, fallback: number): number {
  const parsed = Number(process.env[name]);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function dateIso(value?: Date): string | undefined {
  return value instanceof Date && !Number.isNaN(value.getTime()) ? value.toISOString() : undefined;
}

function daysBetweenInclusive(from?: Date, to?: Date, fallback = 30): number {
  if (!from || !to) return fallback;
  const diff = to.getTime() - from.getTime();
  if (!Number.isFinite(diff) || diff < 0) return fallback;
  return Math.max(1, Math.ceil(diff / 86_400_000) + 1);
}

function buildStockPlan(input: {
  units: number;
  stock: number;
  reserved: number;
  lowStockThreshold?: number;
  rangeDays: number;
}) {
  const leadTimeDays = envNumber('SALES_REORDER_LEAD_TIME_DAYS', 14);
  const safetyStockDays = envNumber('SALES_REORDER_SAFETY_STOCK_DAYS', 7);
  const planningDays = envNumber('SALES_REORDER_PLANNING_DAYS', 30);
  const dailySalesRate = input.rangeDays > 0 ? input.units / input.rangeDays : 0;
  const forecast30d = dailySalesRate * 30;
  const stock = Math.max(0, input.stock);
  const baseReorderPoint = dailySalesRate * (leadTimeDays + safetyStockDays);
  const reorderPoint = Math.max(input.lowStockThreshold ?? 0, baseReorderPoint);
  const daysOfCover = dailySalesRate > 0 ? stock / dailySalesRate : stock > 0 ? null : 0;
  const targetStock = dailySalesRate * planningDays + reorderPoint;
  const recommendedReorderQuantity = Math.max(0, Math.ceil(targetStock - stock));
  const stockPlanStatus =
    stock <= 0 && input.units > 0
      ? 'critical'
      : stock <= reorderPoint && dailySalesRate > 0
        ? 'reorder'
        : daysOfCover !== null && daysOfCover <= safetyStockDays
          ? 'watch'
          : 'ok';

  return {
    dailySalesRate: Number(dailySalesRate.toFixed(3)),
    forecast30d: Math.ceil(forecast30d),
    daysOfCover: daysOfCover === null ? null : Number(daysOfCover.toFixed(1)),
    reorderPoint: Math.ceil(reorderPoint),
    recommendedReorderQuantity,
    stockPlanStatus,
    planning: {
      leadTimeDays,
      safetyStockDays,
      planningDays,
    },
  };
}

async function resolveImageMap(mediaIds: string[]) {
  if (!mediaIds.length) return new Map<string, string>();
  const docs = await MediaModel.find({ _id: { $in: mediaIds.map((id) => new Types.ObjectId(id)) } })
    .select({ thumbId: 1, mobileId: 1, originalId: 1 })
    .lean()
    .exec();

  const map = new Map<string, string>();
  for (const doc of docs) {
    const id = String(doc._id);
    const imageId = doc.thumbId ?? doc.mobileId ?? doc.originalId ?? doc._id;
    map.set(id, `/api/media/${String(imageId)}`);
  }
  return map;
}

function platformLabel(platform: SalesPlatform) {
  if (platform === 'site') return 'سایت';
  if (platform === 'digikala') return 'دیجی‌کالا';
  if (platform === 'snapp') return 'اسنپ‌شاپ';
  return 'باسلام';
}

function vendorLabel(platform: SalesPlatform, vendorId?: string) {
  const id = vendorId?.trim() || 'default';
  return platform === 'site' ? 'فروشگاه سایت' : `غرفه ${id}`;
}

async function buildVariantMapping() {
  const [dgk, snp, bsl] = await Promise.all([
    DgkVariantModel.find({})
      .select({
        vendorId: 1,
        dgkVariantId: 1,
        variantId: 1,
        barcode: 1,
        imageUrl: 1,
        displayName: 1,
      })
      .lean()
      .exec(),
    SnapVariantModel.find({})
      .select({ vendorId: 1, snpProductId: 1, variantId: 1, barcode: 1, displayName: 1 })
      .lean()
      .exec(),
    BslVariantModel.find({})
      .select({
        vendorId: 1,
        bslProductId: 1,
        bslVariantId: 1,
        variantId: 1,
        barcode: 1,
        displayName: 1,
      })
      .lean()
      .exec(),
  ]);

  const external = new Map<
    string,
    { variantId?: string; barcode?: string; title?: string; imageUrl?: string }
  >();
  const barcode = new Map<string, string>();
  for (const item of dgk) {
    const mapped = {
      variantId: item.variantId ? String(item.variantId) : undefined,
      barcode: item.barcode || undefined,
      title: item.displayName,
      imageUrl: item.imageUrl,
    };
    external.set(`digikala:${item.vendorId}:${item.dgkVariantId}`, mapped);
    if (mapped.variantId && mapped.barcode) barcode.set(mapped.barcode, mapped.variantId);
  }
  for (const item of snp) {
    const mapped = {
      variantId: item.variantId ? String(item.variantId) : undefined,
      barcode: item.barcode || undefined,
      title: item.displayName,
    };
    external.set(`snapp:${item.vendorId}:${item.snpProductId}`, mapped);
    if (mapped.variantId && mapped.barcode) barcode.set(mapped.barcode, mapped.variantId);
  }
  for (const item of bsl) {
    const mapped = {
      variantId: item.variantId ? String(item.variantId) : undefined,
      barcode: item.barcode || undefined,
      title: item.displayName,
    };
    external.set(
      `basalaam:${item.vendorId}:${item.bslProductId}:${item.bslVariantId ?? 'null'}`,
      mapped,
    );
    if (mapped.variantId && mapped.barcode) barcode.set(mapped.barcode, mapped.variantId);
  }
  return { external, barcode };
}

async function loadChannelSales(match: Record<string, unknown>): Promise<ChannelSale[]> {
  const { external, barcode: barcodeMap } = await buildVariantMapping();
  const dateMatch = match.createdAt ? { createdAt: match.createdAt } : {};

  const [siteRows, dgkRows, snpRows, bslRows] = await Promise.all([
    InvoiceModel.aggregate<SalesAggregateRow>([
      { $match: match },
      { $unwind: '$lines' },
      {
        $group: {
          _id: {
            variantId: '$lines.variantId',
            productId: '$lines.productId',
            sku: '$lines.sku',
            title: '$lines.title',
            variantSummary: '$lines.variantSummary',
          },
          units: { $sum: { $ifNull: ['$lines.qty', { $ifNull: ['$lines.requestedQty', 0] }] } },
          revenue: { $sum: '$lines.lineTotal' },
          orders: { $addToSet: '$_id' },
          firstSoldAt: { $min: '$createdAt' },
          lastSoldAt: { $max: '$createdAt' },
          grossUnitPrice: { $sum: '$lines.unitPriceBase' },
          discount: {
            $sum: {
              $max: [
                0,
                {
                  $subtract: [
                    { $multiply: ['$lines.unitPriceBase', { $ifNull: ['$lines.qty', 1] }] },
                    '$lines.lineTotal',
                  ],
                },
              ],
            },
          },
        },
      },
      {
        $project: {
          units: 1,
          revenue: 1,
          firstSoldAt: 1,
          lastSoldAt: 1,
          grossUnitPrice: 1,
          discount: 1,
          orders: { $size: '$orders' },
        },
      },
    ]).exec(),
    DgkOrder.aggregate<any>([
      { $match: { ...dateMatch, status: { $nin: ['returned', 'canceled'] } } },
      {
        $group: {
          _id: {
            vendorId: '$vendorId',
            dgkVariantId: '$dgkVariantId',
            barcode: '$barcode',
            title: '$title',
          },
          units: { $sum: '$quantity' },
          revenue: { $sum: '$amount' },
          orders: { $addToSet: '$dgkOrderId' },
          firstSoldAt: { $min: '$createdAt' },
          lastSoldAt: { $max: '$createdAt' },
          imageUrl: { $first: '$dgkImageUrl' },
          inventoryShortfall: { $sum: { $ifNull: ['$inventoryShortfallQuantity', 0] } },
          oversoldOrders: {
            $addToSet: {
              $cond: [
                { $gt: [{ $ifNull: ['$inventoryShortfallQuantity', 0] }, 0] },
                '$dgkOrderId',
                null,
              ],
            },
          },
        },
      },
      {
        $project: {
          units: 1,
          revenue: 1,
          firstSoldAt: 1,
          lastSoldAt: 1,
          imageUrl: 1,
          inventoryShortfall: 1,
          orders: { $size: '$orders' },
          oversoldOrders: {
            $size: {
              $filter: {
                input: '$oversoldOrders',
                as: 'orderId',
                cond: { $ne: ['$$orderId', null] },
              },
            },
          },
        },
      },
    ]).exec(),
    SnpOrder.aggregate<any>([
      {
        $match: {
          ...dateMatch,
          status: { $nin: ['canceled', 'cancelled', 'returned', 'refunded'] },
        },
      },
      {
        $group: {
          _id: {
            vendorId: '$vendorId',
            snpVariantId: '$snpVariantId',
            barcode: '$barcode',
            title: '$title',
          },
          units: { $sum: '$quantity' },
          revenue: { $sum: '$amount' },
          orders: { $addToSet: '$snpOrderId' },
          firstSoldAt: { $min: '$createdAt' },
          lastSoldAt: { $max: '$createdAt' },
        },
      },
      {
        $project: {
          units: 1,
          revenue: 1,
          firstSoldAt: 1,
          lastSoldAt: 1,
          orders: { $size: '$orders' },
        },
      },
    ]).exec(),
    BslOrder.aggregate<any>([
      { $match: { ...dateMatch, bslOrderStatus: 3739 } },
      {
        $group: {
          _id: {
            vendorId: '$vendorId',
            bslProductId: '$bslProductId',
            bslVariantId: '$bslVariantId',
            barcode: '$barcode',
            title: '$title',
          },
          units: { $sum: '$quantity' },
          revenue: { $sum: '$amount' },
          orders: { $addToSet: '$bslOrderId' },
          firstSoldAt: { $min: '$createdAt' },
          lastSoldAt: { $max: '$createdAt' },
          imageUrl: { $first: '$bslImageUrl' },
        },
      },
      {
        $project: {
          units: 1,
          revenue: 1,
          firstSoldAt: 1,
          lastSoldAt: 1,
          imageUrl: 1,
          orders: { $size: '$orders' },
        },
      },
    ]).exec(),
  ]);

  const site = siteRows.map<ChannelSale>((row) => ({
    platform: 'site',
    platformLabel: platformLabel('site'),
    vendorId: 'site',
    vendorLabel: vendorLabel('site'),
    variantId: row._id.variantId ? String(row._id.variantId) : undefined,
    sku: row._id.sku,
    title: row._id.title || 'محصول ناشناس',
    variantSummary: row._id.variantSummary,
    units: numberValue(row.units),
    revenue: numberValue(row.revenue),
    orders: numberValue(row.orders),
    firstSoldAt: row.firstSoldAt,
    lastSoldAt: row.lastSoldAt,
    discount: numberValue(row.discount),
  }));

  const digikala = dgkRows.map<ChannelSale>((row) => {
    const vendorId = row._id.vendorId || 'default';
    const mapped = external.get(`digikala:${vendorId}:${row._id.dgkVariantId}`);
    return {
      platform: 'digikala',
      platformLabel: platformLabel('digikala'),
      vendorId,
      vendorLabel: vendorLabel('digikala', vendorId),
      variantId:
        mapped?.variantId || (row._id.barcode ? barcodeMap.get(row._id.barcode) : undefined),
      barcode: row._id.barcode || mapped?.barcode,
      title: mapped?.title || row._id.title || 'کالای دیجی‌کالا',
      imageUrl: mapped?.imageUrl || row.imageUrl,
      units: numberValue(row.units),
      revenue: numberValue(row.revenue),
      orders: numberValue(row.orders),
      inventoryShortfall: numberValue(row.inventoryShortfall),
      oversoldOrders: numberValue(row.oversoldOrders),
      firstSoldAt: row.firstSoldAt,
      lastSoldAt: row.lastSoldAt,
    };
  });

  const snapp = snpRows.map<ChannelSale>((row) => {
    const vendorId = row._id.vendorId || 'default';
    const mapped = external.get(`snapp:${vendorId}:${row._id.snpVariantId}`);
    return {
      platform: 'snapp',
      platformLabel: platformLabel('snapp'),
      vendorId,
      vendorLabel: vendorLabel('snapp', vendorId),
      variantId:
        mapped?.variantId || (row._id.barcode ? barcodeMap.get(row._id.barcode) : undefined),
      barcode: row._id.barcode || mapped?.barcode,
      title: mapped?.title || row._id.title || 'کالای اسنپ',
      units: numberValue(row.units),
      revenue: numberValue(row.revenue),
      orders: numberValue(row.orders),
      firstSoldAt: row.firstSoldAt,
      lastSoldAt: row.lastSoldAt,
    };
  });

  const basalaam = bslRows.map<ChannelSale>((row) => {
    const vendorId = row._id.vendorId || 'default';
    const mapped = external.get(
      `basalaam:${vendorId}:${row._id.bslProductId}:${row._id.bslVariantId ?? 'null'}`,
    );
    return {
      platform: 'basalaam',
      platformLabel: platformLabel('basalaam'),
      vendorId,
      vendorLabel: vendorLabel('basalaam', vendorId),
      variantId:
        mapped?.variantId || (row._id.barcode ? barcodeMap.get(row._id.barcode) : undefined),
      barcode: row._id.barcode || mapped?.barcode,
      title: mapped?.title || row._id.title || 'کالای باسلام',
      imageUrl: row.imageUrl,
      units: numberValue(row.units),
      revenue: numberValue(row.revenue),
      orders: numberValue(row.orders),
      firstSoldAt: row.firstSoldAt,
      lastSoldAt: row.lastSoldAt,
    };
  });

  return [...site, ...digikala, ...snapp, ...basalaam];
}

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'orders:read');
    await connectMongoose();

    const { from, to, preset } = toRange(req.nextUrl.searchParams);
    const match: Record<string, unknown> = { status: { $in: SALE_STATUSES } };
    if (from || to) {
      match.createdAt = {
        ...(from ? { $gte: from } : {}),
        ...(to ? { $lte: to } : {}),
      };
    }

    const [channelSales, catalogRows, invoiceBounds] = await Promise.all([
      loadChannelSales(match),
      ProductModel.aggregate<CatalogVariantRow>([
        { $unwind: '$variants' },
        {
          $project: {
            title: 1,
            slug: 1,
            brand: 1,
            status: 1,
            variant: '$variants',
          },
        },
      ]).exec(),
      InvoiceModel.aggregate<{
        _id: null;
        first: Date;
        last: Date;
        count: number;
        revenue: number;
      }>([
        { $match: { status: { $in: SALE_STATUSES } } },
        {
          $group: {
            _id: null,
            first: { $min: '$createdAt' },
            last: { $max: '$createdAt' },
            count: { $sum: 1 },
            revenue: { $sum: '$grandTotal' },
          },
        },
      ]).exec(),
    ]);

    const catalogVariantIds = new Set(catalogRows.map((row) => String(row.variant._id)));
    const catalogBarcodeIndex = new Map<string, string>();
    for (const row of catalogRows) {
      if (row.variant.barcode)
        catalogBarcodeIndex.set(row.variant.barcode, String(row.variant._id));
    }

    const salesByVariant = new Map<string, ChannelSale[]>();
    const externalOnlySales: ChannelSale[] = [];
    for (const sale of channelSales) {
      const variantId =
        sale.variantId || (sale.barcode ? catalogBarcodeIndex.get(sale.barcode) : undefined);
      if (variantId && catalogVariantIds.has(variantId)) {
        const bucket = salesByVariant.get(variantId) ?? [];
        bucket.push({ ...sale, variantId });
        salesByVariant.set(variantId, bucket);
      } else {
        externalOnlySales.push(sale);
      }
    }

    const allMediaIds = Array.from(
      new Set(
        catalogRows
          .flatMap((row) => row.variant.mediaIds ?? [])
          .map((id) => String(id))
          .filter(Boolean),
      ),
    ).filter((id) => Types.ObjectId.isValid(id));
    const imageMap = await resolveImageMap(allMediaIds);
    const reportDays = daysBetweenInclusive(
      from ?? invoiceBounds[0]?.first,
      to ?? invoiceBounds[0]?.last,
      preset === 'today'
        ? 1
        : preset === '7d'
          ? 7
          : preset === '90d'
            ? 90
            : preset === '365d'
              ? 365
              : 30,
    );

    const items = catalogRows.map((row) => {
      const variantId = String(row.variant._id);
      const sales = salesByVariant.get(variantId) ?? [];
      const units = sales.reduce((sum, sale) => sum + numberValue(sale.units), 0);
      const revenue = sales.reduce((sum, sale) => sum + numberValue(sale.revenue), 0);
      const orders = sales.reduce((sum, sale) => sum + numberValue(sale.orders), 0);
      const inventoryShortfall = sales.reduce(
        (sum, sale) => sum + numberValue(sale.inventoryShortfall),
        0,
      );
      const oversoldOrders = sales.reduce((sum, sale) => sum + numberValue(sale.oversoldOrders), 0);
      const discount = sales.reduce((sum, sale) => sum + numberValue(sale.discount), 0);
      const soldDates = sales
        .flatMap((sale) => [sale.firstSoldAt, sale.lastSoldAt])
        .filter((date): date is Date => date instanceof Date);
      const firstSoldAt = soldDates.length
        ? new Date(Math.min(...soldDates.map((date) => date.getTime())))
        : undefined;
      const lastSoldAt = soldDates.length
        ? new Date(Math.max(...soldDates.map((date) => date.getTime())))
        : undefined;
      const imageMediaId = row.variant.mediaIds?.[0] ? String(row.variant.mediaIds[0]) : '';
      const reservations = row.variant.inventory?.reservations ?? {};
      const reserved = Object.values(reservations).reduce(
        (sum, value) => sum + numberValue(value),
        0,
      );
      const stock = numberValue(row.variant.inventory?.quantity);
      const stockPlan = buildStockPlan({
        units,
        stock,
        reserved,
        lowStockThreshold: row.variant.inventory?.lowStockThreshold,
        rangeDays: reportDays,
      });
      const costPrice = numberValue(row.variant.price?.costPrice);
      const grossProfit = costPrice > 0 ? Math.round(revenue - units * costPrice) : 0;
      const grossMarginPercent =
        costPrice > 0 && revenue > 0 ? Number(((grossProfit / revenue) * 100).toFixed(1)) : null;
      return {
        productId: String(row._id),
        variantId,
        title: row.title,
        slug: row.slug,
        brand: row.brand || '',
        productStatus: row.status,
        variantSummary: sales[0]?.variantSummary || row.variant.colorName || '',
        sku: row.variant.sku || sales[0]?.sku || '',
        barcode: row.variant.barcode || '',
        active: Boolean(row.variant.active),
        imageUrl: imageMap.get(imageMediaId) || (imageMediaId ? `/api/media/${imageMediaId}` : ''),
        units,
        revenue,
        orders,
        inventoryShortfall,
        oversoldOrders,
        averageUnitRevenue: units > 0 ? Math.round(revenue / units) : 0,
        discount,
        firstSoldAt: dateIso(firstSoldAt),
        lastSoldAt: dateIso(lastSoldAt),
        stock,
        baseStock: numberValue(row.variant.inventory?.baseQuantity),
        reserved,
        lowStockThreshold: numberValue(row.variant.inventory?.lowStockThreshold),
        ...stockPlan,
        trackingUnit:
          row.variant.inventory?.trackingUnit || row.variant.price?.unitOfMeasure || 'unit',
        price: numberValue(row.variant.price?.amount),
        costPrice,
        grossProfit,
        grossMarginPercent,
        marginStatus:
          costPrice <= 0
            ? 'missing_cost'
            : grossProfit < 0
              ? 'loss'
              : grossMarginPercent !== null && grossMarginPercent < 15
                ? 'low_margin'
                : 'healthy',
        priceModel: row.variant.price?.model || 'fixed',
        platformBreakdown: sales.map((sale) => ({
          platform: sale.platform,
          platformLabel: sale.platformLabel,
          vendorId: sale.vendorId,
          vendorLabel: sale.vendorLabel,
          units: sale.units,
          revenue: sale.revenue,
          orders: sale.orders,
          inventoryShortfall: numberValue(sale.inventoryShortfall),
          oversoldOrders: numberValue(sale.oversoldOrders),
          lastSoldAt: dateIso(sale.lastSoldAt),
        })),
        salesStatus: units > 0 ? 'sold' : 'no_sale',
      };
    });

    const externalItems = externalOnlySales.map((sale, index) => ({
      productId: '',
      variantId: `external:${sale.platform}:${sale.vendorId}:${sale.barcode || sale.sku || index}`,
      title: sale.title,
      slug: '',
      brand: '',
      productStatus: 'external',
      variantSummary: sale.variantSummary || '',
      sku: sale.sku || '',
      barcode: sale.barcode || '',
      active: true,
      imageUrl: sale.imageUrl || '',
      units: numberValue(sale.units),
      revenue: numberValue(sale.revenue),
      orders: numberValue(sale.orders),
      inventoryShortfall: numberValue(sale.inventoryShortfall),
      oversoldOrders: numberValue(sale.oversoldOrders),
      averageUnitRevenue: sale.units > 0 ? Math.round(sale.revenue / sale.units) : 0,
      discount: numberValue(sale.discount),
      firstSoldAt: dateIso(sale.firstSoldAt),
      lastSoldAt: dateIso(sale.lastSoldAt),
      stock: 0,
      baseStock: 0,
      reserved: 0,
      trackingUnit: 'unit',
      price: 0,
      costPrice: 0,
      grossProfit: 0,
      grossMarginPercent: null,
      marginStatus: 'missing_cost',
      priceModel: 'fixed',
      lowStockThreshold: 0,
      dailySalesRate: 0,
      forecast30d: 0,
      daysOfCover: 0,
      reorderPoint: 0,
      recommendedReorderQuantity: 0,
      stockPlanStatus: 'critical',
      planning: {
        leadTimeDays: envNumber('SALES_REORDER_LEAD_TIME_DAYS', 14),
        safetyStockDays: envNumber('SALES_REORDER_SAFETY_STOCK_DAYS', 7),
        planningDays: envNumber('SALES_REORDER_PLANNING_DAYS', 30),
      },
      platformBreakdown: [
        {
          platform: sale.platform,
          platformLabel: sale.platformLabel,
          vendorId: sale.vendorId,
          vendorLabel: sale.vendorLabel,
          units: sale.units,
          revenue: sale.revenue,
          orders: sale.orders,
          inventoryShortfall: numberValue(sale.inventoryShortfall),
          oversoldOrders: numberValue(sale.oversoldOrders),
          lastSoldAt: dateIso(sale.lastSoldAt),
        },
      ],
      salesStatus: 'sold',
    }));

    const allItems = [...items, ...externalItems];

    const soldItems = allItems.filter((item) => item.units > 0);
    const totalUnits = soldItems.reduce((sum, item) => sum + item.units, 0);
    const totalRevenue = soldItems.reduce((sum, item) => sum + item.revenue, 0);
    const noSaleCount = items.filter((item) => item.units === 0).length;
    const lowSaleCount = soldItems.filter((item) => item.units <= 2).length;
    const outOfStockSold = soldItems.filter((item) => item.stock <= 0).length;
    const oversoldVariants = soldItems.filter(
      (item) => numberValue(item.inventoryShortfall) > 0,
    ).length;
    const reorderVariants = allItems.filter(
      (item) => item.stockPlanStatus === 'critical' || item.stockPlanStatus === 'reorder',
    ).length;
    const criticalReorderVariants = allItems.filter(
      (item) => item.stockPlanStatus === 'critical',
    ).length;
    const totalRecommendedReorderQuantity = allItems.reduce(
      (sum, item) => sum + numberValue(item.recommendedReorderQuantity),
      0,
    );
    const totalGrossProfit = soldItems.reduce(
      (sum, item) => sum + numberValue(item.grossProfit),
      0,
    );
    const missingCostVariants = allItems.filter(
      (item) => item.marginStatus === 'missing_cost',
    ).length;
    const lowMarginVariants = allItems.filter(
      (item) => item.marginStatus === 'loss' || item.marginStatus === 'low_margin',
    ).length;
    const totalInventoryShortfall = soldItems.reduce(
      (sum, item) => sum + numberValue(item.inventoryShortfall),
      0,
    );
    const bestSeller = [...soldItems].sort((a, b) => b.units - a.units)[0];
    const highestRevenue = [...soldItems].sort((a, b) => b.revenue - a.revenue)[0];
    const platformSummary = channelSales.reduce<
      Record<
        string,
        {
          platform: SalesPlatform;
          platformLabel: string;
          vendorId: string;
          vendorLabel: string;
          units: number;
          revenue: number;
          orders: number;
        }
      >
    >((acc, sale) => {
      const key = `${sale.platform}:${sale.vendorId}`;
      acc[key] ??= {
        platform: sale.platform,
        platformLabel: sale.platformLabel,
        vendorId: sale.vendorId,
        vendorLabel: sale.vendorLabel,
        units: 0,
        revenue: 0,
        orders: 0,
      };
      acc[key].units += sale.units;
      acc[key].revenue += sale.revenue;
      acc[key].orders += sale.orders;
      return acc;
    }, {});

    return NextResponse.json({
      range: {
        preset,
        from: dateIso(from),
        to: dateIso(to),
        databaseFirstSaleAt: dateIso(invoiceBounds[0]?.first),
        databaseLastSaleAt: dateIso(invoiceBounds[0]?.last),
      },
      summary: {
        totalVariants: allItems.length,
        soldVariants: soldItems.length,
        noSaleVariants: noSaleCount,
        lowSaleVariants: lowSaleCount,
        outOfStockSoldVariants: outOfStockSold,
        oversoldVariants,
        totalInventoryShortfall,
        reorderVariants,
        criticalReorderVariants,
        totalRecommendedReorderQuantity,
        totalGrossProfit,
        missingCostVariants,
        lowMarginVariants,
        totalUnits,
        totalRevenue,
        totalOrders: soldItems.reduce((sum, item) => sum + item.orders, 0),
        averageRevenuePerSoldVariant: soldItems.length
          ? Math.round(totalRevenue / soldItems.length)
          : 0,
        bestSeller,
        highestRevenue,
      },
      platformSummary: Object.values(platformSummary).sort((a, b) => b.revenue - a.revenue),
      items: allItems.sort(
        (a, b) => b.revenue - a.revenue || b.units - a.units || a.title.localeCompare(b.title),
      ),
      topByUnits: [...soldItems].sort((a, b) => b.units - a.units).slice(0, 8),
      topByRevenue: [...soldItems].sort((a, b) => b.revenue - a.revenue).slice(0, 8),
      noSale: items.filter((item) => item.units === 0).slice(0, 20),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'خطا در ساخت گزارش فروش';
    return jsonError(500, message);
  }
}

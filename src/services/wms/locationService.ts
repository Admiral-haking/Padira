import { z } from 'zod';
import { connectMongoose } from '@/lib/mongoose';
import WmsInventoryBalanceModel from '@/models/wms/WmsInventoryBalance';
import WmsLocationModel from '@/models/wms/WmsLocation';

const locationTypes = [
  'rack',
  'shelf',
  'row',
  'pallet',
  'bulk',
  'dock',
  'buffer',
  'cold-room',
  'qc-hold',
  'aisle',
  'column',
  'wall',
] as const;

export const locationInputSchema = z.object({
  warehouseCode: z.string().trim().min(1).default('MAIN'),
  zoneCode: z.string().trim().min(1),
  aisleCode: z.string().trim().min(1),
  rackCode: z.string().trim().min(1),
  bayCode: z.string().trim().min(1),
  tierCode: z.string().trim().min(1),
  binCode: z.string().trim().min(1),
  type: z.enum(locationTypes).default('rack'),
  position: z.object({
    x: z.coerce.number().finite(),
    y: z.coerce.number().finite().default(0),
    z: z.coerce.number().finite(),
  }),
  rotationY: z.coerce.number().finite().optional(),
  dimensions: z.object({
    width: z.coerce.number().finite().positive(),
    height: z.coerce.number().finite().positive(),
    depth: z.coerce.number().finite().positive(),
  }),
  capacity: z
    .object({
      maxUnits: z.coerce.number().finite().nonnegative().optional(),
      maxWeightKg: z.coerce.number().finite().nonnegative().optional(),
    })
    .optional(),
  traits: z.array(z.string().trim().min(1)).optional(),
  active: z.boolean().optional(),
});

export const generateLocationsSchema = z.object({
  warehouseCode: z.string().trim().min(1).default('MAIN'),
  zoneCode: z.string().trim().min(1).default('FAST'),
  aisleCode: z.string().trim().min(1),
  rackPrefix: z.string().trim().min(1).default('R'),
  startX: z.coerce.number().finite().default(-14),
  startZ: z.coerce.number().finite().default(0),
  rackSpacing: z.coerce.number().finite().positive().default(5.6),
  tierSpacing: z.coerce.number().finite().positive().default(1.6),
  racks: z.coerce.number().int().min(1).max(30).default(4),
  bays: z.coerce.number().int().min(1).max(20).default(1),
  tiers: z.coerce.number().int().min(1).max(12).default(3),
  type: z.enum(locationTypes).default('rack'),
  dimensions: z.object({
    width: z.coerce.number().finite().positive().default(4.4),
    height: z.coerce.number().finite().positive().default(1.2),
    depth: z.coerce.number().finite().positive().default(2),
  }),
  capacity: z
    .object({
      maxUnits: z.coerce.number().finite().nonnegative().default(80),
      maxWeightKg: z.coerce.number().finite().nonnegative().optional(),
    })
    .default({ maxUnits: 80 }),
  replaceAisle: z.boolean().default(false),
});

export type LocationInput = z.infer<typeof locationInputSchema>;
export type GenerateLocationsInput = z.infer<typeof generateLocationsSchema>;

function compactCode(value: string) {
  return value.trim().replace(/\s+/g, '-').toUpperCase();
}

function toLocationPayload(input: LocationInput) {
  return {
    ...input,
    warehouseCode: compactCode(input.warehouseCode),
    zoneCode: compactCode(input.zoneCode),
    aisleCode: compactCode(input.aisleCode),
    rackCode: compactCode(input.rackCode),
    bayCode: compactCode(input.bayCode),
    tierCode: compactCode(input.tierCode),
    binCode: compactCode(input.binCode),
    active: input.active ?? true,
  };
}

export async function listLocations(params: {
  warehouseCode?: string;
  q?: string;
  zoneCode?: string;
  aisleCode?: string;
  active?: string | boolean;
  page?: number;
  limit?: number;
}) {
  await connectMongoose();
  const page = Math.max(Number(params.page ?? 1), 1);
  const limit = Math.min(Math.max(Number(params.limit ?? 50), 1), 200);
  const filter: Record<string, unknown> = {};
  if (params.warehouseCode) filter.warehouseCode = compactCode(params.warehouseCode);
  if (params.zoneCode) filter.zoneCode = compactCode(params.zoneCode);
  if (params.aisleCode) filter.aisleCode = compactCode(params.aisleCode);
  if (params.active === 'true' || params.active === true) filter.active = true;
  if (params.active === 'false' || params.active === false) filter.active = false;
  if (params.q?.trim()) {
    const regex = new RegExp(params.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [
      { binCode: regex },
      { zoneCode: regex },
      { aisleCode: regex },
      { rackCode: regex },
      { bayCode: regex },
      { tierCode: regex },
      { type: regex },
    ];
  }

  const [items, total] = await Promise.all([
    WmsLocationModel.find(filter)
      .sort({ warehouseCode: 1, zoneCode: 1, aisleCode: 1, rackCode: 1, bayCode: 1, tierCode: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean()
      .exec(),
    WmsLocationModel.countDocuments(filter),
  ]);

  return { items, total, page, limit };
}

export async function upsertLocation(input: LocationInput) {
  await connectMongoose();
  const payload = toLocationPayload(locationInputSchema.parse(input));
  return WmsLocationModel.findOneAndUpdate(
    { binCode: payload.binCode },
    { $set: payload },
    { new: true, upsert: true },
  )
    .lean()
    .exec();
}

export async function generateLocations(input: GenerateLocationsInput) {
  await connectMongoose();
  const config = generateLocationsSchema.parse(input);
  const warehouseCode = compactCode(config.warehouseCode);
  const zoneCode = compactCode(config.zoneCode);
  const aisleCode = compactCode(config.aisleCode);
  const rackPrefix = compactCode(config.rackPrefix);

  if (config.replaceAisle) {
    const activeBalances = await WmsInventoryBalanceModel.countDocuments({
      warehouseCode,
      quantity: { $gt: 0 },
      binCode: {
        $in: await WmsLocationModel.find({ warehouseCode, zoneCode, aisleCode })
          .distinct('binCode')
          .exec(),
      },
    }).exec();
    if (activeBalances > 0) {
      throw new Error('این راهرو موجودی فعال دارد و نمی‌توان ساختار قبلی آن را جایگزین کرد.');
    }
    await WmsLocationModel.updateMany(
      { warehouseCode, zoneCode, aisleCode },
      { $set: { active: false } },
    ).exec();
  }

  const writes = [];
  for (let rack = 1; rack <= config.racks; rack += 1) {
    for (let bay = 1; bay <= config.bays; bay += 1) {
      for (let tier = 1; tier <= config.tiers; tier += 1) {
        const rackCode = `${aisleCode}-${rackPrefix}${rack.toString().padStart(2, '0')}`;
        const bayCode = bay.toString().padStart(2, '0');
        const tierCode = tier.toString().padStart(2, '0');
        const binCode = `${warehouseCode}-${zoneCode}-${aisleCode}-${rackPrefix}${rack.toString().padStart(2, '0')}-B${bayCode}-T${tierCode}`;
        writes.push({
          updateOne: {
            filter: { binCode },
            update: {
              $set: {
                warehouseCode,
                zoneCode,
                aisleCode,
                rackCode,
                bayCode,
                tierCode,
                binCode,
                type: config.type,
                position: {
                  x: config.startX + (rack - 1) * config.rackSpacing,
                  y: (tier - 1) * config.tierSpacing + config.dimensions.height / 2,
                  z: config.startZ + (bay - 1) * (config.dimensions.depth + 0.35),
                },
                rotationY: 0,
                dimensions: config.dimensions,
                capacity: config.capacity,
                traits: [],
                active: true,
              },
            },
            upsert: true,
          },
        });
      }
    }
  }

  if (writes.length) await WmsLocationModel.bulkWrite(writes);
  return listLocations({ warehouseCode, zoneCode, aisleCode, limit: writes.length || 50 });
}

export async function updateLocation(id: string, input: Partial<LocationInput>) {
  await connectMongoose();
  const payload = locationInputSchema.partial().parse(input);
  const normalized = Object.fromEntries(
    Object.entries(payload).filter(([, value]) => value !== undefined),
  );
  ['warehouseCode', 'zoneCode', 'aisleCode', 'rackCode', 'bayCode', 'tierCode', 'binCode'].forEach(
    (key) => {
      if (typeof normalized[key] === 'string')
        normalized[key] = compactCode(String(normalized[key]));
    },
  );
  return WmsLocationModel.findByIdAndUpdate(id, { $set: normalized }, { new: true }).lean().exec();
}

export async function deleteLocation(id: string) {
  await connectMongoose();
  const location = await WmsLocationModel.findById(id).lean().exec();
  if (!location) return null;
  const activeBalances = await WmsInventoryBalanceModel.countDocuments({
    warehouseCode: location.warehouseCode,
    binCode: location.binCode,
    quantity: { $gt: 0 },
  }).exec();
  if (activeBalances > 0) {
    throw new Error('این مکان موجودی فعال دارد؛ قبل از حذف، موجودی را جابه‌جا یا صفر کنید.');
  }
  return WmsLocationModel.findByIdAndUpdate(id, { $set: { active: false } }, { new: true })
    .lean()
    .exec();
}

import { connectMongoose } from '@/lib/mongoose';
import WmsInventoryBalanceModel from '@/models/wms/WmsInventoryBalance';
import WmsLocationModel from '@/models/wms/WmsLocation';
import WmsWarehouseModel from '@/models/wms/WmsWarehouse';

export type WarehouseMapContent = {
  title?: string;
  sku?: string;
  barcode?: string;
  lotNo?: string;
  serialNo?: string;
  ownerCode?: string;
  status: string;
  quantity: number;
  reservedQuantity: number;
  expiresAt?: string;
};

export type WarehouseMapBin = {
  binCode: string;
  zoneCode: string;
  aisleCode: string;
  rackCode: string;
  bayCode: string;
  tierCode: string;
  type: string;
  position: { x: number; y: number; z: number };
  rotationY: number;
  dimensions: { width: number; height: number; depth: number };
  quantity: number;
  capacity: number;
  fillRate: number;
  contents: WarehouseMapContent[];
};

export type WarehouseMap = {
  warehouse: {
    code: string;
    name: string;
    dimensions: { width: number; depth: number; height: number };
  };
  halls: Array<{
    code: string;
    name: string;
    dimensions: { width: number; depth: number; height: number };
  }>;
  zones: Array<{
    code: string;
    x: number;
    z: number;
    width: number;
    depth: number;
  }>;
  aisles: Array<{
    code: string;
    zoneCode: string;
    x: number;
    z: number;
    width: number;
    depth: number;
  }>;
  racks: Array<{
    code: string;
    zoneCode: string;
    aisleCode: string;
    x: number;
    z: number;
    width: number;
    depth: number;
    tiers: number;
  }>;
  columns: Array<{
    code: string;
    x: number;
    z: number;
    width: number;
    depth: number;
    height: number;
  }>;
  bins: WarehouseMapBin[];
  empty?: boolean;
  generatedAt: string;
};

const DEFAULT_WAREHOUSE = {
  code: 'MAIN',
  name: 'انبار اصلی',
  dimensions: { width: 42, depth: 28, height: 8 },
};

// Axis-aligned half-extents of a bin's footprint, accounting for its rotation so
// section/aisle boxes match the real space the bin occupies (not just its centre).
function binFootprint(bin: WarehouseMapBin) {
  const rad = ((bin.rotationY ?? 0) * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const w = bin.dimensions.width * cos + bin.dimensions.depth * sin;
  const d = bin.dimensions.width * sin + bin.dimensions.depth * cos;
  return { halfW: w / 2, halfD: d / 2 };
}

// Bounding box of a set of bins including each bin's rotated footprint.
function binsBounds(bins: WarehouseMapBin[]) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const bin of bins) {
    const { halfW, halfD } = binFootprint(bin);
    minX = Math.min(minX, bin.position.x - halfW);
    maxX = Math.max(maxX, bin.position.x + halfW);
    minZ = Math.min(minZ, bin.position.z - halfD);
    maxZ = Math.max(maxZ, bin.position.z + halfD);
  }
  return { minX, maxX, minZ, maxZ };
}

function buildStructure(bins: WarehouseMapBin[], warehouse = DEFAULT_WAREHOUSE) {
  const halls = [{ code: warehouse.code, name: warehouse.name, dimensions: warehouse.dimensions }];
  const storageBins = bins.filter((bin) => bin.type === 'rack' || bin.type === 'shelf');
  const aisleKeys = Array.from(
    new Set(storageBins.map((bin) => `${bin.zoneCode}:${bin.aisleCode}`)),
  );
  const rackKeys = Array.from(
    new Set(storageBins.map((bin) => `${bin.zoneCode}:${bin.aisleCode}:${bin.rackCode}`)),
  );
  const aisles = aisleKeys.map((key) => {
    const [zoneCode, aisleCode] = key.split(':');
    const aisleBins = bins.filter(
      (bin) => bin.zoneCode === zoneCode && bin.aisleCode === aisleCode,
    );
    const b = binsBounds(aisleBins);
    return {
      code: aisleCode,
      zoneCode,
      x: (b.minX + b.maxX) / 2,
      z: (b.minZ + b.maxZ) / 2,
      width: Math.max(b.maxX - b.minX + 2, 8),
      depth: Math.max(b.maxZ - b.minZ, 4.5),
    };
  });
  const racks = rackKeys.map((key) => {
    const [zoneCode, aisleCode, rackCode] = key.split(':');
    const rackBins = storageBins.filter(
      (bin) =>
        bin.zoneCode === zoneCode && bin.aisleCode === aisleCode && bin.rackCode === rackCode,
    );
    const firstBin = rackBins[0];
    return {
      code: rackCode,
      zoneCode,
      aisleCode,
      x: firstBin.position.x,
      z: firstBin.position.z,
      width: firstBin.dimensions.width,
      depth: firstBin.dimensions.depth,
      tiers: new Set(rackBins.map((bin) => bin.tierCode)).size,
    };
  });
  const columns: WarehouseMap['columns'] = [];

  // Each distinct zoneCode becomes a labelled section, sized to the bounding box of
  // its bins (plus a small margin) so the 3D view can show warehouse sections.
  const zoneCodes = Array.from(new Set(bins.map((bin) => bin.zoneCode))).filter(Boolean);
  const zones = zoneCodes.map((zoneCode) => {
    const zoneBins = bins.filter((bin) => bin.zoneCode === zoneCode);
    const { minX, maxX, minZ, maxZ } = binsBounds(zoneBins);
    return {
      code: zoneCode,
      x: (minX + maxX) / 2,
      z: (minZ + maxZ) / 2,
      width: maxX - minX + 2,
      depth: maxZ - minZ + 2,
    };
  });

  return { halls, zones, aisles, racks, columns };
}

async function attachContents(warehouseCode: string, bins: WarehouseMapBin[]) {
  const binCodes = bins.map((bin) => bin.binCode);
  if (!binCodes.length) return bins;

  const balances = await WmsInventoryBalanceModel.aggregate([
    { $match: { warehouseCode, binCode: { $in: binCodes }, quantity: { $gt: 0 } } },
    {
      $lookup: {
        from: 'products',
        localField: 'productId',
        foreignField: '_id',
        as: 'product',
      },
    },
    { $unwind: { path: '$product', preserveNullAndEmptyArrays: true } },
    {
      $project: {
        binCode: 1,
        title: '$product.title',
        sku: 1,
        barcode: 1,
        lotNo: 1,
        serialNo: 1,
        ownerCode: 1,
        status: 1,
        quantity: 1,
        reservedQuantity: 1,
        expiresAt: 1,
      },
    },
  ]).exec();

  const byBin = new Map<string, WarehouseMapContent[]>();
  balances.forEach((balance) => {
    const contents = byBin.get(balance.binCode) ?? [];
    contents.push({
      title: balance.title,
      sku: balance.sku,
      barcode: balance.barcode,
      lotNo: balance.lotNo,
      serialNo: balance.serialNo,
      ownerCode: balance.ownerCode,
      status: balance.status,
      quantity: Number(balance.quantity ?? 0),
      reservedQuantity: Number(balance.reservedQuantity ?? 0),
      expiresAt: balance.expiresAt ? new Date(balance.expiresAt).toISOString() : undefined,
    });
    byBin.set(balance.binCode, contents);
  });

  return bins.map((bin) => {
    const contents = byBin.get(bin.binCode) ?? bin.contents;
    const quantity = contents.reduce((sum, item) => sum + item.quantity, 0) || bin.quantity;
    return {
      ...bin,
      contents,
      quantity,
      fillRate: Math.min(quantity / Math.max(bin.capacity, 1), 1),
    };
  });
}

export async function getWarehouseMap(warehouseCode = 'MAIN'): Promise<WarehouseMap> {
  await connectMongoose();

  const [warehouseDoc, locations] = await Promise.all([
    WmsWarehouseModel.findOne({ code: warehouseCode.toUpperCase() }).lean().exec(),
    WmsLocationModel.find({ warehouseCode, active: true })
      .sort({ aisleCode: 1, rackCode: 1, bayCode: 1, tierCode: 1 })
      .lean()
      .exec(),
  ]);

  // Prefer the operator-configured warehouse dimensions; fall back to defaults so a
  // warehouse that was never explicitly created still renders.
  const warehouse = warehouseDoc
    ? {
        code: warehouseDoc.code,
        name: warehouseDoc.name,
        dimensions: {
          width: Number(warehouseDoc.dimensions?.width ?? DEFAULT_WAREHOUSE.dimensions.width),
          depth: Number(warehouseDoc.dimensions?.depth ?? DEFAULT_WAREHOUSE.dimensions.depth),
          height: Number(warehouseDoc.dimensions?.height ?? DEFAULT_WAREHOUSE.dimensions.height),
        },
      }
    : { ...DEFAULT_WAREHOUSE, code: warehouseCode };

  if (!locations.length) {
    // No locations defined yet: return a real empty warehouse rather than
    // fabricated sample bins, so the operator knows to design the layout first.
    return {
      warehouse,
      halls: [{ code: warehouse.code, name: warehouse.name, dimensions: warehouse.dimensions }],
      zones: [],
      aisles: [],
      racks: [],
      columns: [],
      bins: [],
      empty: true,
      generatedAt: new Date().toISOString(),
    };
  }

  const bins: WarehouseMapBin[] = locations.map((location) => {
    const capacity = Number(location.capacity?.maxUnits ?? 0);
    return {
      binCode: location.binCode,
      zoneCode: location.zoneCode,
      aisleCode: location.aisleCode,
      rackCode: location.rackCode,
      bayCode: location.bayCode,
      tierCode: location.tierCode,
      type: location.type,
      position: {
        x: Number(location.position?.x ?? 0),
        y: Number(location.position?.y ?? 0),
        z: Number(location.position?.z ?? 0),
      },
      rotationY: Number(location.rotationY ?? 0),
      dimensions: {
        width: Number(location.dimensions?.width ?? 1),
        height: Number(location.dimensions?.height ?? 1),
        depth: Number(location.dimensions?.depth ?? 1),
      },
      quantity: 0,
      capacity,
      fillRate: 0,
      contents: [],
    };
  });
  const binsWithContents = await attachContents(warehouseCode, bins);

  return {
    warehouse,
    ...buildStructure(binsWithContents, warehouse),
    bins: binsWithContents,
    generatedAt: new Date().toISOString(),
  };
}

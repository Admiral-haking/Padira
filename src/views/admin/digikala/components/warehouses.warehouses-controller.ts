'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { dgkGet } from './dgk-proxy';

export interface DgkWarehouse {
  id?: number;
  title?: string;
  address?: string;
  postal_code?: string;
  latitude?: string;
  longitude?: string;
}

export interface DgkWarehouseCapacity {
  capacity_id?: number;
  starts_at?: number;
  ends_at?: number;
  date?: string;
  remained_size_chunk?: number;
  disabled?: boolean;
}

export type DgkWarehouseDeliveryType =
  | 'mobile_hub'
  | 'seller'
  | 'post'
  | 'compensation'
  | 'retail_consignment';

export type DgkWarehousePackageType = 'order_fulfilment' | 'consignment';

/** Digikala wants `Y-m-d\TH:i:s.uP` — microseconds with an offset. */
export function toDgkMicroDateTime(value: string) {
  const date = value ? new Date(value) : new Date();
  const safe = Number.isNaN(date.getTime()) ? new Date() : date;
  return safe.toISOString().replace(/\.(\d{3})Z$/, '.$1000+00:00');
}

/**
 * `GET /packages/warehouses` + `GET /packages/warehouses/{id}/capacities`.
 *
 * A package can only be created against a warehouse that still has a free
 * capacity chunk for the chosen variants, so the operator needs both the
 * documented warehouse list and the remaining capacity before creating one.
 */
export function useWarehousesController({ vendorId }: { vendorId: string }) {
  const [deliveryType, setDeliveryType] = useState<DgkWarehouseDeliveryType>('seller');
  const [warehouses, setWarehouses] = useState<DgkWarehouse[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedWarehouseId, setSelectedWarehouseId] = useState<number | null>(null);
  const [packageType, setPackageType] = useState<DgkWarehousePackageType>('consignment');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 16));
  const [variantsInput, setVariantsInput] = useState('');
  const [countsInput, setCountsInput] = useState('');
  const [capacities, setCapacities] = useState<DgkWarehouseCapacity[]>([]);
  const [price, setPrice] = useState<string | null>(null);
  const [capacitiesLoading, setCapacitiesLoading] = useState(false);
  const [capacitiesError, setCapacitiesError] = useState<string | null>(null);

  const loadWarehouses = useCallback(() => {
    setLoading(true);
    setError(null);
    dgkGet<{ data?: { data?: { items?: DgkWarehouse[] } } }>(vendorId, 'packages/warehouses', {
      query: { delivery_type: deliveryType, shipping_nature_id: 1 },
    })
      .then((json) => {
        const items = json?.data?.data?.items;
        setWarehouses(Array.isArray(items) ? items : []);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'خطا در بارگیری انبارها');
        toast.error('خطا در بارگیری انبارهای دیجی‌کالا');
      })
      .finally(() => setLoading(false));
  }, [vendorId, deliveryType]);

  useEffect(loadWarehouses, [loadWarehouses]);

  async function loadCapacities(warehouseId: number) {
    const variants = variantsInput
      .split(',')
      .map((value) => Number(value.trim()))
      .filter((value) => Number.isFinite(value) && value > 0);
    if (!variants.length) {
      toast.error('شناسه واریانت‌ها را وارد کنید');
      return;
    }
    const counts = countsInput
      .split(',')
      .map((value) => Number(value.trim()))
      .filter((value) => Number.isFinite(value) && value > 0);
    // One count per variant; default to 1 so the arrays stay aligned.
    const alignedCounts = variants.map((_, index) => counts[index] ?? 1);

    setSelectedWarehouseId(warehouseId);
    setCapacitiesLoading(true);
    setCapacitiesError(null);
    setCapacities([]);
    setPrice(null);
    try {
      const json = await dgkGet<{
        data?: { data?: { capacities?: DgkWarehouseCapacity[]; price?: string } };
      }>(vendorId, `packages/warehouses/${warehouseId}/capacities`, {
        query: {
          delivery_type: deliveryType,
          shipping_nature_id: 1,
          package_type: packageType,
          date: toDgkMicroDateTime(date),
          variants: variants.join(','),
          counts: alignedCounts.join(','),
        },
      });
      const data = json?.data?.data ?? {};
      setCapacities(Array.isArray(data.capacities) ? data.capacities : []);
      setPrice(data.price ?? null);
    } catch (err) {
      setCapacitiesError(err instanceof Error ? err.message : 'خطا در دریافت ظرفیت انبار');
    } finally {
      setCapacitiesLoading(false);
    }
  }

  return {
    vendorId,
    deliveryType,
    setDeliveryType,
    warehouses,
    loading,
    error,
    loadWarehouses,
    selectedWarehouseId,
    packageType,
    setPackageType,
    date,
    setDate,
    variantsInput,
    setVariantsInput,
    countsInput,
    setCountsInput,
    capacities,
    price,
    capacitiesLoading,
    capacitiesError,
    loadCapacities,
  };
}

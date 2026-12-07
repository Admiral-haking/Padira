import { useCallback, useState } from 'react';
import { Get, POST } from '@/services/http/client';
import { toast } from 'sonner';

export type VariantBulkPresetPayload = {
  targets: string[];
  active: 'none' | 'activate' | 'deactivate';
  priceMode: 'set' | 'increase' | 'decrease';
  priceValue: string;
  priceRound: string;
  quantity: string;
  discountPercent: string;
  discountFinalPrice: string;
  discountRoundTo: string;
  discountLabel: string;
  sync: boolean;
};

type Preset = { name: string; payload?: Partial<VariantBulkPresetPayload> };

type Options = {
  payload: VariantBulkPresetPayload;
  apply: (payload: Partial<VariantBulkPresetPayload>) => void;
};

export function useVariantBulkPresets({ payload, apply }: Options) {
  const [bulkPresetName, setBulkPresetName] = useState('');
  const [bulkPresets, setBulkPresets] = useState<Preset[]>([]);

  const loadBulkPresets = useCallback(async () => {
    try {
      const result = (await Get('/api/admin/catalog/variants/bulk/presets')) as {
        data?: Preset[];
      };
      setBulkPresets(result?.data ?? []);
    } catch {
      // Presets are optional convenience data and must not block bulk editing.
    }
  }, []);

  const saveBulkPreset = useCallback(async () => {
    const name = bulkPresetName.trim();
    if (!name) {
      toast.error('نام preset را وارد کنید');
      return;
    }
    await POST('/api/admin/catalog/variants/bulk/presets', { name, payload });
    toast.success('preset ذخیره شد');
    await loadBulkPresets();
  }, [bulkPresetName, loadBulkPresets, payload]);

  const loadBulkPreset = useCallback(
    (name: string) => {
      const preset = bulkPresets.find((item) => item.name === name);
      if (preset?.payload) apply(preset.payload);
    },
    [apply, bulkPresets],
  );

  return {
    bulkPresetName,
    setBulkPresetName,
    bulkPresets,
    loadBulkPresets,
    saveBulkPreset,
    loadBulkPreset,
  };
}

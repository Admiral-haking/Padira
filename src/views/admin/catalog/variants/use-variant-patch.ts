import { PATCH } from '@/services/http/client';
import { toast } from 'sonner';
import { normalizeStock } from '@/lib/stock';
import { prepareVariantPatchPayload } from './variant-patch-policy';
import type { VariantResponse } from './type';
import type { WithPage } from './variants-types';
import type { Dispatch, SetStateAction } from 'react';

type Options = {
  variants: WithPage<VariantResponse>;
  sync: boolean;
  setVariants: Dispatch<SetStateAction<WithPage<VariantResponse>>>;
  handleLoadInventory: () => void;
  resyncSelectedVariants: (ids: string[]) => Promise<boolean>;
};

export function useVariantPatch({
  variants,
  sync,
  setVariants,
  handleLoadInventory,
  resyncSelectedVariants,
}: Options) {
  function handlePatch(id: string, payload: any): Promise<boolean> {
    if (payload.syncStock === true && Object.keys(payload).length === 1) {
      return resyncSelectedVariants([id]);
    }
    // Callers share this helper. Never mutate their object in place: a barcode
    // field can await the result and restore its previous value on a rejected
    // save without inheriting an unrelated stock-edit transformation.
    const variant = variants.data.find((x) => x._id === id);
    const currentBase =
      variant?.inventory?.baseQuantity !== undefined
        ? normalizeStock(variant.inventory.baseQuantity)
        : normalizeStock(variant?.inventory?.quantity);
    const prepared = prepareVariantPatchPayload(
      payload,
      currentBase,
      variant?.holooStockLimit?.enabled ? variant.holooStockLimit.max : undefined,
    );
    payload = prepared.payload;

    if (prepared.error) {
      toast.error(prepared.error);
      return Promise.resolve(false);
    }

    if (payload.quantity !== undefined && !payload.stockChangeReason) {
      const reason = window.prompt('دلیل تغییر موجودی اصلی را وارد کنید:');
      if (!reason?.trim()) {
        toast.error('برای تغییر موجودی، ثبت دلیل الزامی است.');
        return Promise.resolve(false);
      }
      payload = { ...payload, stockChangeReason: reason.trim() };
    }
    const toastId = toast.loading(`در حال به روز رسانی ${variant?.displayName || 'واریانت'}...`);
    const shouldSyncMarketplaces =
      sync && (payload.quantity !== undefined || payload.syncStock === true);
    return PATCH(
      `/api/admin/catalog/variants/${id}`.concat(shouldSyncMarketplaces ? '?sync=true' : ''),
      payload,
    )
      .then((response: any) => {
        const stockSync = response?.stockSync as
          | { attempted?: number; succeeded?: number; failed?: number; errors?: string[] }
          | undefined;
        if (stockSync && Number(stockSync.failed ?? 0) > 0) {
          const firstReason = Array.isArray(stockSync.errors) ? stockSync.errors[0] : undefined;
          toast.warning(
            `موجودی سایت ذخیره شد، اما ${Number(stockSync.failed).toLocaleString('fa-IR')} درخواست سرویس خطا داشت${firstReason ? `: ${firstReason}` : '.'}`,
          );
        } else if (stockSync && Number(stockSync.attempted ?? 0) === 0) {
          toast.warning('موجودی سایت ذخیره شد، اما اتصال قابل‌ارسالی برای همگام‌سازی پیدا نشد.');
        } else if (
          stockSync &&
          Number(stockSync.succeeded ?? 0) < Number(stockSync.attempted ?? 0)
        ) {
          toast.warning(
            `ارسال کامل نشد؛ ${Number(stockSync.succeeded ?? 0).toLocaleString('fa-IR')} از ${Number(stockSync.attempted ?? 0).toLocaleString('fa-IR')} مقصد تأیید شد.`,
          );
        } else if (shouldSyncMarketplaces && !stockSync) {
          toast.warning('درخواست همگام‌سازی نتیجه‌ی قابل‌تأیید برنگرداند؛ ردیف قرمز باقی می‌ماند.');
        } else {
          toast.success('تنوع محصول به‌روزرسانی شد');
        }
        // Optimistic local update instead of re-fetching the whole page
        // (the full reload was what made each edit feel slow). Site price edits
        // must stay local to the site. Marketplace rows are re-fetched after a
        // stock/barcode sync because each service can succeed or fail independently.
        // The edited quantity is the base (موجودی اصلی); available = base − reservations.
        // Mirror the server so the local mismatch/marketplace view stays correct without
        // a full refetch.
        const res = variant?.inventory?.reservations as
          | { site?: number; digikala?: number; snapp?: number; basalaam?: number }
          | undefined;
        const reservedTotal =
          (res?.site ?? 0) + (res?.digikala ?? 0) + (res?.snapp ?? 0) + (res?.basalaam ?? 0);
        const nextBase = payload.quantity !== undefined ? Number(payload.quantity) : undefined;
        const nextAvailable =
          nextBase !== undefined ? normalizeStock(nextBase - reservedTotal) : undefined;
        setVariants((prev) => ({
          ...prev,
          data: prev.data.map((v) =>
            v._id !== id
              ? v
              : {
                  ...v,
                  ...(payload.quantity !== undefined
                    ? {
                        inventory: {
                          ...v.inventory,
                          baseQuantity: nextBase,
                          quantity: nextAvailable ?? v.inventory.quantity,
                        },
                      }
                    : {}),
                  ...(payload.price !== undefined
                    ? { price: { ...v.price, amount: Number(payload.price) } }
                    : {}),
                  ...(payload.costPrice !== undefined
                    ? { price: { ...v.price, costPrice: Number(payload.costPrice) } }
                    : {}),
                  ...(payload.offer !== undefined
                    ? { offer: { ...v.offer, amount: Number(payload.offer) } }
                    : {}),
                  // Take the server's merged array rather than re-deriving it: the
                  // merge fills a site's first entry from the base price, and a
                  // client-side guess would disagree with what was stored.
                  ...(payload.sitePrices !== undefined && response?.variant?.sitePrices
                    ? { sitePrices: response.variant.sitePrices }
                    : {}),
                  ...(payload.active !== undefined ? { active: Boolean(payload.active) } : {}),
                  ...(Object.prototype.hasOwnProperty.call(payload, 'barcode')
                    ? { barcode: String(response?.variant?.barcode ?? '') }
                    : {}),
                  ...(payload.attributeValues !== undefined
                    ? {
                        attributeValues:
                          response?.variant?.attributeValues ?? payload.attributeValues,
                      }
                    : {}),
                  // Keep cached marketplace rows untouched here. The server may
                  // have a partial failure, and a reserved Digikala branch can
                  // legitimately receive available + its own reservation.
                  dgk: v.dgk,
                  snp: v.snp,
                  bsl: v.bsl,
                },
          ),
        }));
        if (shouldSyncMarketplaces) {
          void handleLoadInventory();
        }
        return true;
      })
      .catch((error) => {
        const data = (error as { data?: unknown })?.data;
        const message =
          data && typeof data === 'object'
            ? String(
                (data as { error?: unknown; message?: unknown }).error ||
                  (data as { message?: unknown }).message ||
                  '',
              )
            : '';
        toast.error(message || 'خطا در به‌روزرسانی واریانت');
        return false;
      })
      .finally(() => {
        toast.dismiss(toastId);
      });
  }
  return handlePatch;
}

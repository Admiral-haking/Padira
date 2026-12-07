import type { BulkVariant } from './save-types';
import { formatDateObjectToInput } from './save-form-helpers';

export type ProductOfferFieldUpdate = {
  field: string;
  value: unknown;
  shouldValidate?: boolean;
};

export function buildProductOfferFieldUpdates(
  updatedVariants: BulkVariant[],
): ProductOfferFieldUpdate[] {
  return updatedVariants.flatMap((variant, index) => {
    const offer = variant.offer;
    const hasOffer = Boolean(
      offer && (offer.amount > 0 || offer.label || offer.startsAt || offer.endsAt),
    );
    return [
      { field: `variants.${index}.offerEnabled`, value: hasOffer, shouldValidate: true },
      { field: `variants.${index}.offerAmount`, value: offer?.amount ?? 0, shouldValidate: true },
      { field: `variants.${index}.offerLabel`, value: offer?.label ?? '' },
      {
        field: `variants.${index}.offerStartsAt`,
        value: offer?.startsAt ? formatDateObjectToInput(offer.startsAt) : '',
        shouldValidate: true,
      },
      {
        field: `variants.${index}.offerEndsAt`,
        value: offer?.endsAt ? formatDateObjectToInput(offer.endsAt) : '',
        shouldValidate: true,
      },
    ];
  });
}

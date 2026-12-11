import type { StoreViewSearchParams } from '..';
import type { StoreFilterAttribute } from '../data';
import StoreAppliedFilters from './StoreAppliedFilters';
import StoreFilters from './filters';
import StoreSort from './sort';

type StoreResultsToolbarProps = {
  total: number;
  attributes: StoreFilterAttribute[];
  searchParams: StoreViewSearchParams;
};

/** Result count, sort control, and currently applied filters. */
export default function StoreResultsToolbar({
  total,
  attributes,
  searchParams,
}: StoreResultsToolbarProps) {
  return (
    <div className="mb-4 space-y-3 md:mb-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="min-w-0 flex-1 truncate text-[13px] text-muted-foreground">
          {total > 0
            ? `${total.toLocaleString('fa-IR')} محصول لوازم قنادی یافت شد`
            : 'محصولی با این فیلترها یافت نشد'}
        </p>
        <div className="flex w-full shrink-0 items-center gap-2 sm:w-auto">
          <div className="min-w-0 flex-1 sm:w-36 sm:flex-none">
            <StoreSort searchParams={searchParams} />
          </div>
          <StoreFilters attributes={attributes} searchParams={searchParams} />
        </div>
      </div>
      <StoreAppliedFilters attributes={attributes} searchParams={searchParams} />
    </div>
  );
}

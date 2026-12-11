import { Skeleton } from '@/components/ui/skeleton';

const PAGE_SIZE = 24;

function ProductCardSkeleton() {
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl border bg-card">
      <Skeleton className="aspect-square w-full rounded-none" />
      <div className="flex flex-1 flex-col gap-3 p-3">
        <Skeleton className="h-4 w-[90%]" />
        <Skeleton className="h-4 w-[60%]" />
        <Skeleton className="mt-1 h-5 w-[45%]" />
        <Skeleton className="mt-auto h-11 w-full rounded-md" />
      </div>
    </div>
  );
}

export default function StoreProductGridSkeleton() {
  return (
    <div className="grid grid-cols-2 items-stretch gap-1.5 sm:gap-2 md:grid-cols-4 md:gap-2.5">
      {Array.from({ length: PAGE_SIZE }, (_, index) => (
        <ProductCardSkeleton key={index} />
      ))}
    </div>
  );
}

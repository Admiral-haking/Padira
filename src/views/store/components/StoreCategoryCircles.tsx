import { ArrowRight } from 'lucide-react';
import Link from 'next/link';

import CategoryIconFrame from '@/components/category/category-icon-frame';
import { cn } from '@/lib/utils';
import { getCategoryImageSrc } from '../category-image';

export type CategoryCircleItem = {
  id: string;
  name: string;
  path: string;
  imageId?: string | null;
  mediaId?: string | null;
};

function CategoryCircle({
  item,
  home = false,
  priority = false,
}: {
  item: CategoryCircleItem;
  home?: boolean;
  priority?: boolean;
}) {
  return (
    <Link
      href={`/store/${item.path}`}
      className={cn(
        'group flex shrink-0 flex-col items-center rounded-2xl text-foreground transition-colors hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-ring',
        home
          ? 'w-full min-w-0 p-1'
          : 'min-h-40 w-[138px] snap-start p-3 sm:min-h-[156px] sm:w-[132px] lg:min-h-[188px] lg:w-[164px]',
      )}
    >
      <CategoryIconFrame
        name={item.name}
        src={getCategoryImageSrc(item)}
        priority={priority}
        imageSizes={
          home
            ? '(max-width: 575px) 42vw, (max-width: 1023px) 22vw, 172px'
            : '(max-width: 575px) 124px, (max-width: 1023px) 108px, 146px'
        }
        className={cn(
          'aspect-square w-full rounded-[22%] group-hover:-translate-y-1 group-hover:border-primary group-hover:shadow-md',
          home ? 'max-w-[146px]' : 'max-w-[124px] sm:max-w-[108px] lg:max-w-[146px]',
        )}
      />
      <span className="mt-2 line-clamp-2 text-center text-sm font-extrabold leading-snug text-foreground sm:text-[15px]">
        {item.name}
      </span>
    </Link>
  );
}

/** Horizontal listing row and responsive home category grid. */
export default function StoreCategoryCircles({
  items,
  parent,
  ariaLabel,
  home = false,
}: {
  items: CategoryCircleItem[];
  parent?: CategoryCircleItem | null;
  ariaLabel: string;
  home?: boolean;
}) {
  if (items.length === 0 && !parent) return null;

  return (
    <nav
      aria-label={ariaLabel}
      className={cn(
        home
          ? 'grid w-full grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4 md:grid-cols-5 lg:grid-cols-6'
          : 'my-2 flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none] snap-x snap-proximity [&::-webkit-scrollbar]:hidden sm:my-3 sm:gap-3',
      )}
    >
      {parent ? (
        <Link
          href={`/store/${parent.path}`}
          className="flex min-h-40 w-[138px] shrink-0 snap-start flex-col items-center rounded-2xl p-3 text-muted-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring sm:min-h-[156px] sm:w-[132px] lg:min-h-[188px] lg:w-[164px]"
        >
          <span className="grid aspect-square w-full max-w-[124px] place-items-center rounded-xl border border-dashed bg-muted/40 sm:max-w-[108px] lg:max-w-[146px]">
            <ArrowRight className="size-6" aria-hidden="true" />
          </span>
          <span className="mt-2 line-clamp-2 text-center text-sm font-bold leading-snug sm:text-[15px]">
            {parent.name}
          </span>
        </Link>
      ) : null}
      {items.map((item, index) => (
        <CategoryCircle key={item.id} item={item} home={home} priority={home && index < 6} />
      ))}
    </nav>
  );
}

import ProductCard, { type ProductCardProps } from '@/components/product';

type ProductSuggestionGridProps = {
  id?: string;
  title: string;
  subtitle?: string;
  /** Colour of the accent bar beside the heading. */
  accent: 'success' | 'secondary';
  items: ProductCardProps[];
  keyPrefix: string;
};

/**
 * A titled row of product cards — used by both "جایگزین‌های اقتصادی‌تر" and
 * "محصولات مشابه". Equal cells keep product information and purchase actions
 * aligned across each row.
 */
export default function ProductSuggestionGrid({
  id,
  title,
  subtitle,
  accent,
  items,
  keyPrefix,
}: ProductSuggestionGridProps) {
  if (items.length === 0) return null;

  return (
    <section
      id={id}
      aria-labelledby={id ? id + '-title' : undefined}
      className="scroll-mt-[148px] rounded-xl border bg-card p-3 md:p-4 min-[1200px]:scroll-mt-[152px]"
    >
      <header className="mb-4 flex items-start gap-3 md:mb-5">
        <span
          aria-hidden="true"
          className={
            'mt-1 h-5 w-[3px] shrink-0 rounded-full ' +
            (accent === 'success' ? 'bg-success' : 'bg-secondary')
          }
        />
        <div className="min-w-0">
          <h2 id={id ? id + '-title' : undefined} className="text-base font-extrabold md:text-lg">
            {title}
          </h2>
          {subtitle ? (
            <p className="mt-1 text-xs leading-6 text-muted-foreground">{subtitle}</p>
          ) : null}
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
        {items.map((item) => (
          <div key={keyPrefix + '-' + item.id} className="h-full min-w-0">
            <ProductCard {...item} />
          </div>
        ))}
      </div>
    </section>
  );
}

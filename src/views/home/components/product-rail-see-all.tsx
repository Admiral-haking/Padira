import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';

export default function ProductRailSeeAll({ href }: { href: string }) {
  return (
    <Link
      href={href}
      className="flex h-full min-h-[300px] flex-col items-center justify-around rounded-xl bg-primary p-6 text-primary-foreground no-underline transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      <span className="whitespace-nowrap text-sm font-semibold md:text-base">
        مشاهده همه
      </span>
      <span className="grid place-items-center rounded-xl border border-primary-foreground/25 p-3">
        <ArrowLeft aria-hidden="true" className="size-5" />
      </span>
    </Link>
  );
}

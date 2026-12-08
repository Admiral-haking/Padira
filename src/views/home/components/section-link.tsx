import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** The "see all" affordance shared by the homepage section cards. */
export default function SectionLink({
  href,
  label = 'مشاهده همه',
  tone = 'green',
}: {
  href: string;
  label?: string;
  tone?: 'green' | 'light' | 'flash';
}) {
  return (
    <Button
      asChild
      variant={tone === 'flash' ? 'secondary' : tone === 'light' ? 'outline' : 'link'}
      size={tone === 'flash' ? 'lg' : 'sm'}
      className={cn(
        'shrink-0 whitespace-nowrap rounded-lg font-semibold',
        tone === 'flash' &&
          'hidden min-h-12 w-40 bg-accent px-4 text-accent-foreground hover:bg-accent/90 lg:inline-flex',
        tone === 'light' &&
          'text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground',
        tone === 'green' && 'px-0 text-accent hover:text-accent/80',
      )}
    >
      <Link href={href}>
        {label}
        {tone === 'flash' ? null : <ChevronLeftRoundedIcon className="size-[18px]" />}
      </Link>
    </Button>
  );
}

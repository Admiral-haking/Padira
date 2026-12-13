import { Button } from '@/components/ui/button';
import { Search } from 'lucide-react';
import Link from 'next/link';

export default function SearchButton() {
  return (
    <Button asChild variant="ghost" size="icon" className="rounded-full text-foreground">
      <Link href="/search" aria-label="جست‌وجو در فروشگاه">
        <Search size={22} />
      </Link>
    </Button>
  );
}

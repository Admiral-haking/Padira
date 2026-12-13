'use client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ArrowLeftRight } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { COMPARE_KEY } from '@/components/product/card.shared';

function readCompareCount(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(COMPARE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

export default function CompareButton() {
  const router = useRouter();
  const [count, setCount] = useState(0);

  useEffect(() => {
    const sync = () => setCount(readCompareCount());
    sync();
    window.addEventListener('compare-products:changed', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('compare-products:changed', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={() => router.push('/compare')}
      aria-label="مقایسه کالاها"
      title={count > 0 ? `مقایسه ${count} کالا` : 'مقایسه کالاها'}
      className="relative h-[42px] w-[42px] rounded-full border border-border bg-background text-foreground shadow-sm hover:bg-muted"
    >
      <ArrowLeftRight size={19} />
      {count > 0 ? (
        <Badge
          variant="secondary"
          aria-hidden="true"
          className="absolute -end-1 -top-1 h-[18px] min-w-[18px] rounded-full border-0 px-1 text-[11px] font-extrabold leading-none"
        >
          {count}
        </Badge>
      ) : null}
    </Button>
  );
}

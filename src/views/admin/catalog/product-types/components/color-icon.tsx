import { cn } from '@/lib/utils';

type Props = {
  swatches: string[];
};

export default function ColorIcon({ swatches }: Props) {
  const width = swatches.length <= 1 ? 16 : 8;

  return (
    <span className="flex min-h-6 overflow-hidden rounded-sm border border-background">
      {swatches.map((x, i) => (
        <span
          key={x + i}
          className={cn('h-6', swatches.length <= 1 ? 'w-4' : 'w-2')}
          style={{ backgroundColor: x, width }}
        />
      ))}
    </span>
  );
}

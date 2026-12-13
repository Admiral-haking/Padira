import { Card, CardContent } from '@/components/ui/card';
import type { SummaryCardProps } from '../orders-types';

const colorClasses: Record<SummaryCardProps['color'], string> = {
  primary: 'border-primary/20 bg-primary/[0.04] text-primary',
  success: 'border-success/30 bg-success/10 text-success',
  warning: 'border-warning/30 bg-warning/15 text-warning-foreground',
  info: 'border-sky-600/20 bg-sky-600/5 text-sky-700',
  error: 'border-destructive/20 bg-destructive/5 text-destructive',
};

export default function SummaryCard({ icon, color, title, value, helper }: SummaryCardProps) {
  return (
    <Card className={`shadow-none ${colorClasses[color]}`}>
      <CardContent className="flex items-center gap-3">
        <div className="grid size-10 shrink-0 place-items-center rounded-md bg-background/80">{icon}</div>
        <div className="min-w-0 space-y-1">
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className="text-xl font-bold tabular-nums">{value}</p>
          {helper ? <p className="text-xs text-muted-foreground">{helper}</p> : null}
        </div>
      </CardContent>
    </Card>
  );
}

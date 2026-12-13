'use client';

export function CartSummaryLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-left font-semibold text-foreground">{value}</span>
    </div>
  );
}

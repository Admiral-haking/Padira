import { ShieldCheck, Store, Truck } from 'lucide-react';
import type { ReactNode } from 'react';

type ProductBuyBoxRowsProps = {
  storeName: string;
  guarantee?: string;
  dispatchMessage: string;
};

function Row({ icon, label, value }: { icon: ReactNode; label: string; value: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-1.5">
      <span
        aria-hidden="true"
        className="grid size-[22px] shrink-0 place-items-center text-muted-foreground"
      >
        {icon}
      </span>
      <span className="shrink-0 text-[11.5px] text-muted-foreground">{label}</span>
      <span className="min-w-0 truncate text-[11.5px] font-bold text-foreground">{value}</span>
    </div>
  );
}

/** Seller, guarantee and dispatch details shown above the price. */
export default function ProductBuyBoxRows({
  storeName,
  guarantee,
  dispatchMessage,
}: ProductBuyBoxRowsProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <Row icon={<Store className="size-[19px]" />} label="فروشنده" value={storeName} />
      {guarantee ? (
        <Row icon={<ShieldCheck className="size-[19px]" />} label="گارانتی" value={guarantee} />
      ) : null}
      <div className="flex items-start gap-1.5">
        <span
          aria-hidden="true"
          className="grid size-[22px] shrink-0 place-items-center text-muted-foreground"
        >
          <Truck className="size-[19px]" />
        </span>
        <p className="min-w-0 text-[11.5px] leading-relaxed text-muted-foreground">
          {dispatchMessage}
        </p>
      </div>
    </div>
  );
}

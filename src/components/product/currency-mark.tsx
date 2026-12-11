import { CURRENCY_LABEL } from './card.shared';

type CurrencyMarkProps = {
  size?: number;
};

export default function CurrencyMark({ size = 20 }: CurrencyMarkProps) {
  return (
    <span
      role="text"
      title={CURRENCY_LABEL}
      className="inline-block shrink-0 whitespace-nowrap font-bold leading-none text-muted-foreground"
      style={{ fontSize: Math.max(10, Math.round(size * 0.62)) }}
    >
      {CURRENCY_LABEL}
    </span>
  );
}
